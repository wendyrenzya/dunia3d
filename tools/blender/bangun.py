# Bangunan dan properti: python3 -I bangun.py [saringan nama, dipisah koma]. Hasil models/dunia/<nama>.glb dan .webp.
# Tiap model disusun dari balok bertakik, lalu cahaya langit, bayangan sela, dan pantulan warna dipanggang ke satu tekstur.
# Satuan 1 = 1 tile. x ke kanan, y ke belakang (depan = y negatif), z ke atas. Titik nol di tengah tapak.
import sys,os,math,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, bmesh, cv2
from glb import GLB
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'); KE=R+'/models/dunia'; os.makedirs(KE,exist_ok=True); saring=sys.argv[1] if len(sys.argv)>1 else ''
pi=math.pi
def lin(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
# bahan: warna, ragam (bintik), pola bata/papan/ubin (lebar, tinggi, arah), nyala
BH=dict(krem=('#f0e2c8',.06),putih=('#f1eee6',.05),putih2=('#ffffff',.02),biru_muda=('#cfdfe8',.05),biru_tua=('#5f7e9a',.06),hijau_muda=('#cfe3c4',.05),hijau_tua=('#6d9468',.06),bata_oranye=('#d08a58',.07),merah=('#c8463c',.06),kuning=('#f0c04a',.05),
 merah_muda=('#eab7a8',.05),abu=('#b8b4ac',.08),abu_tua=('#6d6f76',.08),beton=('#a9a59c',.14),besi=('#4a5058',.08),seng=('#93a3ab',.12,('papan_t',.16,9)),hitam=('#25272e',.04),aspal=('#4c4f56',.12),
 genteng=('#566272',.16,('papan',.30,.125)),genteng_tepi=('#3c4552',.08),kayu=('#a9743f',.10,('papan_l',2.4,.22)),kayu_tua=('#6b4428',.12),kayu_terang=('#cf9d62',.10),papan=('#b98a54',.12,('papan',2.6,.20)),papan_merah=('#9c5a3c',.12,('papan',2.6,.20)),
 keramik=('#e6ded0',.05,('ubin',.5,.5)),bata=('#b8674a',.12,('papan',.34,.13)),daun=('#4f8f3c',.22),daun2=('#79b04a',.2),tanah_liat=('#c0633a',.08),kain_oranye=('#ee8a3c',.05),kain_ungu=('#7a68b8',.05),kain_hijau=('#5f9a7c',.05),kain_biru=('#4f7fb0',.05),kain_merah=('#b8505a',.05),
 kain_putih=('#f4efe6',.04),mikrolet=('#3b8fd0',.03),kaca=('#38566a',.05),lampu=('#ffd890',0,None,1.0),layar=('#7fe8ff',0,None,1.0),layar2=('#a8b8ff',.35,None,.9),lampu_merah=('#ff5a4a',0,None,1.0),emas=('#e0ac3c',.05),jala=('#7a9a94',.15),
 roti=('#d9a35c',.2),apel=('#d8503c',.15),jeruk=('#f09a30',.12),sayur=('#6aa848',.2),ikan=('#9fb4c4',.12),laut=('#2d6f94',.05),rumput=('#6f9440',.2),batu=('#9a9489',.14,('papan',.62,.3)),batu2=('#7d776f',.14),gelap0=('#4a3f4c',0,None,1.),gelap1=('#30283a',0,None,1.),gelap2=('#1b1526',0,None,1.),gelap3=('#0c0914',0,None,1.),gelap4=('#040308',0,None,1.),karpet=('#a84a48',.08),karpet2=('#4f6a90',.08))
_m={}
def bahan(n):
    if n in _m: return _m[n]
    w,rg=BH[n][:2]; pola=BH[n][2] if len(BH[n])>2 else None; ny=BH[n][3] if len(BH[n])>3 else 0
    m=bpy.data.materials.new(n); m.use_nodes=True; T=m.node_tree; N=T.nodes; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0; L=T.links
    geo=N.new('ShaderNodeNewGeometry'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=5.5; ns.inputs['Detail'].default_value=5; L.new(geo.outputs['Position'],ns.inputs['Vector'])
    hsv=N.new('ShaderNodeHueSaturation'); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=1-rg*1.6; mr.inputs['To Max'].default_value=1+rg*1.2
    L.new(ns.outputs[0],mr.inputs['Value']); L.new(mr.outputs[0],hsv.inputs['Value']); hsv.inputs['Color'].default_value=(*lin(w),1)
    if pola:
        br=N.new('ShaderNodeTexBrick'); c=np.array(lin(w)); br.inputs['Color1'].default_value=(*c,1); br.inputs['Color2'].default_value=(*(c*.80),1); br.inputs['Mortar'].default_value=(*(c*.42),1); br.inputs['Scale'].default_value=1; br.inputs['Mortar Size'].default_value=.011; br.inputs['Mortar Smooth'].default_value=.3; br.inputs['Bias'].default_value=0
        br.inputs['Brick Width'].default_value=pola[1]; br.inputs['Row Height'].default_value=pola[2]; sp=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'],sp.inputs[0]); cb=N.new('ShaderNodeCombineXYZ'); ad=N.new('ShaderNodeMath'); L.new(sp.outputs[0],ad.inputs[0]); L.new(sp.outputs[1],ad.inputs[1])
        if pola[0] in('papan','papan_t'): L.new(ad.outputs[0],cb.inputs[0]); L.new(sp.outputs[2],cb.inputs[1])
        else: L.new(sp.outputs[0],cb.inputs[0]); L.new(sp.outputs[1],cb.inputs[1])
        if pola[0]=='ubin': br.offset=0
        L.new(cb.outputs[0],br.inputs['Vector']); L.new(br.outputs['Color'],hsv.inputs['Color'])
    pz=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'],pz.inputs[0]); kt=N.new('ShaderNodeMapRange'); kt.interpolation_type='SMOOTHSTEP'; kt.inputs['From Max'].default_value=.75; kt.inputs['To Min'].default_value=.70; ml=N.new('ShaderNodeVectorMath'); ml.operation='SCALE'   # kaki dinding dan tiang lebih kusam
    ad2=N.new('ShaderNodeMath'); ad2.operation='MULTIPLY_ADD'; L.new(ns.outputs[0],ad2.inputs[0]); ad2.inputs[1].default_value=-.6; L.new(pz.outputs[2],ad2.inputs[2]); of=N.new('ShaderNodeMath'); L.new(ad2.outputs[0],of.inputs[0]); of.inputs[1].default_value=.3; L.new(of.outputs[0],kt.inputs['Value']); L.new(hsv.outputs[0],ml.inputs[0]); L.new(kt.outputs[0],ml.inputs['Scale']); L.new(ml.outputs[0],b.inputs['Base Color'])
    if ny: L.new(hsv.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=ny; b.inputs['Base Color'].default_value=(0,0,0,1); L.remove(b.inputs['Base Color'].links[0])
    m['nyala']=1 if ny else 0; _m[n]=m; return m
OB=[]
def jadi(bm,mt,x,y,z,rx=0,ry=0,rz=0,halus=False):
    me=bpy.data.meshes.new('b'); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(bahan(mt))
    if halus: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new('b',me); o.location=(x,y,z); o.rotation_euler=(rx,ry,rz); bpy.context.collection.objects.link(o); OB.append(o); return o
def K(x,y,z,w,d,h,mt,bev=.025,rx=0,ry=0,rz=0):   # balok: tengah x,y; alas z
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts); b=min(bev,.3*min(w,d,h))
    if b>.004: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b,segments=1,affect='EDGES')
    return jadi(bm,mt,x,y,z+h/2,rx,ry,rz)
def S(x,y,z,r,h,mt,r2=None,seg=14,rx=0,ry=0,rz=0):   # silinder: alas z (tegak)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); o=jadi(bm,mt,x,y,z+h/2,rx,ry,rz); 
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def Bl(x,y,z,r,mt,s=(1,1,1),det=2):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=det,radius=r); bmesh.ops.scale(bm,vec=s,verts=bm.verts); return jadi(bm,mt,x,y,z,halus=True)
def poli(vs,fs,mt,x=0,y=0,z=0,rz=0):
    bm=bmesh.new(); V=[bm.verts.new(v) for v in vs]; [bm.faces.new([V[i] for i in f]) for f in fs]; return jadi(bm,mt,x,y,z,rz=rz)
