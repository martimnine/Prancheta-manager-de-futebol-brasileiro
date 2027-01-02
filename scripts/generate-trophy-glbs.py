#!/usr/bin/env python3
"""Gera taças GLB originais por competição existente no Prancheta.

Uso:
  blender --background --python scripts/generate-trophy-glbs.py -- --out public/assets/models/trophies --renders /tmp/trophy-renders
"""

from __future__ import annotations

import argparse
import math
import os
import sys
from dataclasses import dataclass, field

import bmesh
import bpy
from mathutils import Vector


METALS = {
    "gold": {"color": (1.0, 0.766, 0.336, 1.0), "rough": 0.18, "metal": 1.0},
    "silver": {"color": (0.86, 0.88, 0.90, 1.0), "rough": 0.16, "metal": 1.0},
    "bronze": {"color": (0.72, 0.45, 0.20, 1.0), "rough": 0.24, "metal": 1.0},
    "copper": {"color": (0.72, 0.38, 0.22, 1.0), "rough": 0.26, "metal": 1.0},
}

WOOD = {"color": (0.12, 0.07, 0.04, 1.0), "rough": 0.58, "metal": 0.04}
DARK = {"color": (0.05, 0.05, 0.055, 1.0), "rough": 0.42, "metal": 0.35}


@dataclass
class TrophySpec:
    trophy_id: str
    metal: str
    bowl: str  # chalice | deep | wide | goblet | urn | tulip | cylinder | flare
    height: float
    rim: float
    waist: float
    stem: float
    stem_h: float
    wall: float
    base_r: float
    base_h: float
    handles: str  # none | classic | small | high | low | loop | wing
    handle_r: float = 0.012
    finial: str = "none"  # none | ball | ring | spike | disc
    lid: bool = False
    steps: int = 1
    square_base: bool = False
    inner_metal: str | None = None
    band: bool = False
    notes: str = ""
    aliases: tuple[str, ...] = field(default_factory=tuple)


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--renders", default="")
    parser.add_argument("--only", default="")
    return parser.parse_args(argv)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 768
    scene.render.resolution_y = 960
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.look = "Medium High Contrast"


def make_material(name: str, spec: dict) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = spec["color"]
    bsdf.inputs["Metallic"].default_value = spec["metal"]
    bsdf.inputs["Roughness"].default_value = spec["rough"]
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.5
    return mat


def lathe_closed(name: str, profile: list[tuple[float, float]], segs: int = 48) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings: list[list[bmesh.types.BMVert]] = []
    for radius, z in profile:
        ring = []
        r = max(radius, 0.0008)
        for i in range(segs):
            a = (2.0 * math.pi * i) / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    bm.verts.ensure_lookup_table()
    count = len(rings)
    for i in range(count):
        nxt = (i + 1) % count
        for j in range(segs):
            j2 = (j + 1) % segs
            try:
                bm.faces.new((rings[i][j], rings[i][j2], rings[nxt][j2], rings[nxt][j]))
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.update()
    return obj


def curve_handle(name: str, points: list[tuple[float, float, float]], radius: float) -> bpy.types.Object:
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 12
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    curve.fill_mode = "FULL"
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for i, pt in enumerate(points):
        bp = spline.bezier_points[i]
        bp.co = Vector(pt)
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    converted = bpy.context.view_layer.objects.active
    converted.name = name
    for poly in converted.data.polygons:
        poly.use_smooth = True
    obj.select_set(False)
    return converted


