#!/usr/bin/env python3
"""
PERPLEX Studio: press any mask (PNG or SVG text/logo) into a photo region as real ink.

Preserves natural paper physics: soft edge, uneven ink take from the plate's high-pass relief,
clumped fibre speckle (stronger near the rim), directional palm pressure falloff, subtle fibre bleed,
multiply blend, and grain matched to the plate.

Usage:
  python ink-press.py --in <photo.png> --mask <mask.png|svg> --out <out.png>
                      [--cx <px> --cy <px> | --x <px> --y <px>]
                      [--height <px> | --width <px>] [--rotate <deg>]
                      [--color <#221913|r,g,b>] [--strength 0.93]
                      [--bleed 0.18] [--softness 0.7] [--pressure-bias 0.22]
                      [--grain <std>] [--seed 7] [--invert] [--alpha]

Exit codes: 0 success / --help, 2 usage or missing file error, 1 runtime error.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import numpy as np
from PIL import Image, ImageFilter, ImageOps


class UsageError(Exception):
    pass


def parse_color(value):
    """Parse '#rrggbb', '#rgb', or 'r,g,b' (0..255) into a float32 RGB array in 0..1."""
    if isinstance(value, (list, tuple, np.ndarray)) and len(value) == 3:
        arr = np.array(value, dtype=np.float32)
        return arr / 255.0 if arr.max() > 1.0 else arr
    s = str(value).strip()
    if s.startswith("#"):
        h = s[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        if len(h) != 6:
            raise UsageError(f"invalid hex colour: {value!r}")
        try:
            rgb = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
        except ValueError:
            raise UsageError(f"invalid hex colour: {value!r}")
        return np.array(rgb, dtype=np.float32) / 255.0
    parts = [p.strip() for p in s.split(",")]
    if len(parts) == 3:
        try:
            rgb = [float(p) for p in parts]
        except ValueError:
            raise UsageError(f"invalid RGB colour: {value!r}")
        arr = np.array(rgb, dtype=np.float32)
        return np.clip(arr / 255.0 if arr.max() > 1.0 else arr, 0.0, 1.0)
    raise UsageError(f"invalid colour {value!r}: use #rrggbb or r,g,b")


def _blur2d(a, radius):
    if radius <= 0:
        return a.astype(np.float32, copy=False)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32)


def _rasterize_svg(svg_path, width=None, height=None):
    """Rasterize an SVG into a black-on-white PNG using text-mask.mjs (or cairosvg if present)."""
    try:
        import cairosvg  # type: ignore
        tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
        tmp.close()
        kw = {}
        if height:
            kw["output_height"] = int(round(height * 2))
        elif width:
            kw["output_width"] = int(round(width * 2))
        else:
            kw["output_height"] = 512
        cairosvg.svg2png(url=svg_path, write_to=tmp.name, background_color="white", **kw)
        return tmp.name
    except ImportError:
        pass

    node = shutil.which("node")
    here = os.path.dirname(os.path.realpath(__file__))
    text_mask = os.path.join(here, "text-mask.mjs")
    if not node or not os.path.exists(text_mask):
        raise UsageError(
            "SVG masks require either Node + text-mask.mjs (bundled in scripts/) or the Python cairosvg package."
        )
    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    tmp.close()
    cmd = [node, text_mask, "--in", svg_path, "--out", tmp.name, "--scale", "2"]
    if width:
        cmd += ["--width", str(int(round(width)))]
    if height:
        cmd += ["--height", str(int(round(height)))]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(tmp.name) or os.path.getsize(tmp.name) == 0:
        try:
            os.unlink(tmp.name)
        except OSError:
            pass
        detail = (r.stderr or r.stdout or "").strip()[:300]
        raise RuntimeError(f"failed to rasterize SVG mask {svg_path}: {detail}")
    return tmp.name


def load_mask(mask_path, width=None, height=None, softness=0.7, rotate=0.0, use_alpha=None, invert=False):
    """
    Load a PNG or SVG mask into a float32 array in 0..1 where 1 = ink.
    Black-on-white PNGs are inverted automatically; transparent RGBA PNGs use their alpha channel.
    """
    if not os.path.isfile(mask_path):
        raise UsageError(f"mask file not found: {mask_path}")

    tmp_png = None
    src_path = mask_path
    if mask_path.lower().endswith(".svg"):
        tmp_png = _rasterize_svg(mask_path, width=width, height=height)
        src_path = tmp_png

    try:
        im = Image.open(src_path)
        if use_alpha is None:
            has_alpha = im.mode in ("RGBA", "LA") or ("transparency" in im.info)
            if has_alpha:
                alpha_ch = im.convert("RGBA").getchannel("A")
                ext = alpha_ch.getextrema()
                use_alpha = ext[0] < 250 and ext[1] > 5
            else:
                use_alpha = False

        if use_alpha:
            m = im.convert("RGBA").getchannel("A")
        else:
            m = ImageOps.invert(im.convert("L"))

        if invert:
            m = ImageOps.invert(m)

        # Resize keeping aspect ratio when only one dimension is given
        mw, mh = m.size
        if mw <= 0 or mh <= 0:
            raise UsageError(f"mask has zero size: {mask_path}")
        if width and height:
            tw, th = max(1, int(round(width))), max(1, int(round(height)))
        elif height:
            th = max(1, int(round(height)))
            tw = max(1, int(round(mw * th / mh)))
        elif width:
            tw = max(1, int(round(width)))
            th = max(1, int(round(mh * tw / mw)))
        else:
            tw, th = mw, mh

        if (tw, th) != (mw, mh):
            m = m.resize((tw, th), Image.LANCZOS)

        if rotate:
            m = m.rotate(float(rotate), Image.BICUBIC, expand=True, fillcolor=0)

        if softness and softness > 0:
            m = m.filter(ImageFilter.GaussianBlur(float(softness)))

        return np.asarray(m, dtype=np.float32) / 255.0
    finally:
        if tmp_png and os.path.exists(tmp_png):
            try:
                os.unlink(tmp_png)
            except OSError:
                pass


def estimate_plate_grain(plate_arr, box=None):
    """Estimate natural film/sensor grain std from the plate's high-frequency residual."""
    if box is not None:
        x0, y0, x1, y1 = box
        H, W = plate_arr.shape[:2]
        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(W, x1), min(H, y1)
        patch = plate_arr[y0:y1, x0:x1] if (x1 > x0 + 8 and y1 > y0 + 8) else plate_arr
    else:
        patch = plate_arr
    L = patch.mean(axis=2) if patch.ndim == 3 else patch
    smooth = _blur2d(L, 1.5)
    resid = L - smooth
    # MAD-based robust std so edges don't inflate grain estimate
    mad = float(np.median(np.abs(resid - np.median(resid))))
    sigma = mad * 1.4826
    return float(np.clip(sigma, 1.2, 5.0))


