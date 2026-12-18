# Original flat illustrations (yarn balls) used as neutral placeholders instead of third-party character images.
import cairocffi as cairo, math, random, sys, os
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def hexc(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
PAL = [('#9a4430','#c7765f'),('#6f7d5c','#9aa883'),('#c99a3e','#e2bf73'),('#8a5a6b','#b88596'),('#4f6d7a','#7f9aa5'),('#b5653f','#d99a76'),('#7a6a58','#a8977f')]
def ball(ctx, cx, cy, r, col, hi, seed):
    rnd = random.Random(seed)
    ctx.save(); ctx.arc(cx, cy, r, 0, 2*math.pi); ctx.set_source_rgb(*hexc(col)); ctx.fill_preserve(); ctx.clip()
    ctx.set_line_width(r*0.035); ctx.set_source_rgba(*hexc(hi), 0.9)
    for k in range(3):
        ang = rnd.uniform(0, math.pi)
        for i in range(-9, 10):
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang + k*1.05)
            ctx.move_to(-r*1.2, i*r*0.11); ctx.curve_to(-r*0.4, i*r*0.11 - r*0.25, r*0.4, i*r*0.11 + r*0.25, r*1.2, i*r*0.11)
            ctx.stroke(); ctx.restore()
    ctx.restore()
    ctx.set_source_rgba(0,0,0,0.12); ctx.set_line_width(r*0.02); ctx.arc(cx, cy, r, 0, 2*math.pi); ctx.stroke()
def tail(ctx, x0, y0, x1, y1, col, w):
    ctx.set_source_rgb(*hexc(col)); ctx.set_line_width(w); ctx.move_to(x0, y0)
    ctx.curve_to(x0+(x1-x0)*0.3, y0+80, x0+(x1-x0)*0.7, y1-80, x1, y1); ctx.stroke()
def needles(ctx, cx, cy, r):
    ctx.set_source_rgb(*hexc('#5b4636')); ctx.set_line_width(r*0.05); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for a in (-0.5, -0.2):
        ctx.move_to(cx - r*1.1*math.cos(a), cy - r*1.1*math.sin(a) - r*0.6); ctx.line_to(cx + r*1.1*math.cos(a), cy + r*1.1*math.sin(a) - r*0.6); ctx.stroke()
def save(surface, name):
    p = os.path.join(OUT, name + '.png'); surface.write_to_png(p); return p
# hero 1200x900
s = cairo.ImageSurface(cairo.FORMAT_RGB24, 1200, 900); c = cairo.Context(s)
c.set_source_rgb(*hexc('#efe6da')); c.paint()
c.set_source_rgb(*hexc('#e4d6c4')); c.rectangle(0, 640, 1200, 260); c.fill()
tail(c, 380, 620, 1000, 760, '#9a4430', 6)
ball(c, 380, 560, 190, *PAL[0], 1); ball(c, 720, 600, 140, *PAL[1], 2); ball(c, 930, 640, 100, *PAL[2], 3); ball(c, 200, 700, 80, *PAL[3], 4)
needles(c, 720, 600, 140)
save(s, 'hero')
for i, (col, hi) in enumerate(PAL, 1):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, 800, 800); c = cairo.Context(s)
    c.set_source_rgb(*hexc('#f3ece2')); c.paint()
    c.set_source_rgb(*hexc('#e8dccb')); c.rectangle(0, 560, 800, 240); c.fill()
    tail(c, 400, 600, 760, 700, col, 5)
    ball(c, 400, 420, 220, col, hi, i*7)
    if i % 2: ball(c, 640, 600, 90, *PAL[(i+2) % len(PAL)], i*13)
    save(s, f'product-{i}')
