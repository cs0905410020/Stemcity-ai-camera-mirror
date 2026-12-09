"""Explicit one-time model download from Google's official model bucket."""
import hashlib
import argparse
from pathlib import Path
from urllib.request import urlopen

MODELS = {
    "face_landmarker.task": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    "pose_landmarker_lite.task": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
}


def main():
    destination = Path(__file__).resolve().parents[1] / "models"
    destination.mkdir(exist_ok=True)
    parser=argparse.ArgumentParser();parser.add_argument('--hands',action='store_true',help='Also install the optional CPU hand model');args=parser.parse_args()
    selected=dict(MODELS)
    if args.hands:selected['hand_landmarker.task']='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
    for name, url in selected.items():
        target = destination / name
        if target.is_file():
            print(f"Already installed: {target}")
            continue
        with urlopen(url, timeout=120) as response:
            data = response.read(30_000_001)
        if len(data) > 30_000_000 or len(data) < 100_000:
            raise ValueError("Unexpected model size")
        temporary = target.with_suffix(".part")
        temporary.write_bytes(data)
        temporary.replace(target)
        print(f"Installed {name}: SHA256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
