"""Pure-Python (stdlib-only) anti-aliased PNG icon generator for the möbius PWA.

Generates `icon-180.png`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`
with a crisp Möbius infinity (∞) ribbon motif without requiring Pillow.
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from typing import Tuple


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _encode_png(width: int, height: int, rgb_rows: list[bytes]) -> bytes:
    raw = b"".join(b"\x00" + row for row in rgb_rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", zlib.compress(raw, 9))
        + _png_chunk(b"IEND", b"")
    )


def _lemniscate_points(samples: int = 220) -> list[Tuple[float, float, float]]:
    """Precompute points (x, y, t) along Bernoulli's lemniscate (Möbius loop projection)."""
    pts: list[Tuple[float, float, float]] = []
    for i in range(samples):
        t = (2.0 * math.pi * i) / samples
        s = math.sin(t)
        c = math.cos(t)
        denom = 1.0 + s * s
        x = c / denom
        y = (s * c) / denom
        pts.append((x, y, t))
    return pts


def render_icon(size: int, maskable: bool = False) -> bytes:
    pts = _lemniscate_points(200)
    scale = size * (0.29 if maskable else 0.35)
    stroke = size * (0.058 if maskable else 0.068)
    aa = 1.35
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0
    corner_r = 0.0 if maskable else size * 0.22

    # Scaled curve points with ribbon color blend factor (blue -> emerald loop twist)
    curve = [
        (cx + px * scale, cy + py * scale, 0.5 + 0.5 * math.sin(t))
        for px, py, t in pts
    ]

    rows: list[bytes] = []
    half = size / 2.0
    band_top = cy - scale * 0.55 - stroke - 3
    band_bot = cy + scale * 0.55 + stroke + 3

    for y in range(size):
        row = bytearray(size * 3)
        gy = y / max(1, size - 1)
        # Subtle deep slate-navy background gradient
        bg_r = int(16 + 10 * (1.0 - gy))
        bg_g = int(21 + 14 * (1.0 - gy))
        bg_b = int(33 + 24 * (1.0 - gy))

        in_y_band = band_top <= y <= band_bot

        for x in range(size):
            r, g, b = bg_r, bg_g, bg_b

            # Rounded square mask for non-maskable icons (light outer canvas edge)
            outside_alpha = 0.0
            if not maskable:
                dx = max(0.0, abs(x - cx) - (half - corner_r))
                dy = max(0.0, abs(y - cy) - (half - corner_r))
                dist_corner = math.hypot(dx, dy) - corner_r
                if dist_corner > 0:
                    outside_alpha = min(1.0, dist_corner / 1.4)

            if outside_alpha < 1.0 and in_y_band:
                best_d2 = 1e12
                best_mix = 0.0
                for px, py, mix in curve:
                    ddx = x - px
                    ddy = y - py
                    d2 = ddx * ddx + ddy * ddy
                    if d2 < best_d2:
                        best_d2 = d2
                        best_mix = mix
                dist = math.sqrt(best_d2)
                if dist < stroke + aa:
                    cov = max(0.0, min(1.0, (stroke + aa - dist) / (2.0 * aa)))
                    # Blend primary electric blue (#2b66ff) with recovery mint (#18c98f) & crisp white highlight
                    rib_r = int(43 * (1 - best_mix) + 24 * best_mix)
                    rib_g = int(102 * (1 - best_mix) + 201 * best_mix)
                    rib_b = int(255 * (1 - best_mix) + 143 * best_mix)
                    # Center-line highlight for 3D Möbius twist feel
                    core = max(0.0, 1.0 - (dist / max(1.0, stroke * 0.55)))
                    rib_r = min(255, int(rib_r + (255 - rib_r) * core * 0.48))
                    rib_g = min(255, int(rib_g + (255 - rib_g) * core * 0.48))
                    rib_b = min(255, int(rib_b + (255 - rib_b) * core * 0.48))

                    r = int(r * (1.0 - cov) + rib_r * cov)
                    g = int(g * (1.0 - cov) + rib_g * cov)
                    b = int(b * (1.0 - cov) + rib_b * cov)

            if outside_alpha > 0.0:
                # Blend outside rounded rect into #f3f5f8 theme background
                r = int(r * (1.0 - outside_alpha) + 243 * outside_alpha)
                g = int(g * (1.0 - outside_alpha) + 245 * outside_alpha)
                b = int(b * (1.0 - outside_alpha) + 248 * outside_alpha)

            idx = x * 3
            row[idx] = r
            row[idx + 1] = g
            row[idx + 2] = b

        rows.append(bytes(row))

    return _encode_png(size, size, rows)


def ensure_icons(static_dir: str, force: bool = False) -> None:
    os.makedirs(static_dir, exist_ok=True)
    targets = [
        ("icon-180.png", 180, False),
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
    ]
    for filename, size, maskable in targets:
        path = os.path.join(static_dir, filename)
        if force or not os.path.isfile(path):
            data = render_icon(size, maskable=maskable)
            with open(path, "wb") as f:
                f.write(data)


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    ensure_icons(os.path.join(here, "static"), force=True)
    print("Generated möbius PWA icons.")
