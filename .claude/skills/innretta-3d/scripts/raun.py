# Íbúðin í ljósmyndagæðum: sama líkan og í Apex Constructions (hus.json úr flytja-ut.cjs), Cycles og CC0-efni af Poly Haven.
# blender -b --factory-startup --disable-autoexec -P raun.py -- <mynd,mynd> --br 1280 --sm 48 --thr 3 [--kvold]
# blender -b … -P raun.py -- ofan --ofan --br 1240: beint ofan frá án fjarvíddar, veggir skornir í ofan.skurdur og gegnsætt utan við húsið. Ramminn er ofan.rammi í uppsetning.json.
# Mappan þarf hus.json (líkanið), uppsetning.json (sjónarhorn, ljós, skraut), efni/ og hlutir/ (Poly Haven, CC0).
import bpy, json, math, os, sys
from mathutils import Matrix, Vector
H = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[sys.argv.index('--') + 1:]
g = lambda k, d: float(A[A.index(k) + 1]) if k in A else d
MYNDIR, BR, SM, KVOLD = A[0].split(','), int(g('--br', 1280)), int(g('--sm', 48)), '--kvold' in A; OFAN = '--ofan' in A
P = math.pi
U = json.load(open(os.path.join(H, 'uppsetning.json'), encoding='utf-8'))
d = json.load(open(os.path.join(H, 'hus.json'), encoding='utf-8'))
O = U['ofan'] if OFAN else None # rammi [x, z, breidd, hæð] í metrum, skurdur, sol, birta
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
B = lambda x, y, z: Vector((x, -z, y))

def lit(h): return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4)) + (1,)
def mynd(n, litur=True):
    i = bpy.data.images.load(os.path.join(H, 'efni', n + '.jpg'), check_existing=True)
    if not litur: i.colorspace_settings.name = 'Non-Color'
    return i
def efni(nafn, litur, r, malmur=0, lakk=0, mynd_=None, st=1.0, snu=0, hsv=None, bump=0, uv=False, lita=False, ljos=0, spec=.5):
    m = bpy.data.materials.new(nafn); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = lit(litur); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = malmur
    b.inputs['Coat Weight'].default_value = lakk; b.inputs['Coat Roughness'].default_value = .03; b.inputs['Specular IOR Level'].default_value = spec
    if ljos: b.inputs['Emission Color'].default_value = lit(litur); b.inputs['Emission Strength'].default_value = ljos
    if mynd_:
        c, mp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / st,) * 3; mp.inputs['Rotation'].default_value = (0, 0, snu)
        L.new(c.outputs['UV' if uv else 'Object'], mp.inputs['Vector'])
        def t(k, l):
            i = N.new('ShaderNodeTexImage'); i.image = mynd(f'{mynd_}_{k}', l); L.new(mp.outputs['Vector'], i.inputs['Vector'])
            if not uv: i.projection = 'BOX'; i.projection_blend = .2
            return i
        u = t('diff', True).outputs['Color']
        h = N.new('ShaderNodeHueSaturation'); s, v = hsv or (1, 1); h.inputs['Saturation'].default_value = 0 if lita else s; h.inputs['Value'].default_value = v; L.new(u, h.inputs['Color']); u = h.outputs['Color']
        if lita:
            x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; L.new(u, x.inputs['A']); x.inputs['B'].default_value = lit(litur); u = x.outputs['Result']
        L.new(u, b.inputs['Base Color'])
        q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = r; q.use_clamp = True; L.new(t('rough', False).outputs['Color'], q.inputs[0]); L.new(q.outputs[0], b.inputs['Roughness'])
        if uv: n = N.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value = bump; L.new(t('nor_gl', False).outputs['Color'], n.inputs['Color'])
        else: n = N.new('ShaderNodeBump'); n.inputs['Strength'].default_value = bump; n.inputs['Distance'].default_value = .002; L.new(t('diff', False).outputs['Color'], n.inputs['Height'])
        L.new(n.outputs['Normal'], b.inputs['Normal'])
    elif bump: # örlítil áferð á málningu
        k, n, c = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'), N.new('ShaderNodeTexCoord'); k.inputs['Scale'].default_value = 260; L.new(c.outputs['Object'], k.inputs['Vector'])
        n.inputs['Strength'].default_value = bump; n.inputs['Distance'].default_value = .001; L.new(k.outputs[0], n.inputs['Height']); L.new(n.outputs['Normal'], b.inputs['Normal'])
    return m