def bowl_outer(spec: TrophySpec, z0: float) -> list[tuple[float, float]]:
    h = spec.height
    rim = spec.rim
    waist = spec.waist
    kind = spec.bowl
    pts: list[tuple[float, float]] = []
    if kind == "chalice":
        pts = [
            (spec.stem * 1.15, z0),
            (waist * 0.72, z0 + h * 0.10),
            (waist, z0 + h * 0.28),
            (rim * 0.92, z0 + h * 0.55),
            (rim, z0 + h * 0.82),
            (rim * 0.98, z0 + h * 0.96),
            (rim * 1.04, z0 + h),
        ]
    elif kind == "deep":
        pts = [
            (spec.stem * 1.2, z0),
            (waist, z0 + h * 0.18),
            (rim * 0.78, z0 + h * 0.42),
            (rim * 0.96, z0 + h * 0.70),
            (rim, z0 + h * 0.92),
            (rim * 1.06, z0 + h),
        ]
    elif kind == "wide":
        pts = [
            (spec.stem * 1.25, z0),
            (waist * 1.05, z0 + h * 0.12),
            (rim * 0.70, z0 + h * 0.30),
            (rim, z0 + h * 0.58),
            (rim * 1.08, z0 + h * 0.82),
            (rim * 1.12, z0 + h),
        ]
    elif kind == "goblet":
        pts = [
            (spec.stem * 1.1, z0),
            (waist * 0.85, z0 + h * 0.16),
            (rim * 0.88, z0 + h * 0.40),
            (rim, z0 + h * 0.68),
            (rim * 0.94, z0 + h * 0.90),
            (rim * 1.02, z0 + h),
        ]
    elif kind == "urn":
        pts = [
            (spec.stem * 1.3, z0),
            (waist * 1.15, z0 + h * 0.14),
            (rim * 1.02, z0 + h * 0.38),
            (rim * 0.86, z0 + h * 0.62),
            (rim * 0.78, z0 + h * 0.82),
            (rim * 0.92, z0 + h),
        ]
    elif kind == "tulip":
        pts = [
            (spec.stem * 1.05, z0),
            (waist * 0.62, z0 + h * 0.18),
            (rim * 0.70, z0 + h * 0.42),
            (rim * 0.98, z0 + h * 0.70),
            (rim * 1.08, z0 + h * 0.90),
            (rim * 0.96, z0 + h),
        ]
    elif kind == "cylinder":
        pts = [
            (spec.stem * 1.15, z0),
            (rim * 0.92, z0 + h * 0.12),
            (rim, z0 + h * 0.35),
            (rim * 1.02, z0 + h * 0.70),
            (rim * 1.06, z0 + h * 0.94),
            (rim * 1.10, z0 + h),
        ]
    else:  # flare
        pts = [
            (spec.stem * 1.2, z0),
            (waist * 0.8, z0 + h * 0.20),
            (rim * 0.75, z0 + h * 0.48),
            (rim * 1.05, z0 + h * 0.78),
            (rim * 1.18, z0 + h),
        ]
    return pts


def build_profile(spec: TrophySpec) -> tuple[list[tuple[float, float]], float, float]:
    wall = spec.wall
    z = 0.0
    profile: list[tuple[float, float]] = [(0.0, 0.0)]
    # stepped / stacked base
    step_h = spec.base_h / max(1, spec.steps)
    radius = spec.base_r
    for i in range(spec.steps):
        profile.append((radius, z))
        z += step_h
        profile.append((radius, z))
        radius *= 0.82
    # collar into stem
    profile.append((spec.stem * 1.35, z))
    z += spec.stem_h * 0.18
    profile.append((spec.stem, z))
    stem_top = z + spec.stem_h
    profile.append((spec.stem * 0.92, stem_top - spec.stem_h * 0.12))
    profile.append((spec.stem * 1.25, stem_top))
    bowl_bottom = stem_top
    outer = bowl_outer(spec, bowl_bottom)
    profile.extend(outer)
    rim_z = bowl_bottom + spec.height
    rim_outer = outer[-1][0]
    rim_inner = max(rim_outer - wall, wall * 1.4)
    profile.append((rim_inner, rim_z))
    inner = []
    for r, zz in reversed(outer[:-1]):
        inner.append((max(r - wall, wall * 0.9), zz))
    profile.extend(inner)
    floor_z = bowl_bottom + spec.height * 0.10
    floor_r = max(spec.stem * 0.55, wall)
    profile.append((floor_r, floor_z))
    profile.append((0.0, floor_z))
    profile.append((0.0, 0.0))
    return profile, bowl_bottom, rim_z