def limas(x,y,z,w,d,h,mt='genteng',baris=9):   # atap limas bertingkat genteng
    run=d/2
    for k in range(baris):
        a,b=k/baris,(k+1)/baris; w1,d1=w-2*run*a+.06,d-2*run*a+.06; w2,d2=w-2*run*b,max(.05,d-2*run*b); z1,z2=h*a-.03,h*b
        P=[(sx*w1/2,sy*d1/2,z1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]+[(sx*w2/2,sy*d2/2,z2) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
        poli(P,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mt,x,y,z)
    K(x,y,z+h-.03,w-d+.1,.14,.1,'genteng_tepi',.03)
def pelana(x,y,z,w,d,h,mt='genteng',dd='krem',baris=9,arah=0):   # atap pelana, bubungan sejajar x (arah 0) atau y (arah 1)
    if arah: w,d=d,w
    n=len(OB); sl=math.atan2(h,d/2); L=math.hypot(h,d/2)/baris
    for s in(-1,1):
        for k in range(baris):
            t=(k+.5)/baris; K(0,s*(d/2)*(1-t),h*t-.02+.03,w,L*1.12,.07,mt,.012,rx=-s*(sl-.05) if s>0 else (sl-.05))
    K(0,0,h-.01,w+.04,.18,.12,'genteng_tepi',.04)
    a=w/2-.22
    for s in(-1,1): poli([(s*a,-d/2+.2,-.02),(s*a,d/2-.2,-.02),(s*a,0,h-.10),(s*(a-.12),-d/2+.2,-.02),(s*(a-.12),d/2-.2,-.02),(s*(a-.12),0,h-.10)],[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],dd)
    from mathutils import Matrix
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(pi/2 if arah else 0,4,'Z')
    for o in OB[n:]: o.matrix_world=M@o.matrix_basis
def jendela(x,y,z,w,h,tirai='kain_putih',rz=0,mati=False,bk='putih'):   # menghadap depan
    n=len(OB); K(0,0,0,w+.16,.08,h+.16,bk); K(0,-.03,.08,w,.05,h,'kaca' if mati else 'lampu',.004); K(0,-.06,.08,.04,.05,h,bk,.005); K(0,-.06,.08+h*.55,w,.05,.04,bk,.005)
    if not mati:
        for s in(-1,1): K(s*w*.38,-.055,.08,w*.22,.03,h,tirai,.01)
    K(0,-.07,-.05,w+.28,.2,.07,bk); geser(n,x,y,z,rz)
def pintu(x,y,z,w=.95,h=2.1,mt='kayu_tua',bk='putih',rz=0):
    n=len(OB); K(0,0,0,w+.2,.1,h+.12,bk); K(0,-.04,0,w,.07,h,mt); 
    for k in range(2): K(0,-.08,.25+k*.95,w*.66,.03,.75,mt,.02)
    Bl(w*.34,-.12,h*.47,.045,'emas'); geser(n,x,y,z,rz)
def geser(n,x,y,z,rz=0):
    from mathutils import Matrix
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')
    for o in OB[n:]: o.matrix_world=M@o.matrix_basis
def tanaman(x,y,z,s=1,mt='daun'):
    S(x,y,z,.13*s,.24*s,'tanah_liat',.17*s); r=np.random.default_rng(int(abs(x*91+y*37)*10)+3)
    for i in range(34):   # helai daun melengkung ke luar
        a=i*2.4+r.uniform(-.3,.3); u=(i+.5)/34; e=1.35-1.25*u+r.uniform(-.1,.1); L=s*r.uniform(.24,.34); w=L*.26; q=[(0,0,0),(L*.5*math.cos(e),-w,L*.5*math.sin(e)),(L*math.cos(e*.55),0,L*math.sin(e*.55)),(L*.5*math.cos(e),w,L*.5*math.sin(e)),(L*.5*math.cos(e),0,L*.5*math.sin(e)+w*.25)]
        poli(q,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],(mt,'daun2')[i%2],x+math.cos(a)*.05*s,y+math.sin(a)*.05*s,z+.23*s,rz=a)
def pagar(x0,x1,y,mt='putih',jr='besi',h=.95):
    K((x0+x1)/2,y,0,x1-x0,.14,.36,mt)
    for x in np.arange(x0+.1,x1-.05,.16): K(x,y,.36,.035,.035,h-.45,jr,.004)
    K((x0+x1)/2,y,h-.14,x1-x0,.05,.05,jr,.01)
def tulis(t,x,y,z,u,mt):   # papan nama: huruf menghadap depan, berpusat di x, alas z
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.size=u; c.align_x='CENTER'; c.extrude=.012; c.offset=u*.035; c.resolution_u=2; o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); me=bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); bm=bmesh.new(); bm.from_mesh(me); me.materials.clear(); jadi(bm,mt,x,y,z,rx=pi/2)
def lampu_dinding(x,y,z): K(x,y,z,.14,.14,.22,'besi'); K(x,y-.03,z+.03,.12,.14,.14,'lampu',.01)
def ac(x,y,z,rz=0): n=len(OB); K(0,0,0,.6,.28,.44,'putih'); S(-.08,-.15,.22,.16,.02,'besi',rx=pi/2); geser(n,x,y,z,rz)
B={}
def model(uk=1024,**k):
    def d(f): B[f.__name__]=(f,uk); return f
    return d
