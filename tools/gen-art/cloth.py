# cloth.py: team cloth shaded as hung cloth, for the generated art (spec.py, neutral/sites4x.py).


def cloth(im, rule):
    """Team cloth shaded as hung cloth. PixelLab painted the Council's and the Gnash's banners and hides, and the
    village's flag, one flat magenta, which keys to the lightest step: a salmon slab beside shaded stone (r31, item 2).

    First the take's specks inside a field join it: its pale pink and white highlights, too grey to key, and its
    half-clear holes. Then each field (4-connected, `min` texels or more) is lit on its left third and shadowed on its right, with
    two folds down a wide one (a valley a step down, its ridge a step up) fanning out toward the hem, its top lit and
    its right edge and hem dark. The creases the take drew itself (its darker steps) stay darker."""
    px = im.load()
    w, h = im.size
    paint = {(x, y) for y in range(h) for x in range(w) if px[x, y][3] and px[x, y][:2] == (255, 0) and px[x, y][2] >= 240}
    for _ in range(3):
        add = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                pink = a and r >= 200 and b >= 200 and g < min(r, b)
                if (x, y) in paint or (a and not pink and 0.299 * r + 0.587 * g + 0.114 * b < 110):
                    continue
                ks = [n for n in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if n in paint]
                white = a and 0.299 * r + 0.587 * g + 0.114 * b > 215
                if len(ks) >= 3 or (pink and ks) or (white and len(ks) >= 2):
                    add.append(((x, y), (255, 0, 245, 255) if pink else px[ks[0]]))
        for q, c in add:
            px[q] = c
            paint.add(q)
    seen = set()
    for s in sorted(paint, key=lambda t: (t[1], t[0])):
        if s in seen:
            continue
        comp, st = [], [s]
        seen.add(s)
        while st:
            x, y = st.pop()
            comp.append((x, y))
            for n in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if n in paint and n not in seen:
                    seen.add(n)
                    st.append(n)
        if len(comp) < rule.get('min', 12):
            continue
        F = set(comp)
        y0, y1 = min(y for _, y in comp), max(y for _, y in comp)
        rows = {}
        for x, y in comp:
            l, r = rows.get(y, (x, x))
            rows[y] = (min(l, x), max(r, x))
        for x, y in comp:
            l, r = rows[y]
            span, v = max(1, r - l), (y - y0) / max(1, y1 - y0)
            u = (x - l) / span
            step = 5 if u < 0.3 else 4 if u < 0.7 else 3
            if span >= 9:
                for f in (0.36, 0.68):
                    c = l + round((f + (f - 0.5) * 0.3 * v) * span)
                    if x == c or (span >= 16 and x == c + 1):
                        step -= 1
                    elif x == c - 1 - (span >= 16):
                        step += 1
            if (x, y - 1) not in F:
                step += 1
            if (x + 1, y) not in F or (x, y + 1) not in F:
                step = 2
            take = px[x, y][2] - 240
            if take < 5:
                step = min(step, take)
            px[x, y] = (255, 0, 240 + max(1, min(5, step)), 255)
    return im
