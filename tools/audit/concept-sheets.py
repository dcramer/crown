#!/usr/bin/env python3
"""
Concept thumbnails for docs/factions/DISTINCTNESS.md: every unit of the six peoples as a rough flat shape on the art
grid (not game art), so a concept can be approved before anyone paints it.

    node tools/audit/concept-today.mjs today.json --url http://localhost:5201   # today's sprites, for row 4
    python3 tools/audit/concept-sheets.py out/ --today today.json [--only crown,coin]

One sheet per people (`<people>.png`): row 1 black silhouettes on mid-grey, row 2 the same in flat colour (team blue as
one small patch), row 3 a crowd of ten against two red units of a contrasting people, row 4 today's sprites filled
black; all at 1x and 3x, and the crowd again at 4x (play size). `across.png` sets the clashing pairs side by side.

Shapes are data: each unit is a list of primitives in art pixels, x to the right (the unit faces +x), y UP from the
ground (y=0 is the bottom row of its feet). A unit's `s` scales it whole (a hero at 1.4x its look-alike).
  R(x0, y0, x1, y1, c)        rectangle covering x0..x1-1, y0..y1-1
  E(cx, cy, rx, ry, c)        filled ellipse
  O(cx, cy, rx, ry, c, t)     ellipse outline t px thick
  P(c, (x, y), ...)           polygon
  L(x0, y0, x1, y1, c, t=1)   line
Colours are one letter from the people's palette ('T' is team colour, 'X' erases). Tweak a row, rerun.
"""
import argparse, base64, io, json, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

LINE = 23  # today's line, 2.875 tiles, in art px at 1x (crown melee 21-24, horn melee 21, coin melee 20 in the gallery)
GROUND = (127, 127, 127, 255)
FIELD = (86, 96, 74, 255)
PAPER = (38, 40, 34, 255)
INK = (232, 224, 200, 255)
DIM = (160, 156, 140, 255)
TEAM = {'blue': '#3f63b0', 'red': '#b0392e'}


def R(x0, y0, x1, y1, c): return ('r', x0, y0, x1, y1, c)
def E(cx, cy, rx, ry, c): return ('e', cx, cy, rx, ry, c)
def O(cx, cy, rx, ry, c, t=1): return ('o', cx, cy, rx, ry, c, t)
def P(c, *pts): return ('p', c, pts)
def L(x0, y0, x1, y1, c, t=1): return ('l', x0, y0, x1, y1, c, t)


def shift(prims, dx=0, dy=0, k=1):
    """Move a part by (dx, dy), scaled k about its own origin first."""
    out = []
    for p in prims:
        t = p[0]
        if t == 'r': out.append(('r', p[1] * k + dx, p[2] * k + dy, p[3] * k + dx, p[4] * k + dy, p[5]))
        elif t in 'eo': out.append((t, p[1] * k + dx, p[2] * k + dy, p[3] * k, p[4] * k) + p[5:])
        elif t == 'p': out.append(('p', p[1], tuple((x * k + dx, y * k + dy) for x, y in p[2])))
        elif t == 'l': out.append(('l', p[1] * k + dx, p[2] * k + dy, p[3] * k + dx, p[4] * k + dy, p[5], p[6]))
    return out


def recolor(prims, m):
    out = []
    for p in prims:
        k = p[0]
        if k == 'p': out.append(('p', m.get(p[1], p[1]), p[2]))
        elif k in 'ro': out.append(p[:5] + (m.get(p[5], p[5]),) + p[6:])
        elif k == 'e': out.append(p[:5] + (m.get(p[5], p[5]),))
        elif k == 'l': out.append(p[:5] + (m.get(p[5], p[5]), p[6]))
    return out


# ---------------------------------------------------------------- palettes (muted; saturation for team and magic only)
PAL = {
    'crown': dict(a='#8a8d92', b='#c3bfb1', c='#6c5a45', d='#a08643', k='#4a3d31', h='#a8925e', s='#a08870', t='#5c4935', g='#ecdc94', e='#5e5e40', y='#47301f'),
    'coin': dict(o='#8c7442', d='#66624c', m='#76382c', s='#7a7c7e', w='#c8c0a8', k='#2e2c29', t='#5a4733', z='#8d6c35', n='#8a7454', u='#6c6358', h='#9c8268', q='#6e6c66', g='#ecc46a', p='#aaa69c'),
    'horn': dict(o='#3b3531', h='#76583e', z='#8a6a36', p='#a49c86', g='#8cc85e', w='#bdb197', k='#221e1b', t='#5a4733'),
    'wild': dict(b='#6c5a47', m='#5f6d45', a='#b6b2a2', s='#dde1e4', r='#5c4535', f='#7c7262', w='#dcdad0', k='#3c342c', g='#e8dea2'),
    'well': dict(l='#aaa28b', v='#5d8777', z='#87693a', g='#7fd0b6', c='#c8fae6', h='#6a5038', k='#3a3632'),
    'rime': dict(k='#2b2930', d='#1b1a1f', i='#9ab0bc', b='#c6beae', v='#9050cc'),
}
NAMES = {
    'crown': 'The Empire of Ages', 'coin': 'The Company of Zeroes', 'horn': 'The Brotherhood of the Gnash',
    'wild': 'The Night Elms', 'well': 'The Supreme Council', 'rime': 'The Rimeswarm',
}
IDENT = {
    'crown': 'one tall man, standing straight, white and steel, a point on top, a vertical weapon',
    'coin': 'a knot of short men in patched ochre, drab and madder, flat brims, weapons slanted, never one alone',
    'horn': 'broad, low and horned; hide, bronze and soot; a green-lit lamp or tube; beasts carrying machines',
    'wild': 'pale and slender, leaning forward; bark, moss and ash with silver on an edge; walkers taller than men',
    'well': 'a square stone block on bronze legs, no head, a sea-green slot',
    'rime': 'the darkest thing on the field, low and many-legged, spines up, violet light out of a mouth',
}
FOE = {'crown': 'coin', 'coin': 'crown', 'horn': 'crown', 'wild': 'rime', 'rime': 'wild', 'well': 'horn'}

# ---------------------------------------------------------------- body helpers (kept few: three lines beat a framework)


def emp_head(x, y, c='a'):  # the Empire's point on top
    return [R(x - 2, y, x + 2, y + 4, c), P(c, (x - 2, y + 4), (x + 2, y + 4), (x, y + 6))]


def co_man(x, h=20, c='o', dy=0, gun=False, bent=0):
    """A Company man: short, slouched forward, a flat brim wider than his shoulders."""
    hl = round(h * 0.4)
    t = h - 4
    p = [R(x - 3, 0, x - 1, hl, 'd'), R(x, 0, x + 2, hl, 'd'),
         P(c, (x - 3, hl), (x + 2, hl), (x + 3 + bent, t - 1), (x - 2 + bent, t)),
         R(x - 1 + bent, t - 1, x + 3 + bent, t + 2, 'h'),
         R(x - 3 + bent, t + 2, x + 6 + bent, t + 3, 'k'), R(x + bent, t + 3, x + 4 + bent, h, 'k'),
         R(x - 2, round(h * 0.55), x, round(h * 0.55) + 1, 'T')]
    if gun:
        p.append(L(x - 4, round(h * 0.35), x + 7, round(h * 0.8), 't'))
    return shift(p, 0, dy)


def gn_head(x, y, horns=True):
    p = [R(x, y, x + 5, y + 5, 'o')]
    if horns:
        p += [P('w', (x, y + 4), (x - 2, y + 8), (x + 1, y + 5)), P('w', (x + 5, y + 4), (x + 7, y + 8), (x + 4, y + 5))]
    return p


def gn_man(x=0, horns=True):
    """A Gnash: squat, broad, shoulders high, the head forward of them."""
    return [R(x - 4, 0, x - 1, 6, 'o'), R(x + 1, 0, x + 4, 6, 'o'),
            P('h', (x - 5, 6), (x + 5, 6), (x + 6, 14), (x + 3, 17), (x - 5, 16))] + gn_head(x + 3, 12, horns)