# ---------------------------------------------------------------- bangunan
@model(1024)
def rumah_a():   # 4 x 3, limas, kamar depan menjorok
    K(0,0,0,3.94,2.94,.2,'beton'); K(0,.4,.2,3.7,2.0,2.5,'krem'); K(-1.05,-.95,.2,1.6,.85,2.5,'bata_oranye'); K(.8,-.95,.2,2.1,.85,.04,'keramik')
    for x in(-1.7,-.4): K(x,-1.37,.2,.14,.08,2.5,'putih')
    jendela(-1.05,-1.39,.95,.85,1.05,'kain_merah'); pintu(.45,-.62,.22); jendela(1.35,-.62,.95,.7,.95,'kain_merah')
    for x in(-.12,1.78): S(x,-1.28,.2,.09,2.45,'putih'); K(x,-1.28,.2,.28,.28,.25,'putih')
    K(.83,-1.28,2.5,2.1,.2,.2,'putih'); K(0,0,2.66,4.25,3.2,.12,'putih'); limas(0,0,2.76,4.6,3.45,1.25); ac(2.0,.6,.7,pi/2); lampu_dinding(-.17,-.66,1.75)
    tanaman(.02,-1.15,.22); tanaman(1.62,-1.15,.22); pagar(-1.95,-.05,-1.47); pagar(1.0,1.95,-1.47)
    for x in(-1.97,-.02,.97,1.97): K(x,-1.47,0,.2,.2,1.05,'krem'); K(x,-1.47,1.05,.26,.26,.07,'putih')
    K(.45,-1.3,0,.9,.35,.1,'beton')
@model(1024)
def rumah_b():   # 4 x 3, pelana dengan garasi
    K(0,0,0,3.94,2.94,.18,'beton'); K(-.55,.3,.18,2.6,2.2,2.5,'biru_muda'); K(1.35,.45,.18,1.2,1.9,2.2,'biru_tua')
    pintu(-.15,-.82,.2,mt='biru_tua'); jendela(-1.2,-.82,.95,.95,1.05,'kain_biru'); K(1.35,-.53,.2,1.0,.08,1.75,'abu'); 
    for k in range(6): K(1.35,-.58,.3+k*.28,.96,.04,.2,'putih',.01)
    K(-.55,-1.1,2.35,2.7,.95,.1,'putih'); 
    for x in(-1.78,.68): K(x,-1.45,.18,.14,.14,2.2,'putih')
    pelana(-.55,.2,2.68,3.0,3.0,1.35,dd='biru_muda'); K(1.4,.45,2.38,1.45,2.2,.14,'genteng_tepi'); jendela(-.55,-1.16,3.0,.5,.45) if 0 else None
    K(-1.0,-1.1,.18,1.5,.75,.04,'kayu'); tanaman(-1.6,-1.15,.2); lampu_dinding(.45,-.86,1.75); ac(-1.93,.4,.8,-pi/2); S(1.75,1.0,2.5,.3,.55,'kain_oranye'); S(1.75,1.0,3.05,.3,.08,'kain_oranye',.1)
@model(1280)
def rumah_c():   # 5 x 4, dua lantai berbalkon
    K(0,0,0,4.94,3.94,.2,'beton'); K(0,.4,.2,4.5,2.9,2.5,'merah_muda'); K(0,.4,2.7,4.62,3.0,.16,'putih'); K(0,.55,2.86,4.3,2.6,2.3,'krem'); limas(0,.5,5.16,5.0,3.4,1.3); K(0,.5,5.08,4.7,3.1,.12,'putih')
    pintu(.9,-1.07,.22,1.05,2.1); jendela(-.95,-1.07,.9,1.5,1.15,'kain_hijau'); jendela(2.0,-1.07,1.0,.45,.95,'kain_hijau')
    K(0,-1.45,2.7,4.6,.95,.14,'putih'); 
    for x in(-2.15,0,2.15): K(x,-1.8,.2,.17,.17,2.5,'putih')
    for x in np.arange(-2.2,2.25,.2): K(x,-1.86,2.84,.05,.05,.62,'besi',.005)
    K(0,-1.86,3.44,4.6,.09,.07,'kayu_tua'); pintu(-.9,-.77,2.88,.9,1.9,'kayu_terang'); jendela(.9,-.77,3.4,1.3,1.0,'kain_hijau'); tanaman(1.95,-1.45,2.85); tanaman(-1.95,-1.45,2.85,1,'daun2'); lampu_dinding(.15,-1.1,1.8); ac(2.32,.6,3.4,pi/2); tanaman(1.75,-1.5,.2,1.2); tanaman(-2.1,-1.5,.2,1.2)
    K(.9,-1.75,0,1.2,.4,.1,'beton')
@model(1280)
def rumah_panggung():   # 5 x 4, rumah kayu bertiang dengan dua tangga
    for x in(-2,-.7,.7,2): 
        for y in(-1.0,.4,1.7): S(x,y,0,.13,1.35,'kayu_tua',.11); K(x,y,0,.36,.36,.16,'beton')
    K(0,.3,1.35,4.8,3.3,.18,'kayu_tua'); K(0,.65,1.53,4.4,2.4,2.2,'papan'); K(0,-1.0,1.53,4.7,.9,.05,'kayu')
    pintu(0,-.57,1.55,1.0,1.9,'kayu_tua','kayu_terang'); jendela(-1.35,-.57,2.1,.8,1.0,'kain_putih',bk='kayu_terang'); jendela(1.35,-.57,2.1,.8,1.0,'kain_putih',bk='kayu_terang')
    for x in(-2.2,-1.1,1.1,2.2): K(x,-1.38,1.53,.13,.13,2.15,'kayu_terang')
    for a,b in((-2.2,-.75),(.75,2.2)):
        for x in np.arange(a+.12,b,.19): S(x,-1.38,1.55,.035,.6,'kayu_terang',seg=8)
        K((a+b)/2,-1.38,2.14,b-a,.09,.08,'kayu_tua')
    for s in(-1,1):
        for k in range(6): K(s*(.42+k*.24),-1.56-.0*k,1.35-(k+1)*.21,.3,.5,.08,'kayu_terang')
        K(s*1.1,-1.8,.55,1.75,.07,.12,'kayu_tua',ry=s*.72)
    K(0,.25,3.7,5.0,3.6,.1,'kayu_tua'); pelana(0,.25,3.78,5.2,3.9,1.75,dd='papan',baris=11); K(0,-1.68,3.8,5.1,.06,.16,'kayu_terang'); lampu_dinding(.75,-.62,3.0); S(-1.4,1.0,0,.28,.7,'kain_biru'); K(1.3,.9,0,1.0,.6,.5,'kayu_terang')
