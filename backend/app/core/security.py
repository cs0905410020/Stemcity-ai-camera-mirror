"""Browser origin policy. This is not an authentication substitute."""


def allowed_websocket_origin(origin: str | None, allowed_origins: list[str]) -> bool:
    return origin is not None and origin in allowed_origins