def warhorse(c_body='k', c_bard='b', bard=True):
    p = [R(-8, 0, -6, 10, c_body), R(-5, 0, -3, 10, c_body), R(4, 0, 6, 10, c_body), R(7, 0, 9, 10, c_body),
         E(0, 13, 9, 4, c_body), P(c_body, (-9, 15), (-12, 7), (-10, 7), (-8, 13)),
         P(c_body, (6, 14), (9, 13), (12, 20), (9, 22)), P(c_body, (9, 22), (12, 20), (16, 17), (16, 19), (11, 23))]
    if bard:
        p += [R(-10, 7, 10, 17, c_bard), P(c_bard, (6, 14), (9, 13), (12, 20), (9, 21))]
    return p


def pony(x, dy=0, c='n'):
    p = [R(x - 6, 0, x - 4, 8, c), R(x - 3, 0, x - 1, 7, c), R(x + 2, 0, x + 4, 7, c), R(x + 5, 0, x + 7, 8, c),
         E(x, 10, 7, 3.5, c),
         P(c, (x - 7, 9), (x - 5, 5), (x - 3, 8), (x - 1, 5), (x + 1, 8), (x + 3, 5), (x + 5, 8), (x + 7, 9)),
         P(c, (x + 4, 11), (x + 8, 10), (x + 11, 14), (x + 8, 16)), P(c, (x + 9, 15), (x + 13, 11), (x + 13, 9), (x + 10, 10)),
         P(c, (x - 7, 12), (x - 10, 5), (x - 8, 5)),
         R(x - 2, 13, x + 2, 19, 'o'), R(x - 1, 19, x + 2, 21, 'h'), R(x - 3, 21, x + 4, 22, 's'), R(x - 1, 22, x + 2, 24, 's'),
         R(x + 2, 17, x + 7, 18, 'o'), L(x + 7, 22, x + 9, 17, 't'), L(x + 9, 17, x + 7, 12, 't'), R(x - 2, 14, x, 16, 'T')]
    return shift(p, 0, dy)


def boar(x=0, c='h'):
    return [R(x - 7, 0, x - 4, 5, 'o'), R(x + 3, 0, x + 6, 5, 'o'), E(x, 8, 9, 5, c), E(x - 2, 11, 6, 4, c),
            P('o', (x - 8, 12), (x - 6, 16), (x - 4, 14), (x - 2, 16), (x, 14), (x + 2, 15), (x + 4, 11)),
            P(c, (x + 7, 10), (x + 13, 6), (x + 13, 3), (x + 7, 4)), P('w', (x + 12, 5), (x + 16, 9), (x + 13, 4))]


def cat(c='a', stripes='b'):
    p = [R(-9, 0, -7, 7, c), R(-5, 0, -3, 6, c), R(4, 0, 6, 6, c), R(8, 0, 10, 7, c), E(0, 9, 11, 4, c),
         E(13, 11, 3, 3, c), P(c, (11, 13), (12, 16), (13, 13)), P(c, (14, 13), (15, 16), (16, 13)),
         P(c, (-11, 9), (-16, 14), (-15, 17), (-13, 13), (-10, 10))]
    if stripes:
        p += [R(-6, 6, -5, 13, stripes), R(-2, 6, -1, 13, stripes), R(2, 6, 3, 13, stripes)]
    return p


def block(h=23, w=11, slot=True):  # a Council wrought
    hw = w // 2
    p = [R(-hw, 0, -hw + 3, 7, 'z'), R(hw - 2, 0, hw + 1, 7, 'z'), R(-hw - 1, 7, hw + 1, h, 'l'), R(-hw + 1, 9, -hw + 3, 11, 'T')]
    if slot:
        p.append(R(-2, h - 5, hw, h - 3, 'g'))
    return p


def robe_hood(c='b', hollow='v', float_=3, edge=None):
    """The Defroster's body: a floating robe with a ragged hem, a hollow hood; `edge` rims the hem and hood."""
    f = float_
    rim = [] if not edge else [P(edge, (-5, f), (-3, f + 2), (-1, f), (1, f + 2), (3, f), (5, f + 2), (4, 20), (-4, 20)),
                               P(edge, (-3, 20), (4, 20), (3, 25), (-1, 26))]
    d = 1 if edge else 0
    return rim + [P(c, (-5 + d, f + d), (-3, f + 2 + d), (-1, f + d), (1, f + 2 + d), (3, f + d), (5 - d, f + 2 + d), (4 - d, 20), (-4 + d, 20)),
            P(c, (-3 + d, 20), (4 - d, 20), (3 - d, 25 - d), (-1, 26 - d)), R(1, 20, 3, 23, hollow),
            P(c, (4, 18), (8, 14), (7, 11), (4, 14)), P(c, (-4, 17), (-8, 22), (-7, 24), (-3, 19)), R(-1, 10, 1, 12, 'T')]


# ---------------------------------------------------------------- the rosters (DISTINCTNESS.md tables, in order)
# Each unit: key, role, name, prims; optional s (scale), today (key in today.json), tag (a note under the label).
U = {}

U['crown'] = [
    dict(key='worker', role='worker', name='Villein', today='worker', prims=[
        R(-3, 0, -1, 8, 'c'), R(0, 0, 2, 8, 'c'), P('c', (-3, 8), (2, 8), (5, 13), (0, 16), (-3, 13)),
        R(2, 13, 6, 17, 's'), R(0, 17, 9, 18, 'h'), R(2, 18, 6, 19, 'h'),
        P('h', (-8, 9), (-3, 9), (-2, 19), (-9, 18)), R(-9, 15, -2, 16, 'c'), L(5, 12, 8, 6, 'c'), R(-1, 10, 1, 12, 'T')]),
    dict(key='melee', role='melee', name='Man-at-Arms on', today='melee:2', prims=[
        R(-3, 0, -1, 11, 'a'), R(0, 0, 2, 11, 'a'), R(-3, 11, 3, 19, 'b')] + emp_head(0, 19) + [
        R(-5, 10, -4, 25, 'a'), R(-6, 12, -3, 13, 'd'),
        P('b', (3, 19), (8, 19), (8, 13), (5, 7)), R(5, 14, 7, 16, 'T')]),
    dict(key='ranged', role='ranged', name='Archer', today='ranged:1', prims=[
        R(-3, 0, -1, 10, 'c'), R(1, 0, 3, 10, 'c'), R(-2, 10, 3, 18, 'c'), R(-1, 18, 3, 21, 'c'),
        P('c', (-1, 21), (3, 21), (-1, 24)), R(3, 14, 8, 15, 'c'), P('t', (-6, 6), (-4, 6), (-2, 14), (-4, 15)),
        L(8, 19, 10, 13, 'k', 2), L(10, 13, 8, 6, 'k', 2), L(8, 19, 5, 13, 'b'), L(5, 13, 8, 6, 'b'), R(-1, 12, 1, 14, 'T')]),
    dict(key='ranged:xbow', role='ranged', name='Crossbowman', today='ranged:2', prims=[
        R(-3, 0, -1, 10, 'c'), R(1, 0, 3, 10, 'c'), R(-2, 10, 3, 18, 'a')] + emp_head(1, 18) + [
        R(1, 14, 12, 16, 't'), L(11, 10, 11, 20, 'k', 2), R(-1, 12, 1, 14, 'T')]),
    dict(key='longbow', role='ranged', name='Longbowman', today='longbow', prims=[
        R(-3, 0, -1, 13, 'c'), R(1, 0, 3, 13, 'c'), R(-3, 13, 3, 22, 'e'), R(-1, 22, 3, 25, 's'),
        R(-5, 25, 7, 26, 'c'), R(-1, 26, 3, 28, 'c'), R(3, 18, 8, 19, 'c'),
        R(8, 0, 10, 37, 'k'), L(8, 36, 3, 18, 'b'), L(3, 18, 8, 1, 'b'), R(-1, 16, 1, 18, 'T')]),
    dict(key='cavalry', role='cavalry', name='Scout Cavalry line', today='cavalry:2', prims=warhorse('y', 'T') + [
        R(-2, 17, 3, 25, 'b')] + emp_head(1, 25) + [R(5, 12, 6, 42, 'k'), P('b', (6, 42), (11, 40), (6, 38))]),
    dict(key='siege', role='siege', name='Trebuchet', today='siege', prims=[
        R(-18, 2, 18, 4, 't'), E(-14, 2, 2, 2, 'k'), E(14, 2, 2, 2, 'k'),
        P('t', (-7, 4), (-4, 4), (1, 20), (-1, 20)), P('t', (7, 4), (4, 4), (-1, 20), (1, 20)),
        L(-17, 31, 8, 15, 't', 2), L(-17, 31, -19, 25, 'c'), L(7, 15, 7, 13, 'c'), R(4, 5, 11, 13, 'k'), R(6, 8, 8, 10, 'T')]),
    dict(key='caster', role='caster', name='Monk', today='caster', prims=[
        P('c', (-6, 0), (6, 0), (3, 17), (-3, 17)), R(-3, 13, 3, 18, 'c'), E(0, 20, 2, 2, 's'),
        R(-5, 15, -3, 25, 'c'), R(-5, 25, -3, 27, 's'), R(5, 0, 6, 29, 't'), R(5, 29, 9, 30, 't'), R(8, 27, 9, 30, 't'),
        R(4, 29, 6, 32, 'g'), R(-2, 10, 2, 11, 'T')]),
    dict(key='sapper', role='sapper', name='Powder Sapper', today='sapper', tag='barrow: body change', prims=[
        R(-10, 0, -8, 8, 'c'), P('c', (-6, 0), (-4, 0), (-3, 8), (-5, 8)), P('c', (-10, 8), (-5, 8), (-1, 15), (-5, 17)),
        R(-3, 14, 1, 18, 's'), L(-2, 12, 3, 9, 'c'), L(2, 9, 6, 6, 't'),
        P('t', (4, 7), (15, 7), (14, 4), (6, 4)), R(6, 7, 14, 15, 'c'), R(6, 9, 14, 10, 'a'), R(6, 12, 14, 13, 'a'),
        E(12, 3, 3, 3, 'k'), R(-6, 11, -4, 13, 'T')]),
    dict(key='lionknight', role='hero', name='Dame Isolde', today='lionknight', s=1.4, prims=warhorse('b', 'b', bard=False) + [
        P('d', (-1, 24), (2, 23), (-9, 14), (-15, 13), (-12, 17)),
        R(-2, 17, 3, 25, 'a')] + emp_head(1, 25) + [P('b', (0, 30), (2, 30), (-3, 34), (-4, 32)),
        R(5, 12, 6, 40, 'k'), R(6, 32, 13, 39, 'b'), R(8, 34, 11, 37, 'T')]),
]