def gler():
    m = bpy.data.materials.new('gler'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
    o, x, t, s, f = (N.new('ShaderNode' + k) for k in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'BsdfGlossy', 'Fresnel')); s.inputs['Roughness'].default_value = 0; f.inputs['IOR'].default_value = 1.45
    t.inputs['Color'].default_value = (.96, .98, .97, 1); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = .55; L.new(f.outputs[0], q.inputs[0]); L.new(q.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(s.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs[0]); return m
def flisar():
    m = efni('flisar', 'cdb496', .35); N, L = m.node_tree.nodes, m.node_tree.links; c, k = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexBrick'); k.offset = 0; k.squash = 1
    for a, v in (('Color1', 'cdb496'), ('Color2', 'c6ac8d'), ('Mortar', 'e2d6c6')): k.inputs[a].default_value = lit(v)
    for a, v in (('Scale', 1), ('Mortar Size', .002), ('Brick Width', .6), ('Row Height', .6)): k.inputs[a].default_value = v
    L.new(c.outputs['Object'], k.inputs['Vector']); L.new(k.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); return m

# efni, ávöl brún í metrum (0 = engin)
E = {
    'parket': (efni('parket', 'd8c6ab', .55, mynd_='oak_wood_planks', st=1.875, hsv=(.55, 1.25), bump=.4, uv=True), 0), 'flisar': (flisar(), 0), # hvít eik: borðin 50% breiðari en í myndinni sjálfri
    'hnota': (efni('hnota', '6e4a30', .8, mynd_='hnotuflisar', st=1.2, bump=.9), 0), 'steypa': (efni('steypa', '8b98a7', .88, bump=.3), .004),
    'veggur': (efni('veggur', 'd9d1c4', .7, bump=.12), 0), 'loft': (efni('loft', 'f4f3f0', .85, bump=.1), 0), 'litur_f6f5f2': (efni('loft2', 'f4f3f0', .85, bump=.1), 0),
    'hvitt': (efni('hvitt', 'f2f1ee', .32), .0015), 'front': (efni('hahvitt', 'f4f4f2', .12, lakk=1), .0012), 'skuggi': (efni('skuggi', '8d9398', .6), .001), 'postulin': (efni('postulin', 'f6f6f4', .08, lakk=1), .012),
    'birki': (efni('birki', 'dcbd8e', .55, mynd_='oak_veneer_01', st=1, hsv=(.8, 1.15), bump=.15), .002), 'bambus': (efni('bambus', 'd8bb8c', .5, mynd_='oak_veneer_01', st=.5, hsv=(.85, 1.15), bump=.1), .003), 'bordplata': (efni('bordplata', 'd3b183', .5, mynd_='oak_veneer_01', st=.9, snu=P / 2, hsv=(.9, 1.15), bump=.15), .002),
    'pallur': (efni('tre', 'a9805a', .8, mynd_='oak_wood_planks', st=.9, hsv=(.6, .8), bump=.5), .003), 'gler': (gler(), 0), 'stal': (efni('stal', 'b9bec2', .28, malmur=1), .002), 'krom': (efni('krom', 'e6e9ec', .06, malmur=1), .002), 'gull': (efni('gull', 'c79a4b', .22, malmur=1), .0008), 'loftstong': (efni('stong', 'c79a4b', .22, malmur=1), 0),
    'skjar': (efni('skjar', '07080a', .09, lakk=1), .002), 'dokkt': (efni('dokkt', '17191c', .35), .002), 'svartgler': (efni('svartgler', '050607', .03, lakk=1), .002), 'hvittgler': (efni('hvittgler', 'f3f7f6', .03, lakk=1), .002),
    'tau': (efni('tau', 'b9a78f', 1, mynd_='rough_linen', st=.35, hsv=(0, 1.5), lita=True, bump=.6, spec=.2), .035), 'taupudi': (efni('taupudi', 'c6b6a0', 1, mynd_='rough_linen', st=.35, hsv=(0, 1.5), lita=True, bump=.6, spec=.2), .045),
    'lin': (efni('lin', 'f2f0ea', 1, mynd_='rough_linen', st=.4, hsv=(0, 1.55), lita=True, bump=.5, spec=.2), .03), 'ull': (efni('ull', '7e9bb0', 1, mynd_='rough_linen', st=.3, hsv=(0, 1.5), lita=True, bump=.9, spec=.1), .02), 'pudi': (efni('pudi', 'eef0f1', 1, mynd_='rough_linen', st=.35, hsv=(0, 1.5), lita=True, bump=.5, spec=.2), .05),
    'spegill': (efni('spegill', 'f2f4f4', .01, malmur=1), 0), 'flis': (efni('flis', 'b8ada0', .3), .002), 'ljos': (efni('ljos', 'ffdcae', .5, ljos=0 if OFAN else 14 if KVOLD else 4), 0), 'grodur': (efni('grodur', '4f8757', .6), 0),
}
if OFAN: # séð ofan frá í jöfnu ljósi þurfa gólfin meiri lit en innan frá, svo þau skilji sig frá hvítu innréttingunum
    E['gler'] = (efni('gler_ofan', 'c3dbe2', .15), 0) # séð ofan á rönd sést glært gler ekki
    for k, (me_, v_, *tonn) in O.get('tonar', {}).items(): # mettun, birta og tónn (.5 = óbreyttur)
        for n in E[k][0].node_tree.nodes:
            if n.type == 'HUE_SAT': n.inputs['Saturation'].default_value = me_; n.inputs['Value'].default_value = v_; n.inputs['Hue'].default_value = tonn[0] if tonn else .5
            if n.type == 'TEX_BRICK':
                for q in ('Color1', 'Color2', 'Mortar'): r_, g_, b_, _ = n.inputs[q].default_value; gr = (r_ + g_ + b_) / 3; n.inputs[q].default_value = tuple((gr + (w_ - gr) * me_) * v_ for w_ in (r_, g_, b_)) + (1,)
SLEPPA = {'toppur', 'grodur'}
gluggar = []
def bita(p):
    """Skiptir þríhyrningasúpunni aftur í kassa og sívalninga, svo brúnir hvers hlutar geti orðið ávalar."""
    v = [tuple(p[i:i + 3]) for i in range(0, len(p), 3)]; i = 0
    while i < len(v):
        for n in (36, 336):
            if i + n <= len(v) and len(set(v[i:i + n])) in ((8,) if n == 36 else (57, 58)): yield v[i:i + n]; i += n; break
        else: yield v[i:i + 3]; i += 3
for k, e in d['ut'].items():
    if k in SLEPPA: continue
    if k not in E: # annar litur en í fyrsta húsinu: sléttur flötur í sama lit
        lt = str(e.get('litur') or 'cccccc').lstrip('#'); print('EFNI VANTAR', k); E[k] = (efni(k, lt, .6), 0)
    hn, fl = [], []; kulur = []
    for nr, c in enumerate(bita(e['p'])):
        if OFAN: # loft, ljósakrónur og efri skápar víkja, hitt er skorið í sömu hæð
            if min(q[1] for q in c) >= O['skurdur'] - .02 and not (k in ('stal', 'krom') and max(q[1] for q in c) < 2.1) or min(q[2] for q in c) + max(q[2] for q in c) >= 2 * d['hus']['plata'][3]: continue
            sk = O['skurdur'] - (nr % 40) * .0004; c = c if min(q[1] for q in c) >= sk else [(q[0], min(q[1], sk), q[2]) for q in c]
        s = {}; mi = [(min(q[i] for q in c) + max(q[i] for q in c)) / 2 for i in range(3)]; ey = (nr % 7) * .00012 if E[k][1] and len(c) > 3 else 0 # hlutir sem liggja hvor ofan í öðrum mega ekki deila fleti, annars verður hann svartur
        for a in range(0, len(c), 3):
            f = []
            for q in c[a:a + 3]:
                if q not in s: s[q] = len(hn); hn.append(B(*(w - ey * ((w > o) - (w < o)) for w, o in zip(q, mi))))
                f.append(s[q])
            if len(set(f)) == 3: fl.append(f)
        if k == 'gler' and len(s) == 8:
            lo, hi = [min(q[i] for q in s) for i in range(3)], [max(q[i] for q in s) for i in range(3)]
            if (hi[1] - lo[1]) > .5: gluggar.append((lo, hi))
        if k == 'ljos' and len(c) > 3: # perur verða kúlur
            lo, hi = [min(q[i] for q in s) for i in range(3)], [max(q[i] for q in s) for i in range(3)]
            if max(a - b for a, b in zip(hi, lo)) < 1.3 * min(a - b for a, b in zip(hi, lo)): kulur.append(([(a + b) / 2 for a, b in zip(lo, hi)], (hi[0] - lo[0]) / 2)); del fl[-len(c) // 3:]
    me = bpy.data.meshes.new(k); me.from_pydata(hn, [], fl); me.update(); o = bpy.data.objects.new(k, me); S.collection.objects.link(o); m, br = E[k]; me.materials.append(m)
    if OFAN and k == 'veggur': # skurðurinn í veggjunum er dökkur svo herbergin lesist
        me.materials.append(efni('skurdur', O.get('veggir', '2f4560'), .7))
        for f in me.polygons:
            if f.normal.z > .9 and f.center.z > O['skurdur'] - .05: f.material_index = 1
    for mi, ra in kulur: bpy.ops.mesh.primitive_uv_sphere_add(radius=ra, location=B(*mi), segments=32, ring_count=20); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m)
    if k == 'parket':
        uv = me.uv_layers.new(name='UV')
        for l in me.loops: c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.y, c.x) # fjalirnar liggja að stofuglugganum
    if br:
        w = o.modifiers.new('flatt', 'DECIMATE'); w.decimate_type = 'DISSOLVE'; w.angle_limit = .02
        w = o.modifiers.new('brun', 'BEVEL'); w.width = br; w.segments = 4 if br > .01 else 2; w.limit_method = 'ANGLE'; w.angle_limit = .6; w.use_clamp_overlap = True; w.harden_normals = False
        for f in me.polygons: f.use_smooth = True
        w = o.modifiers.new('slett', 'WEIGHTED_NORMAL'); w.keep_sharp = True

