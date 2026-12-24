# Penulis GLB sederhana: node bernama, mesh berwarna per titik, dan kulit (skin) opsional.
import json,struct,numpy as np
class GLB:
    def __init__(s): s.b=b''; s.j=dict(asset=dict(version='2.0',generator='Renzy3D'),scene=0,scenes=[dict(nodes=[0])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],buffers=[])
    def acc(s,a,ct,ty,target=34962,norm=False,mm=False):
        a=np.ascontiguousarray(a); s.b+=b'\0'*(-len(s.b)%4); s.j['bufferViews'].append(dict(buffer=0,byteOffset=len(s.b),byteLength=a.nbytes,**(dict(target=target) if target else {}))); s.b+=a.tobytes()
        d=dict(bufferView=len(s.j['bufferViews'])-1,componentType=ct,count=len(a),type=ty)
        if norm: d['normalized']=True
        if mm: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors'])-1
    def mat(s,n): 
        s.j['materials'].append(dict(name=n)); return len(s.j['materials'])-1
    def node(s,n,t=(0,0,0),parent=None,**k):
        s.j['nodes'].append(dict(name=n,translation=[float(x) for x in t],**k)); i=len(s.j['nodes'])-1
        if parent is not None: s.j['nodes'][parent].setdefault('children',[]).append(i)
        return i
    def mesh(s,prims):   # prim: dict(mat,p,n,c,f[,uv,j,w])
        out=[]
        for q in prims:
            at=dict(POSITION=s.acc(q['p'].astype('<f4'),5126,'VEC3',mm=True),NORMAL=s.acc(np.pad((q['n']*127).round().astype('i1'),((0,0),(0,1))),5120,'VEC3',norm=True))
            s.j['bufferViews'][-1]['byteStride']=4
            if 'c' in q: at['COLOR_0']=s.acc((np.clip(q['c'],0,1)*65535).round().astype('<u2') if q['c'].shape[1]==4 else np.pad((np.clip(q['c'],0,1)*65535).round().astype('<u2'),((0,0),(0,1)),constant_values=65535),5123,'VEC4',norm=True)
            if 'uv' in q: at['TEXCOORD_0']=s.acc(q['uv'].astype('<f4'),5126,'VEC2')
            if 'j' in q: at['JOINTS_0']=s.acc(q['j'].astype('u1'),5121,'VEC4'); at['WEIGHTS_0']=s.acc(q['w'].astype('<f4'),5126,'VEC4')
            out.append(dict(attributes=at,indices=s.acc(q['f'].reshape(-1).astype('<u2'),5123,'SCALAR',34963),material=q['mat']))
        s.j['meshes'].append(dict(primitives=out)); return len(s.j['meshes'])-1
    def save(s,path):
        s.b+=b'\0'*(-len(s.b)%4); s.j['buffers']=[dict(byteLength=len(s.b))]; j=json.dumps(s.j,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.b),0x004E4942)+s.b)