U['coin'] = [
    dict(key='worker', role='worker', name='Pikeneers (3)', today='worker', prims=sum([
        co_man(x, 17, dy=dy, bent=1) + [R(x - 6, 7 + dy, x - 3, 13 + dy, 't'), R(x + 3, 4 + dy, x + 4, 30 + dy, 't'), R(x + 3, 30 + dy, x + 4, 32 + dy, 's')]
        for x, dy in ((-6, 2), (6, 2), (0, 0))], [])),
    dict(key='melee', role='melee', name='Triflemen (5)', today='melee', prims=sum([
        co_man(x, h, c, dy=dy, gun=True) for x, h, c, dy in
        ((-8, 19, 'o', 5), (3, 20, 'm', 4), (-13, 19, 'd', 0), (-3, 20, 'o', 1), (8, 19, 'o', 0))], []) +
        [E(17, 15, 3, 2.5, 'p'), E(19, 17, 2, 2, 'p')]),
    dict(key='ranged', role='ranged', name='Arbalest Team (3)', today='ranged', prims=
        co_man(-10, 16) + [R(-7, 8, -6, 20, 't'), R(-9, 18, -4, 19, 't')] + co_man(-3, 15, 'm', bent=1) + [
        R(-2, 0, 4, 3, 'd'), R(1, 3, 5, 7, 'o'), R(2, 7, 6, 10, 'h'), R(0, 10, 8, 11, 'k'), R(2, 11, 6, 12, 'k'),
        R(6, 1, 7, 9, 't'), R(4, 1, 9, 2, 't'),
        P('d', (8, 0), (15, 0), (15, 22), (11.5, 25), (8, 22)), E(11.5, 12, 2, 2, 'z'), R(8, 18, 15, 20, 'T')]),
    dict(key='ribald', role='ranged', name='Ribald Gun Team (3)', today='ribald', prims=
        co_man(-13, 14, bent=1) + co_man(-7, 13, 'm', bent=1) + [
        R(-3, 5, 9, 9, 't'), E(3, 4, 4, 4, 'k'), L(5, 10, 15, 16, 's'), L(5, 10, 16, 13, 's'), L(5, 10, 16, 10, 's'),
        L(5, 10, 15, 7, 's'), R(-1, 6, 1, 8, 'T')]),
    dict(key='cavalry', role='cavalry', name='Outriders (pair)', today='cavalry', prims=pony(-7, 3) + pony(4, 0)),
    dict(key='siege', role='siege', name='Powder Cart', today='siege', prims=co_man(-17, 18, bent=1) + [
        P('t', (-14, 0), (-11, 0), (2, 6), (2, 9)), R(-6, 5, 4, 9, 't'),
        P('s', (-4, 8), (14, 10), (14, 13), (-4, 12)), R(13, 9, 16, 14, 's'), E(0, 5, 5, 5, 't'), E(0, 5, 2, 2, 'k'), R(-3, 6, -1, 8, 'T')]),
    dict(key='caster', role='caster', name='Tallyman', today='caster', prims=[
        P('k', (-6, 0), (6, 0), (5, 16), (-5, 16)), R(-5, 14, 5, 17, 'k'), R(-2, 17, 2, 20, 'h'),
        R(-4, 20, 5, 21, 'k'), R(-2, 21, 3, 23, 'k'), R(4, 15, 6, 26, 'k'), R(3, 26, 8, 31, 'w'),
        R(-8, 8, -4, 13, 'w'), R(-1, 9, 1, 11, 'T')]),
    dict(key='air', role='air', name='Hired Drake', today='air', prims=[
        E(0, 22, 10, 4, 'q'), P('q', (8, 23), (16, 28), (19, 27), (17, 25), (10, 20)), P('q', (-9, 22), (-21, 18), (-20, 17), (-9, 20)),
        P('q', (-4, 25), (4, 25), (-2, 38), (-11, 34)), R(-3, 17, 0, 19, 'q'), R(-1, 25, 3, 27, 't'),
        R(0, 26, 3, 31, 'o'), R(-1, 31, 5, 32, 'k'), R(0, 32, 3, 33, 'k'), L(2, 28, 8, 32, 't'), R(1, 25, 3, 26, 'T')]),
    dict(key='sapper', role='sapper', name='Petardier (2)', today='sapper', prims=
        co_man(-5, 19, bent=2) + [L(-1, 12, 1, 17, 't'), R(1, 17, 2, 18, 'g')] + co_man(4, 19, 'm', bent=2) + [
        P('z', (6, 5), (15, 5), (13, 13), (8, 13)), E(10.5, 13, 2.5, 2.5, 'z'), R(10, 15, 11, 17, 'z')]),
    dict(key='scout', role='scout', name='Spyglass Balloon', today='scout', prims=[
        E(0, 31, 8, 10, 'm'), E(0, 31, 5, 10, 'w'), E(0, 31, 2, 10, 'm'), L(-5, 23, -2, 15, 'k'), L(5, 23, 2, 15, 'k'),
        R(-3, 11, 3, 15, 't'), R(-1, 15, 2, 17, 'h'), L(1, 16, 6, 18, 's'), R(-3, 12, 3, 13, 'T')]),
    dict(key='captain:today', role='hero', name='Captain Nell, today', today='captain', todayOnly=True, prims=[]),
    dict(key='captain', role='hero', name='Nell on a mule', today='captain', s=1.4, tag='PROPOSAL (concept): needs the user', prims=[
        R(-7, 0, -5, 8, 'u'), R(-4, 0, -2, 7, 'u'), R(3, 0, 5, 7, 'u'), R(6, 0, 8, 8, 'u'), E(0, 10, 8, 4, 'u'),
        P('u', (5, 11), (8, 11), (11, 16), (9, 17)), P('u', (9, 17), (14, 13), (14, 11), (10, 13)),
        R(10, 16, 11, 23, 'u'), R(12, 16, 13, 22, 'u'), L(-8, 11, -9, 4, 'u'), E(-9, 3, 1, 1.5, 'u'),
        E(-4, 8, 4, 4, 't'), E(3, 8, 3, 3.5, 't'), R(-9, 12, -2, 15, 'm'), E(-7, 16, 2, 2, 'z'), E(-4, 16, 2, 1.5, 'z'),
        R(-2, 13, 4, 24, 'm'), R(4, 18, 7, 20, 'm'), R(0, 24, 3, 27, 'h'), R(-4, 27, 8, 28, 'k'), R(0, 28, 4, 30, 'k'),
        P('w', (0, 29), (2, 30), (-4, 33), (-5, 32)),
        R(-6, 13, -5, 28, 't'), E(-5.5, 29.5, 2.5, 2.5, 'z'), R(-5, 25, -2, 27, 'T')]),
    dict(key='lairbreaker', role='special', name='Lairbreaker', today='lairbreaker', prims=[
        R(-4, 0, -1, 12, 'd'), R(1, 0, 4, 12, 'd'), P('n', (-5, 12), (4, 12), (6, 22), (-3, 23)),
        R(2, 21, 7, 25, 's'), P('w', (2, 25), (-1, 30), (1, 25)), P('w', (6, 25), (9, 29), (7, 25)),
        L(0, 11, 11, 19, 't', 2), P('s', (9, 22), (12, 23), (15, 19), (14, 14), (11, 16)), R(-2, 16, 0, 18, 'T')]),
]

