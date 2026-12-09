import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from app.core.assets import SafeAssetFiles
from pathlib import Path
from app.api.routes.clothing import router as clothing_router
from app.api.routes.assets import router as assets_router
from app.api.routes.system import router
from app.api.websocket.tracking import tracking_socket
from app.core.config import settings
from app.services.tracking import TrackingService
from app.api.routes.assistant import router as assistant_router
from app.api.routes.outfits import router as outfits_router
from app.core.request_limits import RequestLimits
from app.api.routes.presentation import router as presentation_router
from app.api.routes.ai import router as ai_router,manager as ai_manager

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
@asynccontextmanager
async def lifespan(app):
    yield
    await ai_manager.close()

app = FastAPI(title="AI Smart Mirror", version="0.1.0",lifespan=lifespan)
app.state.settings = settings
app.state.clients = 0
app.state.tracking_factory = TrackingService
app.add_middleware(RequestLimits,allowed_origins=settings.allowed_origins)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins,
                   allow_methods=["GET", "PUT", "POST", "PATCH", "DELETE"], allow_headers=["Content-Type","X-Mirror-Session"])
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts, www_redirect=False)
app.include_router(router)
app.include_router(clothing_router)
app.include_router(assets_router)
app.include_router(outfits_router)
app.include_router(assistant_router)
app.include_router(presentation_router)
app.include_router(ai_router)
app.mount("/assets", SafeAssetFiles(directory=Path(__file__).resolve().parents[1] / "assets", check_dir=False), name="assets")
app.websocket("/ws/tracking")(tracking_socket)