@model(1024)
def warung():   # 3 x 2
    K(0,0,0,2.94,1.94,.14,'beton'); K(0,.35,.14,2.7,1.1,2.2,'papan'); K(0,-.32,.14,2.7,.3,.95,'kayu_terang'); K(0,-.36,1.06,2.9,.5,.08,'kayu_tua'); K(0,-.2,1.2,2.4,.05,1.0,'lampu',.004)
    for x in(-1.38,1.38): K(x,-.85,.14,.09,.09,2.2,'kayu_tua')
    for i in range(10): K(-1.35+i*.3,-.62,2.25,.3,1.1,.05,'merah' if i%2 else 'kain_putih',.01,rx=.28)
    K(0,.35,2.36,3.0,1.6,.1,'seng'); K(0,.3,2.45,3.0,1.5,.06,'genteng')
    for i,m in enumerate(('roti','apel','jeruk','sayur','kain_merah','kuning')): S(-1.1+i*.42,-.38,1.14,.12,.22,m,.1)
    for i in range(7): K(-1.0+i*.33,-.24,1.5+.0*i,.2,.06,.28,('kain_merah','kuning','kain_hijau','kain_biru')[i%4],.01)
    K(0,-.68,2.62,1.9,.08,.42,'kain_hijau'); tulis('PISANG GOROHO',0,-.73,2.76,.19,'putih2'); 
    for x in(-.8,.8): S(x,-.8,.14,.17,.42,'merah',.14)
@model(1024)
def toko():   # 5 x 3
    K(0,0,0,4.94,2.94,.16,'beton'); K(0,.25,.16,4.7,2.3,2.9,'putih'); K(0,.25,3.06,4.8,2.4,.35,'merah'); K(0,.25,3.4,4.6,2.2,.06,'beton'); [K(0,.25+q*1.2,3.4,4.9,.12,.3,'putih',.02) for q in(-1,1)]; [K(q*2.4,.25,3.4,.12,2.4,.3,'putih',.02) for q in(-1,1)]; S(-.2,.75,3.46,.42,.8,'kain_oranye',seg=20); S(-.2,.75,4.26,.42,.12,'kain_oranye',.12,seg=20); K(1.5,-.35,3.46,.9,.6,.06,'kayu_tua'); S(.75,.2,3.46,.05,.5,'besi'); tulis('TOKO SINAR',0,-1.2,2.64,.30,'merah'); K(0,-1.02,2.3,4.9,.7,.12,'merah'); K(0,-1.1,2.46,4.4,.12,.6,'merah'); K(0,-1.17,2.58,3.6,.03,.34,'lampu',.004)
    for x in(-1.55,1.55): K(x,-.93,.5,1.4,.06,1.65,'lampu',.004); K(x,-.96,.36,1.5,.08,.14,'besi'); K(x,-.96,1.2,.05,.06,1.0,'besi',.005); K(x,-.95,1.1,1.4,.05,.04,'besi',.005)
    for x in(-.25,.25): K(x,-.92,.18,.48,.05,1.95,'kaca',.005); K(x,-.95,1.0,.04,.06,.35,'putih2',.005)
    for i in range(6): 
        for s in(-1,1): K(s*1.55-.55+i*.22,-.98,.55+.3*(i%2),.16,.05,.24,('kain_merah','kuning','kain_hijau','kain_biru','jeruk')[(i+(s>0))%5],.01)
    ac(1.45,.6,3.46); ac(-1.6,.6,3.46); K(2.1,-1.25,.16,.5,.4,.9,'kain_biru'); K(2.1,-1.25,1.06,.54,.44,.06,'putih2'); tanaman(-2.15,-1.2,.16,1.2); K(0,-1.3,0,1.5,.35,.08,'beton')
@model(1280)
def gereja():   # 5 x 6, menara depan
    K(0,0,0,4.94,5.94,.25,'beton'); K(0,.7,.25,4.2,4.3,3.0,'putih'); pelana(0,.7,3.2,4.9,4.7,2.1,dd='putih',baris=12,arah=1); K(0,-1.75,.25,2.0,1.4,5.4,'putih'); K(0,-1.75,3.3,2.16,1.56,.14,'biru_tua'); K(0,-1.75,5.6,2.2,1.6,.16,'biru_tua')
    P=[(-1.0,-.75,0),(1.0,-.75,0),(1.0,.75,0),(-1.0,.75,0),(0,0,2.3)]; poli(P,[(3,2,1,0),(0,1,4),(1,2,4),(2,3,4),(3,0,4)],'genteng',0,-1.75,5.74); K(0,-1.75,7.9,.09,.09,.95,'emas'); K(0,-1.75,8.4,.5,.09,.09,'emas')
    pintu(0,-2.47,.27,1.15,2.2,'kayu_tua','kayu_terang'); S(0,-2.48,3.95,.36,.08,'lampu',seg=20,rx=pi/2) ; S(0,-2.45,3.95,.45,.06,'kayu_terang',seg=20,rx=pi/2)
    for x in(-.35,.35): K(x,-2.47,4.75,.42,.06,.7,'kaca'); 
    for x in(-1.6,1.6): jendela(x,-1.47,1.2,.5,1.5,'kain_biru',bk='kayu_terang')
    for y in(-.4,.9,2.2):
        for s in(-1,1): jendela(s*2.12,y,1.2,.55,1.5,'kain_biru',rz=s*pi/2,bk='kayu_terang')
    for k in range(3): K(0,-2.6-.17*k,0,1.9,.3,.24-.08*k,'abu')
    tanaman(-1.6,-2.3,.0,1.5); tanaman(1.6,-2.3,.0,1.5)
@model(768)
def pos_ronda():   # 2 x 2
    K(0,0,0,1.94,1.94,.3,'beton'); K(0,.8,.3,1.8,.1,1.5,'papan'); 
    for s in(-1,1): K(s*.85,.2,.3,.1,1.2,.8,'papan'); K(s*.85,-.8,.3,.13,.13,1.9,'kayu_tua'); K(s*.85,.8,.3,.13,.13,1.9,'kayu_tua')
    K(0,.35,.3,1.5,.8,.42,'kayu_terang'); limas(0,0,2.2,2.5,2.5,.95,baris=6); S(-.6,-.7,1.1,.09,.6,'kayu_terang'); K(.0,-.86,1.95,1.1,.06,.28,'kain_hijau'); tulis('POS RONDA',0,-.90,2.02,.17,'putih2'); K(.55,-.2,1.95,.12,.12,.2,'lampu')
@model(1024)
def gudang():   # 5 x 3
    K(0,0,0,4.94,2.94,.12,'beton'); K(0,.15,.12,4.7,2.6,2.7,'seng'); pelana(0,.15,2.8,5.0,3.1,.95,dd='seng',baris=7); K(0,-1.18,.14,1.9,.07,2.2,'biru_tua'); 
    for k in range(8): K(0,-1.22,.2+k*.27,1.86,.03,.2,'biru_muda',.01)
    K(0,-1.2,2.36,2.2,.1,.12,'besi'); K(0,-1.47,2.62,2.5,.06,.32,'putih'); tulis('GUDANG PELABUHAN',0,-1.51,2.71,.2,'biru_tua'); jendela(-1.7,-1.17,1.3,.7,.7,mati=True,bk='besi'); jendela(1.7,-1.17,1.3,.7,.7,bk='besi'); K(-1.7,-1.35,.12,.7,.45,.45,'kayu_terang'); K(-1.75,-1.35,.57,.5,.4,.35,'kayu_terang'); S(1.75,-1.3,.12,.2,.62,'kain_biru'); lampu_dinding(1.1,-1.22,2.2)