U['horn'] = [
    dict(key='worker', role='worker', name='Drudge', today='worker', prims=[
        R(-3, 0, -1, 5, 'o'), R(1, 0, 3, 5, 'o'), P('h', (-4, 5), (3, 5), (6, 11), (2, 13)), R(4, 8, 8, 12, 'o'),
        E(-3, 13, 5, 5, 'p'), L(6, 8, 9, 3, 't'), R(8, 0, 11, 3, 'z'), R(-1, 7, 1, 9, 'T')]),
    dict(key='melee', role='melee', name='Conscript', today='melee', prims=gn_man() + [
        R(-5, 13, 2, 16, 'p'), E(10, 9, 4, 6, 'z'), R(9, 8, 11, 10, 'T')]),
    dict(key='ranged', role='ranged', name='Rocket Shoulder', today='ranged', prims=[
        R(-4, 0, 2, 3, 'o'), R(1, 0, 4, 6, 'o'), P('h', (-4, 3), (4, 4), (5, 12), (-3, 12))] + gn_head(3, 10) + [
        R(-9, 12, 12, 15, 'z'), R(-11, 12, -8, 15, 'g'), R(-1, 6, 1, 8, 'T')]),
    dict(key='cavalry', role='cavalry', name='Tusk Rider', today='cavalry', prims=boar() + [
        R(-3, 13, 2, 21, 'o')] + gn_head(-3, 20) + [R(2, 15, 3, 30, 't'), P('z', (3, 30), (7, 32), (7, 26), (3, 27)), R(-4, 11, 0, 13, 'T')]),
    dict(key='siege', role='siege', name='Hogtillery', today='siege', tag='tows: body change', prims=
        shift(boar(0), 6, 0, 1.25) + [
        E(-13, 4, 4, 4, 't'), P('z', (-11, 6), (-25, 17), (-27, 15), (-14, 3)), R(-13, 5, -9, 9, 'g'),
        L(-9, 7, 0, 8, 'h'), R(5, 9, 8, 11, 'T')]),
    dict(key='caster', role='caster', name='Blackened Hand', today='caster', prims=[
        P('o', (-4, 0), (4, 0), (3, 19), (-3, 19)), R(-1, 19, 2, 23, 'h'),
        P('w', (-1, 22), (-3, 25), (0, 23)), P('w', (2, 22), (4, 25), (1, 23)), R(3, 15, 5, 25, 'o'), R(3, 25, 6, 28, 'k'),
        R(-6, 0, -5, 28, 't'), P('g', (-5.5, 27), (-4, 29), (-5.5, 31), (-7, 29)), R(-2, 12, 1, 13, 'T')]),
    dict(key='air', role='air', name='Porca (war-sow)', today='air', prims=[
        E(0, 22, 11, 6, 'h'), P('h', (9, 25), (15, 23), (15, 19), (9, 18)), P('h', (8, 27), (9, 30), (11, 27)),
        R(-8, 14, -6, 18, 'h'), R(5, 14, 7, 18, 'h'), P('o', (-4, 26), (3, 27), (-2, 38), (-12, 35)),
        R(-2, 27, 2, 32, 'o')] + gn_head(-1, 32) + [R(-8, 12, 6, 15, 'z'), R(-11, 12, -8, 15, 'g'), R(-3, 27, 1, 28, 'T')]),
    dict(key='sapper', role='sapper', name='Sabotusk', today='sapper', prims=[
        P('o', (-10, 0), (-8, 0), (-2, 6), (-4, 7)), P('o', (6, 0), (8, 0), (3, 7), (1, 6)),
        P('h', (-5, 6), (3, 6), (10, 10), (6, 13), (-5, 11))] + gn_head(9, 7) + [
        R(-6, 11, 0, 15, 'z'), L(-3, 15, -6, 19, 'o'), R(-7, 18, -5, 20, 'g'), R(0, 8, 2, 10, 'T')]),
    dict(key='scout', role='scout', name='Recon Bladder', today='scout', prims=[
        E(-6, 29, 6, 5, 'h'), E(3, 30, 8, 6, 'h'), E(-1, 25, 5, 3, 'h'), R(-1, 20, 1, 22, 'o'),
        L(-5, 25, -2, 16, 'o'), L(5, 25, 2, 16, 'o'), R(-3, 12, 3, 16, 't'), P('w', (-1, 16), (-2, 19), (0, 16)), R(-3, 14, 3, 15, 'T')]),
    dict(key='oldtusk', role='hero', name='Prophet Ruk (her drum)', today='oldtusk', prims=[
        P('o', (-8, 0), (7, 0), (6, 20), (-6, 21)), P('p', (-8, 18), (7, 18), (5, 23), (-6, 23)), R(2, 21, 7, 26, 'p'),
        P('w', (1, 25), (-2, 30), (2, 26)), P('w', (6, 25), (9, 30), (7, 26)),
        R(9, 0, 10, 34, 't'), P('g', (9.5, 33), (12, 36), (9.5, 39), (7, 36)), R(6, 16, 9, 18, 'o'),
        E(-9, 11, 4, 5, 'z'), O(-9, 11, 4, 5, 'h'), R(-2, 12, 0, 14, 'T')]),
    dict(key='tusker', role='ultimate', name='Mammoth Tusker', today=None, prims=[
        R(-13, 0, -8, 12, 'h'), R(-5, 0, -1, 10, 'h'), R(5, 0, 9, 10, 'h'), R(11, 0, 15, 12, 'h'),
        E(0, 20, 16, 11, 'h'), E(15, 22, 6, 7, 'h'), P('h', (18, 18), (22, 8), (20, 6), (16, 16)),
        P('w', (17, 16), (26, 14), (27, 17), (18, 18)), P('w', (16, 14), (24, 9), (24, 12), (17, 16)),
        R(-9, 30, 5, 38, 'z'), R(-11, 38, 7, 40, 'o'), R(-3, 33, 1, 36, 'T')]),
]

