"""Exercise the running WebSocket with a blank JPEG, never fake landmarks."""
import asyncio
import base64
import json
import cv2
import numpy as np
from websockets.asyncio.client import connect


async def main():
    _, image = cv2.imencode('.jpg', np.zeros((360, 640, 3), dtype=np.uint8))
    async with connect('ws://127.0.0.1:8000/ws/tracking', origin='http://localhost:4091') as websocket:
        await websocket.send(json.dumps({"type": "frame", "frame_id": 1, "timestamp": 1000,
            "image": base64.b64encode(image).decode()}))
        result = json.loads(await asyncio.wait_for(websocket.recv(), timeout=30))
        assert result['type'] == 'tracking', result
        assert result['models']['face']['state'] == result['models']['pose']['state'] == 'ready', result
        assert result['face'] == result['pose'] == [], 'Blank input should not produce detections'
        print(json.dumps({"frame_id": result['frame_id'], "processing_ms": result['processing_ms'], "models": result['models'], "blank_frame": "no detections"}, indent=2))


if __name__ == '__main__':
    asyncio.run(main())