@model(768)
def kios():   # 2 x 1 lapak pasar
    for x in(-.9,.9): 
        for y in(-.4,.42): K(x,y,0,.07,.07,2.0 if y>0 else 1.75,'kayu_tua')
    K(0,0,.55,1.9,.9,.09,'kayu_terang'); K(0,-.42,.1,1.86,.04,.46,'papan')
    for i in range(8): K(-.84+i*.24,0,1.86,.24,1.15,.05,'kain_oranye' if i%2 else 'kain_putih',.01,rx=.26)
    r=np.random.default_rng(2)
    for i,m in enumerate(('apel','jeruk','sayur')):
        K(-.6+i*.6,-.05,.64,.52,.66,.1,'kayu_tua')
        for k in range(14): Bl(-.6+i*.6+r.uniform(-.18,.18),-.05+r.uniform(-.24,.24),.77+r.uniform(0,.07),.075,m,det=1)
@model(768)
def kios_ikan():
    for x in(-.9,.9): 
        for y in(-.4,.42): K(x,y,0,.07,.07,2.0 if y>0 else 1.75,'besi')
    K(0,0,.55,1.9,.9,.12,'putih2'); K(0,-.42,.1,1.86,.04,.46,'kain_biru')
    for i in range(8): K(-.84+i*.24,0,1.86,.24,1.15,.05,'kain_biru' if i%2 else 'kain_putih',.01,rx=.26)
    for i in range(7):
        for j in range(2): Bl(-.75+i*.25,-.2+j*.38,.71,.15,'ikan' if (i+j)%3 else 'apel',(.42,1,.4),1)
@model(1024)
def mikrolet():   # 2 x 1 lebih, angkutan kota biru
    K(0,0,.3,2.5,1.1,.62,'mikrolet',.08); K(-.18,0,.9,2.05,1.04,.66,'mikrolet',.12); K(-.2,0,1.54,1.95,.98,.08,'putih2',.04); K(-.35,-.53,1.0,1.4,.04,.42,'kaca'); K(-.35,.53,1.0,1.4,.04,.42,'kaca'); K(.62,-.53,1.0,.36,.04,.4,'kaca'); K(.86,0,.98,.05,.9,.44,'kaca',ry=-.25)
    for x in(-.8,-.1): K(x,-.55,1.0,.05,.04,.42,'mikrolet')
    K(0,-.56,.55,2.4,.02,.1,'kuning',.004); K(0,.56,.55,2.4,.02,.1,'kuning',.004); K(1.26,0,.34,.06,1.06,.16,'besi'); K(-1.26,0,.34,.06,1.06,.16,'besi')
    for y in(-.38,.38): K(1.25,y,.62,.05,.2,.16,'lampu'); K(-1.25,y,.62,.05,.16,.16,'lampu_merah')
    for x in(-.8,.78):
        for y in(-.52,.52): S(x,y,.05,.27,.16,'hitam',seg=18,rx=pi/2).location.z=.27; S(x,y*1.12,0,.13,.08,'abu',seg=12,rx=pi/2).location.z=.27
@model(512)
def motor():   # motor balap
    for x in(-.52,.55): S(x,0,0,.27,.12,'hitam',seg=18,rx=pi/2).location.z=.27; S(x,0,0,.14,.14,'abu',seg=12,rx=pi/2).location.z=.27
    K(0,0,.34,.62,.22,.3,'besi',.05); K(.08,0,.6,.5,.27,.22,'kain_oranye',.08); K(-.38,0,.62,.5,.24,.12,'hitam',.05); K(-.62,0,.7,.22,.2,.12,'kain_oranye',.05); K(.5,0,.5,.07,.16,.5,'abu',.02,ry=-.35); K(.42,0,.95,.07,.62,.06,'hitam'); K(.55,0,.75,.16,.24,.22,'kain_oranye',.06); K(.64,0,.79,.04,.16,.12,'lampu'); S(-.45,-.16,.0,.05,.5,'abu',ry=pi/2).location.z=.36
@model(768)
def perahu():   # perahu nelayan bercadik, 4 x 2
    N=11; P=[];F=[]
    for i in range(N):
        t=i/(N-1)*2-1; w=.42*(1-abs(t)**2.6)+.02; zb=.02+.28*abs(t)**3; zt=.52+.35*abs(t)**3; x=t*1.8
        P+=[(x,-w,zt),(x,-w*.6,zb),(x,w*.6,zb),(x,w,zt),(x,w*.86,zt),(x,w*.5,zb+.08),(x,-w*.5,zb+.08),(x,-w*.86,zt)]
    for i in range(N-1):
        for k in range(8): a=i*8+k; b=i*8+(k+1)%8; F.append((a,b,b+8,a+8))
    F+=[tuple(range(8))[::-1],tuple(range((N-1)*8,N*8))]; poli(P,F,'kain_putih'); K(0,0,.5,3.0,.86,.02,'kayu_tua',.004) if 0 else None
    K(0,-.44,.42,2.6,.03,.12,'kain_biru',.01); K(0,.44,.42,2.6,.03,.12,'kain_biru',.01)
    for x in(-.7,.1,.8): K(x,0,.42,.2,.74,.05,'kayu_terang')
    for x in(-.75,.75): S(x,0,0,.035,2.1,'kayu_terang',seg=8,rx=pi/2).location.z=.62
    for y in(-1.02,1.02): S(0,y,0,.055,2.9,'kayu_terang',seg=8,ry=pi/2).location.z=.16; 
    for x in(-.75,.75):
        for y in(-1.02,1.02): K(x,y,.16,.04,.04,.46,'kayu_terang')
    Bl(-.35,.05,.42,.2,'jala',(1.3,1,.6)); K(-1.3,0,.4,.3,.3,.35,'besi')
@model(512)
def dermaga():   # potongan 2 x 1
    for k in range(5): K(0,-.4+k*.2,.16,2.0,.17,.07,'kayu_terang' if k%2 else 'kayu')
    for x in(-.92,.92): S(x,0,-.9,.09,1.5,'kayu_tua'); K(x,0,.08,.12,1.0,.1,'kayu_tua')
@model(384)
def bangku():
    for k in range(3): K(0,-.12+k*.15,.4,1.5,.12,.05,'kayu_terang')
    for k in range(2): K(0,.27,.58+k*.17,1.5,.05,.13,'kayu_terang',rx=-.12)
    for x in(-.6,.6): K(x,.03,0,.08,.5,.4,'besi'); K(x,.28,.35,.06,.06,.52,'besi')