U['wild'] = [
    dict(key='worker', role='worker', name='Whisp', today='worker', prims=[
        P('a', (0, 10), (-9, 7), (0, 6)), E(2, 8, 3, 3, 's'), E(-7, 4, 1, 1, 's'), R(1, 7, 3, 9, 'T')]),
    dict(key='melee', role='melee', name='Druid of the Clause', today='melee', prims=[
        R(-3, 0, -1, 10, 'b'), R(1, 0, 3, 10, 'b'), P('r', (-6, 8), (5, 9), (6, 20), (-6, 21)), R(-6, 18, 6, 21, 'r'),
        R(-2, 21, 3, 25, 'r'), E(-2, 25, 1, 1, 'r'), E(3, 25, 1, 1, 'r'), P('r', (3, 21), (6, 22), (3, 24)),
        R(-6, 19, -3, 21, 'm'), R(5, 13, 10, 15, 'r'), L(10, 13, 13, 11, 'a'), L(10, 14, 13, 14, 'a'), L(10, 15, 13, 17, 'a'),
        R(-1, 14, 1, 16, 'T')]),
    dict(key='bear', role='melee', name='Bear of the Clause', today=None, prims=[
        R(-8, 0, -5, 6, 'r'), R(-3, 0, 0, 5, 'r'), R(3, 0, 6, 5, 'r'), R(7, 0, 10, 6, 'r'), E(0, 8, 10, 5, 'r'),
        E(-2, 11, 6, 4, 'r'), E(11, 8, 4, 3, 'r'), E(10, 11, 1, 1, 'r'), R(14, 6, 17, 9, 'r'),
        P('m', (-8, 11), (-6, 16), (-4, 13), (-1, 16), (1, 13), (3, 15), (5, 11)), R(-1, 9, 1, 11, 'T')]),
    dict(key='ranged', role='ranged', name='Sentinel', today='ranged', tag='leaf hood: antlers are the Warden\'s', prims=[
        P('b', (-5, 0), (-3, 0), (-1, 12), (-3, 12)), P('b', (2, 0), (4, 0), (1, 12), (-1, 12)),
        P('a', (-3, 12), (1, 12), (4, 21), (0, 22)), P('a', (-3, 20), (-7, 10), (-4, 12)), R(2, 20, 5, 23, 'a'),
        P('m', (2, 23), (4, 23), (-2, 27)), R(4, 17, 10, 18, 'b'),
        P('b', (9, 27), (13, 21), (13, 13), (9, 7), (11, 13), (11, 21)), L(9, 27, 4, 17, 's'), L(4, 17, 9, 7, 's'),
        R(0, 15, 2, 17, 'T')]),
    dict(key='cavalry', role='cavalry', name='Hauntress', today='cavalry', prims=cat() + [
        P('b', (-5, 12), (4, 13), (8, 16), (-2, 16)), R(6, 15, 9, 18, 'a'), L(0, 13, 12, 28, 'b'),
        P('s', (12, 28), (14, 32), (11, 29)), P('s', (12, 28), (16, 28), (13, 26)), P('s', (12, 28), (9, 31), (11, 27)),
        R(-3, 12, 0, 13, 'T')]),
    dict(key='siege', role='siege', name='Mountain Gaunt', today='siege', prims=[
        R(-7, 0, -2, 14, 'b'), R(2, 0, 7, 14, 'b'), P('b', (-9, 13), (9, 13), (11, 25), (6, 28), (-6, 28), (-10, 25)),
        E(-7, 27, 3, 2, 'm'), E(8, 26, 3, 2, 'm'), R(0, 27, 6, 35, 'b'), R(4, 32, 7, 33, 'k'), R(-14, 11, -10, 26, 'b'),
        R(9, 16, 13, 26, 'b'), P('r', (9, 17), (23, 4), (26, 7), (14, 20)), R(-2, 18, 1, 20, 'T')]),
    dict(key='caster', role='caster', name='Druid of the Talion', today='caster', prims=[
        P('f', (-5, 0), (5, 0), (3, 20), (-3, 20)),
        P('f', (-3, 20), (3, 20), (11, 13), (10, 10), (8, 12), (6, 10), (3, 15), (-3, 15), (-6, 10), (-8, 12), (-10, 10), (-11, 13)),
        R(-2, 20, 2, 24, 'f'), P('f', (2, 24), (5, 22), (2, 21)), R(-11, 9, -10, 32, 'b'), E(-10.5, 32, 1.5, 1.5, 's'),
        R(-1, 16, 1, 18, 'T')]),
    dict(key='air', role='air', name='Hippogriff', today='air', prims=[
        E(0, 20, 8, 4, 'a'), R(-7, 14, -5, 18, 'a'), R(5, 14, 7, 18, 'a'), E(9, 24, 3, 3, 'w'),
        P('b', (11, 24), (14, 22), (11, 23)), P('w', (-3, 23), (4, 23), (0, 36), (-10, 33)), P('a', (-8, 20), (-14, 16), (-12, 22)),
        R(-1, 22, 1, 24, 'T')]),
    dict(key='scout', role='scout', name='Night Owl', today='scout', prims=[
        P('f', (-12, 20), (0, 23), (12, 20), (10, 18), (0, 20), (-10, 18)), E(0, 21, 3, 4, 'f'), E(0, 25, 3, 3, 'f'),
        R(-2, 25, -1, 26, 's'), R(1, 25, 2, 26, 's'), R(-1, 18, 1, 19, 'T')]),
    dict(key='warden', role='hero', name='Green Warden', today='warden', prims=[
        P('b', (-6, 0), (6, 0), (4, 26), (-4, 26)), P('m', (-6, 22), (5, 22), (4, 28), (-5, 28)), R(-2, 27, 2, 31, 'a'),
        L(-1, 31, -6, 38, 'a'), L(-4, 35, -8, 35, 'a'), L(-5, 37, -3, 41, 'a'),
        L(1, 31, 6, 38, 'a'), L(4, 35, 8, 35, 'a'), L(5, 37, 3, 41, 'a'), E(-7, 38, 1, 1, 'm'), E(7, 38, 1, 1, 'm'),
        R(8, 0, 9, 36, 'b'), R(9, 35, 12, 36, 'b'), R(10, 30, 13, 34, 'g'), R(-1, 18, 1, 20, 'T')]),
    dict(key='priestess', role='special', name='Priestess of the Gloam', today='priestess', s=1.4, prims=cat('w', None) + [
        E(-4, 26, 6, 6, 's'), E(-1, 27, 5, 5, 'X'), R(-2, 12, 2, 22, 'a'), R(0, 22, 3, 26, 'a'), R(2, 18, 7, 19, 'a'),
        P('b', (7, 25), (9, 21), (9, 15), (7, 12), (8, 15), (8, 21)), L(7, 25, 4, 18, 's'), L(4, 18, 7, 12, 's'),
        R(-3, 12, 0, 13, 'T')]),
    dict(key='ancient', role='walker', name='Uprooted ancient', today=None, prims=[
        P('b', (-11, 0), (-8, 0), (-3, 8), (-6, 8)), P('b', (11, 0), (8, 0), (3, 8), (6, 8)), P('b', (-2, 0), (1, 0), (1, 8), (-1, 8)),
        R(-6, 8, 6, 26, 'b'), R(-2, 8, 2, 14, 'k'), E(0, 32, 13, 8, 'm'), R(-1, 18, 1, 20, 'T')]),
]

