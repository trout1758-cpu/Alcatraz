"""Settlers cards: photographs the card scenes into web/games/settlers/cards.

    pip install bpy pillow
    python3 tools/settlers/cards/render.py [--draft folder] [only these cards]

Each picture takes a minute or so on four processor cores. --draft makes quick small ones
in another folder, to look at while changing a scene.
"""
import os
import sys
import time

import bpy
from PIL import Image

import scenes
import stage


def main(args):
    draft = args[:1] == ['--draft'] and args[1]
    names = args[2:] if draft else args
    out = draft or os.path.join(stage.GAME, 'cards')
    os.makedirs(out, exist_ok=True)
    for name in names or scenes.SCENES:
        build, size = scenes.SCENES[name]
        t = time.time()
        stage.reset()
        build()
        tmp = os.path.join(bpy.app.tempdir or '/tmp', f'{name}.png')
        stage.shoot(tmp, size, draft=bool(draft))
        Image.open(tmp).convert('RGB').save(os.path.join(out, f'{name}.jpg'), quality=82, optimize=True, progressive=True)
        os.remove(tmp)
        print(f'{name}: {time.time() - t:.0f} s', flush=True)


main(sys.argv[1:])
