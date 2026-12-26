"""Render a posed scene from render3d.py's glb mode in Blender (Cycles, CPU).
python3 render_glb.py scene.glb out.png [samples=48] [width=1280] [height=720]
Needs `pip install bpy` (Blender as a Python module). Upgrades the kit's simple materials:
skin gets subsurface scattering, cloth gets sheen and roughness, hair cards keep their alpha,
point lights get a soft radius, and a dim warm world light stands in for the kit's ambient lights."""
import sys, time, bpy

glb, out = sys.argv[1], sys.argv[2]
samples = int(sys.argv[3]) if len(sys.argv) > 3 else 48
W = int(sys.argv[4]) if len(sys.argv) > 4 else 1280
H = int(sys.argv[5]) if len(sys.argv) > 5 else 720
import os
LIGHT_W = float(os.environ.get('LIGHT_W', 80))

bpy.ops.wm.read_factory_settings(use_empty=True)
t0 = time.time()
bpy.ops.import_scene.gltf(filepath=glb, export_import_convert_lighting_mode='RAW')
print('import', round(time.time() - t0, 1), 's', flush=True)
sc = bpy.context.scene

cams = [o for o in sc.objects if o.type == 'CAMERA']
cam = next((o for o in cams if 'shotcam' in o.name), cams[0] if cams else None)
sc.camera = cam


def bsdf_of(mat):
    if not mat or not mat.use_nodes:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def setin(b, names, v):
    for n in names:
        if n in b.inputs:
            b.inputs[n].default_value = v
            return


for mat in bpy.data.materials:
    b = bsdf_of(mat)
    if not b:
        continue
    nm = mat.name.lower()
    if 'skin' in nm:
        setin(b, ['Subsurface Weight', 'Subsurface'], 0.25)
        setin(b, ['Subsurface Radius'], (0.9, 0.35, 0.2))
        setin(b, ['Subsurface Scale'], 0.012)
        setin(b, ['Roughness'], 0.5)
        setin(b, ['Specular IOR Level', 'Specular'], 0.35)
        setin(b, ['Coat Weight'], 0.04)
    elif 'cloth' in nm or 'jacket' in nm:
        setin(b, ['Roughness'], 0.85)
        setin(b, ['Sheen Weight', 'Sheen'], 0.5)
        setin(b, ['Specular IOR Level', 'Specular'], 0.2)
    elif 'strand' in nm or 'hair' in nm:
        # the hair-card picture only carries the strand shape (alpha); its colour darkened the hair, so use the vertex colour alone
        nt = mat.node_tree
        for lk in list(nt.links):
            if lk.to_node == b and lk.to_socket.name == 'Base Color':
                nt.links.remove(lk)
        ca = nt.nodes.new('ShaderNodeVertexColor')
        nt.links.new(ca.outputs['Color'], b.inputs['Base Color'])
        setin(b, ['Roughness'], 0.45)
        setin(b, ['Specular IOR Level', 'Specular'], 0.3)
        mat.blend_method = 'HASHED' if hasattr(mat, 'blend_method') else None
    elif 'eye' in nm:
        setin(b, ['Roughness'], 0.05)
        setin(b, ['Coat Weight'], 0.8)

# single-sided surfaces (three.js FrontSide) are see-through from behind, as in the kit (rooms seen from outside the wall)
for mat in bpy.data.materials:
    if not getattr(mat, 'use_backface_culling', False) or not mat.use_nodes:
        continue
    nt = mat.node_tree
    mo = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not mo or not mo.inputs['Surface'].links:
        continue
    src = mo.inputs['Surface'].links[0].from_socket
    geo = nt.nodes.new('ShaderNodeNewGeometry'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(geo.outputs['Backfacing'], mx.inputs[0]); nt.links.new(src, mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], mo.inputs['Surface'])

for o in sc.objects:
    if o.type == 'LIGHT':
        L = o.data
        if L.type in ('POINT', 'SPOT'):
            L.shadow_soft_size = 0.35
        # the kit's intensities were tuned for three.js; LIGHT_W watts per unit of three.js intensity
        L.energy *= LIGHT_W if L.type != 'SUN' else 3

# world: the kit's sky colour where the camera sees it, its ambient/hemisphere light everywhere else (scene extras from M3D.glb)
ex = {k: sc[k] for k in sc.keys()} if hasattr(sc, 'keys') else {}
amb = list(ex.get('amb') or [0.25, 0.2, 0.16]); sky = list(ex.get('sky') or [0.2, 0.16, 0.13])
AMB_K = float(os.environ.get('AMB_K', 1.0))
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
bg.inputs[0].default_value = (min(1, amb[0] * 0.5), min(1, amb[1] * 0.5), min(1, amb[2] * 0.5), 1)
bg.inputs[1].default_value = AMB_K
bg2 = nt.nodes.new('ShaderNodeBackground'); bg2.inputs[0].default_value = (sky[0], sky[1], sky[2], 1); bg2.inputs[1].default_value = 1.0
lp = nt.nodes.new('ShaderNodeLightPath'); mx = nt.nodes.new('ShaderNodeMixShader')
wout = next(n for n in nt.nodes if n.type == 'OUTPUT_WORLD')
nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); nt.links.new(bg.outputs[0], mx.inputs[1]); nt.links.new(bg2.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], wout.inputs['Surface'])
print('world amb', amb, 'sky', sky, flush=True)

sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = samples
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
sc.view_settings.look = 'None'
sc.render.film_transparent = True   # empty background → the kit's own sky is put behind it
sc.render.filepath = out
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
t0 = time.time()
bpy.ops.render.render(write_still=True)
print('render', round(time.time() - t0, 1), 's', flush=True)
