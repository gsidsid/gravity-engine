// Offline picture of generated geometry: one thread, sun, sky, one bounce,
// light through leaves, haze. Reads a scene file made by the node scripts.
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
#include <zlib.h>
#include <time.h>
using namespace std;
struct V{float x,y,z;V(float a=0):x(a),y(a),z(a){}V(float a,float b,float c):x(a),y(b),z(c){}
V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};}V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};}
V operator*(V o)const{return{x*o.x,y*o.y,z*o.z};}V operator*(float s)const{return{x*s,y*s,z*s};}};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V norm(V a){float l=sqrtf(dot(a,a));return l>0?a*(1/l):V(0,1,0);}
V mix(V a,V b,float t){return a*(1-t)+b*t;}
struct Head{uint32_t magic,verts,tris,width,height,spp;float eye[3],look[3],fov;float sun[3],beam[3],zenith[3],horizon[3],hazeT[3];float haze,hazeTop,exposure,aperture,focus,sunSize;};
struct Vert{float p[3];float n[3];uint8_t c[4];uint8_t k[4];}; // k: kind, rough, bump, spare
vector<Vert> vs;vector<uint32_t> ix;
struct Node{float lo[3];uint32_t a;float hi[3];uint32_t n;}; // n>0 leaf
vector<Node> nodes;vector<uint32_t> order;vector<float> cen;
struct Box{float lo[3],hi[3];Box(){for(int i=0;i<3;i++){lo[i]=1e30f;hi[i]=-1e30f;}}
void add(const float*p){for(int i=0;i<3;i++){lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i]);}}
void add(const Box&b){for(int i=0;i<3;i++){lo[i]=min(lo[i],b.lo[i]);hi[i]=max(hi[i],b.hi[i]);}}
float area()const{float a=hi[0]-lo[0],b=hi[1]-lo[1],c=hi[2]-lo[2];return a<0?0:a*b+b*c+c*a;}};
Box tb(uint32_t t){Box b;for(int i=0;i<3;i++)b.add(vs[ix[t*3+i]].p);return b;}
void build(uint32_t at,uint32_t a,uint32_t b){
 Box box,cb;for(uint32_t i=a;i<b;i++){box.add(tb(order[i]));cb.add(&cen[order[i]*3]);}
 memcpy(nodes[at].lo,box.lo,12);memcpy(nodes[at].hi,box.hi,12);
 uint32_t n=b-a;if(n<=4){nodes[at].a=a;nodes[at].n=n;return;}
 int ax=0;for(int i=1;i<3;i++)if(cb.hi[i]-cb.lo[i]>cb.hi[ax]-cb.lo[ax])ax=i;
 uint32_t m=(a+b)/2;float ext=cb.hi[ax]-cb.lo[ax];
 if(ext>0){const int B=12;Box bb[B];int bc[B]={0};
  auto bin=[&](uint32_t t){return min(B-1,int((cen[t*3+ax]-cb.lo[ax])/ext*B));};
  for(uint32_t i=a;i<b;i++){int k=bin(order[i]);bc[k]++;bb[k].add(tb(order[i]));}
  float best=1e30f;int bs=-1;float ra[B];int rc[B];Box r;int c=0;for(int i=B-1;i>0;i--){r.add(bb[i]);c+=bc[i];ra[i]=r.area();rc[i]=c;}
  Box l;c=0;for(int i=0;i<B-1;i++){l.add(bb[i]);c+=bc[i];float s=l.area()*c+ra[i+1]*rc[i+1];if(c&&rc[i+1]&&s<best){best=s;bs=i;}}
  if(bs>=0)m=partition(order.begin()+a,order.begin()+b,[&](uint32_t t){return bin(t)<=bs;})-order.begin();
  if(m==a||m==b)m=(a+b)/2;}
 uint32_t c=nodes.size();nodes.resize(c+2);nodes[at].a=c;nodes[at].n=0;build(c,a,m);build(c+1,m,b);}