def press_ink(
    plate,
    mask_arr,
    x=None,
    y=None,
    cx=None,
    cy=None,
    color="#221913",
    strength=0.93,
    bleed=0.18,
    pressure_bias=0.22,
    grain=None,
    seed=7,
):
    """
    Press mask_arr (float32 0..1, 1=ink) into float32 RGB plate (0..255) as real ink.
    Modifies and returns a copy of plate (float32 0..255).
    """
    out = plate.astype(np.float32, copy=True)
    H0, W0 = out.shape[:2]
    mh, mw = mask_arr.shape[:2]
    if mh == 0 or mw == 0:
        return out

    if x is not None and y is not None:
        x0, y0 = int(round(x)), int(round(y))
    else:
        cx_val = (W0 / 2.0) if cx is None else float(cx)
        cy_val = (H0 / 2.0) if cy is None else float(cy)
        x0 = int(round(cx_val - mw / 2.0))
        y0 = int(round(cy_val - mh / 2.0))

    # Overlap region with the plate
    px0, py0 = max(0, x0), max(0, y0)
    px1, py1 = min(W0, x0 + mw), min(H0, y0 + mh)
    if px1 <= px0 or py1 <= py0:
        return out

    mx0, my0 = px0 - x0, py0 - y0
    mx1, my1 = mx0 + (px1 - px0), my0 + (py1 - py0)
    mk = np.clip(mask_arr[my0:my1, mx0:mx1].astype(np.float32), 0.0, 1.0)
    h, w = mk.shape

    rng = np.random.default_rng(int(seed))
    ink_rgb = parse_color(color)

    # 1. Paper relief under the mark: ink takes less on raised creases (bright high-pass), more in dips
    reg = out[py0:py1, px0:px1]
    L = reg.mean(axis=2)
    Lb = _blur2d(L, 6.0)
    hp = L - Lb
    relief = np.clip(1.0 - hp / 18.0, 0.55, 1.15)

    # 2. Fibres and speckle: slightly clumped noise, with more misses near the rim
    n_hi = rng.normal(0.0, 1.0, (h * 2, w * 2)).astype(np.float32)
    n_img = Image.fromarray(np.clip(n_hi * 40.0 + 128.0, 0, 255).astype(np.uint8))
    n = np.asarray(n_img.resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(0.6)), dtype=np.float32) / 255.0
    edge = _blur2d(mk * 255.0, 3.0) / 255.0
    edge = 1.0 - np.abs(edge - 0.5) * 2.0  # 1 at the rim, 0 deep inside/outside
    speck = np.clip((n - 0.30 - 0.18 * edge) * 4.0, 0.0, 1.0)

    # 3. Uneven stamp pressure: stronger on one side + faint lighter patch
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    w_safe = max(1.0, float(w))
    h_safe = max(1.0, float(h))
    pressure = (
        0.98
        - float(pressure_bias) * (xx / w_safe)
        - 0.08 * np.exp(-(((xx - 0.75 * w_safe) ** 2) + ((yy - 0.30 * h_safe) ** 2)) / (2.0 * (0.20 * w_safe) ** 2))
    )

    alpha = mk * relief * (0.55 + 0.45 * speck) * pressure * float(strength)

    # 4. Subtle bleed into paper fibres
    if bleed and bleed > 0:
        bl = _blur2d(mk * 255.0, 1.8) / 255.0
        alpha = np.maximum(alpha, bl * float(bleed))
    alpha = np.clip(alpha, 0.0, 1.0)

    # 5. Multiply ink onto paper, then add plate-matched grain inside the inked area
    blended = reg * (1.0 - alpha[..., None] * (1.0 - ink_rgb))
    grain_std = estimate_plate_grain(out, (px0, py0, px1, py1)) if grain is None else float(grain)
    if grain_std > 0:
        g = rng.normal(0.0, grain_std, blended.shape).astype(np.float32) * (alpha[..., None] > 0.02)
        blended = blended + g

    out[py0:py1, px0:px1] = np.clip(blended, 0.0, 255.0)
    return out