U['well'] = [
    dict(key='worker', role='worker', name='Ingeneer', today='worker', prims=[
        R(-3, 0, -1, 7, 'h'), R(0, 0, 2, 7, 'h'), P('h', (-3, 7), (2, 7), (5, 13), (1, 15), (-3, 12)),
        R(3, 12, 7, 16, 'k'), R(6, 13, 8, 15, 'g'), R(3, 16, 7, 17, 'h'), R(5, 4, 11, 9, 'l'), R(-1, 9, 1, 11, 'T')]),
    dict(key='melee', role='melee', name='Mech Mason', today='melee', prims=block(23, 11) + [
        L(3, 17, 9, 26, 'z', 2), R(7, 24, 13, 30, 'z')]),
    dict(key='ranged', role='ranged', name='Lobber', today='ranged', prims=[
        R(-7, 0, -4, 5, 'z'), R(4, 0, 7, 5, 'z'), R(-8, 5, 8, 14, 'l'), R(-2, 10, 7, 12, 'g'),
        P('z', (-6, 13), (-1, 13), (4, 20), (0, 22)), R(-7, 7, -4, 9, 'T')]),
    dict(key='cavalry', role='cavalry', name='Mangoose', today='cavalry', prims=[
        P('v', (-4, 0), (-2, 0), (-6, 8), (-3, 15), (-5, 15), (-8, 8)), P('v', (3, 0), (5, 0), (1, 8), (4, 15), (2, 15), (-1, 8)),
        R(-6, 15, 6, 21, 'l'), R(1, 17, 5, 19, 'g'), R(-6, 21, 13, 23, 'z'), L(11, 18, 11, 26, 'z'), E(-5, 24, 2, 2, 'z'),
        R(-5, 16, -2, 18, 'T')]),
    dict(key='siege', role='siege', name='Parcival', today='siege', prims=[
        P('z', (-9, 0), (-5, 0), (-3, 12), (-6, 12)), P('z', (5, 0), (9, 0), (6, 12), (3, 12)), R(-7, 12, 7, 35, 'l'),
        R(-4, 29, 5, 31, 'g'), R(0, 18, 26, 23, 'v'), R(25, 19, 27, 22, 'g'), R(-6, 14, -3, 16, 'T')]),
    dict(key='caster', role='caster', name='Parishield', today='caster', prims=[
        P('l', (-6, 0), (6, 0), (5, 10), (-5, 10)), R(-5, 10, 5, 25, 'l'), R(-3, 20, 4, 22, 'g'),
        O(0, 22, 10, 10, 'z', 2), E(0, 32, 2, 2, 'g'), R(5, 22, 7, 29, 'z'), R(-4, 12, -1, 14, 'T')]),
    dict(key='golem', role='special', name='Fat Golem', today=None, prims=[
        R(-11, 0, -5, 8, 'z'), R(5, 0, 11, 8, 'z'), R(-14, 8, 14, 30, 'l'), E(0, 18, 7, 7, 'v'), R(-2, 24, 2, 27, 'k'),
        R(-17, 10, -14, 24, 'l'), R(14, 10, 17, 24, 'l'), R(-4, 27, 5, 29, 'g'), R(-12, 10, -9, 12, 'T')]),
    dict(key='air', role='air', name='Torcher', today='air', prims=[
        P('l', (-12, 28), (0, 36), (12, 28), (0, 22)), L(-12, 28, 12, 28, 'z'), L(0, 22, 0, 36, 'z'),
        L(0, 22, 0, 18, 'k'), R(-2, 14, 3, 18, 'g'), R(-1, 30, 2, 32, 'T')]),
    dict(key='scout', role='scout', name='Humming Kite', today='scout', prims=[
        E(0, 22, 4, 4, 'z'), E(1, 22, 2.5, 2.5, 'g'), P('l', (-3, 24), (-9, 27), (-8, 23)), P('l', (-3, 20), (-9, 17), (-8, 21)),
        L(-3, 22, -7, 22, 'z'), R(-1, 17, 1, 18, 'T')]),
    dict(key='sapper', role='sapper', name='Fire Beadle', today='sapper', prims=[
        L(-5, 2, -7, 0, 'z'), L(0, 2, 0, 0, 'z'), L(5, 2, 7, 0, 'z'), E(0, 5, 7, 4, 'z'), R(-4, 7, 4, 11, 'v'),
        R(-4, 8, 4, 9, 'g'), R(6, 3, 9, 6, 'k'), R(-1, 3, 1, 5, 'T')]),
    dict(key='councillor', role='hero', name='Ashlar', today='councillor', s=1.4, prims=[
        R(-5, 0, -2, 7, 'z'), R(2, 0, 5, 7, 'z'), R(-6, 7, 6, 20, 'l'), R(-6, 20, -4, 23, 'l'), R(4, 20, 6, 23, 'l'),
        R(-2, 19, 2, 24, 'h'), E(0, 26, 2, 2, 'h'), R(6, 13, 26, 15, 'z'), P('c', (26, 12), (29, 14), (26, 16)),
        E(-1, 14, 2.5, 2.5, 'c'), R(-5, 9, -2, 11, 'T')]),
    dict(key='colossus', role='ultimate', name='Galvanic Colossus', today=None, prims=[
        R(-10, 0, -4, 16, 'v'), R(4, 0, 10, 16, 'v'), R(-11, 16, 11, 40, 'v'), R(-6, 34, 6, 36, 'g'),
        R(-15, 18, -11, 34, 'v'), P('z', (-17, 18), (-13, 18), (-15, 12)), R(11, 18, 15, 34, 'v'),
        P('z', (13, 20), (21, 16), (19, 20)), P('z', (13, 18), (21, 22), (17, 19)), E(0, 42, 4, 2, 'z'), E(0, 45, 3, 2, 'z'),
        R(-9, 18, -6, 20, 'T')]),
]

U['rime'] = [
    dict(key='worker', role='worker', name='Drain', today='worker', s=1.3, prims=[E(-1, 8, 5, 4, 'k'), 
        L(-5, 4, -7, 0, 'k'), L(-2, 4, -3, 0, 'k'), L(2, 4, 3, 0, 'k'), L(5, 4, 7, 0, 'k'), E(0, 6, 6, 3.5, 'k'),
        P('i', (-5, 9), (-3, 14), (1, 14), (3, 9)), R(5, 4, 8, 7, 'k'), P('i', (7, 7), (9, 17), (12, 18), (10, 16), (8, 7)),
        P('i', (5, 7), (5, 16), (8, 17), (6, 15), (6, 7)), R(8, 4, 9, 5, 'v'), R(-2, 5, 0, 6, 'T')]),
    dict(key='melee', role='melee', name='Rimelings (pair)', today='melee', prims=sum([shift([
        E(0, 3, 5, 2, 'k'), L(-4, 2, -5, 0, 'k'), L(-1, 2, -1, 0, 'k'), L(2, 2, 3, 0, 'k'), P('k', (-3, 4), (-1, 6), (1, 4)),
        P('d', (4, 4), (10, 5), (5, 3)), P('d', (4, 2), (10, 1), (5, 1)), R(4, 2, 6, 3, 'v'), R(-1, 3, 1, 4, 'T')], x, dy)
        for x, dy in ((-7, 2), (5, 0))], [])),
    dict(key='ranged', role='ranged', name='Hydrolisk', today='ranged', prims=[
        E(0, 3, 7, 3, 'k'), P('k', (-2, 3), (3, 3), (4, 12), (1, 16), (-1, 12)),
        L(1, 15, -6, 20, 'b'), L(1, 15, 8, 20, 'b'), L(1, 16, -4, 23, 'b'), L(1, 16, 6, 23, 'b'),
        P('T', (-4, 20), (-3, 22), (5, 22), (6, 20), (1, 16)), R(0, 17, 4, 21, 'k'), R(3, 17, 6, 19, 'v')]),
    dict(key='cavalry', role='cavalry', name='Lurcher', today='cavalry', prims=[
        P('k', (-14, 2), (12, 2), (15, 5), (12, 8), (-12, 7), (-16, 4))] +
        [L(x, 2, x - 1, 0, 'k') for x in (-11, -6, -1, 4, 9)] +
        [P('i', (x, 7), (x + 1, 12), (x + 2, 7)) for x in (-11, -7, -3, 1, 5, 9)] + [R(13, 4, 16, 6, 'v'), R(-2, 4, 0, 6, 'T')]),
    dict(key='siege', role='siege', name='Cold Maw', today='siege', prims=[
        E(-9, 7, 10, 6, 'k'), P('k', (0, 9), (19, 20), (21, 17), (5, 11)), P('k', (0, 2), (20, 1), (19, 4), (2, 6)),
        P('v', (2, 5), (17, 15), (18, 4), (4, 4)), P('b', (7, 12), (9, 10), (11, 14), (13, 12), (15, 16), (17, 14), (19, 17)),
        L(-14, 2, -16, 0, 'k'), L(-8, 2, -8, 0, 'k'), L(-2, 2, -1, 0, 'k'),
        P('k', (-14, 11), (-13, 16), (-11, 12)), P('k', (-9, 12), (-7, 17), (-6, 12)), R(-11, 8, -8, 10, 'T')]),
    dict(key='caster', role='caster', name='Defroster', today='caster', prims=robe_hood('k', edge='b') + [O(0, 29, 4, 2, 'i')]),
    dict(key='wearer', role='special', name='Glacialisk', today='wearer', prims=[
        R(-10, 0, -5, 10, 'k'), R(-1, 0, 4, 9, 'k'), P('k', (-12, 9), (8, 9), (13, 20), (8, 30), (-2, 36), (-10, 32), (-13, 20)),
        P('i', (-9, 31), (-2, 36), (6, 31), (2, 28), (-6, 28)), P('k', (10, 15), (17, 15), (18, 22), (11, 23)), R(15, 15, 18, 17, 'v'),
        P('i', (16, 16), (24, 21), (23, 18), (16, 15)), P('i', (15, 15), (22, 10), (20, 9), (14, 14)),
        P('k', (6, 24), (11, 22), (12, 2), (8, 2)), R(7, 0, 13, 2, 'k'), P('i', (-11, 28), (-15, 33), (-9, 31)), R(-5, 14, -2, 16, 'T')]),
    dict(key='air', role='air', name='Mutelisk', today='air', prims=[
        P('k', (-18, 18), (-6, 22), (6, 24), (12, 22), (6, 20), (-6, 19)), E(12, 23, 3, 2, 'k'), R(14, 22, 16, 23, 'v'),
        P('k', (-3, 22), (5, 23), (1, 33), (-7, 30)), P('T', (-1, 24), (3, 24), (0, 29), (-4, 28))]),
    dict(key='sapper', role='sapper', name='Brineling', today='sapper', prims=[
        E(0, 4, 4, 4, 'k'), E(1, 3, 2.5, 2, 'v'), P('k', (-1, 7), (0, 10), (1, 7)), R(-3, 5, -1, 6, 'T')]),
    dict(key='scout', role='scout', name='Overlorn', today='scout', prims=[
        E(0, 24, 10, 7, 'k'), L(-6, 17, -7, 10, 'k'), L(-2, 17, -2, 9, 'k'), L(2, 17, 3, 10, 'k'), L(6, 17, 7, 11, 'k'),
        E(0, 18, 2, 1, 'v'), R(-2, 26, 2, 28, 'T')]),
    dict(key='hild', role='hero', name='Hild', today='hild', s=1.4, prims=robe_hood() + [
        P('b', (-5, 3), (-12, 1), (-11, 4), (-4, 8)),
        P('i', (-3, 25), (-2, 30), (-1, 25)), P('i', (-1, 26), (1, 33), (2, 26)), P('i', (2, 25), (4, 30), (4, 25))]),
    dict(key='hand', role='ultimate', name="The Overmaw's Hand", today='hand', prims=[
        P('b', (-12, 16), (10, 16), (12, 24), (2, 30), (-10, 27)), P('b', (-10, 26), (-3, 29), (-6, 35), (-13, 32)),
        P('b', (-12, 17), (-8, 17), (-14, 9), (-12, 0), (-15, 0), (-18, 9)), P('b', (-5, 17), (-1, 17), (-5, 9), (-3, 0), (-6, 0), (-9, 9)),
        P('b', (1, 17), (5, 17), (5, 9), (6, 0), (3, 0), (1, 9)), P('b', (6, 17), (10, 17), (14, 9), (14, 0), (11, 0), (10, 9)),
        P('b', (10, 21), (12, 24), (22, 18), (21, 14)),
        R(-15, 0, -12, 1, 'v'), R(-6, 0, -3, 1, 'v'), R(3, 0, 6, 1, 'v'), R(11, 0, 14, 1, 'v')]),
]