struct Hit{float t,u,v;uint32_t tri;};
bool trace(V o,V d,float tmax,Hit&h,bool any){
 V inv(1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z));
 uint32_t st[80];int sp=0;st[sp++]=0;h.t=tmax;bool hit=false;
 auto slab=[&](const Node&n){float a=(n.lo[0]-o.x)*inv.x,b=(n.hi[0]-o.x)*inv.x;float lo=min(a,b),hi=max(a,b);
  a=(n.lo[1]-o.y)*inv.y;b=(n.hi[1]-o.y)*inv.y;lo=max(lo,min(a,b));hi=min(hi,max(a,b));
  a=(n.lo[2]-o.z)*inv.z;b=(n.hi[2]-o.z)*inv.z;lo=max(lo,min(a,b));hi=min(hi,max(a,b));
  return hi>=max(lo,0.f)&&lo<h.t?lo:1e30f;};
 while(sp){const Node&n=nodes[st[--sp]];
  if(n.n){for(uint32_t i=n.a;i<n.a+n.n;i++){uint32_t t=order[i];const float*a=vs[ix[t*3]].p,*b=vs[ix[t*3+1]].p,*c=vs[ix[t*3+2]].p;
   V A(a[0],a[1],a[2]),e1=V(b[0],b[1],b[2])-A,e2=V(c[0],c[1],c[2])-A,p=cross(d,e2);float det=dot(e1,p);if(fabsf(det)<1e-14f)continue;
   float iv=1/det;V s=o-A;float u=dot(s,p)*iv;if(u<0||u>1)continue;V q=cross(s,e1);float v=dot(d,q)*iv;if(v<0||u+v>1)continue;
   float tt=dot(e2,q)*iv;if(tt>1e-4f&&tt<h.t){h.t=tt;h.u=u;h.v=v;h.tri=t;hit=true;if(any)return true;}}}
  else{float a=slab(nodes[n.a]),b=slab(nodes[n.a+1]);
   if(a<b){if(b<1e29f)st[sp++]=n.a+1;if(a<1e29f)st[sp++]=n.a;}else{if(a<1e29f)st[sp++]=n.a;if(b<1e29f)st[sp++]=n.a+1;}}}
 return hit;}
uint64_t rs;inline float rnd(){rs^=rs<<13;rs^=rs>>7;rs^=rs<<17;return (rs>>40)*(1.f/16777216.f);}
inline uint32_t hh(int a,int b,int c){uint32_t h=a*0x9e3779b1u^b*0x85ebca77u^c*0xc2b2ae3du;h^=h>>15;h*=0x2c1b3c6d;h^=h>>12;h*=0x297a2d39;return h^(h>>15);}
float vn(V p){int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);float u=p.x-i,v=p.y-j,w=p.z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 auto H=[&](int a,int b,int c){return (hh(i+a,j+b,k+c)>>8)*(1.f/16777216.f);};
 auto L=[](float a,float b,float t){return a+(b-a)*t;};
 return L(L(L(H(0,0,0),H(1,0,0),u),L(H(0,1,0),H(1,1,0),u),v),L(L(H(0,0,1),H(1,0,1),u),L(H(0,1,1),H(1,1,1),u),v),w);}
float fb(V p){return .5f*vn(p)+.27f*vn(p*2.13f+V(3,7,1))+.15f*vn(p*4.7f+V(9,2,5))+.08f*vn(p*9.9f);}
Head H;V sunD;
V sky(V d){float t=max(0.f,d.y);V z(H.zenith[0],H.zenith[1],H.zenith[2]),h(H.horizon[0],H.horizon[1],H.horizon[2]);
 return mix(h,z,1-powf(1-min(1.f,t),2.6f));}
V hemi(V n){float a=6.2831853f*rnd(),r=sqrtf(rnd());V t=norm(fabsf(n.y)>.9f?cross(n,V(1,0,0)):cross(n,V(0,1,0))),b=cross(n,t);
 return norm(t*(r*cosf(a))+b*(r*sinf(a))+n*sqrtf(max(0.f,1-r*r)));}