# Plantan í líkaninu víkur fyrir raunverulegri plöntu á sama stað og í sömu hæð.
def saekja(n, x, y, z, haed, snu=0, adeins=None):
    fyrir = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(H, 'hlutir', n, n + '.gltf')); ny = [o for o in bpy.data.objects if o not in fyrir]
    if adeins: # skráin geymir nokkur afbrigði hlið við hlið
        for o in [o for o in ny if not o.name.split('.')[0].endswith(adeins)]: ny.remove(o); bpy.data.objects.remove(o)
    bpy.context.view_layer.update(); ho = [o.matrix_world @ Vector(c) for o in ny if o.type == 'MESH' for c in o.bound_box]; lo, hi = [Vector([f(c[i] for c in ho) for i in range(3)]) for f in (min, max)]; s = haed / (hi.z - lo.z); mi = (lo + hi) / 2
    M = Matrix.Translation(B(x, y, z)) @ Matrix.Rotation(snu, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation(-Vector((mi.x, mi.y, lo.z)))
    for o in ny:
        if not o.parent: o.matrix_world = M @ o.matrix_world
    print(n, 'stærð', [round(q * s, 2) for q in hi - lo])
gp = d['ut'].get('grodur', {}).get('p'); X, Y, Z = (gp[0::3], gp[1::3], gp[2::3]) if gp else ((), (), ())
if gp: saekja('pachira_aquatica_01', (min(X) + max(X)) / 2, min(Y) - .03, (min(Z) + max(Z)) / 2, max(Y) - min(Y) + .1, adeins='_d')
for h in [] if OFAN else U['hlutir']: saekja(*h) # skraut og gardínur verða að blettum séð ofan frá

# Þunnar gardínur: x frá og til, z og hæð.
gm = efni('gardina', 'f7f5f0', .9); gb = gm.node_tree.nodes['Principled BSDF']; gN, gL = gm.node_tree.nodes, gm.node_tree.links; gt, gx = gN.new('ShaderNodeBsdfTranslucent'), gN.new('ShaderNodeMixShader'); gt.inputs[0].default_value = (.95, .93, .88, 1); gx.inputs[0].default_value = .55
gL.new(gb.outputs[0], gx.inputs[1]); gL.new(gt.outputs[0], gx.inputs[2]); gL.new(gx.outputs[0], gN['Material Output'].inputs[0])
for x0, x1, gz, gh in [] if OFAN else U['gardinur']:
    n = 160; hn = [B(x0 + (x1 - x0) * i / n, y, gz + .035 * math.sin(i / n * (x1 - x0) * 62 + .6 * math.sin(i * .11)) * (1 if y else 1.25)) for y in (.015, gh) for i in range(n + 1)]
    me = bpy.data.meshes.new('gardina'); me.from_pydata(hn, [], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)]); o = bpy.data.objects.new('gardina', me); S.collection.objects.link(o); me.materials.append(gm)
    for f in me.polygons: f.use_smooth = True

