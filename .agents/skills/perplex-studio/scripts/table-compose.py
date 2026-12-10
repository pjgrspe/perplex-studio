#!/usr/bin/env python3
"""
PERPLEX Studio: build end frames for chained one-take films from a final-frame-first JSON layout.

Object types:
  - "photo-print" (or "photo"): client's real photo, matte lifted blacks, paper border + optional bottom margin
  - "card" (or "tag", "kraft"): card/tag cut from a texture cropBox of the base/texture plate
  - "ink": ink-pressed PNG/SVG mask pressed straight onto the canvas (any object can also carry "inks": [...])

Placement & realism:
  - Centre (cx, cy), rotation, cast + contact shadow following the scene light direction,
    directional light falloff + warmth tint, edge softness and film grain matched to the plate.
  - Final-frame-first: design `objects` as the complete final flat lay; earlier frames in `frames`
    remove objects (`"remove": ["id", ...]`).
  - `--grid-preview <file.png>` draws rule-of-thirds / grid lines, outer & 9:16 safe margins, and
    object bounding boxes + margin warnings so composition is reviewed before any paid generation.

Usage:
  python table-compose.py <layout.json> [--out-dir <dir>] [--only <frame>]
                          [--grid-preview <grid.png>] [--grid-only] [--help]

Exit codes: 0 success / --help, 2 usage or invalid layout, 1 runtime error.
"""
import argparse
import importlib.util
import json
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

# Import sibling ink-press.py without requiring package install
_HERE = os.path.dirname(os.path.realpath(__file__))
_SPEC = importlib.util.spec_from_file_location("perplex_ink_press", os.path.join(_HERE, "ink-press.py"))
_INK = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(_INK)

UsageError = _INK.UsageError
load_mask = _INK.load_mask
press_ink = _INK.press_ink
parse_color = _INK.parse_color
estimate_plate_grain = _INK.estimate_plate_grain


LIGHT_DIR_DEGREES = {
    "right": 0.0,
    "bottom-right": 45.0,
    "bottom": 90.0,
    "bottom-left": 135.0,
    "left": 180.0,
    "top-left": 225.0,
    "top": 270.0,
    "top-right": 315.0,
}


def _arr(im):
    return np.asarray(im, dtype=np.float32)