# The crowd test: who fights in row 3 (ten of the people's own, two of a contrasting people in red).
CROWD = {
    'crown': ['melee', 'melee', 'melee', 'ranged', 'longbow', 'worker', 'caster', 'cavalry', 'sapper', 'lionknight'],
    'coin': ['melee', 'melee', 'ranged', 'worker', 'caster', 'cavalry', 'sapper', 'ribald', 'lairbreaker', 'captain'],
    'horn': ['melee', 'melee', 'melee', 'ranged', 'ranged', 'worker', 'caster', 'cavalry', 'sapper', 'oldtusk'],
    'wild': ['melee', 'bear', 'ranged', 'ranged', 'worker', 'caster', 'cavalry', 'melee', 'priestess', 'warden'],
    'well': ['melee', 'melee', 'ranged', 'ranged', 'worker', 'caster', 'cavalry', 'sapper', 'siege', 'councillor'],
    'rime': ['melee', 'melee', 'ranged', 'ranged', 'worker', 'caster', 'cavalry', 'sapper', 'wearer', 'hild'],
}
CROWD_FOE = {'crown': ['melee', 'ranged'], 'coin': ['melee', 'cavalry'], 'horn': ['melee', 'ranged'],
             'wild': ['melee', 'ranged'], 'rime': ['ranged', 'melee'], 'well': ['melee', 'ranged']}

# ---------------------------------------------------------------- rendering


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def unit(f, key):
    for u in U[f]:
        if u['key'] == key:
            return u
    raise KeyError(f + ' ' + key)


TODAY = {}


def today_img(f, key, black=True):
    t = TODAY.get(f, {}).get(key)
    if not t:
        return None
    if black:
        rows = t['se']
        im = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch == '#':
                    im.putpixel((x, y), (0, 0, 0, 255))
    else:
        im = Image.open(io.BytesIO(base64.b64decode(t['png'].split(',', 1)[1]))).convert('RGBA')
    return im, im.width // 2, im.height - 1


def render(f, key, mode='col', team='blue', extra=1.0):
    """A unit at 1x on the art grid: (image, foot x, ground row) — `mode` 'sil' fills it black."""
    u = unit(f, key)
    if u.get('todayOnly'):
        return today_img(f, u['today'], black=(mode == 'sil'))
    s = u.get('s', 1.0) * extra
    pal = dict(PAL[f], T=TEAM[team])
    size, ox, oy = 240, 120, 180
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def col(c):
        if c == 'X':
            return (0, 0, 0, 0)
        return (0, 0, 0, 255) if mode == 'sil' else hexc(pal[c])

    X = lambda x: ox + round(x * s)
    Y = lambda y: oy - round(y * s)
    for p in u['prims']:
        k = p[0]
        if k == 'r':
            x0, x1 = round(p[1] * s), max(round(p[3] * s), round(p[1] * s) + 1)
            y0, y1 = round(p[2] * s), max(round(p[4] * s), round(p[2] * s) + 1)
            d.rectangle([ox + x0, oy - y1 + 1, ox + x1 - 1, oy - y0], fill=col(p[5]))
        elif k in 'eo':
            cx, cy, rx, ry = p[1], p[2], p[3], p[4]
            box = [X(cx - rx), Y(cy + ry) + 1, X(cx + rx) - 1, Y(cy - ry)]
            if k == 'e':
                d.ellipse(box, fill=col(p[5]))
            else:
                d.ellipse(box, outline=col(p[5]), width=max(1, round(p[6] * s)))
        elif k == 'p':
            d.polygon([(X(x), Y(y)) for x, y in p[2]], fill=col(p[1]))
        elif k == 'l':
            d.line([X(p[1]), Y(p[2]), X(p[3]), Y(p[4])], fill=col(p[5]), width=max(1, round(p[6] * s)))
    bb = im.getbbox()
    return im.crop(bb), ox - bb[0], oy - bb[1]


def font(n, bold=False):
    path = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else '')
    try:
        return ImageFont.truetype(path, n)
    except OSError:
        return ImageFont.load_default()


def zoom(im, z):
    return im.resize((im.width * z, im.height * z), Image.NEAREST) if z != 1 else im