# Ljós: himinn, sól og gluggar sem vísa Cycles á birtuna.
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']
if OFAN: bg.inputs['Color'].default_value = (.93, .97, 1, 1); bg.inputs['Strength'].default_value = O.get('himinn', .6)
elif KVOLD: bg.inputs['Color'].default_value = (.012, .02, .045, 1); bg.inputs['Strength'].default_value = 1
else:
    t = N.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load('C:/projects/3d-safn/polyhaven/kloofendal_48d_partly_cloudy_puresky/kloofendal_48d_partly_cloudy_puresky.hdr'); L.new(t.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.1
    sl = bpy.data.lights.new('sol', 'SUN'); sl.energy = 3.2; sl.angle = .02; sl.color = (1, .93, .82); so = bpy.data.objects.new('sol', sl); S.collection.objects.link(so)
    so.rotation_euler = (B(0, 0, 0) - B(*U['sol'])).to_track_quat('-Z', 'Y').to_euler()
if OFAN: # mjúkur skuggi, engir sólargeislar á gólfi
    sl = bpy.data.lights.new('sol', 'SUN'); sl.energy = O.get('solstyrkur', 2.4); sl.angle = O.get('mykt', .2); sl.color = (1, .97, .92); so = bpy.data.objects.new('sol', sl); S.collection.objects.link(so); so.rotation_euler = (-B(*O['sol'])).to_track_quat('-Z', 'Y').to_euler()
else: bpy.ops.mesh.primitive_plane_add(size=300, location=(5, -5, -3)); bpy.context.object.data.materials.append(efni('jord', '8f9689', .95))
n = 0; X0, Z0, X1, Z1 = d['hus']['plata']
for lo, hi in () if OFAN else gluggar:
    dx, dz = hi[0] - lo[0], hi[2] - lo[2]; mx, my, mz = [(a + b) / 2 for a, b in zip(lo, hi)]
    if dx < .1 and dz > .4 and (mx < X0 + .3 or mx > X1 - .3): b_, r_ = dz, (1 if mx < X0 + 1 else -1, 0)
    elif dz < .1 and dx > .4 and (mz < Z0 + .3 or mz > Z1 - .3): b_, r_ = dx, (0, 1 if mz < Z0 + 1 else -1)
    else: continue
    al = bpy.data.lights.new('gluggi', 'AREA'); al.shape = 'RECTANGLE'; al.size = b_; al.size_y = hi[1] - lo[1]; al.cycles.is_portal = True; ao = bpy.data.objects.new('gluggi', al); S.collection.objects.link(ao)
    ao.location = B(mx + r_[0] * .03, my, mz + r_[1] * .03); ao.rotation_euler = B(r_[0], 0, r_[1]).to_track_quat('-Z', 'Y').to_euler(); n += 1
print('gluggar', n)
if KVOLD:
    for x, y, z, wa, st in U['lampar']:
        al = bpy.data.lights.new('lampi', 'AREA'); al.shape = 'DISK'; al.size = st; al.energy = wa; al.color = (1, .78, .55); ao = bpy.data.objects.new('lampi', al); S.collection.objects.link(ao); ao.location = B(x, y, z)

S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = SM; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.max_bounces = 10; C.diffuse_bounces = 5; C.glossy_bounces = 5; C.transparent_max_bounces = 16; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 6; C.blur_glossy = .5
S.render.threads_mode = 'FIXED'; S.render.threads = int(g('--thr', 3)) # einn kjarni eftir fyrir Plex
S.render.resolution_x = BR; S.render.resolution_y = int(BR * .625); S.render.image_settings.file_format = 'PNG'
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.use_persistent_data = True
c = bpy.data.cameras.new('c'); c.clip_start = .05; co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
if OFAN:
    x, z, b_, h_ = O['rammi']; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = b_; c.clip_end = 50; co.matrix_world = Matrix.Translation(B(x + b_ / 2, 20, z + h_ / 2))
    S.render.resolution_y = round(BR * h_ / b_); S.render.film_transparent = True; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.exposure = O.get('birta', 0)
    S.render.filepath = os.path.join(H, 'ut', f'ofan-{BR}.png'); bpy.ops.render.render(write_still=True); print('BÚIÐ', S.render.filepath); MYNDIR = []
for m in MYNDIR:
    x, z, snu, h, mm, *ev = U['sjonarhorn'][m]; c.lens = mm; S.view_settings.exposure = 1.1 if KVOLD else ev[0] if ev else U.get('birta', 1.9); co.matrix_world = Matrix.Translation(B(x, h, z)) @ (Matrix.Rotation(P / 2, 4, 'X') @ Matrix.Rotation(snu, 4, 'Y') @ Matrix.Rotation(-.04, 4, 'X'))
    S.render.filepath = os.path.join(H, 'ut', f"{m}{'-kvold' if KVOLD else ''}-{BR}.png"); bpy.ops.render.render(write_still=True); print('BÚIÐ', S.render.filepath)
