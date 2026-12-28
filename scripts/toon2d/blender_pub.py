"""The Gull's Reach pub built once in Blender (bpy), rendered as a still background for the 2D engine.
python3 blender_pub.py OUT.png   (1960×1050 = engine world -400..2400 × -200..1300 at 0.7 px per unit)"""
import bpy, sys, math, random
out = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; R = random.Random(4)

def mat(name, col, rough=0.8, tex=None, scale=6.0, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if tex == 'wood':   # plank streaks
        w = nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = scale; w.inputs['Distortion'].default_value = 0.6; w.bands_direction = 'Z'; w.inputs['Detail'].default_value = 1; w.wave_type = 'BANDS'
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['Factor'].default_value = 0.25
        mx.inputs[6].default_value = (*col, 1); mx.inputs[7].default_value = (col[0] * .6, col[1] * .55, col[2] * .5, 1)
        nt.links.new(w.outputs['Fac'], mx.inputs['Factor']); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    if tex == 'brick':
        k = nt.nodes.new('ShaderNodeTexBrick'); k.inputs['Scale'].default_value = scale; k.inputs['Color1'].default_value = (*col, 1)
        k.inputs['Color2'].default_value = (col[0] * .85, col[1] * .8, col[2] * .75, 1); k.inputs['Mortar'].default_value = (col[0] * .5, col[1] * .45, col[2] * .4, 1)
        nt.links.new(k.outputs['Color'], b.inputs['Base Color'])
    return m
def box(name, loc, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    o.data.materials.append(m); return o
def cyl(name, loc, r, d, m, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.data.materials.append(m); return o

WOOD = mat('wall', (0.42, 0.20, 0.10), tex='wood', scale=3)
DARK = mat('beam', (0.18, 0.08, 0.04), tex='wood', scale=4)
FLOOR = mat('floor', (0.45, 0.24, 0.12), tex='wood', scale=2)
PANEL = mat('wains', (0.30, 0.14, 0.07), tex='wood', scale=5)
GLASS = mat('night', (0.04, 0.07, 0.22), 0.2, emit=0.12)
SNOW = mat('snow', (0.85, 0.9, 1.0), emit=0.15)
GLOW = mat('lamp', (1.0, 0.85, 0.5), emit=8)
BRASS = mat('brass', (0.75, 0.55, 0.2), 0.3)
GREEN = mat('shade', (0.15, 0.35, 0.22))
ROPE = mat('rope', (0.75, 0.62, 0.42))
PAINT = mat('sea', (0.12, 0.22, 0.34))

# room: back wall at y=0, floor z=0; units = metres
box('back', (0, 0.1, 1.6), (12, 0.2, 3.2), WOOD); box('floor', (0, -3, 0), (12, 6.2, 0.05), FLOOR)
box('left', (-6, -3, 1.6), (0.2, 6.2, 3.2), WOOD); box('ceiling', (0, -3, 3.2), (12, 6.2, 0.1), DARK)
box('wains', (0, -0.02, 0.5), (12, 0.06, 1.0), PANEL); box('rail', (0, -0.08, 1.02), (12, 0.1, 0.06), DARK)
for x in (-4.6, -1.0, 2.6): box('post', (x, -0.12, 1.6), (0.22, 0.22, 3.2), DARK)
for y in (-0.6, -2.2, -3.8): box('rafter', (0, y, 3.05), (12, 0.2, 0.22), DARK)
# window with snowy night (left), the shelf of bottles and a sea painting
box('wframe', (-3.4, -0.02, 1.75), (1.4, 0.1, 1.5), DARK); box('wglass', (-3.4, -0.08, 1.75), (1.2, 0.02, 1.3), GLASS)
box('wsnow', (-3.4, -0.09, 1.2), (1.2, 0.02, 0.2), SNOW); box('wbar1', (-3.4, -0.1, 1.75), (0.05, 0.02, 1.3), DARK); box('wbar2', (-3.4, -0.1, 1.75), (1.2, 0.02, 0.05), DARK)
box('shelf', (3.6, -0.18, 2.25), (2.4, 0.3, 0.06), DARK)
for k, c in enumerate([(0.15, .45, .25), (.5, .12, .15), (.75, .6, .15), (.15, .3, .55), (.4, .2, .6), (.15, .45, .25), (.7, .38, .15)]):
    m = mat(f'bot{k}', c, 0.15); cyl(f'b{k}', (2.65 + k * 0.32, -0.2, 2.42), 0.07, 0.28, m); cyl(f'n{k}', (2.65 + k * 0.32, -0.2, 2.62), 0.025, 0.14, m)
box('pframe', (0.8, -0.03, 1.95), (0.9, 0.06, 0.65), DARK); box('pic', (0.8, -0.07, 1.95), (0.76, 0.02, 0.52), PAINT)
# fishing net with floats and a ship's wheel
for i in range(9): box(f'net{i}', (-5.0 + i * 0.12, -0.05, 2.0), (0.012, 0.01, 1.4), ROPE)
for i, c in enumerate([(.85, .3, .2), (.95, .7, .2), (.85, .3, .2), (.2, .5, .85)]): cyl(f'fl{i}', (-4.95 + i * 0.25, -0.1, 1.4 + (i % 2) * 0.6), 0.08, 0.08, mat(f'f{i}', c), rot=(math.pi / 2, 0, 0))
bpy.ops.mesh.primitive_torus_add(location=(5.0, -0.1, 1.95), rotation=(math.pi / 2, 0, 0), major_radius=0.38, minor_radius=0.04); bpy.context.object.data.materials.append(DARK)
for k in range(8): a = k * math.pi / 4; box(f'sp{k}', (5.0 + math.cos(a) * 0.28, -0.1, 1.95 + math.sin(a) * 0.28), (0.04, 0.04, 0.6), DARK, rot=(0, -a + math.pi / 2, 0))
# the bar counter (right), stools, barrels, rug
box('bartop', (4.2, -1.3, 1.08), (3.2, 0.9, 0.08), DARK); box('barfront', (4.2, -1.75, 0.53), (3.2, 0.08, 1.05), PANEL)
for x in (3.0, 3.8, 4.6, 5.4): cyl('stool', (x, -2.2, 0.38), 0.03, 0.76, DARK, v=8); cyl('seat', (x, -2.2, 0.77), 0.18, 0.06, mat('red', (.5, .1, .1)))
for k, (x, y) in enumerate([(-5.2, -0.8), (-4.6, -0.6)]): cyl(f'bar{k}', (x, y, 0.45), 0.32, 0.9, mat('cask', (.45, .26, .12), tex='wood', scale=8)); cyl(f'hoop{k}', (x, y, 0.7), 0.335, 0.05, DARK)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.6, depth=0.01, location=(0.3, -2.8, 0.03)); rug = bpy.context.object; rug.scale = (1.4, 0.7, 1); rug.data.materials.append(mat('rug', (.45, .1, .14)))
# hanging lamp + lights
cyl('cord', (0.3, -1.6, 2.85), 0.01, 0.7, DARK, v=6); bpy.ops.mesh.primitive_cone_add(radius1=0.32, radius2=0.12, depth=0.25, location=(0.3, -1.6, 2.4)); bpy.context.object.data.materials.append(GREEN)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0.3, -1.6, 2.28)); bpy.context.object.data.materials.append(GLOW)
bpy.ops.object.light_add(type='POINT', location=(0.3, -1.6, 2.2)); L = bpy.context.object.data; L.energy = 260; L.color = (1, .8, .55); L.shadow_soft_size = 0.4
bpy.ops.object.light_add(type='AREA', location=(0, -6, 2.4), rotation=(math.radians(80), 0, 0)); L = bpy.context.object.data; L.energy = 160; L.size = 8; L.color = (1, .85, .7)
bpy.ops.object.light_add(type='POINT', location=(-3.4, -0.4, 1.8)); L = bpy.context.object.data; L.energy = 60; L.color = (.5, .6, 1)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.05, .03, .02, 1)
# camera: a slightly low, wide view so the floor meets the back wall ~72% down the frame
bpy.ops.object.camera_add(location=(0.2, -7.6, 1.35), rotation=(math.radians(86), 0, 0)); cam = bpy.context.object; cam.data.lens = 24; sc.camera = cam
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1960, 1050; sc.render.film_transparent = False
sc.render.use_freestyle = True; fs = sc.view_layers[0].freestyle_settings; ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new('ink')
if ls.linestyle is None: ls.linestyle = bpy.data.linestyles.new('ink')
ls.linestyle.color = (0.17, 0.10, 0.08); ls.linestyle.thickness = 2.4
sc.view_settings.view_transform = 'Standard'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
print('ok', out)