def _img(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def _blur(a, r):
    if r <= 0:
        return a.astype(np.float32, copy=False)
    return _arr(_img(a).filter(ImageFilter.GaussianBlur(float(r))))


def _resolve(base_dir, rel):
    if not rel:
        return None
    return rel if os.path.isabs(rel) else os.path.normpath(os.path.join(base_dir, rel))


def _light_vector(light_cfg):
    """
    Return unit vector (lx, ly) pointing FROM the light source INTO the scene (i.e. shadow direction),
    plus falloff and warmth.
    Convention: `from` ("left", "top-left", ...) or `angle` (degrees where light comes FROM:
    0=right, 90=bottom, 180=left, 225=top-left, 270=top). Default: light from upper-left (~215 deg),
    so shadows cast down-right (dx > 0, dy > 0), matching Halfmoon's garage-door light.
    """
    cfg = light_cfg or {}
    if "from" in cfg and str(cfg["from"]).lower() in LIGHT_DIR_DEGREES:
        from_deg = LIGHT_DIR_DEGREES[str(cfg["from"]).lower()]
    else:
        from_deg = float(cfg.get("angle", 215.0))
    rad = math.radians(from_deg)
    # Shadow casts opposite to where the light comes from
    sdx = -math.cos(rad)
    sdy = -math.sin(rad)
    # Normalise
    mag = math.hypot(sdx, sdy) or 1.0
    sdx, sdy = sdx / mag, sdy / mag
    return {
        "sdx": sdx,
        "sdy": sdy,
        "falloff": float(cfg.get("falloff", 0.16)),
        "warmth": np.array(cfg.get("warmth", [1.0, 0.95, 0.86]), dtype=np.float32),
        "shadow_dist": float(cfg.get("shadowDistance", 22.0)),
        "shadow_blur": float(cfg.get("shadowBlur", 16.0)),
        "shadow_strength": float(cfg.get("shadowStrength", 0.42)),
        "shadow_opacity": float(cfg.get("shadowOpacity", 0.75)),
        "contact_dist": float(cfg.get("contactDistance", 5.0)),
        "contact_blur": float(cfg.get("contactBlur", 3.0)),
        "contact_strength": float(cfg.get("contactStrength", 0.35)),
    }


def make_paper(w, h, color="#ECE4D4", rng=None):
    rng = rng or np.random.default_rng(11)
    rgb = parse_color(color) * 255.0
    base = np.ones((h, w, 3), np.float32) * rgb
    mott = _blur(rng.normal(0, 1, (h, w)).astype(np.float32) * 60.0 + 128.0, 30.0) - 128.0
    return base + mott[..., None] * 0.25 + rng.normal(0, 2.5, (h, w, 1)).astype(np.float32)


def build_photo_print(spec, base_dir, rng):
    photo_path = _resolve(base_dir, spec.get("photo") or spec.get("src"))
    if not photo_path or not os.path.isfile(photo_path):
        raise UsageError(f"object {spec.get('id', '?')}: photo not found: {photo_path}")
    pw = int(round(spec.get("width", 540)))
    ph = int(round(spec.get("height", 640)))
    border = int(round(spec.get("border", 24)))
    bottom = int(round(spec.get("bottom", border)))
    crop_pos = spec.get("cropPos", [0.5, 0.5])
    if isinstance(crop_pos, (int, float)):
        centering = (0.5, float(crop_pos))
    else:
        centering = (float(crop_pos[0]), float(crop_pos[1]))
    W, H = pw + 2 * border, ph + border + bottom
    surf = make_paper(W, H, spec.get("paperColor", "#ECE4D4"), rng=rng)
    p = Image.open(photo_path).convert("RGB")
    p = ImageOps.fit(p, (pw, ph), Image.LANCZOS, centering=centering)
    # Matte print: slightly lower contrast, lifted blacks
    lift = float(spec.get("matteLift", 14.0))
    contrast = float(spec.get("matteContrast", 0.90))
    surf[border:border + ph, border:border + pw] = _arr(p) * contrast + lift
    return surf, np.ones((H, W), np.float32)


def build_texture_card(spec, base_dir, default_tex, rng):
    w = int(round(spec.get("width", 660)))
    h = int(round(spec.get("height", 230)))
    tex_path = _resolve(base_dir, spec.get("textureSource"))
    if tex_path:
        if not os.path.isfile(tex_path):
            raise UsageError(f"object {spec.get('id', '?')}: textureSource not found: {tex_path}")
        tex = _arr(Image.open(tex_path).convert("RGB"))
    else:
        tex = default_tex
    TH, TW = tex.shape[:2]
    box = spec.get("cropBox")
    if box is not None:
        if len(box) != 4:
            raise UsageError(f"object {spec.get('id', '?')}: cropBox must be [x0, y0, x1, y1]")
        x0, y0, x1, y1 = [int(round(v)) for v in box]
        x0, y0 = max(0, min(TW - 2, x0)), max(0, min(TH - 2, y0))
        x1, y1 = max(x0 + 1, min(TW, x1)), max(y0 + 1, min(TH, y1))
        crop = _img(tex).crop((x0, y0, x1, y1))
    else:
        crop = _img(tex)
    k = crop.resize((w, h), Image.LANCZOS)
    soft = float(spec.get("textureBlur", 1.2))
    if soft > 0:
        k = k.filter(ImageFilter.GaussianBlur(soft))
    gain = float(spec.get("textureGain", 1.03))
    grain = float(spec.get("textureGrain", 2.2))
    arr = _arr(k) * gain + rng.normal(0, grain, (h, w, 1)).astype(np.float32)
    return arr, np.ones((h, w), np.float32)


def apply_object_inks(surf, inks, base_dir, default_seed=1):
    out = surf
    for idx, ink_spec in enumerate(inks or []):
        mpath = _resolve(base_dir, ink_spec.get("mask"))
        if not mpath:
            raise UsageError(f"ink entry #{idx + 1} is missing 'mask'")
        mk = load_mask(
            mpath,
            width=ink_spec.get("width"),
            height=ink_spec.get("height"),
            softness=float(ink_spec.get("softness", 0.7)),
            rotate=float(ink_spec.get("rotation", 0.0)),
            use_alpha=ink_spec.get("alpha"),
            invert=bool(ink_spec.get("invert", False)),
        )
        # Optional crop height/width to match prototype's [:230] slicing if requested
        if ink_spec.get("cropHeight"):
            mk = mk[:int(round(ink_spec["cropHeight"]))]
        if ink_spec.get("cropWidth"):
            mk = mk[:, :int(round(ink_spec["cropWidth"]))]
        out = press_ink(
            out,
            mk,
            x=ink_spec.get("x"),
            y=ink_spec.get("y"),
            cx=ink_spec.get("cx"),
            cy=ink_spec.get("cy"),
            color=ink_spec.get("color", ink_spec.get("colour", "#221913")),
            strength=float(ink_spec.get("strength", 0.92)),
            bleed=float(ink_spec.get("bleed", 0.16)),
            pressure_bias=float(ink_spec.get("pressureBias", 0.16)),
            grain=ink_spec.get("grain", 0.0),  # plate grain is added on place()
            seed=int(ink_spec.get("seed", default_seed + idx)),
        )
    return out


def place_object(scene, obj, alpha, cx, cy, rot, light, plate_softness, plate_grain, rng):
    """Lay an object onto scene: rotate, directional shadow, directional light falloff, softness & plate grain."""
    o_im = _img(obj).rotate(float(rot), Image.BICUBIC, expand=True)
    a_im = _img(alpha * 255.0).rotate(float(rot), Image.BICUBIC, expand=True)
    o, a = _arr(o_im), _arr(a_im) / 255.0
    a = _blur(a * 255.0, 0.5) / 255.0  # paper edge, not a razor vector edge
    h, w = a.shape
    x0, y0 = int(round(cx - w / 2.0)), int(round(cy - h / 2.0))
    SH, SW = scene.shape[:2]

    # Directional cast + tight contact shadows
    def stamp_sh(dx, dy, radius, strength):
        t = np.zeros((SH, SW), np.float32)
        ys, xs = max(0, y0 + dy), max(0, x0 + dx)
        ye, xe = min(SH, y0 + dy + h), min(SW, x0 + dx + w)
        if ye > ys and xe > xs:
            t[ys:ye, xs:xe] = a[ys - (y0 + dy):ye - (y0 + dy), xs - (x0 + dx):xe - (x0 + dx)]
        return _blur(t * 255.0, radius) / 255.0 * strength

    cdx = int(round(light["sdx"] * light["shadow_dist"]))
    cdy = int(round(light["sdy"] * light["shadow_dist"]))
    tdx = int(round(light["sdx"] * light["contact_dist"]))
    tdy = int(round(light["sdy"] * light["contact_dist"]))
    sh = np.maximum(
        stamp_sh(cdx, cdy, light["shadow_blur"], light["shadow_strength"]),
        stamp_sh(tdx, tdy, light["contact_blur"], light["contact_strength"]),
    )
    out = scene * (1.0 - sh[..., None] * light["shadow_opacity"])

    # Directional light falloff across the object along the light-travel axis (brighter toward source)
    yy = (np.arange(h, dtype=np.float32) + y0) / max(1.0, float(SH))
    xx = (np.arange(w, dtype=np.float32) + x0) / max(1.0, float(SW))
    proj = (xx[None, :] - 0.5) * light["sdx"] + (yy[:, None] - 0.5) * light["sdy"]
    # proj in approx [-0.7..0.7]; brighter on source side (-proj), dimmer on shadow side (+proj)
    gain = (1.0 - light["falloff"] * (proj + 0.15))[..., None] * light["warmth"][None, None, :]
    o = o * gain
    if plate_softness > 0:
        o = _blur(o, plate_softness)
    if plate_grain > 0:
        o = o + rng.normal(0, plate_grain, o.shape).astype(np.float32)

    ys, xs = max(0, y0), max(0, x0)
    ye, xe = min(SH, y0 + h), min(SW, x0 + w)
    if ye > ys and xe > xs:
        oa = a[ys - y0:ye - y0, xs - x0:xe - x0][..., None]
        out[ys:ye, xs:xe] = out[ys:ye, xs:xe] * (1.0 - oa) + o[ys - y0:ye - y0, xs - x0:xe - x0] * oa

    # Return rotated bounding box for composition grid preview
    return out, (x0, y0, x0 + w, y0 + h)


def render_frame(base_arr, tex_arr, objects, base_dir, light, plate_softness, plate_grain, seed=11):
    rng = np.random.default_rng(int(seed))
    scene = base_arr.copy()
    boxes = []
    for idx, obj in enumerate(objects):
        kind = str(obj.get("type", "")).lower()
        oid = str(obj.get("id", f"obj-{idx + 1}"))
        if kind == "ink":
            mpath = _resolve(base_dir, obj.get("mask"))
            if not mpath:
                raise UsageError(f"object {oid}: 'ink' requires 'mask'")
            mk = load_mask(
                mpath,
                width=obj.get("width"),
                height=obj.get("height"),
                softness=float(obj.get("softness", 0.7)),
                rotate=float(obj.get("rotation", 0.0)),
                use_alpha=obj.get("alpha"),
                invert=bool(obj.get("invert", False)),
            )
            scene = press_ink(
                scene,
                mk,
                x=obj.get("x"),
                y=obj.get("y"),
                cx=obj.get("cx"),
                cy=obj.get("cy"),
                color=obj.get("color", obj.get("colour", "#221913")),
                strength=float(obj.get("strength", 0.93)),
                bleed=float(obj.get("bleed", 0.18)),
                pressure_bias=float(obj.get("pressureBias", 0.22)),
                grain=obj.get("grain", plate_grain),
                seed=int(obj.get("seed", seed + idx)),
            )
            mh, mw = mk.shape
            if obj.get("x") is not None and obj.get("y") is not None:
                bx0, by0 = int(round(obj["x"])), int(round(obj["y"]))
            else:
                cx_v = float(obj.get("cx", scene.shape[1] / 2))
                cy_v = float(obj.get("cy", scene.shape[0] / 2))
                bx0, by0 = int(round(cx_v - mw / 2)), int(round(cy_v - mh / 2))
            boxes.append((oid, kind, (bx0, by0, bx0 + mw, by0 + mh)))
            continue

        if kind in ("photo-print", "photo"):
            surf, alpha = build_photo_print(obj, base_dir, rng)
        elif kind in ("card", "tag", "kraft"):
            surf, alpha = build_texture_card(obj, base_dir, tex_arr, rng)
        else:
            raise UsageError(f"object {oid}: unknown type {kind!r} (use photo-print, card, or ink)")

        surf = apply_object_inks(surf, obj.get("inks"), base_dir, default_seed=int(obj.get("seed", seed + idx * 10)))
        cx = float(obj.get("cx", scene.shape[1] / 2.0))
        cy = float(obj.get("cy", scene.shape[0] / 2.0))
        rot = float(obj.get("rotation", 0.0))
        scene, bbox = place_object(scene, surf, alpha, cx, cy, rot, light, plate_softness, plate_grain, rng)
        boxes.append((oid, kind, bbox))
    return scene, boxes


def draw_grid_preview(scene_arr, boxes, grid_cfg=None, light=None):
    """Draw composition grid, safe margins, light arrow, and object bounding boxes + overflow warnings."""
    cfg = grid_cfg or {}
    cols = max(1, int(cfg.get("columns", 3)))
    rows = max(1, int(cfg.get("rows", 3)))
    mx = float(cfg.get("marginX", 0.08))
    my = float(cfg.get("marginY", 0.08))
    safe_top = float(cfg.get("safeTop", 0.12))
    safe_bot = float(cfg.get("safeBottom", 0.18))

    base = _img(scene_arr).convert("RGBA")
    W, H = base.size
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    # Outer safe margins (shaded)
    left, right = int(round(W * mx)), int(round(W * (1.0 - mx)))
    top, bottom = int(round(H * my)), int(round(H * (1.0 - my)))
    d.rectangle([left, top, right, bottom], outline=(0, 220, 180, 210), width=2)

    # Social UI safe zone lines (top & bottom chrome for 9:16)
    st_y = int(round(H * safe_top))
    sb_y = int(round(H * (1.0 - safe_bot)))
    d.rectangle([0, 0, W, st_y], fill=(255, 160, 0, 32))
    d.rectangle([0, sb_y, W, H], fill=(255, 160, 0, 38))
    d.line([(0, st_y), (W, st_y)], fill=(255, 175, 0, 220), width=2)
    d.line([(0, sb_y), (W, sb_y)], fill=(255, 175, 0, 220), width=2)
    d.text((left + 6, st_y + 4), f"SAFE TOP ({int(safe_top*100)}%)", fill=(255, 210, 90, 240))
    d.text((left + 6, sb_y - 18), f"SAFE BOTTOM ({int(safe_bot*100)}%)", fill=(255, 210, 90, 240))

    # Grid lines + centre crosshair
    for i in range(1, cols):
        gx = int(round(left + (right - left) * i / cols))
        d.line([(gx, top), (gx, bottom)], fill=(255, 255, 255, 120), width=1)
    for j in range(1, rows):
        gy = int(round(top + (bottom - top) * j / rows))
        d.line([(left, gy), (right, gy)], fill=(255, 255, 255, 120), width=1)
    cx, cy = W // 2, H // 2
    d.line([(cx - 18, cy), (cx + 18, cy)], fill=(0, 220, 180, 220), width=2)
    d.line([(cx, cy - 18), (cx, cy + 18)], fill=(0, 220, 180, 220), width=2)

    # Light direction indicator in top-left corner
    if light:
        lx0, ly0 = 54, 54
        lx1, ly1 = int(round(lx0 + light["sdx"] * 28)), int(round(ly0 + light["sdy"] * 28))
        d.ellipse([lx0 - 6, ly0 - 6, lx0 + 6, ly0 + 6], fill=(255, 240, 120, 230))
        d.line([(lx0, ly0), (lx1, ly1)], fill=(255, 240, 120, 230), width=3)
        d.text((lx0 + 16, ly0 - 8), "LIGHT ->", fill=(255, 240, 120, 240))

    # Object boxes & margin warnings
    warnings = []
    for oid, kind, (x0, y0, x1, y1) in boxes:
        out_of_margin = x0 < left or x1 > right or y0 < top or y1 > bottom
        col = (255, 70, 70, 230) if out_of_margin else (80, 220, 255, 220)
        d.rectangle([x0, y0, x1, y1], outline=col, width=2)
        ocx, ocy = (x0 + x1) // 2, (y0 + y1) // 2
        d.ellipse([ocx - 4, ocy - 4, ocx + 4, ocy + 4], fill=col)
        tag = f"{oid} ({kind})" + (" [OUTSIDE MARGIN]" if out_of_margin else "")
        d.rectangle([max(0, x0), max(0, y0), min(W, x0 + len(tag) * 7 + 10), min(H, y0 + 18)], fill=(0, 0, 0, 170))
        d.text((max(0, x0) + 5, max(0, y0) + 3), tag, fill=col)
        if out_of_margin:
            warnings.append(f"{oid}: box ({x0},{y0})-({x1},{y1}) crosses margin ({left},{top})-({right},{bottom})")

    return Image.alpha_composite(base, ov).convert("RGB"), warnings


def build_parser():
    p = argparse.ArgumentParser(
        prog="table-compose",
        description="Build end frames for chained one-take films from a final-frame-first JSON layout.",
    )
    p.add_argument("layout", help="Path to JSON layout file")
    p.add_argument("--out-dir", default=None, help="Override output directory (default: layout's outDir or layout folder)")
    p.add_argument("--only", default=None, help="Render only the named frame from layout.frames")
    p.add_argument("--grid-preview", default=None, help="Write composition grid/margin preview of the final flat lay here")
    p.add_argument("--grid-only", action="store_true", help="Render ONLY the final flat lay grid preview (skip frame exports)")
    return p


def main(argv=None):
    parser = build_parser()
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 2

    try:
        layout_abs = os.path.abspath(args.layout)
        if not os.path.isfile(layout_abs):
            raise UsageError(f"layout file not found: {args.layout}")
        base_dir = os.path.dirname(layout_abs)
        with open(layout_abs, "r", encoding="utf-8-sig") as f:
            layout = json.load(f)

        base_path = _resolve(base_dir, layout.get("base"))
        if not base_path or not os.path.isfile(base_path):
            raise UsageError(f"base plate image not found: {base_path}")
        tex_path = _resolve(base_dir, layout.get("textureSource")) or base_path
        if not os.path.isfile(tex_path):
            raise UsageError(f"textureSource image not found: {tex_path}")

        objects = layout.get("objects")
        if not isinstance(objects, list) or not objects:
            raise UsageError("layout.objects must be a non-empty list (design the final flat lay first)")

        out_dir = os.path.abspath(args.out_dir) if args.out_dir else _resolve(base_dir, layout.get("outDir") or ".")
        os.makedirs(out_dir, exist_ok=True)

        base_arr = _arr(Image.open(base_path).convert("RGB"))
        tex_arr = _arr(Image.open(tex_path).convert("RGB"))
        light = _light_vector(layout.get("light"))
        pm = layout.get("plateMatch") or {}
        plate_softness = float(pm.get("softness", 0.6))
        plate_grain = estimate_plate_grain(base_arr) if pm.get("grain") is None else float(pm["grain"])
        seed = int(layout.get("seed", 11))

        # Final flat lay is always built first (used for grid preview and as final frame)
        final_scene, final_boxes = render_frame(base_arr, tex_arr, objects, base_dir, light, plate_softness, plate_grain, seed=seed)

        grid_out = args.grid_preview or (os.path.join(out_dir, "flat-lay-grid.png") if args.grid_only else None)
        if grid_out:
            grid_abs = os.path.abspath(grid_out)
            os.makedirs(os.path.dirname(grid_abs), exist_ok=True)
            grid_im, warnings = draw_grid_preview(final_scene, final_boxes, layout.get("grid"), light=light)
            grid_im.save(grid_abs)
            for w in warnings:
                print(f"WARN composition: {w}")
            print(f"PASS: grid preview -> {grid_abs} ({len(warnings)} margin warning{'s' if len(warnings) != 1 else ''})")

        if args.grid_only:
            return 0

        frames = layout.get("frames") or [{"name": "final", "out": "final.png", "remove": []}]
        if args.only:
            frames = [fr for fr in frames if fr.get("name") == args.only]
            if not frames:
                raise UsageError(f"no frame named {args.only!r} in layout.frames")

        all_ids = {str(o.get("id")) for o in objects if o.get("id") is not None}
        for fi, fr in enumerate(frames):
            fname = fr.get("name") or f"frame-{fi + 1}"
            out_rel = fr.get("out") or f"{fname}.png"
            out_path = out_rel if os.path.isabs(out_rel) else os.path.join(out_dir, out_rel)
            remove = set(str(x) for x in (fr.get("remove") or []))
            include = set(str(x) for x in fr["include"]) if "include" in fr else None
            unknown = (remove | (include or set())) - all_ids
            if unknown:
                raise UsageError(f"frame {fname!r} references unknown object id(s): {', '.join(sorted(unknown))}")

            if include is not None:
                kept = [o for o in objects if str(o.get("id")) in include]
            else:
                kept = [o for o in objects if str(o.get("id")) not in remove]

            if len(kept) == len(objects) and not fr.get("seed"):
                scene = final_scene
            else:
                scene, _ = render_frame(
                    base_arr, tex_arr, kept, base_dir, light, plate_softness, plate_grain, seed=int(fr.get("seed", seed))
                )
            os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
            _img(scene).save(out_path)
            print(f"PASS: {fname} ({len(kept)}/{len(objects)} objects) -> {os.path.abspath(out_path)}")

        return 0
    except UsageError as exc:
        print(f"[err] {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"[fail] {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
