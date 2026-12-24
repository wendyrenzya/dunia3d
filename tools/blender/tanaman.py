# Atlas daun, rumput, bunga, pelepah, dan kulit batang: python3 -I tanaman.py [nama sel ...] (tanpa nama: semua). Hasil assets/tanaman.webp (1024 x 1024, beralfa).
# Tiap sel dimodelkan sebagai helai daun sungguhan lalu dirender dari depan. Letak sel sama dengan SEL di game/tumbuhan.mjs.
import sys,os,math,subprocess; import numpy as np, bpy
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'); T='/tmp/tanaman'; os.makedirs(T,exist_ok=True); pi=math.pi
def lin(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return np.array([v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c])
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.c=[]
    def pita(s,garis,lebar,warna,lipat=.25):   # helai: garis tengah [(x,y,z)], lebar tiap titik, warna tiap titik. Tulang tengah sedikit turun.
        g=np.array(garis,float); n=len(g); b=len(s.v); t=np.gradient(g,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9; sd=np.cross(t,[0,0,1.]); sd/=np.linalg.norm(sd,axis=1)[:,None]+1e-9
        for i in range(n):
            w=lebar[i]
            for k,(o,z,m) in enumerate(((-1,0,.94),(-.5,-lipat*.35,1.04),(0,-lipat*.8,.80),(.5,-lipat*.35,1.0),(1,0,.88))): s.v.append(tuple(g[i]+sd[i]*o*w+np.array([0,0,z*w]))); s.c.append((*np.clip(np.array(warna[i])*m,0,1),1))
        for i in range(n-1):
            for k in range(4): a=b+i*5+k; s.f.append((a,a+1,a+6,a+5))
    def bola(s,p,r,w,s3=(1,1,1),n=10):
        b=len(s.v)
        for i in range(n+1):
            for j in range(n): a=pi*i/n; q=2*pi*j/n; s.v.append((p[0]+r*s3[0]*math.sin(a)*math.cos(q),p[1]+r*s3[1]*math.sin(a)*math.sin(q),p[2]+r*s3[2]*math.cos(a))); s.c.append((*w,1))
        for i in range(n):
            for j in range(n): s.f.append((b+i*n+j,b+(i+1)*n+j,b+(i+1)*n+(j+1)%n,b+i*n+(j+1)%n))
def helai(M,p,sudut,naik,panjang,lebar,w0,w1,lengkung=.5,bentuk=.55,n=8):   # daun: pangkal p, arah di bidang gambar, naik ke kamera
    P=[];L=[];W=[]
    for i in range(n+1):
        t=i/n; e=naik-lengkung*t; r=panjang*t; P.append((p[0]+math.cos(sudut)*r*math.cos(e*.8),p[1]+math.sin(sudut)*r*math.cos(e*.8),p[2]+panjang*(math.sin(naik)*t-lengkung*.5*t*t)))
        q=t**bentuk; L.append(max(.002,lebar*math.sin(pi*min(1,q))**.8)); W.append(w0+(w1-w0)*t)
    M.pita(P,L,W)
def warna(rg,h,v=.18,k=.05): c=lin(h)*(1+rg.uniform(-v,v)); return np.clip(c+np.array([1,.35,-.5])*rg.uniform(-k,k)*c.max(),0,1)
def gumpal(seed,n,pj,lb,gelap,terang,lain=(),bentuk=.55,rmax=.62,naik=(.2,1.1)):   # gumpalan daun mekar ke luar; yang di tengah paling atas
    rg=np.random.default_rng(seed); M=Mesh()
    for i in range(n):
        u=(i+.5)/n; r=rmax*(1-u)**.62; a=i*2.399+rg.uniform(-.3,.3); w=terang if rg.random()<.35+.45*u else gelap
        if lain and rg.random()<.045: w=lain[rg.integers(len(lain))]
        q=warna(rg,w); s=rg.uniform(.8,1.15); helai(M,(math.cos(a)*r,math.sin(a)*r,u*.75),a+rg.uniform(-.65,.65),rg.uniform(*naik)*(.45+.55*u),pj*s,lb*s,q*.72,q*1.12,rg.uniform(.5,1.1),bentuk)
    return M,rg
def bunga_kecil(M,rg,p,r,w,tengah='#f6d35a',n=5):
    a0=rg.uniform(0,6)
    for k in range(n): q=warna(rg,w,.1,.02); helai(M,p,a0+k*2*pi/n,.35,r,r*.42,q*.85,q*1.05,.35,.75,5)
    M.bola((p[0],p[1],p[2]+r*.15),r*.22,lin(tengah),n=6)
def rindang(s): return gumpal(s,120,.36,.105,'#3f7d33','#7fb244')[0]
def ketapang(s): return gumpal(s,58,.50,.16,'#438236','#86ba48',('#c8552f','#d98a3a'),.8)[0]
def flamboyan(s):
    M,rg=gumpal(s,80,.30,.07,'#4a8638','#7fb046')
    for i in range(30): a=i*2.399; r=.78*math.sqrt((i+.5)/30); bunga_kecil(M,rg,(math.cos(a)*r,math.sin(a)*r,.95-.5*r),.15,('#e8452c','#f2672f','#d93a34')[i%3],'#ffd04a')
    return M
def bugenvil(s):
    M,rg=gumpal(s,70,.30,.09,'#3f7d33','#74a843')
    for i in range(46): a=i*2.399; r=.8*math.sqrt((i+.5)/46); bunga_kecil(M,rg,(math.cos(a)*r,math.sin(a)*r,.95-.5*r),.14,('#d8418f','#e763a4','#c23486')[i%3],'#fff2c8',3)
    return M
def melati(s):
    M,rg=gumpal(s,100,.30,.09,'#38742f','#6da23e')
    for i in range(18): a=i*2.399+.4; r=.74*math.sqrt((i+.5)/18); bunga_kecil(M,rg,(math.cos(a)*r,math.sin(a)*r,.95-.5*r),.12,'#fbf6ea','#f2d36a')
    return M
def pakis(s):
    rg=np.random.default_rng(s); M=Mesh()
    for i in range(13):
        a=pi/2+(i-6)*.27+rg.uniform(-.08,.08); L=rg.uniform(.95,1.3)*(1-.22*abs(i-6)/6); z=.4-.05*abs(i-6)+rg.uniform(0,.1); w=warna(rg,'#4f9238' if i%2 else '#79b04a')
        for k in range(17):
            t=(k+1.5)/18.5; e=a-math.copysign(.75*t*t,a-pi/2+1e-3)*-1 if False else a+(.75*t*t)*(-1 if a<pi/2 else 1)*1; x=math.cos(a)*L*t*.95+math.cos(e)*.12*t; y=-.9+math.sin(a)*L*1.25*t-.30*t*t
            for sg in(-1,1): helai(M,(x,y,z+.02*k*0),e+sg*1.15,.1,.21*L*math.sin(pi*min(1,t*.86+.14))**.8+.02,.036,w*.8,w*1.15,.3,.6,4)
    return M
def rumput(s,n=34,w=('#5d9a35','#8cc04b','#477f2e'),tinggi=1.5):
    rg=np.random.default_rng(s); M=Mesh()
    for i in range(n):
        x=rg.normal(0,.2); c=rg.uniform(-.75,.75)+x*1.3; h=rg.uniform(.5,1)*tinggi*(1-.25*abs(c)); q=warna(rg,w[i%3]); z=rg.uniform(0,.5); y0=-.97+.55*x*x+rg.uniform(0,.10)   # pangkal tidak rata
        P=[(x+c*.62*t**1.9,y0+h*t*(1-.16*abs(c)*t),z) for t in np.linspace(0,1,9)]; M.pita(P,[.052*(1-t**1.7)+.003 for t in np.linspace(0,1,9)],[q*(.42+.72*t) for t in np.linspace(0,1,9)],.4)
    return M
def bunga(s,warna_,n=8,r=.19,tengah='#f3c33c',kel=8):
    M=rumput(s,22,tinggi=.95); rg=np.random.default_rng(s+9)
    for i in range(n):
        x=(i-(n-1)/2)*1.45/n+rg.uniform(-.05,.05); y=rg.uniform(-.25,.72); q=lin('#4f8a34'); P=[(x*(.35+.65*t),-.95+(y+.95)*t,.55) for t in np.linspace(0,1,6)]; M.pita(P,[.013]*6,[q]*6); bunga_kecil(M,rg,(x,y,.8+.02*i),r*rg.uniform(.85,1.1),warna_[i%len(warna_)],tengah,kel)
    return M
def pelepah(s):   # pelepah kelapa memanjang ke kanan; sel 4:1 (x -4..4, y -1..1)
    rg=np.random.default_rng(s); M=Mesh(); P=[(-4+7.6*t,.0,.5) for t in np.linspace(0,1,20)]; q=lin('#a9b655'); M.pita(P,[.10*(1-t)+.02 for t in np.linspace(0,1,20)],[q*(.8+.3*t) for t in np.linspace(0,1,20)])
    for k in range(66):
        t=(k+.5)/66; x=-3.75+7.35*t; L=1.18*math.sin(pi*(.17+.76*t))**.6; w=warna(rg,'#5f9a37' if k%3 else '#8fbf4d',.16)
        for sg in(-1,1): helai(M,(x,0,.45),sg*(1.12-.62*t+rg.uniform(-.07,.07)),.12,L*rg.uniform(.92,1.03),.062,w*.72,w*1.15,.35,.5,6)
    return M
def pisang(s):   # daun pisang memanjang ke kanan, tepinya sobek
    rg=np.random.default_rng(s); M=Mesh(); n=44
    for k in range(n):
        t=(k+.5)/n; x=-3.5+7.2*t; L=.93*math.sin(pi*min(1,(t*.93+.05)))**.42; w=warna(rg,'#69a83c' if k%2 else '#7dba47',.08,.02)
        for sg in(-1,1):
            c=0 if rg.random()>.16 else rg.uniform(.04,.1); helai(M,(x,0,.3+.002*k),sg*(1.32-.25*t+c),.12,L*rg.uniform(.95,1.02),.135,w*.82,w*1.1,.2,.42,6)
    P=[(-4+7.75*t,0,.55) for t in np.linspace(0,1,16)]; M.pita(P,[.085*(1-t)+.015 for t in np.linspace(0,1,16)],[lin('#c9d67c')]*16); return M
def teratai(s):
    rg=np.random.default_rng(s); M=Mesh()
    for cx,cy,r,z,a0 in((-.32,-.22,.58,0,.5),(.46,.30,.46,.05,2.4),(.42,-.52,.36,.02,4.4)):
        n=26; b=len(M.v); q=warna(rg,'#5d9c46',.1); M.v.append((cx,cy,z)); M.c.append((*q*.7,1))
        for i in range(n+1): a=a0+.22+i/n*(2*pi-.44); M.v.append((cx+math.cos(a)*r,cy+math.sin(a)*r,z+.03)); M.c.append((*np.clip(q*(1.12 if i%2 else .9),0,1),1))
        for i in range(n): M.f.append((b,b+1+i,b+2+i))
    for k in range(3):
        for i in range(8): q=lin('#f3a9c6' if k<2 else '#fbe3ec'); helai(M,(-.2,-.1,.3+.08*k),i*pi/4+k*.4,.5+.3*k,.30-.06*k,.075,q*.8,q,.2,.6,5)
    M.bola((-.2,-.1,.6),.05,lin('#f6cf4e'),n=6); return M
# nama: (pembuat, kolom, baris, lebar, tinggi) dalam piksel atlas
SEL=dict(rindang1=(lambda:rindang(1),0,0,256,256),rindang2=(lambda:rindang(2),256,0,256,256),ketapang1=(lambda:ketapang(3),512,0,256,256),ketapang2=(lambda:ketapang(4),768,0,256,256),
 flamboyan=(lambda:flamboyan(5),0,256,256,256),bugenvil=(lambda:bugenvil(6),256,256,256,256),melati=(lambda:melati(7),512,256,256,256),pakis=(lambda:pakis(8),768,256,256,256),
 rumput1=(lambda:rumput(9),0,512,256,256),rumput2=(lambda:rumput(10,24,tinggi=1.15),256,512,256,256),bunga1=(lambda:bunga(11,['#fdf8ec','#f7cf45','#fdf8ec']),512,512,256,256),bunga2=(lambda:bunga(12,['#e2574c','#b377d6','#f08bb0'],9,.17),768,512,256,256),
 pelepah=(lambda:pelepah(13),0,768,512,128),pisang=(lambda:pisang(14),0,896,512,128),teratai=(lambda:teratai(15),896,768,128,128))
def render(nama):
    f,_,_,w,h=SEL[nama]; bpy.ops.wm.read_factory_settings(use_empty=True); M=f(); me=bpy.data.meshes.new('m'); me.from_pydata(M.v,[],M.f); me.update(); a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.array(M.c,np.float32).ravel()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    m=bpy.data.materials.new('m'); m.use_nodes=True; N=m.node_tree.nodes; b=N['Principled BSDF']; v=N.new('ShaderNodeVertexColor'); v.layer_name='c'; m.node_tree.links.new(v.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55; b.inputs['Specular IOR Level'].default_value=.25; me.materials.append(m)
    o=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(o); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=40; s.cycles.max_bounces=3; s.render.film_transparent=True; s.view_settings.view_transform='Standard'
    s.render.resolution_x=w*2; s.render.resolution_y=h*2; s.render.threads_mode='FIXED'; s.render.threads=2; c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=2.12*max(1,w/h); co=bpy.data.objects.new('c',c); co.location=(0,0,8); s.collection.objects.link(co); s.camera=co
    W=bpy.data.worlds.new('w'); s.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[1].default_value=.85; l=bpy.data.lights.new('l','SUN'); l.energy=1.6; l.angle=.6; lo=bpy.data.objects.new('l',l); lo.rotation_euler=(.35,0,0); s.collection.objects.link(lo)   # cahaya hampir searah kamera supaya gumpalan boleh diputar bebas
    s.render.filepath=f'{T}/{nama}.png'; bpy.ops.render.render(write_still=True)
def kulit(w,h,seed,cincin):   # kulit batang berulang: retak tegak, atau bekas pelepah melingkar untuk kelapa
    rg=np.random.default_rng(seed); y,x=np.mgrid[0:h,0:w]; n=np.zeros((h,w))
    for k in range(1,6):
        for _ in range(5): fx,fy=(rg.integers(2,9)*k,rg.integers(0,3)*k) if not cincin else (rg.integers(0,3)*k,rg.integers(3,9)*k); n+=np.sin(2*pi*(fx*x/w+fy*y/h)+rg.uniform(0,6)+1.3*np.sin(2*pi*y/h*rg.integers(1,4)))/k
    n=(n-n.min())/(n.max()-n.min()); r=(.5+.5*np.sin(2*pi*(y/h*8+.03*np.sin(2*pi*x/w*2))))**4 if cincin else (np.abs(n-.5)<.05)*.8
    c0,c1=(lin('#8d7a63'),lin('#c0ab8c')) if cincin else (lin('#6a4c38'),lin('#a98463')); c=c0+(c1-c0)*n[...,None]; c=c*(1-.55*r[...,None]); return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def susun():
    A=np.zeros((1024,1024,4),np.float32)
    for n,(f,x,y,w,h) in SEL.items():
        i=Image.open(f'{T}/{n}.png').convert('RGBA'); a=np.asarray(i,np.float32)/255; p=np.concatenate([a[...,:3]*a[...,3:],a[...,3:]],2); p=p.reshape(h,2,w,2,4).mean((1,3)); q=np.where(p[...,3:]>.004,p[...,:3]/np.maximum(p[...,3:],1e-4),0); k=p[...,3].copy(); k[:2]=k[-2:]=0; k[:,:2]=k[:,-2:]=0
        isi=k>.02; q[~isi]=0; m=isi.astype(np.float32)          # warna daun diperluas ke area kosong supaya mipmap tidak berpinggir gelap
        for _ in range(40):
            S=sum(np.roll(q*m[...,None],d,(0,1)) for d in((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1))); Z=sum(np.roll(m,d,(0,1)) for d in((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1))); b=(m==0)&(Z>0); q[b]=S[b]/Z[b][:,None]; m[b]=1
        q[m==0]=q[isi].mean(0); A[y:y+h,x:x+w]=np.concatenate([q,k[...,None]],2)
    for i,(x,c) in enumerate(((512,False),(640,True))): A[768:1024,x:x+128]=np.concatenate([kulit(128,256,i+3,c),np.ones((256,128,1))],2)
    A[768:896,768:896]=1                                       # sel polos: batu dan benda berwarna titik
    Image.fromarray((np.clip(A,0,1)*255).round().astype(np.uint8),'RGBA').save(R+'/assets/tanaman.webp',quality=86,method=6,exact=True); print('atlas',os.path.getsize(R+'/assets/tanaman.webp')//1024,'KB')
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='sel': [render(n) for n in sys.argv[2:]]
    else:
        L=sys.argv[1:] or list(SEL); P=[subprocess.Popen([sys.executable,'-I',os.path.abspath(__file__),'sel',*L[i::2]],stdout=subprocess.DEVNULL) for i in range(2)]; assert not any(p.wait() for p in P); susun()
