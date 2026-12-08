from sqlalchemy.orm import Session
from app.models.entities import MirrorSettings


def read_settings(db: Session) -> dict:
    row = db.get(MirrorSettings, 1)
    return row.values if row else {"show_face": True, "show_pose": True, "tracking_fps": 15}


def save_settings(db: Session, values: dict) -> dict:
    row = db.get(MirrorSettings, 1)
    if row is None:
        row = MirrorSettings(id=1, values=values)
        db.add(row)
    else:
        row.values = values
    db.commit()
    return row.values
