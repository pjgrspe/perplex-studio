"""
PERPLEX Studio v2 — Headless Blender CLI Product Studio Rig (Optional Adapter)

Reads brand.tokens.json directly so cyclorama, accent rim lighting, and product
material palette stay locked to your Brand Project File. Obeys spatial-3d.md:
  - Seamless curved cyclorama backdrop (zero harsh floor horizon)
  - 3-point + rear rim strip studio lighting rig
  - 85mm telephoto product lens with shallow Depth of Field
  - Physically beveled edges & PBR roughness contrast

Usage:
  blender --background --python studio_stage.py -- \
    --tokens content-studio/brand/brand.tokens.json \
    --samples 64 --width 1200 --height 1200 --out preview.png
"""

import argparse
import json
import math
import os
import sys
import bpy


def hex_to_linear_rgba(hex_str, fallback=(0.1, 0.1, 0.1, 1.0)):
    s = (hex_str or "").strip().lstrip("#")
    if len(s) != 6:
        return fallback
    rgb = [int(s[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    # sRGB to linear
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return (lin[0], lin[1], lin[2], 1.0)


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--tokens", default=None, help="Path to brand.tokens.json")
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--width", type=int, default=1200)
    p.add_argument("--height", type=int, default=1200)
    p.add_argument("--out", default="studio_preview.png")
    return p.parse_args(argv)


def build_stage(args):
    tokens = {}
    if args.tokens and os.path.exists(args.tokens):
        with open(args.tokens, "r", encoding="utf-8") as f:
            tokens = json.load(f)

    pal = tokens.get("palette", {})
    bg_rgba = hex_to_linear_rgba(pal.get("darkSurface") or pal.get("ink") or "#101216")
    accent_rgba = hex_to_linear_rgba(pal.get("accent") or "#D9480F")

    bpy.ops.wm.read_factory_startup(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.view_settings.view_transform = "AgX"

    # Seamless curved cyclorama backdrop
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0))
    cyc = bpy.context.active_object
    cyc.name = "Studio_Cyclorama"
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in cyc.data.vertices:
        if v.co.y > 0:
            v.select = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.extrude_edges_move(TRANSFORM_OT_translate={"value": (0, 0, 8)})
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bevel(offset=2.4, segments=16, affect="EDGES")
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth()

    mat_cyc = bpy.data.materials.new("Cyclorama_Mat")
    mat_cyc.use_nodes = True
    bsdf_cyc = mat_cyc.node_tree.nodes.get("Principled BSDF")
    bsdf_cyc.inputs["Base Color"].default_value = bg_rgba
    bsdf_cyc.inputs["Roughness"].default_value = 0.85
    cyc.data.materials.append(mat_cyc)

    # Beveled anodized product hero block (replace or import GLB/OBJ here)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.35))
    hero = bpy.context.active_object
    hero.name = "Hero_Product"
    hero.scale = (1.6, 0.9, 0.25)
    bpy.ops.object.transform_apply(scale=True)
    bev = hero.modifiers.new(name="MicroBevel", type="BEVEL")
    bev.width = 0.045
    bev.segments = 6
    bpy.ops.object.shade_smooth()

    mat_hero = bpy.data.materials.new("Anodized_Metal")
    mat_hero.use_nodes = True
    bsdf_h = mat_hero.node_tree.nodes.get("Principled BSDF")
    bsdf_h.inputs["Base Color"].default_value = (0.68, 0.70, 0.72, 1.0)
    bsdf_h.inputs["Metallic"].default_value = 0.88
    bsdf_h.inputs["Roughness"].default_value = 0.26
    hero.data.materials.append(mat_hero)

    # Tactile accent dial
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.14, depth=0.18, location=(0.45, -0.1, 0.54))
    dial = bpy.context.active_object
    dial.name = "Accent_Dial"
    dial_bev = dial.modifiers.new(name="DialBevel", type="BEVEL")
    dial_bev.width = 0.015
    dial_bev.segments = 4
    bpy.ops.object.shade_smooth()

    mat_accent = bpy.data.materials.new("Gloss_Accent")
    mat_accent.use_nodes = True
    bsdf_a = mat_accent.node_tree.nodes.get("Principled BSDF")
    bsdf_a.inputs["Base Color"].default_value = accent_rgba
    bsdf_a.inputs["Roughness"].default_value = 0.14
    bsdf_a.inputs["Metallic"].default_value = 0.2
    dial.data.materials.append(mat_accent)

    # 3-Point + Rear Rim Strip Studio Rig
    def add_area(name, loc, rot_deg, energy, size, color=(1, 1, 1)):
        bpy.ops.object.light_add(type="AREA", location=loc)
        l = bpy.context.active_object
        l.name = name
        l.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        l.data.energy = energy
        l.data.size = size
        l.data.color = color
        return l

    add_area("Key_Softbox", (3.6, -3.4, 4.2), (48, 0, 42), 520.0, 3.2, (1.0, 0.97, 0.93))
    add_area("Fill_Bounce", (-4.2, -2.6, 2.8), (62, 0, -52), 140.0, 4.5, (0.85, 0.90, 1.0))
    add_area("Rim_Strip", (0.0, 4.4, 3.2), (-52, 0, 0), 780.0, 2.2, (1.0, 1.0, 1.0))

    # 85mm Telephoto Product Camera + Depth of Field
    bpy.ops.object.camera_add(location=(2.8, -4.4, 2.2))
    cam = bpy.context.active_object
    cam.data.lens = 85.0
    cam.data.dof.use_dof = True
    cam.data.dof.focus_object = hero
    cam.data.dof.aperture_fstop = 4.0
    track = cam.constraints.new(type="TRACK_TO")
    track.target = hero
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    scene.camera = cam

    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"PASS: Blender Cycles render complete -> {out_path}")


if __name__ == "__main__":
    build_stage(parse_args())
