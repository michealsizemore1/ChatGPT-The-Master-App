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

for o in sc.objects:
    if o.type == 'LIGHT':
        L = o.data
        if L.type in ('POINT', 'SPOT'):
            L.shadow_soft_size = 0.35
        # the kit's intensities were tuned for three.js; LIGHT_W watts per unit of three.js intensity
        L.energy *= LIGHT_W if L.type != 'SUN' else 3

w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.20, 0.16, 0.13, 1)
bg.inputs[1].default_value = 0.6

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
sc.render.filepath = out
sc.render.image_settings.file_format = 'PNG'
t0 = time.time()
bpy.ops.render.render(write_still=True)
print('render', round(time.time() - t0, 1), 's', flush=True)
