import math


def torso_center(pose):
    if len(pose) < 25:
        return None
    points = [pose[i] for i in (11, 12)]
    if min(p.visibility for p in points) < .5:
        return None
    # Keep one association anchor when hips leave/return to frame.
    # Clothing independently requires hips, but visible shoulder tracking continues.
    return (sum(p.x for p in points) / len(points), sum(p.y for p in points) / len(points))


class PrimaryPersonSelector:
    """Ephemeral spatial continuity, not biometric identity or re-identification."""
    def __init__(self):
        self.center = None
        self.last_seen = 0.0
        self.generation = 0

    def select(self, poses, timestamp: float):
        candidates = [(i, torso_center(pose)) for i, pose in enumerate(poses)]
        candidates = [(i, center) for i, center in candidates if center is not None]
        previous = self.center
        if previous is not None and timestamp - self.last_seen > 1000:
            self.center = previous = None
        if not candidates:
            return None
        origin = previous or (.5, .5)
        index, center = min(candidates, key=lambda entry: math.dist(origin, entry[1]))
        if previous is not None and math.dist(previous, center) > .22:
            return None  # Never instantly jump to a distant bystander.
        if previous is None:
            self.generation += 1
        self.center, self.last_seen = center, timestamp
        return index