def bowl_radius_at(spec: TrophySpec, bowl_bottom: float, z: float) -> float:
    outer = bowl_outer(spec, bowl_bottom)
    if z <= outer[0][1]:
        return outer[0][0]
    if z >= outer[-1][1]:
        return outer[-1][0]
    for (r0, z0), (r1, z1) in zip(outer, outer[1:]):
        if z0 <= z <= z1:
            t = 0.0 if z1 == z0 else (z - z0) / (z1 - z0)
            return r0 + (r1 - r0) * t
    return spec.rim


def add_handles(spec: TrophySpec, bowl_bottom: float, rim_z: float, metal: bpy.types.Material) -> list[bpy.types.Object]:
    if spec.handles == "none":
        return []
    mid = (bowl_bottom + rim_z) * 0.5
    attach_top = rim_z - spec.height * 0.12
    attach_bot = bowl_bottom + spec.height * 0.22
    reach_scale = 1.18 if spec.handles != "small" else 0.92
    if spec.handles == "high":
        attach_top = rim_z - spec.height * 0.04
        attach_bot = bowl_bottom + spec.height * 0.42
        reach_scale = 1.05
    elif spec.handles == "low":
        attach_top = rim_z - spec.height * 0.28
        attach_bot = bowl_bottom + spec.height * 0.08
        reach_scale = 1.22
    elif spec.handles == "loop":
        attach_top = rim_z - spec.height * 0.18
        attach_bot = bowl_bottom + spec.height * 0.18
        reach_scale = 1.28
    elif spec.handles == "wing":
        attach_top = rim_z - spec.height * 0.08
        attach_bot = bowl_bottom + spec.height * 0.35
        reach_scale = 1.35

    top_r = bowl_radius_at(spec, bowl_bottom, attach_top)
    bot_r = bowl_radius_at(spec, bowl_bottom, attach_bot)
    mid_r = bowl_radius_at(spec, bowl_bottom, mid)
    reach = max(top_r, bot_r, mid_r) * reach_scale

    objects = []
    for side, sign in (("L", -1.0), ("R", 1.0)):
        pts = [
            (top_r * 0.98 * sign, 0.0, attach_top),
            (reach * sign, 0.0, attach_top - spec.height * 0.08),
            (reach * 1.04 * sign, 0.0, mid),
            (reach * 0.90 * sign, 0.0, attach_bot + spec.height * 0.08),
            (bot_r * 0.98 * sign, 0.0, attach_bot),
        ]
        obj = curve_handle(f"Handle_{side}", pts, spec.handle_r)
        obj.data.materials.append(metal)
        objects.append(obj)
    return objects


def add_finial(spec: TrophySpec, rim_z: float, metal: bpy.types.Material) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    if spec.lid:
        lid_profile = [
            (0.0, rim_z + spec.height * 0.22),
            (spec.rim * 0.18, rim_z + spec.height * 0.22),
            (spec.rim * 0.22, rim_z + spec.height * 0.16),
            (spec.rim * 0.86, rim_z + spec.height * 0.10),
            (spec.rim * 1.02, rim_z + spec.height * 0.04),
            (spec.rim * 1.04, rim_z),
            (spec.rim * 0.90, rim_z),
            (spec.rim * 0.20, rim_z + spec.height * 0.08),
            (0.0, rim_z + spec.height * 0.12),
            (0.0, rim_z + spec.height * 0.22),
        ]
        lid = lathe_closed("Lid", lid_profile, segs=40)
        lid.data.materials.append(metal)
        objs.append(lid)
    if spec.finial == "none" and not spec.lid:
        return objs
    top = rim_z + (spec.height * 0.22 if spec.lid else 0.0)
    if spec.finial == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=spec.rim * 0.16, location=(0, 0, top + spec.rim * 0.16), segments=20, ring_count=12)
        ball = bpy.context.active_object
        ball.name = "Finial"
        ball.data.materials.append(metal)
        objs.append(ball)
    elif spec.finial == "ring":
        bpy.ops.mesh.primitive_torus_add(
            major_radius=spec.rim * 0.18,
            minor_radius=spec.rim * 0.035,
            location=(0, 0, top + spec.rim * 0.18),
            major_segments=24,
            minor_segments=10,
        )
        ring = bpy.context.active_object
        ring.name = "Finial"
        ring.rotation_euler[0] = math.pi / 2
        ring.data.materials.append(metal)
        objs.append(ring)
    elif spec.finial == "spike":
        spike_profile = [
            (0.0, top + spec.height * 0.18),
            (spec.rim * 0.04, top + spec.height * 0.16),
            (spec.rim * 0.09, top + spec.height * 0.04),
            (spec.rim * 0.12, top),
            (0.0, top),
            (0.0, top + spec.height * 0.18),
        ]
        spike = lathe_closed("Finial", spike_profile, 20)
        spike.data.materials.append(metal)
        objs.append(spike)
    elif spec.finial == "disc":
        disc_profile = [
            (0.0, top + spec.rim * 0.08),
            (spec.rim * 0.22, top + spec.rim * 0.08),
            (spec.rim * 0.24, top + spec.rim * 0.02),
            (spec.rim * 0.18, top),
            (0.0, top),
            (0.0, top + spec.rim * 0.08),
        ]
        disc = lathe_closed("Finial", disc_profile, 24)
        disc.data.materials.append(metal)
        objs.append(disc)
    return objs