@model(384)
def tong(): S(0,0,0,.3,.8,'kain_biru',seg=18); [S(0,0,z,.32,.05,'biru_tua',seg=18) for z in(.05,.4,.72)]
@model(512)
def krat(): kr(0,0,0,.86,.8,.7)
def kr(x,y,z,w,d,h):
    K(x,y,z,w-.06,d-.06,h-.04,'kayu')
    for sx in(-1,1):
        for sy in(-1,1): K(x+sx*(w/2-.05),y+sy*(d/2-.05),z,.1,.1,h,'kayu_terang')
    for zz in(z,z+h-.1): 
        for sy in(-1,1): K(x,y+sy*(d/2-.03),zz,w,.06,.1,'kayu_terang')
        for sx in(-1,1): K(x+sx*(w/2-.03),y,zz,.06,d,.1,'kayu_terang')
    K(x,y-d/2+.02,z+.1,.09,.04,h*1.0,'kayu_terang',ry=.75)
@model(384)
def papan_nama():
    for x in(-.42,.42): K(x,0,0,.09,.09,1.3,'kayu_tua')
    K(0,-.03,.72,1.25,.08,.6,'kayu_terang'); [K(0,-.08,.84+k*.15,.9-.2*(k%2),.02,.05,'kayu_tua',.004) for k in range(3)]; K(0,0,1.33,1.45,.3,.07,'genteng')
@model(512)
def tiang_listrik():
    S(0,0,0,.13,5.4,'beton',.09); K(0,0,4.7,1.7,.1,.1,'kayu_tua'); K(0,0,5.1,1.2,.1,.1,'kayu_tua'); [S(x,0,4.8,.05,.16,'putih2') for x in(-.75,-.35,.35,.75)]; [S(x,0,5.2,.05,.16,'putih2') for x in(-.5,.5)]; K(.2,-.05,3.4,.42,.3,.6,'abu'); K(.2,-.21,3.75,.06,.03,.06,'lampu_merah')
@model(1024)
def menara():   # menara pemancar, 2 x 2
    K(0,0,0,1.94,1.94,.2,'beton'); H=8.4
    for sx in(-1,1):
        for sy in(-1,1):
            a=(sx*.75,sy*.75,.2); b=(sx*.2,sy*.2,H); L=math.dist(a,b); o=K(0,0,0,.11,.11,L,'merah'); from mathutils import Vector
            v=Vector(b)-Vector(a); o.rotation_euler=v.to_track_quat('Z','Y').to_euler(); o.location=(Vector(a)+Vector(b))/2
    for k in range(9):
        z=.2+(H-.2)*k/9; s=.75-.55*k/9; m='putih2' if k%2 else 'merah'
        for sg in(-1,1): K(0,sg*s,z+.3,2*s,.06,.07,m); K(sg*s,0,z+.3,.06,2*s,.07,m)
        z2=.9; s2=.75-.55*(k+1)/9
        for sg in(-1,1): K(0,sg*(s+s2)/2,z+.3,.05,.05,1.15,m,ry=math.atan2(2*s*.9,z2)*(1 if k%2 else -1))
    for a in range(3): t=a*2.09; K(math.sin(t)*.42,-math.cos(t)*.42,7.0,.24,.14,1.0,'putih2',rz=t); K(math.sin(t+1)*.36,-math.cos(t+1)*.36,5.9,.2,.12,.8,'abu',rz=t+1)
    S(.35,-.4,5.0,.36,.12,'putih2',.3,18,rx=pi/2); S(0,0,H,.03,1.0,'putih2'); Bl(0,0,H+1.05,.1,'lampu_merah'); K(.55,-.5,.2,.55,.45,1.0,'abu'); K(.55,-.74,.8,.1,.02,.1,'layar')
@model(1280)
def terowongan():   # 10 x 6, mulut terowongan di kaki bukit; muka di y = -3
    F=-3; r=1.42; t=1.35; ark=lambda x:t+math.sqrt(max(0,r*r-x*x)); rg=np.random.default_rng(7)
    n=24; dx=2*r/n
    for k in range(n): x=-r+(k+.5)*dx; K(x,F+.2,ark(x),dx+.004,.4,3.75-ark(x),'batu',0)
    for s in(-1,1): K(s*1.86,F+.2,0,.88,.4,3.75,'batu',.01); K(s*2.05,F+.12,0,.5,.62,3.95,'batu2',.05); K(s*2.05,F+.12,3.95,.64,.76,.14,'abu',.03)
    K(0,F+.17,3.75,4.6,.56,.16,'abu',.03)
    for k in range(13): a=(k+.5)/13*pi; o=K(0,0,0,.34,.5,.30,'abu' if k%2 else 'batu2',.03); o.location=(math.cos(a)*(r+.13),F+.16,t+math.sin(a)*(r+.13)); o.rotation_euler=(0,pi/2-a,0)
    for s in(-1,1):
        for k in range(4): K(s*(r+.13),F+.16,k*t/4,.32,.5,t/4-.01,'abu' if k%2 else 'batu2',.03)
        for k in range(5): h=3.15-.6*k; K(s*(2.55+k*.5),F+.22,0,.52,.36,h,'batu',.01); K(s*(2.55+k*.5),F+.2,h,.56,.46,.1,'abu',.02)
    # lorong: makin dalam makin gelap
    for k in range(5):
        y=F+.4+k*.55; m='gelap%d'%k
        for j in range(14): a=(j+.5)/14*pi; o=K(0,0,0,.36,.56,.08,m,0); o.location=(math.cos(a)*(r+.04),y+.27,t+math.sin(a)*(r+.04)); o.rotation_euler=(0,pi/2-a,0)
        for s in(-1,1): K(s*(r+.04),y+.27,0,.08,.56,t,m,0)
        K(0,y+.27,.0,2*r,.56,.12+.004*k,m,0) if k else None
    K(0,F+3.1,0,3.2,.1,3.2,'gelap4',0)
    # bukit: bidang ketinggian tertutup
    X=np.linspace(-5.6,5.6,34); Y=np.linspace(F+.36,3.4,20); P=[]; Q=[]
    def H(x,y): u=(y-F)/6.4; f=max(0,1-(abs(x)/5.5)**2.6); g=1-max(0,u-.45)**2*2.6; return max(-.3,(3.65*f+.9*math.sin(min(1,u*1.6)*pi/2)*f)*g+(rg.uniform(-.1,.1) if f>.1 else 0))
    nx,ny=len(X),len(Y); P=[(x,y,H(x,y)) for y in Y for x in X]+[(x,y,-.35) for y in Y for x in X]; N=nx*ny; q=lambda i,j,b=0:b*N+j*nx+i
    for j in range(ny-1):
        for i in range(nx-1): Q+=[(q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)),(q(i,j+1,1),q(i+1,j+1,1),q(i+1,j,1),q(i,j,1))]
    for i in range(nx-1): Q+=[(q(i,0,1),q(i+1,0,1),q(i+1,0),q(i,0)),(q(i,ny-1),q(i+1,ny-1),q(i+1,ny-1,1),q(i,ny-1,1))]
    for j in range(ny-1): Q+=[(q(0,j),q(0,j+1),q(0,j+1,1),q(0,j,1)),(q(nx-1,j,1),q(nx-1,j+1,1),q(nx-1,j+1),q(nx-1,j))]
    o=poli(P,Q,'rumput'); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
    # batu di kaki bukit. Semaknya ditaruh game/tata.mjs
    for x,y,k in((-3.9,F-.15,.3),(3.8,F-.2,.34),(4.6,F+.2,.4),(-4.7,F+.2,.42)): Bl(x,y,.08,k,'batu2',(1.2,1,.8),1)
    for s in(-1,1): lampu_dinding(s*2.05,F-.24,2.5)
