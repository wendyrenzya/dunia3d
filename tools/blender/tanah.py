# Tekstur tanah berulang dan tempelan jalan: python3 -I tanah.py. Hasil assets/tanah/{aspal,bata,pasir,tanah}.webp (512 px, menyambung) dan assets/tanah/tempelan.webp.
# Tiap tekstur dihitung dari peta ketinggian, lalu disinari dari kiri atas sehingga batu, butiran, dan retaknya terlihat timbul.
import os; import numpy as np, cv2
from PIL import Image
K=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/tanah'); os.makedirs(K,exist_ok=True); N=512
def derau(seed,f0,okt=5,g=.55):   # derau halus yang menyambung di tepi
    rg=np.random.default_rng(seed); out=np.zeros((N,N),np.float32); a=1
    for o in range(okt):
        f=f0*2**o
        if f>N: break
        k=rg.random((f,f)).astype(np.float32); k=np.pad(k,2,mode='wrap'); s=N/f; m=np.float32([[s,0,s/2-.5-2*s],[0,s,s/2-.5-2*s]]); out+=a*cv2.warpAffine(k,m,(N,N),flags=cv2.INTER_CUBIC); a*=g
    return (out-out.min())/(out.max()-out.min())
def sinar(h,kuat): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*kuat; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*kuat; n=np.sqrt(gx*gx+gy*gy+1); return np.clip((gx*.45+gy*.45+1)/n/1.0,.35,1.6)
def warna(h): return np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
def simpan(n,c,q=84): Image.fromarray((np.clip(c,0,1)*255).round().astype(np.uint8)).save(f'{K}/{n}.webp',quality=q,method=6); print(n,os.path.getsize(f'{K}/{n}.webp')//1024,'KB')
def titik(seed,n,r0,r1):   # butiran batu: jarak ke pusat terdekat, menyambung
    rg=np.random.default_rng(seed); h=np.zeros((N,N),np.float32); w=np.zeros((N,N),np.float32); P=np.stack([rg.random(n)*N,rg.random(n)*N,rg.uniform(r0,r1,n),rg.random(n)],1)
    for x,y,r,v in P:
        k=int(r+2); X=np.arange(int(x)-k,int(x)+k+1); Y=np.arange(int(y)-k,int(y)+k+1); d=np.sqrt((X[None]-x)**2+(Y[:,None]-y)**2)/r; q=np.sqrt(np.maximum(0,1-d*d))*r; ix=np.ix_(Y%N,X%N); g=q>h[ix]; h[ix]=np.where(g,q,h[ix]); w[ix]=np.where(g,v,w[ix])
    return h,w
def aspal():
    h,w=titik(1,9000,1.4,3.6); b=derau(2,3); f=derau(3,64,2); s=sinar(h*.5+f*1.2,.55); c=warna('#5d606a')*(.80+.30*b)[...,None]; c=c*(1+(w-.5)*.34*(h>0))[...,None]; simpan('aspal',c*(.42+.58*s)[...,None],80)
def bata():   # paving susun bata, 2 x 2 tile: 4 kolom x 8 baris
    y,x=np.mgrid[0:N,0:N].astype(np.float32); H=N/8; W=N/4; r=np.floor(y/H); u=(x+(r%2)*W/2)%N; k=np.floor(u/W); dx=np.abs(u-(k+.5)*W); dy=np.abs(y-(r+.5)*H); n=derau(4,16,4)
    d=np.minimum(W/2-3.2-dx,H/2-3.2-dy)+(n-.5)*3.4; ko=np.maximum(0,14-np.maximum(0,14-(W/2-dx)))*0; h=np.clip(d/6,0,1); h=1-(1-h)**2; rg=np.random.default_rng(5); T=rg.random((8,4)); id_=T[r.astype(int),k.astype(int)%4]; h2=h*(5+1.5*id_)+n*1.6+derau(6,64,3)*1.1
    A=np.stack([warna(q) for q in('#c98f72','#b97c62','#d5a688','#c4a08c','#a97260')]); c=A[(id_*4.999).astype(int)]*(.88+.24*n)[...,None]; g=derau(7,5)[...,None]; nat=warna('#6d5a4c')*(1-g)+warna('#6f7f45')*g; m=np.clip(d/2.2,0,1)[...,None]; simpan('bata',(c*m+nat*(1-m))*(.36+.64*sinar(h2,.62))[...,None],84)
def pasir():
    y,x=np.mgrid[0:N,0:N]/N; n=derau(8,3); q=np.sin(2*np.pi*(y*11+x*2+.55*np.sin(2*np.pi*x*2+3*n)+n*1.6)); h=q*.9*(.35+.65*derau(9,4))+derau(10,64,3)*2.2; b,w=titik(11,130,1.6,3.8); c=warna('#e3c593')*(.90+.18*n)[...,None]; c=np.where((b>0)[...,None],c*(.72+.55*w)[...,None],c); simpan('pasir',c*(.42+.58*sinar(h+b*.9,.42))[...,None],80)
def tanah():
    n=derau(12,4); h,w=titik(13,420,2,7); f=derau(14,48,3); c=(warna('#8a6744')*(1-n[...,None])+warna('#6b4d33')*n[...,None]); c=np.where((h>0)[...,None],warna('#a08d78')*(.7+.5*w)[...,None],c); simpan('tanah',c*(.40+.60*sinar(h*.8+f*3.2,.5))[...,None],80)
def tempelan():   # atlas 512 x 512 beralfa. Letak sel sama dengan TEMPEL di game/tanah.mjs
    S=2; A=np.zeros((N,N,4),np.float32); rg=np.random.default_rng(21); n=derau(22,24,4)
    def taruh(x,y,c,a): h,w=a.shape; A[y:y+h,x:x+w,:3]=c; A[y:y+h,x:x+w,3]=a
    yy,xx=np.mgrid[0:128,0:128].astype(np.float32); d=np.hypot(xx-63.5,yy-63.5)   # tutup selokan bundar (0,0)
    h=np.where(d<50,2.*((np.sin(xx*.42)*np.sin(yy*.42))>.25)*(d<44),0)+np.where((d>50)&(d<59),3,0); h=cv2.GaussianBlur(h.astype(np.float32),(0,0),.8); s=np.clip(1+.5*((np.roll(h,-1,1)-np.roll(h,1,1))+(np.roll(h,-1,0)-np.roll(h,1,0)))*.6,.4,1.7); c=np.where((d<49)[...,None],warna('#6a6663'),np.where((d<52)[...,None],warna('#26242a'),warna('#8f8b86')))*s[...,None]*(.8+.35*n[:128,:128,None]); taruh(0,0,c,np.clip(60-d,0,1))
    y2,x2=np.mgrid[0:64,0:128].astype(np.float32); b=np.maximum(np.abs(x2-63.5)-58,np.abs(y2-31.5)-26); cel=((x2-10)%12<6)&(np.abs(y2-31.5)<19)&(np.abs(x2-63.5)<54); taruh(128,0,np.where(cel[...,None],warna('#17151b'),warna('#8a8784'))*(.8+.3*n[:64,:128,None]),np.clip(-b+1,0,1))   # jeruji selokan (128,0)
    def zebra(w,h): y,x=np.mgrid[0:h,0:w]; e=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y)); m=np.clip((e-1)/2,0,1)*np.clip((n[200:200+h,100:100+w]-.22)*4,.45,1)*np.clip((derau(23,60,2)[:h,:w]-.12)*6,.25,1); return m
    taruh(128,64,warna('#ece6d6')*np.ones((64,128,1)),zebra(128,64)*.92)      # cat putih usang (128,64)
    def retak(w,h,seed):
        r=np.random.default_rng(seed); im=np.zeros((h*S,w*S),np.float32)
        def cabang(p,a,L,t,dl):
            for _ in range(int(L)):
                q=p+np.array([np.cos(a),np.sin(a)])*7; cv2.line(im,tuple(int(v) for v in p),tuple(int(v) for v in q),1.,max(1,int(round(t))),cv2.LINE_AA); a+=r.normal(0,.42); p=q; t*=.975
                if dl and r.random()<.13: cabang(p,a+r.choice([-1,1])*r.uniform(.6,1.2),L*.4,t*.7,dl-1)
        cabang(np.array([w*S*.06,h*S*r.uniform(.35,.65)]),0.,w*S*.86/7,3.4,2); return cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
    for i,(x,y) in enumerate(((256,0),(256,128))): taruh(x,y,warna('#1f1d24')*np.ones((128,256,1)),np.clip(retak(256,128,30+i)*1.1,0,1)*.8)
    # tambalan aspal (0,128)
    y,x=np.mgrid[0:128,0:128].astype(np.float32); e=54-np.maximum(np.abs(x-63.5),np.abs(y-63.5))+(n[:128,300:428]-.5)*16; taruh(0,128,warna('#3f414a')*(.8+.45*n[128:256,128:256,None]),np.clip(e/2.5,0,1)*.82)
    y,x=np.mgrid[0:128,0:128].astype(np.float32); d=np.hypot((x-63.5)/60,(y-63.5)/60)+(n[:128,:128]-.5)*.7; taruh(128,128,warna('#17151c')*np.ones((128,128,1)),np.clip(1-d,0,1)**.8*.55)    # noda oli (128,128)
    # daun gugur (0,256) dan (256,256), kerikil dan cangkang (0,384 dst memakai sisa)
    from PIL import ImageDraw
    for k,(x0,W) in enumerate(((0,('#c8762e','#a8552a','#d9a441','#8a6a34')),(256,('#e0503a','#ef7a3e','#c93a3a','#f2a050')))):
        im=Image.new('RGBA',(256*3,256*3),(150,95,45,0)) if k==0 else Image.new('RGBA',(768,768),(220,80,55,0))
        for _ in range(46):
            r=374*rg.random()**.62; a=rg.uniform(0,6.3); cx,cy=384+r*np.cos(a),384+r*np.sin(a); t=rg.uniform(0,6.3); L=rg.uniform(24,42); w=L*rg.uniform(.32,.46); u=np.linspace(0,1,12); px=np.concatenate([u,u[::-1]])*2-1; py=np.concatenate([np.sin(np.pi*u**.8),-np.sin(np.pi*u[::-1]**.8)]); X=cx+np.cos(t)*px*L-np.sin(t)*py*w; Y=cy+np.sin(t)*px*L+np.cos(t)*py*w
            q=(warna(W[rg.integers(4)])*rg.uniform(.75,1.15)*255).clip(0,255).astype(int); j=ImageDraw.Draw(im); j.polygon([(float(p),float(o)) for p,o in zip(X+5,Y+6)],fill=(40,28,20,110)); j.polygon([(float(p),float(o)) for p,o in zip(X,Y)],fill=(*map(int,q),255)); j.line([(float(cx-np.cos(t)*L),float(cy-np.sin(t)*L)),(float(cx+np.cos(t)*L*1.2),float(cy+np.sin(t)*L*1.2))],fill=(*[int(v*.6) for v in q],255),width=3)
        p=np.asarray(im.resize((256,256),Image.LANCZOS),np.float32)/255; taruh(x0,256,p[...,:3],p[...,3])
    A[:2]=A[-2:]=0; Image.fromarray((np.clip(A,0,1)*255).round().astype(np.uint8),'RGBA').save(f'{K}/tempelan.webp',quality=86,method=6,exact=True); print('tempelan',os.path.getsize(f'{K}/tempelan.webp')//1024,'KB')
if __name__=='__main__': aspal(); bata(); pasir(); tanah(); tempelan()