def add_band(spec: TrophySpec, bowl_bottom: float, metal: bpy.types.Material) -> bpy.types.Object | None:
    if not spec.band:
        return None
    z = bowl_bottom + spec.height * 0.48
    bpy.ops.mesh.primitive_torus_add(
        major_radius=spec.rim * 0.90,
        minor_radius=spec.wall * 0.85,
        location=(0, 0, z),
        major_segments=40,
        minor_segments=10,
    )
    band = bpy.context.active_object
    band.name = "Band"
    band.data.materials.append(metal)
    return band


def add_square_plinth(spec: TrophySpec, metal: bpy.types.Material) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, spec.base_h * 0.22))
    cube = bpy.context.active_object
    cube.name = "Plinth"
    cube.scale = (spec.base_r * 1.85, spec.base_r * 1.85, spec.base_h * 0.44)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    cube.data.materials.append(metal)
    bevel = cube.modifiers.new("Bevel", "BEVEL")
    bevel.width = spec.base_h * 0.08
    bevel.segments = 2
    bpy.context.view_layer.objects.active = cube
    bpy.ops.object.modifier_apply(modifier="Bevel")
    return cube


def join_objects(name: str, objects: list[bpy.types.Object]) -> bpy.types.Object:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    joined.data.name = name
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    # sit on ground
    min_z = min((joined.matrix_world @ Vector(corner)).z for corner in joined.bound_box)
    joined.location.z -= min_z
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return joined


def export_glb(obj: bpy.types.Object, path: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )


def setup_render(spec: TrophySpec) -> None:
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.03, 0.035, 0.032, 1.0)
    bg.inputs[1].default_value = 0.35

    trophy = bpy.data.objects.get("Trophy_Cup")
    height = 0.55
    if trophy:
        zs = [(trophy.matrix_world @ Vector(corner)).z for corner in trophy.bound_box]
        height = max(zs) - min(zs)

    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    target = Vector((0.0, 0.0, height * 0.48))
    cam.location = (height * 1.05, -height * 2.35, height * 1.35)
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = 48

    key = bpy.data.lights.new("Key", "AREA")
    key.energy = 250
    key.size = 0.8
    key.color = (1.0, 0.93, 0.82)
    key_obj = bpy.data.objects.new("Key", key)
    key_obj.location = (0.6, -0.7, 0.9)
    bpy.context.collection.objects.link(key_obj)

    fill = bpy.data.lights.new("Fill", "AREA")
    fill.energy = 80
    fill.size = 1.1
    fill.color = (0.72, 0.82, 1.0)
    fill_obj = bpy.data.objects.new("Fill", fill)
    fill_obj.location = (-0.8, -0.3, 0.5)
    bpy.context.collection.objects.link(fill_obj)

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 140
    rim.size = 0.5
    rim.color = (1.0, 0.86, 0.55)
    rim_obj = bpy.data.objects.new("Rim", rim)
    rim_obj.location = (-0.2, 0.8, 0.7)
    bpy.context.collection.objects.link(rim_obj)

    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0))
    ground = bpy.context.active_object
    gmat = make_material("Ground", {"color": (0.04, 0.045, 0.042, 1.0), "rough": 0.35, "metal": 0.2})
    ground.data.materials.append(gmat)