@model(512)
def batu(): r=np.random.default_rng(4); [Bl(r.uniform(-.3,.3),r.uniform(-.2,.2),.12+.05*i,.3-.04*i,'abu' if i%2 else 'beton',(1.2,1,.75),2) for i in range(4)]
@model(512)
def sumur():
    S(0,0,0,.62,.7,'bata',seg=20); S(0,0,.7,.68,.1,'abu',seg=20); S(0,0,.75,.5,.06,'laut',seg=20); [K(s*.6,0,.7,.1,.1,1.3,'kayu_tua') for s in(-1,1)]; pelana(0,0,1.95,1.6,1.2,.45,dd='kayu_tua',baris=4); S(0,0,0,.05,1.2,'kayu_terang',ry=pi/2).location.z=1.75; S(.1,0,1.0,.12,.2,'abu',.15)
@model(512)
def jemuran():   # 2 x 1
    for x in(-.9,.9): S(x,0,0,.035,1.55,'besi',seg=8); K(x,0,1.5,.05,.7,.05,'besi',.01); K(x,0,0,.3,.3,.05,'beton')
    for y in(-.28,.28): K(0,y,1.52,1.8,.012,.012,'putih2',0)
    for i,(x,w,h,m) in enumerate(((-.62,.36,.62,'kain_merah'),(-.18,.40,.5,'kain_putih'),(.28,.34,.7,'kain_biru'),(.66,.30,.45,'kuning'))): K(x,-.28,1.52-h,w,.03,h,m,.01,rx=.05*(-1)**i); [K(x+q*w*.62,-.28,1.30,.12,.03,.18,m,.01,ry=q*.5) for q in(-1,1)] if i in(0,2) else None
    for x,w,h,m in((-.4,.7,.85,'kain_hijau'),(.42,.6,.7,'merah_muda')): K(x,.28,1.52-h,w,.03,h,m,.01,rx=-.04)
@model(384)
def sepeda():   # sepeda keranjang
    for x in(-.5,.5):
        for k in range(18): a=k/18*2*pi; o=K(0,0,0,.105,.05,.045,'hitam',0); o.location=(x+math.cos(a)*.29,0,.31+math.sin(a)*.29); o.rotation_euler=(0,-a+pi/2,0)
        for k in range(4): a=k*pi/4; o=K(0,0,0,.56,.012,.012,'abu',0); o.location=(x,0,.31); o.rotation_euler=(0,a,0)
    def pipa(a,b,r,m): 
        from mathutils import Vector; v=Vector(b)-Vector(a); o=S(0,0,0,r,v.length,m,seg=8); o.rotation_euler=v.to_track_quat('Z','Y').to_euler(); o.location=(Vector(a)+Vector(b))/2
    for a,b in(((-.5,0,.31),(-.08,0,.33)),((-.08,0,.33),(-.2,0,.82)),((-.5,0,.31),(-.18,0,.72)),((-.08,0,.33),(.38,0,.72)),((-.17,0,.70),(.38,0,.74)),((.5,0,.31),(.36,0,.92))): pipa(a,b,.028,'kain_hijau')
    pipa((.36,-.26,.94),(.36,.26,.94),.02,'besi'); K(-.21,0,.82,.28,.15,.07,'hitam',.03); K(.60,0,.62,.26,.34,.24,'kayu_terang',.01); K(-.56,0,.66,.34,.16,.04,'besi'); pipa((-.1,0,.3),(-.02,.18,0),.015,'besi'); K(-.06,-.1,.30,.12,.12,.03,'hitam')
@model(384)
def tempat_sampah():
    for x,m in((-.24,'hijau_tua'),(.24,'kuning')): K(x,0,.06,.4,.42,.66,m,.04); K(x,0,.72,.44,.46,.07,m,.03); K(x,-.22,.56,.24,.02,.1,'hitam',.005); K(x,-.22,.3,.16,.02,.16,'putih2',.005)
    K(0,.24,0,1.0,.06,.9,'besi',.01); K(0,0,0,1.0,.5,.06,'beton')
@model(768)
def gerobak():   # gerobak bakso, 2 x 1
    for y in(-.42,.42): S(-.35,y,0,.3,.06,'hitam',seg=18,rx=pi/2).location.z=.3; S(-.35,y*1.04,0,.18,.06,'kayu_terang',seg=12,rx=pi/2).location.z=.3
    K(-.05,0,.34,1.5,.74,.62,'kain_biru',.03); K(-.05,-.38,.44,1.3,.02,.4,'putih2',.005); tulis('BAKSO',-.05,-.40,.52,.28,'merah'); K(-.05,0,.96,1.6,.84,.05,'kayu_terang'); K(-.35,.05,1.01,.72,.6,.62,'kaca',.01); [K(-.35+q*.36,-.26,1.01,.04,.04,.64,'putih2',.005) for q in(-1,1)]; K(-.35,-.02,1.30,.7,.56,.03,'putih2',.005)
    for i in range(5): Bl(-.6+i*.12,-.18,1.36,.05,'ikan' if i%2 else 'roti',det=1)
    S(.42,.02,1.01,.2,.26,'abu',seg=16); S(.42,.02,1.27,.21,.05,'abu',.05,seg=16)
    for x in(-.78,.68): K(x,.3,1.0,.05,.05,1.0,'kayu_tua',.01); K(x,-.34,1.0,.05,.05,.86,'kayu_tua',.01)
    for i in range(8): K(-.82+i*.22,-.04,1.92,.22,1.1,.04,'merah' if i%2 else 'kain_putih',.008,rx=.16)
    [K(.95,y,.66,.5,.05,.05,'kayu_tua',.01) for y in(-.28,.28)]; K(.6,0,0,.05,.6,.36,'kayu_tua'); S(.2,-.62,0,.17,.4,'merah',.14); S(.72,-.58,0,.17,.4,'kain_biru',.14)