V shade(V o,V d,int depth,float&dist){
 Hit h;if(!trace(o,d,1e30f,h,false)){dist=1e30f;return sky(d);}
 dist=h.t;const Vert&a=vs[ix[h.tri*3]],&b=vs[ix[h.tri*3+1]],&c=vs[ix[h.tri*3+2]];
 float u=h.u,v=h.v,w=1-u-v;V p=o+d*h.t;
 V n=norm(V(a.n[0]*w+b.n[0]*u+c.n[0]*v,a.n[1]*w+b.n[1]*u+c.n[1]*v,a.n[2]*w+b.n[2]*u+c.n[2]*v));
 V A(a.p[0],a.p[1],a.p[2]);V gn=norm(cross(V(b.p[0],b.p[1],b.p[2])-A,V(c.p[0],c.p[1],c.p[2])-A));
 if(dot(gn,d)>0)gn=gn*-1;if(dot(n,gn)<0)n=n*-1;
 V col((a.c[0]*w+b.c[0]*u+c.c[0]*v)/255,(a.c[1]*w+b.c[1]*u+c.c[1]*v)/255,(a.c[2]*w+b.c[2]*u+c.c[2]*v)/255);col=col*col;
 int kind=a.k[0];float rough=a.k[1]/255.f,bump=(a.k[2]*w+b.k[2]*u+c.k[2]*v)/255.f;
 if(bump>0&&depth==0){float s=powf(2,floorf(log2f(max(.004f,h.t*.004f))));V q=p*(1/(s*6));float e=.35f;float f0=fb(q);
  V g(fb(q+V(e,0,0))-f0,fb(q+V(0,e,0))-f0,fb(q+V(0,0,e))-f0);n=norm(n-g*(bump*4.f));if(dot(n,d)>0)n=norm(n-d*(dot(n,d)+.02f));col=col*(.72f+.56f*f0);}
 V eps=gn*(1e-4f*max(1.f,h.t*.02f));V beam(H.beam[0],H.beam[1],H.beam[2]);V L=norm(sunD+V(rnd()-.5f,rnd()-.5f,rnd()-.5f)*H.sunSize);
 V out(0);float nl=dot(n,L);
 if(kind==3)return col*2.2f; // glows by its own heat
 if(kind==2){ // liquid
  V nn=norm(n+V((fb(p*(3/max(1.f,h.t*.03f)))-.5f)*.08f,0,(fb(p*(3/max(1.f,h.t*.03f))+V(9,9,9))-.5f)*.08f));float f=.03f+.97f*powf(1-max(0.f,-dot(nn,d)),5);V r=d-nn*(2*dot(d,nn));if(r.y<.01f)r.y=.01f;float q;V m=depth<1?shade(p+eps,norm(r),depth+1,q):sky(r);
  Hit s;float lit=trace(p+eps,L,1e30f,s,true)?0:1;return m*f+col*(beam*(max(0.f,L.y)*lit*.32f)+sky(V(0,1,0)))*(1-f);}
 if(kind==1&&(a.k[3]|b.k[3]|c.k[3])){float t=(a.c[3]*w+b.c[3]*u+c.c[3]*v)/255.f,q=fabsf((a.k[3]*w+b.k[3]*u+c.k[3]*v)/127.5f-1);float s=(t-q*.16f)*9+.5f*vn(V(t*9,q*3,a.p[0]));float f=fabsf(s-floorf(s)-.5f);float vein=max(0.f,1-f*13)*(1-.6f*q);vein=max(vein,max(0.f,1-q*22));float fine=vn(V(t*55,q*24,3));col=col*(.86f+.24f*fine)*(1+.42f*vein);}
 if(kind==1){ // leaf: light from both sides
  bool front=nl>0;V o2=front==(dot(gn,L)>0)&&dot(gn,L)>0?eps:eps*-1;Hit s;if(!trace(p+(dot(gn,L)>0?eps:eps*-1),L,1e30f,s,true)){V through=col*V(1.35f,1.25f,.45f);
    out=out+beam*(front?(col*(nl*.318f)):(through*(-nl*.26f)));
    V hv=norm(L-d);out=out+beam*(front?powf(max(0.f,dot(n,hv)),28)*.05f*(1-rough):0.f);}
  if(depth<2){bool thr=rnd()<.42f;V dd=hemi(thr?n*-1:n);float q;V li=depth<1||rnd()<.5f?shade(p+(dot(dd,gn)>0?eps:eps*-1),dd,depth+1,q)*(depth<1?1:2):V(0);out=out+li*(thr?col*V(1.2f,1.12f,.5f):col);}
  else out=out+col*sky(n)*.3f;
  return out;}
 if(nl>0&&dot(gn,L)>0){Hit s;if(!trace(p+eps,L,1e30f,s,true)){out=out+beam*col*(nl*.318f);if(rough<.75f){V hv=norm(L-d);float e=2/(rough*rough*rough*rough+1e-3f);out=out+beam*(powf(max(0.f,dot(n,hv)),e)*(e+8)/25.f*.04f*nl);}}}
 if(depth<2){V dd=hemi(n);if(dot(dd,gn)>0){float q;V li=(depth<1||rnd()<.5f)?shade(p+eps,dd,depth+1,q)*(depth<1?1.f:2.f):V(0);out=out+li*col;}}
 else out=out+col*sky(n)*.3f;
 return out;}