def render_preview(path: str) -> None:
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def build_trophy(spec: TrophySpec) -> bpy.types.Object:
    metal = make_material(f"Metal_{spec.trophy_id}", METALS[spec.metal])
    accent_key = "gold" if spec.metal != "gold" else "silver"
    accent = make_material(f"Accent_{spec.trophy_id}", METALS[accent_key])
    profile, bowl_bottom, rim_z = build_profile(spec)
    body = lathe_closed("Trophy_Cup", profile, segs=48)
    body.data.materials.append(metal)
    parts = [body]
    if spec.square_base:
        parts.append(add_square_plinth(spec, metal))
    parts.extend(add_handles(spec, bowl_bottom, rim_z, metal))
    band = add_band(spec, bowl_bottom, accent)
    if band:
        parts.append(band)
    parts.extend(add_finial(spec, rim_z, accent if spec.metal != "gold" else metal))
    return join_objects("Trophy_Cup", parts)


def specs() -> list[TrophySpec]:
    s: list[TrophySpec] = []

    def add(**kwargs):
        s.append(TrophySpec(**kwargs))

    # Ligas do pack / seed
    add(trophy_id="serie-a", metal="gold", bowl="wide", height=0.27, rim=0.155, waist=0.10, stem=0.030, stem_h=0.09, wall=0.011, base_r=0.12, base_h=0.05, handles="none", finial="none", steps=3, band=True)
    add(trophy_id="serie-b", metal="silver", bowl="deep", height=0.27, rim=0.13, waist=0.085, stem=0.026, stem_h=0.10, wall=0.009, base_r=0.10, base_h=0.040, handles="small", finial="disc", steps=2)
    add(trophy_id="serie-c", metal="bronze", bowl="goblet", height=0.24, rim=0.12, waist=0.08, stem=0.024, stem_h=0.095, wall=0.009, base_r=0.095, base_h=0.038, handles="none", finial="none", steps=1, band=True)
    add(trophy_id="serie-d", metal="copper", bowl="tulip", height=0.22, rim=0.115, waist=0.07, stem=0.022, stem_h=0.09, wall=0.008, base_r=0.09, base_h=0.034, handles="none", finial="none", steps=1)
    add(trophy_id="liga-argentina", metal="gold", bowl="urn", height=0.28, rim=0.135, waist=0.10, stem=0.027, stem_h=0.12, wall=0.010, base_r=0.105, base_h=0.05, handles="high", finial="ball", steps=3)
    add(trophy_id="liga-conmebol", metal="silver", bowl="flare", height=0.29, rim=0.14, waist=0.08, stem=0.026, stem_h=0.13, wall=0.010, base_r=0.11, base_h=0.048, handles="wing", finial="ring", steps=2, band=True)
    add(trophy_id="premier-league", metal="gold", bowl="wide", height=0.26, rim=0.155, waist=0.11, stem=0.03, stem_h=0.08, wall=0.011, base_r=0.12, base_h=0.05, handles="none", finial="none", steps=3, square_base=True)
    add(trophy_id="la-liga", metal="gold", bowl="cylinder", height=0.32, rim=0.12, waist=0.10, stem=0.025, stem_h=0.12, wall=0.010, base_r=0.10, base_h=0.042, handles="none", finial="disc", steps=2, band=True)
    add(trophy_id="serie-a-italiana", metal="gold", bowl="deep", height=0.28, rim=0.14, waist=0.09, stem=0.027, stem_h=0.10, wall=0.010, base_r=0.11, base_h=0.055, handles="classic", finial="none", steps=1, square_base=True)
    add(trophy_id="bundesliga", metal="silver", bowl="cylinder", height=0.27, rim=0.125, waist=0.11, stem=0.028, stem_h=0.07, wall=0.012, base_r=0.115, base_h=0.06, handles="none", finial="none", steps=1, square_base=True, band=True)
    add(trophy_id="ligue-1", metal="gold", bowl="tulip", height=0.30, rim=0.13, waist=0.075, stem=0.024, stem_h=0.13, wall=0.009, base_r=0.10, base_h=0.04, handles="small", finial="spike", steps=2)

    # Copas geradas pelo motor
    add(trophy_id="copa-do-brasil", metal="gold", bowl="chalice", height=0.32, rim=0.155, waist=0.082, stem=0.025, stem_h=0.13, wall=0.010, base_r=0.118, base_h=0.052, handles="classic", handle_r=0.015, finial="none", steps=2, lid=False)
    add(trophy_id="copa-continental", metal="silver", bowl="urn", height=0.30, rim=0.118, waist=0.10, stem=0.023, stem_h=0.16, wall=0.010, base_r=0.12, base_h=0.062, handles="none", finial="ball", steps=3, band=True)
    add(trophy_id="copa-sul-americana", metal="silver", bowl="flare", height=0.28, rim=0.145, waist=0.078, stem=0.024, stem_h=0.12, wall=0.009, base_r=0.105, base_h=0.045, handles="low", finial="none", steps=2)

    # Estaduais nomeados
    add(trophy_id="paulista", metal="gold", bowl="chalice", height=0.25, rim=0.13, waist=0.08, stem=0.024, stem_h=0.09, wall=0.009, base_r=0.10, base_h=0.04, handles="classic", steps=1)
    add(trophy_id="carioca", metal="gold", bowl="goblet", height=0.26, rim=0.125, waist=0.078, stem=0.023, stem_h=0.11, wall=0.009, base_r=0.095, base_h=0.038, handles="high", finial="ball", steps=2)
    add(trophy_id="mineiro", metal="silver", bowl="deep", height=0.24, rim=0.12, waist=0.08, stem=0.023, stem_h=0.09, wall=0.008, base_r=0.095, base_h=0.036, handles="small", steps=1, band=True)
    add(trophy_id="gaucho", metal="silver", bowl="urn", height=0.25, rim=0.12, waist=0.09, stem=0.024, stem_h=0.10, wall=0.009, base_r=0.10, base_h=0.04, handles="none", finial="disc", steps=2)
    add(trophy_id="paranaense", metal="bronze", bowl="tulip", height=0.23, rim=0.115, waist=0.072, stem=0.022, stem_h=0.09, wall=0.008, base_r=0.09, base_h=0.034, handles="none", steps=1)
    add(trophy_id="baiano", metal="gold", bowl="wide", height=0.22, rim=0.13, waist=0.09, stem=0.024, stem_h=0.08, wall=0.008, base_r=0.095, base_h=0.035, handles="low", steps=1)
    add(trophy_id="cearense", metal="copper", bowl="goblet", height=0.22, rim=0.11, waist=0.07, stem=0.021, stem_h=0.085, wall=0.008, base_r=0.088, base_h=0.032, handles="none", finial="none", steps=1, band=True)
    add(trophy_id="catarinense", metal="silver", bowl="flare", height=0.23, rim=0.12, waist=0.075, stem=0.022, stem_h=0.09, wall=0.008, base_r=0.09, base_h=0.034, handles="small", steps=2)
    add(trophy_id="goiano", metal="bronze", bowl="cylinder", height=0.23, rim=0.11, waist=0.095, stem=0.023, stem_h=0.07, wall=0.009, base_r=0.092, base_h=0.04, handles="none", square_base=True, steps=1)
    add(trophy_id="pernambucano", metal="gold", bowl="chalice", height=0.24, rim=0.12, waist=0.076, stem=0.022, stem_h=0.10, wall=0.008, base_r=0.092, base_h=0.036, handles="loop", steps=2)

    # Demais UFs presentes nos elencos
    add(trophy_id="campeonato-pb", metal="copper", bowl="goblet", height=0.21, rim=0.108, waist=0.07, stem=0.021, stem_h=0.08, wall=0.008, base_r=0.086, base_h=0.03, handles="none", steps=1)
    add(trophy_id="campeonato-am", metal="bronze", bowl="tulip", height=0.22, rim=0.11, waist=0.068, stem=0.021, stem_h=0.09, wall=0.008, base_r=0.086, base_h=0.03, handles="small", steps=1)
    add(trophy_id="campeonato-df", metal="silver", bowl="cylinder", height=0.23, rim=0.105, waist=0.09, stem=0.022, stem_h=0.07, wall=0.009, base_r=0.09, base_h=0.038, handles="none", square_base=True, steps=1)
    add(trophy_id="campeonato-pi", metal="copper", bowl="wide", height=0.20, rim=0.12, waist=0.085, stem=0.021, stem_h=0.075, wall=0.008, base_r=0.088, base_h=0.03, handles="none", steps=1)
    add(trophy_id="campeonato-mt", metal="bronze", bowl="deep", height=0.22, rim=0.112, waist=0.075, stem=0.021, stem_h=0.085, wall=0.008, base_r=0.088, base_h=0.032, handles="none", finial="disc", steps=1)
    add(trophy_id="campeonato-pa", metal="gold", bowl="urn", height=0.23, rim=0.112, waist=0.085, stem=0.022, stem_h=0.09, wall=0.008, base_r=0.09, base_h=0.034, handles="none", steps=2)
    add(trophy_id="campeonato-rn", metal="copper", bowl="flare", height=0.21, rim=0.115, waist=0.072, stem=0.021, stem_h=0.08, wall=0.008, base_r=0.086, base_h=0.03, handles="none", steps=1)
    add(trophy_id="campeonato-al", metal="bronze", bowl="goblet", height=0.21, rim=0.108, waist=0.07, stem=0.021, stem_h=0.085, wall=0.008, base_r=0.086, base_h=0.03, handles="small", steps=1)
    add(trophy_id="campeonato-se", metal="copper", bowl="tulip", height=0.205, rim=0.11, waist=0.066, stem=0.020, stem_h=0.08, wall=0.007, base_r=0.084, base_h=0.03, handles="none", steps=1)
    add(trophy_id="campeonato-ma", metal="bronze", bowl="chalice", height=0.215, rim=0.112, waist=0.072, stem=0.021, stem_h=0.085, wall=0.008, base_r=0.087, base_h=0.031, handles="classic", steps=1)
    add(trophy_id="campeonato-es", metal="silver", bowl="deep", height=0.215, rim=0.11, waist=0.074, stem=0.021, stem_h=0.082, wall=0.008, base_r=0.087, base_h=0.032, handles="none", steps=2)

    # Regionais gerados quando o estado tem poucos clubes
    add(trophy_id="copa-nordeste", metal="gold", bowl="wide", height=0.26, rim=0.14, waist=0.095, stem=0.025, stem_h=0.10, wall=0.009, base_r=0.105, base_h=0.042, handles="low", finial="none", steps=2, band=True)
    add(trophy_id="copa-sul-brasileira", metal="silver", bowl="urn", height=0.25, rim=0.125, waist=0.09, stem=0.024, stem_h=0.10, wall=0.009, base_r=0.10, base_h=0.04, handles="none", finial="ring", steps=2)
    add(trophy_id="copa-norte-centro", metal="bronze", bowl="goblet", height=0.24, rim=0.12, waist=0.078, stem=0.023, stem_h=0.095, wall=0.008, base_r=0.094, base_h=0.036, handles="small", steps=1)
    add(trophy_id="torneio-regional", metal="copper", bowl="cylinder", height=0.22, rim=0.11, waist=0.09, stem=0.022, stem_h=0.075, wall=0.008, base_r=0.09, base_h=0.034, handles="none", steps=1)

    # Agrupamentos por código de país/estado estrangeiro no pack
    add(trophy_id="campeonato-ar", metal="gold", bowl="goblet", height=0.24, rim=0.12, waist=0.08, stem=0.023, stem_h=0.10, wall=0.009, base_r=0.096, base_h=0.038, handles="high", steps=2)
    add(trophy_id="campeonato-en", metal="silver", bowl="wide", height=0.23, rim=0.135, waist=0.10, stem=0.025, stem_h=0.07, wall=0.010, base_r=0.105, base_h=0.045, handles="none", square_base=True, steps=2)
    add(trophy_id="campeonato-it", metal="gold", bowl="deep", height=0.24, rim=0.125, waist=0.082, stem=0.023, stem_h=0.09, wall=0.009, base_r=0.098, base_h=0.04, handles="classic", steps=1)
    add(trophy_id="campeonato-fr", metal="silver", bowl="tulip", height=0.25, rim=0.12, waist=0.072, stem=0.022, stem_h=0.11, wall=0.008, base_r=0.094, base_h=0.036, handles="small", finial="spike", steps=2)
    add(trophy_id="campeonato-de", metal="silver", bowl="cylinder", height=0.23, rim=0.115, waist=0.10, stem=0.024, stem_h=0.065, wall=0.011, base_r=0.10, base_h=0.05, handles="none", square_base=True, steps=1)

    # Seleções
    add(trophy_id="copa-do-mundo", metal="gold", bowl="cylinder", height=0.33, rim=0.105, waist=0.095, stem=0.028, stem_h=0.12, wall=0.012, base_r=0.125, base_h=0.06, handles="none", finial="ball", steps=3, lid=True)
    add(trophy_id="copa-america", metal="gold", bowl="flare", height=0.30, rim=0.145, waist=0.082, stem=0.025, stem_h=0.12, wall=0.010, base_r=0.11, base_h=0.048, handles="wing", finial="none", steps=2)
    add(trophy_id="eurocopa", metal="silver", bowl="deep", height=0.29, rim=0.135, waist=0.088, stem=0.025, stem_h=0.11, wall=0.010, base_r=0.108, base_h=0.046, handles="none", finial="ring", steps=3)
    add(trophy_id="torneio-intercontinental", metal="gold", bowl="chalice", height=0.30, rim=0.14, waist=0.085, stem=0.025, stem_h=0.12, wall=0.010, base_r=0.11, base_h=0.05, handles="loop", finial="disc", steps=2)

    # Fallbacks genéricos por tipo
    add(trophy_id="generico-liga", metal="gold", bowl="chalice", height=0.26, rim=0.13, waist=0.085, stem=0.025, stem_h=0.10, wall=0.009, base_r=0.10, base_h=0.04, handles="none", steps=2)
    add(trophy_id="generico-copa", metal="gold", bowl="chalice", height=0.28, rim=0.14, waist=0.08, stem=0.024, stem_h=0.11, wall=0.009, base_r=0.105, base_h=0.042, handles="classic", steps=2)
    add(trophy_id="generico-estadual", metal="bronze", bowl="goblet", height=0.22, rim=0.112, waist=0.074, stem=0.022, stem_h=0.085, wall=0.008, base_r=0.09, base_h=0.033, handles="none", steps=1)
    add(trophy_id="generico-continental", metal="silver", bowl="urn", height=0.30, rim=0.125, waist=0.092, stem=0.024, stem_h=0.13, wall=0.010, base_r=0.11, base_h=0.05, handles="none", finial="ball", steps=3)

    return s


PREVIEW_IDS = (
    "serie-a",
    "copa-do-brasil",
    "copa-continental",
    "copa-sul-americana",
    "paulista",
    "premier-league",
    "copa-do-mundo",
    "serie-d",
)


def main() -> None:
    args = parse_args()
    os.makedirs(args.out, exist_ok=True)
    if args.renders:
        os.makedirs(args.renders, exist_ok=True)
    wanted = {item.strip() for item in args.only.split(",") if item.strip()}
    all_specs = specs()
    if wanted:
        all_specs = [spec for spec in all_specs if spec.trophy_id in wanted]
    print(f"Generating {len(all_specs)} trophies into {args.out}")
    for spec in all_specs:
        reset_scene()
        obj = build_trophy(spec)
        out_path = os.path.join(args.out, f"{spec.trophy_id}.glb")
        export_glb(obj, out_path)
        print(f"exported {spec.trophy_id} -> {out_path} ({os.path.getsize(out_path)} bytes)")
        if args.renders and spec.trophy_id in PREVIEW_IDS:
            setup_render(spec)
            render_preview(os.path.join(args.renders, f"{spec.trophy_id}.png"))
            print(f"rendered {spec.trophy_id}")


if __name__ == "__main__":
    main()