def build_parser():
    p = argparse.ArgumentParser(
        prog="ink-press",
        description="Press any PNG or SVG mask into a photo region as real ink (relief, speckle, pressure, bleed, multiply, plate-matched grain).",
    )
    p.add_argument("--in", "--image", dest="input_image", required=True, help="Input photo/plate image (PNG/JPG/WebP)")
    p.add_argument("--mask", required=True, help="Mask image (black-on-white PNG, alpha PNG, or SVG)")
    p.add_argument("--out", required=True, help="Output image path")
    p.add_argument("--x", type=float, default=None, help="Top-left X coordinate in pixels")
    p.add_argument("--y", type=float, default=None, help="Top-left Y coordinate in pixels")
    p.add_argument("--cx", type=float, default=None, help="Centre X coordinate in pixels (default: image centre)")
    p.add_argument("--cy", type=float, default=None, help="Centre Y coordinate in pixels (default: image centre)")
    p.add_argument("--height", type=float, default=None, help="Target mask height in pixels (preserves aspect if --width omitted)")
    p.add_argument("--width", type=float, default=None, help="Target mask width in pixels (preserves aspect if --height omitted)")
    p.add_argument("--rotate", type=float, default=0.0, help="Counter-clockwise rotation in degrees (default: 0)")
    p.add_argument("--color", "--colour", dest="color", default="#221913", help="Ink colour as #rrggbb or r,g,b (default: #221913)")
    p.add_argument("--strength", type=float, default=0.93, help="Ink opacity strength 0..1 (default: 0.93)")
    p.add_argument("--bleed", type=float, default=0.18, help="Fibre bleed amount 0..1 (default: 0.18)")
    p.add_argument("--softness", type=float, default=0.7, help="Edge Gaussian softness in px (default: 0.7)")
    p.add_argument("--pressure-bias", type=float, default=0.22, help="Directional pressure falloff (default: 0.22)")
    p.add_argument("--grain", type=float, default=None, help="Grain std (default: auto-matched to plate)")
    p.add_argument("--seed", type=int, default=7, help="Random seed for speckle and grain (default: 7)")
    p.add_argument("--invert", action="store_true", help="Invert mask polarity")
    p.add_argument("--alpha", action="store_true", help="Force reading mask from PNG alpha channel")
    return p


def main(argv=None):
    parser = build_parser()
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 2

    try:
        if not os.path.isfile(args.input_image):
            raise UsageError(f"input image not found: {args.input_image}")
        if (args.x is None) != (args.y is None):
            raise UsageError("pass both --x and --y together (or use --cx and --cy)")
        if args.x is not None and (args.cx is not None or args.cy is not None):
            raise UsageError("use either --x/--y or --cx/--cy, not both")
        if args.height is not None and args.height <= 0:
            raise UsageError("--height must be positive")
        if args.width is not None and args.width <= 0:
            raise UsageError("--width must be positive")

        plate_im = Image.open(args.input_image).convert("RGB")
        plate = np.asarray(plate_im, dtype=np.float32)
        mk = load_mask(
            args.mask,
            width=args.width,
            height=args.height,
            softness=args.softness,
            rotate=args.rotate,
            use_alpha=True if args.alpha else None,
            invert=args.invert,
        )
        out = press_ink(
            plate,
            mk,
            x=args.x,
            y=args.y,
            cx=args.cx,
            cy=args.cy,
            color=args.color,
            strength=args.strength,
            bleed=args.bleed,
            pressure_bias=args.pressure_bias,
            grain=args.grain,
            seed=args.seed,
        )
        out_abs = os.path.abspath(args.out)
        os.makedirs(os.path.dirname(out_abs), exist_ok=True)
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(out_abs)
        print(f"PASS: pressed {os.path.basename(args.mask)} ({mk.shape[1]}x{mk.shape[0]}) into {out_abs}")
        return 0
    except UsageError as exc:
        print(f"[err] {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"[fail] {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
