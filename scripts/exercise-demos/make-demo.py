#!/usr/bin/env python3
"""Turn a Gemini exercise GIF into a Train demo clip.

Removes the small sparkle watermark in the bottom-right corner of every frame, then writes a looping
animated WebP (same size and timing as the GIF) to app/assets/exercises/<exercise-id>.webp.

    python3 scripts/exercise-demos/make-demo.py "path/to/squat with bar.gif" back-squat
    python3 scripts/exercise-demos/make-demo.py clip.gif lunge --quality 70 --check

Needs: pip3 install pillow numpy opencv-python-headless
Recipe and naming: docs/exercise-demos.md
"""
import argparse
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageSequence

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT_DIR = os.path.join(ROOT, 'app', 'assets', 'exercises')
# Measured sparkle opacity, 40x40, stored as 0-255. It sits at x 560-600, y 280-320 on a 640x360 frame.
ALPHA = cv2.imread(os.path.join(HERE, 'sparkle-alpha.png'), cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
BOX_X, BOX_Y = 560, 280
SEARCH = 20  # how far (px) to look for a shifted sparkle


def load(path):
    im = Image.open(path)
    frames, durations = [], []
    for f in ImageSequence.Iterator(im):
        frames.append(np.asarray(f.convert('RGB')).astype(np.float32))
        durations.append(int(f.info.get('duration', 100)) or 100)
    return frames, durations


def find_sparkle(frames):
    """Where the sparkle sits in this clip (it can be a few px off) and how sure we are (0-1).
    Uses the median over frames so a moving body does not count."""
    s = SEARCH
    acc = []
    for a in frames:
        r = a.mean(2)[BOX_Y - s:BOX_Y + 40 + s, BOX_X - s:BOX_X + 40 + s]
        bg = cv2.GaussianBlur(cv2.medianBlur(r.astype(np.uint8), 41), (0, 0), 4).astype(np.float32)
        acc.append((r - bg) / np.maximum(255 - bg, 1))
    d = np.median(acc, 0).astype(np.float32)
    res = cv2.matchTemplate(d, ALPHA, cv2.TM_CCOEFF_NORMED)
    _, score, _, loc = cv2.minMaxLoc(res)
    dx, dy = loc[0] - s, loc[1] - s
    if score < 0.6:  # something covers it (a foot): trust the usual place
        dx, dy = 0, 0
    return dx, dy, score


def clean(frames, dx, dy, limit):
    """1) reverse the white overlay: pixel = (seen - 255*a) / (1 - a). Exact, also over a shoe or a bar.
    2) pixels that come out within `limit` of the inpainted background take the inpainted value, which
    removes the last faint outline; anything that differs more (body, equipment) keeps step 1."""
    x0, y0 = BOX_X + dx, BOX_Y + dy
    a3 = ALPHA[..., None]
    h, w = frames[0].shape[:2]
    mask = np.zeros((h, w), np.uint8)
    mask[y0:y0 + 40, x0:x0 + 40] = cv2.dilate((ALPHA > 0).astype(np.uint8), np.ones((5, 5), np.uint8))
    out = []
    for a in frames:
        a = a.copy()
        reg = a[y0:y0 + 40, x0:x0 + 40]
        a[y0:y0 + 40, x0:x0 + 40] = np.clip((reg - 255 * a3) / (1 - a3), 0, 255)
        inp = cv2.inpaint(a.round().astype(np.uint8), mask, 5, cv2.INPAINT_TELEA).astype(np.float32)
        use = (mask > 0) & (np.abs(a - inp).max(2) < limit)
        a[use] = inp[use]
        out.append(a.round().astype(np.uint8))
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('gif')
    p.add_argument('exercise_id', help="id from app/src/lib/train/catalog.ts, e.g. back-squat")
    p.add_argument('--quality', type=int, default=75, help='WebP quality (default 75, aim 100-300 KB)')
    p.add_argument('--check', action='store_true', help='also save <id>-check.png: the corner, before and after, 4x')
    args = p.parse_args()

    frames, durations = load(args.gif)
    h, w = frames[0].shape[:2]
    if (w, h) != (640, 360):
        sys.exit(f'Expected 640x360, got {w}x{h}. Resize first (see docs/exercise-demos.md).')
    dx, dy, score = find_sparkle(frames)
    # A low score means something covers the sparkle (plank's foot, a machine rail): only even out tiny
    # leftovers there, so the foot, its shadow and the rail edges stay exactly as they are.
    out = clean(frames, dx, dy, limit=22 if score >= 0.6 else 10)

    os.makedirs(OUT_DIR, exist_ok=True)
    dest = os.path.join(OUT_DIR, f'{args.exercise_id}.webp')
    imgs = [Image.fromarray(f) for f in out]
    imgs[0].save(dest, save_all=True, append_images=imgs[1:], duration=durations, loop=0, quality=args.quality, method=6, minimize_size=True)
    kb = os.path.getsize(dest) // 1024
    print(f'{dest}  {len(out)} frames, {kb} KB, sparkle at {dx:+d},{dy:+d} (match {score:.2f})')
    if kb > 300:
        print('  over 300 KB: try --quality 65')
    if args.check:
        crop = lambda a: cv2.resize(a[250:350, 520:640].astype(np.uint8)[:, :, ::-1], None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
        mid = len(frames) // 2
        cv2.imwrite(os.path.join(ROOT, f'{args.exercise_id}-check.png'), np.vstack([crop(frames[mid]), crop(out[mid])]))
        print(f'  check image: {args.exercise_id}-check.png in the repo root (delete it after looking)')


if __name__ == '__main__':
    main()
