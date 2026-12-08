import asyncio
import logging
import anyio
from concurrent.futures import ThreadPoolExecutor
from fastapi import WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from app.schemas.tracking import Frame
from app.services.tracking import TrackingService
from app.core.security import allowed_websocket_origin

logger = logging.getLogger(__name__)


async def tracking_socket(websocket: WebSocket):
    settings = websocket.app.state.settings
    origin = websocket.headers.get("origin")
    if not allowed_websocket_origin(origin, settings.allowed_origins):
        await websocket.close(code=1008)
        return
    # Check/increment without yielding: atomic within this event loop.
    if websocket.app.state.clients >= settings.max_clients:
        await websocket.close(code=1013)
        return
    websocket.app.state.clients += 1
    executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="mirror-inference")
    service = websocket.app.state.tracking_factory(settings)
    queue: asyncio.Queue[Frame] = asyncio.Queue(maxsize=1)
    loop = asyncio.get_running_loop()

    async def receive():
        previous_id = -1
        previous_time = -1.0
        while True:
            raw = await websocket.receive_text()
            if len(raw) > 410_000:
                await websocket.close(code=1009, reason="Frame too large")
                return
            try:
                frame = Frame.model_validate_json(raw)
                if frame.frame_id <= previous_id or frame.timestamp < previous_time:
                    raise ValueError("Frame IDs and timestamps must increase")
                previous_id, previous_time = frame.frame_id, frame.timestamp
            except (ValidationError, ValueError):
                await websocket.close(code=1008, reason="Invalid frame envelope")
                return
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(frame)

    async def process():
        while True:
            frame = await queue.get()
            try:
                result = await loop.run_in_executor(executor, service.process, frame)
                await websocket.send_json(result.model_dump())
            except ValueError as exc:
                await websocket.send_json({"type": "error", "frame_id": frame.frame_id, "detail": str(exc)})
            await asyncio.sleep(1 / 30)

    tasks = []
    try:
        await websocket.accept()
        tasks = [asyncio.create_task(receive()), asyncio.create_task(process())]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    except (WebSocketDisconnect, asyncio.CancelledError):
        pass
    except Exception:
        logger.exception("Tracking connection failed")
        try:
            await websocket.close(code=1011, reason="Tracking worker failed")
        except RuntimeError:
            pass
    finally:
        # ASGI cancellation must not interrupt model cleanup or leak client slots.
        with anyio.CancelScope(shield=True):
            for task in tasks:
                task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            try:
                # Same executor serializes close after in-flight inference.
                await loop.run_in_executor(executor, service.close)
            finally:
                executor.shutdown(wait=False)
                websocket.app.state.clients -= 1
