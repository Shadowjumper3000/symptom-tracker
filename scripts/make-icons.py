"""Regenerates public/icons/*.png (green square, white pulse line). Pure stdlib: python3 scripts/make-icons.py"""
import struct, zlib, math

def png(size, path):
    pts = [(0.2, 0.52), (0.37, 0.52), (0.45, 0.30), (0.55, 0.72), (0.63, 0.52), (0.8, 0.52)]  # inside the maskable safe zone
    segs = list(zip(pts, pts[1:]))
    half = 0.04
    def dist(px, py, a, b):
        ax, ay = a; bx, by = b
        t = max(0, min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
        return math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            d = min(dist((x + .5) / size, (y + .5) / size, a, b) for a, b in segs)
            cov = max(0.0, min(1.0, (half - d) * size + .5))  # antialiased edge
            bg, fg = (31, 90, 61), (255, 255, 255)
            rows += bytes(round(bg[i] + (fg[i] - bg[i]) * cov) for i in range(3))
    def chunk(t, d): c = struct.pack(">I", len(d)) + t + d; return c + struct.pack(">I", zlib.crc32(t + d))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b""))

for s, n in ((192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png"), (32, "favicon-32.png")):
    png(s, f"public/icons/{n}")

pts = [(0.2, 0.52), (0.37, 0.52), (0.45, 0.30), (0.55, 0.72), (0.63, 0.52), (0.8, 0.52)]
open("public/icons/icon.svg", "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#1f5a3d"/><polyline points="%s" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>\n' % " ".join(f"{x*64:g},{y*64:g}" for x, y in pts))