def strip(items, z, mode, ground=GROUND, labels=True, lab_font=None, gap=6):
    """A row of units standing on one ground line, each labelled under it. items: (f, key[, flags]) or None (a spacer);
    flags 't' draws today's sprite of that unit, 'p' names the people in the label."""
    lab_font = lab_font or font(10 if z == 1 else 12)
    cells = []
    for it in items:
        if it is None:
            cells.append(None)
            continue
        f, key = it[:2]
        t = 't' in (it[2] if len(it) > 2 else '')
        today = unit(f, key).get('today')
        r = (today_img(f, today, mode == 'sil') if today else None) if t else render(f, key, mode)
        if r is None:
            cells.append(('none', f, key, it))
            continue
        cells.append((r, f, key, it))
    asc = max([c[0][2] for c in cells if c and c[0] != 'none'] + [10]) * z
    lines = 3 if labels else 0
    lh = lab_font.size + 2
    cws = []
    for c in cells:
        if c is None:
            cws.append(18)
            continue
        w = (c[0][0].width * z if c[0] != 'none' else 20) + gap * 2
        if labels:
            w = max(w, max(lab_font.getlength(t) for t in label(c)) + 8)
        cws.append(int(w))
    W = sum(cws)
    H = asc + 8 + lines * lh + 6
    out = Image.new('RGBA', (W, H), PAPER)
    d = ImageDraw.Draw(out)
    d.rectangle([0, 0, W, asc + 4], fill=ground)
    x = 0
    for c, cw in zip(cells, cws):
        if c is None:
            d.rectangle([x + 7, 0, x + 10, H], fill=PAPER)
            x += cw
            continue
        if c[0] == 'none':
            d.text((x + cw // 2, asc // 2), '—', font=lab_font, fill=DIM, anchor='mm')
        else:
            im, fx, gy = c[0]
            zi = zoom(im, z)
            px = x + cw // 2 - fx * z
            py = asc + 3 - gy * z - (z - 1)
            out.alpha_composite(zi, (int(max(0, min(px, x + cw - zi.width))), int(py)))
        if labels:
            for i, t in enumerate(label(c)):
                fill = (240, 120, 100, 255) if 'PROPOSAL' in t else (INK if i == 0 else DIM)
                d.text((x + cw // 2, asc + 8 + i * lh), t, font=lab_font, fill=fill, anchor='mt')
        x += cw
    return out


def label(c):
    f, key, it = c[1], c[2], c[3]
    u, flags = unit(f, key), (it[2] if len(it) > 2 else '')
    if 't' in flags:
        return [f'{key} (today)', u['role'], f"sprite {u['today']}" if u.get('today') else 'not drawn today']
    first = f'{f} {key}' if 'p' in flags else key
    return [first + ' · ' + u['role'], u['name'], u.get('tag', '')]


def crowd(f, z=1):
    """Ten of the people's own facing right, two red of a contrasting people facing left, overlapping as in a fight."""
    W, H, G = 150, 74, 66
    sc = Image.new('RGBA', (W, H), FIELD)
    own = CROWD[f]
    dys = [7, 1, 4, 10, 0, 6, 2, 9, 3, 12]
    xs = [14, 24, 33, 44, 54, 64, 74, 86, 98, 30]
    placed = [(f, k, xs[i], dys[i], False, 'blue') for i, k in enumerate(own)]
    foe = FOE[f]
    placed += [(foe, k, 104 + 13 * i, [2, 6][i], True, 'red') for i, k in enumerate(CROWD_FOE[f])]
    for fp, k, x, dy, flip, team in sorted(placed, key=lambda p: -p[3]):
        im, fx, gy = render(fp, k, 'col', team)
        if flip:
            im, fx = ImageOps.mirror(im), im.width - 1 - fx
        sc.alpha_composite(im, (max(0, x - fx), G - dy - gy))
    return zoom(sc, z)


def text_block(lines, W, fnt):
    lh = fnt.size + 4
    im = Image.new('RGBA', (W, lh * len(lines) + 8), PAPER)
    d = ImageDraw.Draw(im)
    for i, (t, c) in enumerate(lines):
        d.text((10, 4 + i * lh), t, font=fnt, fill=c)
    return im


def stack(parts, pad=8):
    W = max(p.width for p in parts) + pad * 2
    H = sum(p.height for p in parts) + pad * (len(parts) + 1)
    out = Image.new('RGBA', (W, H), PAPER)
    y = pad
    for p in parts:
        out.alpha_composite(p, (pad, y))
        y += p.height + pad
    return out


def beside(parts, pad=16):
    W = sum(p.width for p in parts) + pad * (len(parts) - 1)
    H = max(p.height for p in parts)
    out = Image.new('RGBA', (W, H), PAPER)
    x = 0
    for p in parts:
        out.alpha_composite(p, (x, 0))
        x += p.width + pad
    return out


def captioned(cap, im, fnt):
    c = Image.new('RGBA', (150, im.height), PAPER)
    d = ImageDraw.Draw(c)
    y = 4
    for line in cap.split('\n'):
        d.text((4, y), line, font=fnt, fill=INK if y == 4 else DIM)
        y += fnt.size + 3
    return beside([c, im], 4)


def people_sheet(f):
    keys = [(f, u['key']) for u in U[f]]
    small, big, head = font(12), font(15), font(20, True)
    parts = [text_block([(f'{NAMES[f]} ({f}): concept shapes, round 13. Not game art; rough masses to approve a concept.', INK),
                         (f'Identity: {IDENT[f]}.', DIM),
                         (f'Sized by docs/factions/DISTINCTNESS.md; 1.0 = today\'s line, {LINE} art px (2.875 tiles). Team colour is the small blue patch.', DIM)],
                        1800, big)]
    foe = NAMES[FOE[f]]
    for z in (1, 3):
        rows = [
            (f'{z}x  1 silhouette', strip(keys, z, 'sil')),
            (f'{z}x  2 flat colour', strip(keys, z, 'col')),
            (f'{z}x  3 crowd\nvs {FOE[f]} (red)', crowd(f, z)),
            (f'{z}x  4 today,\nfilled black', strip([(f, u['key'], 't') for u in U[f] if not u.get('todayOnly')], z, 'sil')),
        ]
        parts.append(text_block([(f'At {z}x', INK)], 400, head))
        parts += [captioned(c, r, small) for c, r in rows]
    parts.append(text_block([(f'At 4x (play size): the crowd, ten of {NAMES[f]} against two of {foe} in red', INK)], 1200, head))
    parts.append(crowd(f, 4))
    return stack(parts)


ACROSS = [
    ('Empire vs Company: one tall man, vertical, white and steel, against a knot of short men, diagonal, patched ochre',
     [('crown', k) for k in ('worker', 'melee', 'ranged', 'caster', 'sapper', 'cavalry')] + [None] +
     [('coin', k) for k in ('worker', 'melee', 'ranged', 'caster', 'sapper', 'cavalry')]),
    ('Empire Crossbowman vs Company Arbalest Team: one man levelled, no board, against three behind a pavise',
     [('crown', 'ranged:xbow'), None, ('coin', 'ranged')]),
    ('Empire Powder Sapper vs Company Petardier: a keg on a barrow against two men carrying the bell',
     [('crown', 'sapper'), None, ('coin', 'sapper')]),
    ('Empire Scout Cavalry vs Company Outriders: a barded warhorse, lance upright, against two shaggy ponies, bows drawn',
     [('crown', 'cavalry'), None, ('coin', 'cavalry')]),
    ('Empire Longbowman vs Elms Sentinel: a straight stave and a brimmed hat against a crescent bow and a leaf hood, leaning',
     [('crown', 'longbow'), None, ('wild', 'ranged')]),
    ('Night Elms vs Rimeswarm: light, tall and leaning against dark, low and wide',
     [('wild', k) for k in ('worker', 'melee', 'bear', 'ranged', 'caster', 'cavalry', 'siege', 'warden')] + [None] +
     [('rime', k) for k in ('worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege', 'wearer', 'hild')]),
    ('Mounted heroes beside their cavalry: Isolde 1.4x on a white charger, caped; Nell on a mule (PROPOSAL); the Priestess upright on a white cat',
     [('crown', 'lionknight'), ('crown', 'cavalry'), None, ('coin', 'captain:today'), ('coin', 'captain'), ('coin', 'cavalry'), None,
      ('wild', 'priestess'), ('wild', 'cavalry')]),
    ('The role rules across all six: caster (tallest, staff above the head, lit top, robes down), melee (shield or blade forward), worker (smaller, bent, a load)',
     sum([[(f, 'caster'), (f, 'melee'), (f, 'worker'), None] for f in ('crown', 'coin', 'horn', 'wild', 'well', 'rime')], [])[:-1]),
]


def across_sheet():
    small, big, head = font(12), font(15), font(17, True)
    parts = [text_block([('Across peoples: the clashing pairs from DISTINCTNESS.md, as silhouettes and in flat colour, at 3x and 1x.', INK),
                         ('Concept shapes, not game art. Labels are for us; the shapes must work without them.', DIM)], 1800, big)]
    for cap, items in ACROSS:
        items = [None if it is None else (it[0], it[1], 'p') for it in items]
        parts.append(text_block([(cap, INK)], 1800, head))
        parts += [strip(items, 3, 'sil'), strip(items, 3, 'col')]
        parts += [strip(items, 1, 'sil', lab_font=font(9)), strip(items, 1, 'col', lab_font=font(9))]
    return stack(parts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--today', help="today's sprites (tools/audit/concept-today.mjs)")
    ap.add_argument('--only', default='crown,coin,horn,wild,well,rime,across')
    a = ap.parse_args()
    if a.today:
        TODAY.update(json.load(open(a.today)))
    os.makedirs(a.out, exist_ok=True)
    for f in a.only.split(','):
        im = across_sheet() if f == 'across' else people_sheet(f)
        im.convert('RGB').save(os.path.join(a.out, f + '.png'), optimize=True)
        print(f, im.size)


if __name__ == '__main__':
    main()
