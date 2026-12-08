import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes.system import router
from app.api.websocket.tracking import tracking_socket
from app.core.config import settings
from app.services.tracking import TrackingService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
app = FastAPI(title="AI Smart Mirror", version="0.1.0")
app.state.settings = settings
app.state.clients = 0
app.state.tracking_factory = TrackingService
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins,
                   allow_methods=["GET", "PUT"], allow_headers=["Content-Type"])
app.include_router(router)
app.websocket("/ws/tracking")(tracking_socket)
