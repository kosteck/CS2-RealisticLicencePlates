"""Orthographic front and rear views of a vehicle mesh, plain grey or with its base colour texture."""
import numpy as np
from PIL import Image

GROUND = 10  # px below the wheels


def render(meshes, front, ppm=230):
    """meshes: (points, triangles) for grey, or (points, triangles, texture coordinates, texture h x w x 3 with values 0-1)."""
    W, H = int(2.3 * ppm), int(2.0 * ppm)
    depth, image = np.full((H, W), -1e9), np.full((H, W, 3), (120, 150, 180), float)
    s = 1 if front else -1
    for P, I, *textured in meshes:
        uv, texture = textured or (None, None)
        X, Y, Z = W / 2 - s * P[:, 0] * ppm, H - GROUND - P[:, 1] * ppm, s * P[:, 2]
        for a, b, c in I:
            x, y = X[[a, b, c]], Y[[a, b, c]]
            area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
            if abs(area) < .05:
                continue
            x0, x1 = max(0, int(x.min())), min(W - 1, int(x.max()) + 1)
            y0, y1 = max(0, int(y.min())), min(H - 1, int(y.max()) + 1)
            if x0 > x1 or y0 > y1:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            w1 = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / area
            w2 = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / area
            w0 = 1 - w1 - w2
            z = w0 * Z[a] + w1 * Z[b] + w2 * Z[c]
            box = np.s_[y0:y1 + 1, x0:x1 + 1]
            visible = (w0 >= -.001) & (w1 >= -.001) & (w2 >= -.001) & (z > depth[box])
            if not visible.any():
                continue
            n = np.cross(P[b] - P[a], P[c] - P[a])
            colour = 200
            if texture is not None:
                u, v = (w0[visible, None] * uv[a] + w1[visible, None] * uv[b] + w2[visible, None] * uv[c]).T
                h, w = texture.shape[:2]
                colour = 255 * texture[np.floor(v * h).astype(int) % h, np.floor(u * w).astype(int) % w]
            image[box][visible] = colour * (.45 + .55 * abs(n[2]) / (np.linalg.norm(n) + 1e-9))
            depth[box][visible] = z[visible]
    return Image.fromarray(image.clip(0, 255).astype("uint8"))