float film(float x){x=max(0.f,x);x=x*(2.51f*x+.03f)/(x*(2.43f*x+.59f)+.14f);return powf(min(1.f,x),1/2.2f);}
void png(const char*f,int w,int h,vector<uint8_t>&px){FILE*o=fopen(f,"wb");auto be=[&](uint32_t v){uint8_t b[4]={uint8_t(v>>24),uint8_t(v>>16),uint8_t(v>>8),uint8_t(v)};return vector<uint8_t>(b,b+4);};
 fwrite("\x89PNG\r\n\x1a\n",1,8,o);auto chunk=[&](const char*t,const vector<uint8_t>&d){auto l=be(d.size());fwrite(l.data(),1,4,o);fwrite(t,1,4,o);fwrite(d.data(),1,d.size(),o);uint32_t c=crc32(0,(const Bytef*)t,4);c=crc32(c,d.data(),d.size());auto k=be(c);fwrite(k.data(),1,4,o);};
 vector<uint8_t> hd=be(w),b=be(h);hd.insert(hd.end(),b.begin(),b.end());uint8_t r[5]={8,2,0,0,0};hd.insert(hd.end(),r,r+5);chunk("IHDR",hd);
 vector<uint8_t> raw;for(int y=0;y<h;y++){raw.push_back(0);raw.insert(raw.end(),&px[y*w*3],&px[y*w*3]+w*3);}uLongf n=compressBound(raw.size());vector<uint8_t> z(n);compress2(z.data(),&n,raw.data(),raw.size(),6);z.resize(n);chunk("IDAT",z);chunk("IEND",{});fclose(o);}
int main(int c,char**a){
 FILE*f=fopen(a[1],"rb");if(!f||fread(&H,sizeof H,1,f)!=1||H.magic!=0x47454e31){puts("bad scene");return 1;}
 float budget=c>3?atof(a[3]):55;if(c>4){float s=atof(a[4]);H.width*=s;H.height*=s;}
 vs.resize(H.verts);ix.resize(H.tris*3);if(fread(vs.data(),sizeof(Vert),H.verts,f)!=H.verts||fread(ix.data(),12,H.tris,f)!=H.tris){puts("short");return 1;}fclose(f);
 clock_t t0=clock();order.resize(H.tris);cen.resize(H.tris*3);for(uint32_t t=0;t<H.tris;t++){order[t]=t;for(int k=0;k<3;k++)cen[t*3+k]=(vs[ix[t*3]].p[k]+vs[ix[t*3+1]].p[k]+vs[ix[t*3+2]].p[k])/3;}
 nodes.reserve(H.tris);nodes.resize(1);build(0,0,H.tris);cen=vector<float>();float tb_=float(clock()-t0)/CLOCKS_PER_SEC;
 V eye(H.eye[0],H.eye[1],H.eye[2]),fw=norm(V(H.look[0],H.look[1],H.look[2])-eye),rt=norm(cross(fw,V(0,1,0))),up=cross(rt,fw);sunD=norm(V(H.sun[0],H.sun[1],H.sun[2]));
 int W=H.width,Ht=H.height;float s=tanf(H.fov*.5f);vector<V> acc(W*Ht);rs=88172645463325252ull;V hz(H.hazeT[0],H.hazeT[1],H.hazeT[2]);uint32_t done=0;
 for(uint32_t k=0;k<H.spp;k++){
  for(int y=0;y<Ht;y++)for(int x=0;x<W;x++){float fx=((x+rnd())/W*2-1)*s*W/Ht,fy=(1-(y+rnd())/Ht*2)*s;V d=norm(fw+rt*fx+up*fy),o=eye;
   if(H.aperture>0){V p=eye+d*(H.focus/dot(d,fw));float an=6.2831853f*rnd(),r=H.aperture*sqrtf(rnd());o=eye+rt*(r*cosf(an))+up*(r*sinf(an));d=norm(p-o);}
   float dist;V l=shade(o,d,0,dist);
   if(H.haze>0){float D=min(dist,60000.f*max(1.f,H.hazeTop/3000.f));float ty=d.y*D/H.hazeTop;float e=exp(-max(0.f,o.y)/H.hazeTop);float od=H.haze*e*D*(fabsf(ty)<1e-3f?1:(1-expf(-ty))/ty);float q=expf(-od);l=l*q+hz*(1-q);}
   l=V(min(l.x,30.f),min(l.y,30.f),min(l.z,30.f));acc[y*W+x]=acc[y*W+x]+l;}
  done++;if(float(clock()-t0)/CLOCKS_PER_SEC*(done+1)/done>budget&&done>=1)break;}
 vector<uint8_t> px(W*Ht*3);for(int i=0;i<W*Ht;i++){V l=acc[i]*(H.exposure/done);px[i*3]=film(l.x)*255;px[i*3+1]=film(l.y)*255;px[i*3+2]=film(l.z)*255;}
 png(a[2],W,Ht,px);printf("%s %u tris, build %.1fs, %u samples, %.1fs\n",a[2],H.tris,tb_,done,float(clock()-t0)/CLOCKS_PER_SEC);}
