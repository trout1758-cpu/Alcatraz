"""Alcatraz card geometry: 2x1 cards, 6 edge openings, rotation-only (no flipping).

Base orientation is vertical: cell 0 on top, cell 1 below.
Openings: N (top end), S (bottom end), WU/WL (left side, upper/lower), EU/EL (right side, upper/lower).
"""
from itertools import combinations

OPEN = ["N", "S", "WU", "WL", "EU", "EL"]
ROT180 = {"N": "S", "S": "N", "WU": "EL", "EL": "WU", "WL": "EU", "EU": "WL"}

# opening -> (cell index, side) in base orientation; sides: 0=N 1=E 2=S 3=W
SLOT = {"N": (0, 0), "S": (1, 2), "WU": (0, 3), "WL": (1, 3), "EU": (0, 1), "EL": (1, 1)}
DIRS = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def canon(s):
    a = tuple(sorted(s, key=OPEN.index))
    b = tuple(sorted((ROT180[o] for o in s), key=OPEN.index))
    return min(a, b, key=lambda t: [OPEN.index(o) for o in t])


def all_basic_classes():
    seen = []
    for k in range(2, 7):
        for c in combinations(OPEN, k):
            cc = canon(c)
            if cc not in seen:
                seen.append(cc)
    return seen


# Dead ends: flashlight fills the top cell, so openings come only from the bottom cell.
DEAD_ENDS = {
    "Dead end: straight": ("S",),
    "Dead end: left turn": ("WL",),
    "Dead end: right turn": ("EL",),
    "Dead end: T": ("WL", "EL"),
    "Dead end: left corner": ("S", "WL"),
    "Dead end: right corner": ("S", "EL"),
    "Dead end: cross": ("S", "WL", "EL"),
}

# Basic layouts that do exactly what a dead end does (every opening in one cell)
# are left out of the basic deck, so the flashlight cards stay special.
DEAD_FUNCTIONS = {canon(v) for k, v in DEAD_ENDS.items() if len(v) >= 2}


def orientations(openings):
    """All 4 placements of a design as a list of (dx, dy, sides[4]) for its two cells."""
    cells = [[False] * 4, [False] * 4]
    for o in openings:
        ci, side = SLOT[o]
        cells[ci][side] = True
    base = [((0, 0), cells[0]), ((0, 1), cells[1])]
    out = []
    for r in range(4):
        pts = []
        for (x, y), sides in base:
            for _ in range(r):
                x, y = -y, x
            rs = [sides[(s - r) % 4] for s in range(4)]
            pts.append(((x, y), rs))
        mx = min(p[0][0] for p in pts)
        my = min(p[0][1] for p in pts)
        pts = [((x - mx, y - my), s) for (x, y), s in pts]
        key = tuple(sorted((p, tuple(s)) for p, s in pts))
        if key not in [k for k, _ in out]:
            out.append((key, pts))
    return [p for _, p in out]