@model(768)
def halte():   # 3 x 1
    K(0,0,0,2.94,.98,.12,'beton'); K(0,.36,.9,2.5,.04,1.1,'kaca',.01)
    for x in(-1.3,1.3): S(x,.36,.12,.05,2.3,'besi',seg=10); S(x,-.3,.12,.05,2.2,'besi',seg=10)
    K(0,.02,2.36,3.0,1.15,.1,'biru_tua',.03,rx=.05); K(0,-.55,2.3,3.0,.05,.26,'putih2',.01); tulis('HALTE PAAL DUA',0,-.59,2.36,.2,'biru_tua'); K(0,.16,.5,1.9,.36,.06,'kayu_terang'); [K(x,.16,.12,.08,.3,.38,'besi') for x in(-.75,.75)]; K(.75,.32,1.1,.6,.03,.8,'kain_oranye',.01); K(.75,.30,1.5,.44,.03,.28,'kuning',.01); K(-.5,.32,1.2,.5,.03,.6,'kain_putih',.01)
@model(256)
def rambu():
    S(0,0,0,.035,2.1,'abu',seg=8); S(0,0,0,.14,.06,'beton',seg=12); S(0,-.05,0,.30,.03,'merah',seg=20,rx=pi/2).location.z=1.95; S(0,-.07,0,.235,.02,'putih2',seg=20,rx=pi/2).location.z=1.95; K(0,-.09,1.90,.32,.02,.09,'hitam',.004)
@model(768)
def payung_pantai():   # payung dan kursi santai, 2 x 2
    S(0,.2,0,.035,2.05,'putih2',seg=8); n=10
    for k in range(n):
        a,b=k/n*2*pi,(k+1)/n*2*pi; r=1.05; P=[(0,0,.45),(math.cos(a)*r*.6,math.sin(a)*r*.6,.33),(math.cos(b)*r*.6,math.sin(b)*r*.6,.33),(math.cos(a)*r,math.sin(a)*r,0),(math.cos(b)*r,math.sin(b)*r,0)]; Q=[(x*.97,y*.97,z-.03) for x,y,z in P]; poli(P+Q,[(0,1,2),(1,3,4,2),(7,6,5),(7,9,8,6),(3,8,9,4)],'merah' if k%2 else 'kain_putih',0,.2,1.75)
    Bl(0,.2,2.22,.05,'kuning')
    for x,m in((-.55,'kain_biru'),(.55,'kain_biru')): K(x,-.25,.26,.52,.9,.06,'kayu_terang'); K(x,.38,.28,.52,.62,.06,'kayu_terang',rx=.75).location.z=.48; K(x,-.25,.32,.44,.86,.05,m,.02); K(x,.35,.3,.44,.56,.05,m,.02,rx=.75).location.z=.53; [K(x+p*.22,q,0,.05,.05,.28,'kayu_tua') for p in(-1,1) for q in(-.6,.12)]
    S(0,-.35,0,.16,.36,'kayu_tua',.18); S(.03,-.35,.36,.05,.14,'jeruk',seg=8)
@model(512)
def jala_ikan():   # rak menjemur jala, 2 x 1
    for x in(-.9,.9): [K(x,q*.22,0,.06,.06,1.35,'kayu_tua',.01,rx=-q*.3) for q in(-1,1)]
    K(0,0,1.2,2.0,.06,.06,'kayu_terang',.01)
    for i in range(12): K(-.78+i*.142,-.05-.02*(i%3),.28+.1*(i%2),.13,.05,.94-.1*(i%2),'jala',.02,rx=.10+.03*(i%3))
    for i in range(6): Bl(-.7+i*.28,-.17,.36+.08*(i%2),.06,'jeruk',det=1)
    Bl(.55,-.3,.1,.24,'jala',(1.4,1,.6)); S(-.6,-.32,0,.15,.3,'kain_biru',.18)
@model(384)
def pot_bunga():   # bak tanaman beton. Bunganya dari game/tata.mjs
    K(0,0,0,.92,.92,.42,'beton',.05); K(0,0,.38,1.0,1.0,.1,'abu',.03); K(0,0,.44,.8,.8,.05,'kayu_tua',.004)
# ---------------------------------------------------------------- panggang dan ekspor
def buat(n):
    global OB; f,uk=B[n]; bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); OB=[]; f()
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=9; sc.cycles.max_bounces=3; sc.cycles.diffuse_bounces=3
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,.97,.95,1); bg.inputs[1].default_value=1.12
    bpy.context.view_layer.update()
    for o in OB: o.select_set(True)
    bpy.context.view_layer.objects.active=OB[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.view_layer.objects.active
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if True: bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,-.01 if n!='dermaga' else -1.2)); g=bpy.context.object; mt=bpy.data.materials.new('t'); mt.use_nodes=True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.2,.10,1); g.data.materials.append(mt); g.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=1.6/uk,margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')
    im=bpy.data.images.new('b',uk,uk,float_buffer=True)
    for m in o.data.materials: t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; m.node_tree.nodes.active=t
    sc.render.bake.margin=3; bpy.ops.object.bake(type='COMBINED')
    px=np.empty(uk*uk*4,np.float32); im.pixels.foreach_get(px); px=px.reshape(uk,uk,4)[::-1,:,:3]; px=np.clip(px,0,1.0); px=np.where(px<=.0031308,px*12.92,1.055*np.power(np.maximum(px,1e-6),1/2.4)-.055)
    a=(px[...,::-1]*255).astype(np.uint8).copy(); a=cv2.fastNlMeansDenoisingColored(cv2.bilateralFilter(a,5,18,2.2),None,3,3,3,9); cv2.imwrite(f'{KE}/{n}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,82])
    me=o.data; L=len(me.loops); vi=np.empty(L,int); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[vi]; no=np.empty(L*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(L*2,np.float32); me.uv_layers.active.uv.foreach_get('vector',uv); uv=uv.reshape(-1,2); uv[:,1]=1-uv[:,1]
    mi=np.empty(len(me.polygons),int); me.polygons.foreach_get('material_index',mi); ny=np.array([m['nyala'] for m in me.materials])[mi]; G=GLB(); pr=[]
    for s,nm in((0,'padat'),(1,'nyala')):
        k=np.repeat(ny==s,3); 
        if not k.any(): continue
        q=np.concatenate([co[k],no[k],uv[k]],1).round(4); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.reshape(-1); assert len(u)<65535,(n,len(u)); y=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1); pr.append(dict(mat=G.mat(nm),p=y(u[:,:3]),n=y(u[:,3:6]),uv=u[:,6:],f=inv.reshape(-1,3)))
    G.node(n); G.j['nodes'][0]['mesh']=G.mesh(pr); G.save(f'{KE}/{n}.glb'); print('OK',n,len(me.polygons),'segitiga',os.path.getsize(f'{KE}/{n}.glb')//1024,'+',os.path.getsize(f'{KE}/{n}.webp')//1024,'KB',flush=True)
if __name__=='__main__':
    for n in B:
        if not saring or any(q in n for q in saring.split(',')): buat(n)
