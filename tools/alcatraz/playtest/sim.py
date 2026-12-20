"""Bot playtest for Alcatraz. Estimates win rates with a greedy bot (not real players).

A separate Python copy of the rules in web/games/alcatraz/js/rules.js, kept simple for speed.
Run: python3 sim.py 100
"""
import random
import sys
from cards import DIRS, orientations, DEAD_ENDS

OPP = [2, 3, 0, 1]
SCORE = 'open'


class Design:
    def __init__(self, name, openings):
        self.name = name
        self.openings = openings
        self.orients = orientations(openings)
        self.n = len(openings)


class Board:
    def __init__(self, super_openings):
        self.cells = {}  # (x,y) -> sides[4]
        for (dx, dy), s in orientations(super_openings)[1]:  # horizontal, like the TV
            self.cells[(dx, dy)] = s
        self.open = set()  # (cell, side) tunnel ends facing empty cells
        self._refresh_open(list(self.cells))

    def _refresh_open(self, around):
        for c in around:
            s = self.cells.get(c)
            if s is None:
                for d in range(4):
                    self.open.discard((c, d))
                continue
            for d in range(4):
                n = (c[0] + DIRS[d][0], c[1] + DIRS[d][1])
                if s[d] and n not in self.cells:
                    self.open.add((c, d))
                else:
                    self.open.discard((c, d))

    def fits(self, pts, ox, oy, need_connect=True):
        """pts from orientations(); returns (ok, connects)."""
        mine = {(ox + dx, oy + dy) for (dx, dy), _ in pts}
        connected = False
        for (dx, dy), s in pts:
            c = (ox + dx, oy + dy)
            if c in self.cells:
                return False, False
            for d in range(4):
                n = (c[0] + DIRS[d][0], c[1] + DIRS[d][1])
                if n in mine:
                    continue
                ns = self.cells.get(n)
                if ns is None:
                    continue
                if ns[OPP[d]] != s[d]:
                    return False, False
                if s[d]:
                    connected = True
        if need_connect and not connected:
            return False, False
        return True, connected

    def place(self, pts, ox, oy):
        added = []
        for (dx, dy), s in pts:
            c = (ox + dx, oy + dy)
            self.cells[c] = s
            added.append(c)
        around = set(added)
        for c in added:
            for d in range(4):
                around.add((c[0] + DIRS[d][0], c[1] + DIRS[d][1]))
        self._refresh_open(around)
        return added

    def unplace(self, added):
        around = set(added)
        for c in added:
            del self.cells[c]
            for d in range(4):
                around.add((c[0] + DIRS[d][0], c[1] + DIRS[d][1]))
        self._refresh_open(around)

    def fillable(self, cell, designs):
        """Could any design legally cover this empty cell?"""
        for dz in designs:
            for pts in dz.orients:
                for (dx, dy), _ in pts:
                    ok, _ = self.fits(pts, cell[0] - dx, cell[1] - dy)
                    if ok:
                        return True
        return False

    def legal_moves(self, design, all_designs):
        targets = {(c[0] + DIRS[d][0], c[1] + DIRS[d][1]) for c, d in self.open}
        moves = []
        seen = set()
        for t in targets:
            for oi, pts in enumerate(design.orients):
                for (dx, dy), _ in pts:
                    ox, oy = t[0] - dx, t[1] - dy
                    if (oi, ox, oy) in seen:
                        continue
                    seen.add((oi, ox, oy))
                    ok, _ = self.fits(pts, ox, oy)
                    if not ok:
                        continue
                    added = self.place(pts, ox, oy)
                    # no impossible traps: every open end near here must still be fillable
                    near = set()
                    for c in added:
                        for ex in range(-3, 4):
                            for ey in range(-3, 4):
                                if abs(ex) + abs(ey) <= 3:
                                    near.add((c[0] + ex, c[1] + ey))
                    good = True
                    facing = {(c[0] + DIRS[d][0], c[1] + DIRS[d][1]) for c, d in self.open}
                    for f in facing:
                        if f in near and not self.fillable(f, all_designs):
                            good = False
                            break
                    if SCORE == 'facing':
                        score = len(self.open) + len({(c[0] + DIRS[d][0], c[1] + DIRS[d][1]) for c, d in self.open})
                    else:
                        score = len(self.open)
                    self.unplace(added)
                    if good:
                        moves.append((score, oi, ox, oy))
        return moves


def make_deck(basic, copies_basic=2, copies_dead=3):
    deck = []
    for name, o in basic:
        deck += [Design(name, o)] * copies_basic
    for name, o in DEAD_ENDS.items():
        deck += [Design(name, o)] * copies_dead
    return deck


def play(basic, super_openings, players, rng, smart=True, hand_size=3, may_tuck=False):
    deck = make_deck(basic)
    designs = list({d.name: d for d in deck}.values())
    rng.shuffle(deck)
    board = Board(super_openings)
    hands = [[deck.pop() for _ in range(hand_size)] for _ in range(players)]
    p = 0
    since_place = 0  # cards cycled through swaps since the last placement
    passes = 0
    turns = 0
    while True:
        turns += 1
        if not board.open:
            return True, turns, len(deck)
        hand = hands[p]
        best = None
        for hi, dz in enumerate(hand):
            for score, oi, ox, oy in board.legal_moves(dz, designs):
                key = (score, rng.random()) if smart else (rng.random(),)
                if best is None or key < best[0]:
                    best = (key, hi, oi, ox, oy)
        if best and may_tuck and deck and best[0][0] > len(board.open):
            # optional rule: tuck one card under the pile instead of making things worse
            worst = max(range(len(hand)), key=lambda i: hand[i].n)
            deck.insert(0, hand.pop(worst))
            hand.append(deck.pop())
            since_place += 1
            if since_place > len(deck) + 3 * players:
                return False, turns, len(deck)
        elif best:
            _, hi, oi, ox, oy = best
            dz = hand.pop(hi)
            board.place(dz.orients[oi], ox, oy)
            if deck:
                hand.append(deck.pop())
            since_place = 0
            passes = 0
        else:
            if deck and hand:
                deck[0:0] = hand  # tuck under
                hands[p] = [deck.pop() for _ in range(min(hand_size, len(deck)))]
                since_place += 3
                if since_place > len(deck) + 3 * players:
                    return False, turns, len(deck)  # whole deck cycled, nobody could place
            else:
                passes += 1
                if passes >= players:
                    return False, turns, len(deck)
        p = (p + 1) % players


if __name__ == "__main__":
    # python3 sim.py [games per row]  ->  bot win rates by player count, Normal and Easy sides
    from cards import all_basic_classes, DEAD_FUNCTIONS
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 100
    basic = [(str(c), c) for c in all_basic_classes() if c not in DEAD_FUNCTIONS and len(c) <= 4]
    sides = {"normal": ("N", "S", "WU", "WL", "EU", "EL"), "easy": ("N", "S", "WU", "WL", "EU")}
    rng = random.Random(1)
    for side, so in sides.items():
        row = []
        for players in range(1, 7):
            wins = sum(play(basic, so, players, rng)[0] for _ in range(n))
            row.append(f"{players}p {100 * wins / n:.0f}%")
        print(f"{side:7}", "  ".join(row), flush=True)
