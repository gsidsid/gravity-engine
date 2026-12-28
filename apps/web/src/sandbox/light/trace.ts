// Ray traversal over the two-level tree in one float texture. See bvh.ts for
// the node layout and web.ts for how sections share the texture.
export const traversal = String.raw`
uniform highp sampler2D web;
uniform vec4 roots;      // static root, moving root, moving count, enabled
uniform mat4 toSite;     // camera-relative world to the site's metres
const float FAR=1e6;
struct Hit{float t;int tri;int solid;vec2 bary;};
vec4 cell(int i){return texelFetch(web,ivec2(i&2047,i>>11),0);}
float slab(vec3 lo,vec3 hi,vec3 o,vec3 inv,float far){
  vec3 a=(lo-o)*inv,b=(hi-o)*inv,s=min(a,b),l=max(a,b);
  float n=max(max(s.x,s.y),max(s.z,0.)),f=min(min(l.x,l.y),min(l.z,far));
  return n<=f*1.0000004?n:FAR;
}
vec3 inverseDirection(vec3 d){
  vec3 k=vec3(d.x<0.?-1.:1.,d.y<0.?-1.:1.,d.z<0.?-1.:1.);
  return k/max(abs(d),vec3(1e-9));
}
// Top-level leaves hold solids, lower leaves triangles. A sentinel on the
// shared stack restores the site-space ray when a solid is finished.
bool walk(int root,vec3 o,vec3 d,bool any,inout Hit hit,float layer){
  int stack[40];
  int top=0,at=root;
  vec3 ro=o,rd=d,inv=inverseDirection(d);
  int solid=-1;
  for(int guard=0;guard<420;guard++){
    if(at>=0){
      vec4 a=cell(at),b=cell(at+1),c=cell(at+2),e=cell(at+3);
      float ta=slab(a.xyz,b.xyz,ro,inv,hit.t),tb=slab(c.xyz,e.xyz,ro,inv,hit.t);
      // Restore the signed references split by linkTree, including the
      // triangle count of leaves beyond 32 MiB.
      int ra=int(a.w)+65536*int(c.w),rb=int(b.w)+65536*int(e.w);
      if(ta<FAR&&tb<FAR){
        bool swap=tb<ta;
        if(top<39)stack[top++]=swap?ra:rb;
        at=swap?rb:ra;continue;
      }
      if(ta<FAR){at=ra;continue;}
      if(tb<FAR){at=rb;continue;}
    }else{
      int leaf=-at-1,first=leaf>>3,count=leaf&7;
      if(solid<0&&count>0){
        // One solid per top-level leaf.
        vec4 r0=cell(first),r1=cell(first+1),r2=cell(first+2),info=cell(first+3);
        if(top<39)stack[top++]=1000000000;
        solid=first;
        ro=vec3(dot(r0.xyz,o)+r0.w,dot(r1.xyz,o)+r1.w,dot(r2.xyz,o)+r2.w);
        rd=vec3(dot(r0.xyz,d),dot(r1.xyz,d),dot(r2.xyz,d));
        inv=inverseDirection(rd);
        // A negative product means the other origin owns this solid.
        // -1 is an empty leaf, so the ordinary stack restore still runs.
        at=layer*info.z<0.?-1:int(info.x);continue;
      }
      for(int i=0;i<count;i++){
        int id=first+3*i;
        vec3 v0=cell(id).xyz,e1=cell(id+1).xyz,e2=cell(id+2).xyz;
        vec3 p=cross(rd,e2);
        float det=dot(e1,p);
        if(abs(det)<1e-12)continue;
        float k=1./det;
        vec3 s=ro-v0;
        float u=dot(s,p)*k;
        if(u<0.||u>1.)continue;
        vec3 q=cross(s,e1);
        float v=dot(rd,q)*k;
        if(v<0.||u+v>1.)continue;
        float t=dot(e2,q)*k;
        if(t>0.&&t<hit.t){hit=Hit(t,id,solid,vec2(u,v));if(any)return true;}
      }
    }
    if(top==0)break;
    at=stack[--top];
    if(at==1000000000){
      solid=-1;ro=o;rd=d;inv=inverseDirection(d);
      if(top==0)break;
      at=stack[--top];
    }
  }
  return hit.solid>=0;
}
bool walk(int root,vec3 o,vec3 d,bool any,inout Hit hit){
  return walk(root,o,d,any,hit,0.);
}
// During the handoff a survey pixel can still see the moving ship.
// Other passes (height, roof and sun maps) always build the full static scene.
bool traceStatic=true;
#ifdef VIEW_RAYS
uniform float streetRise,chartBend;
uniform vec3 terminalLow,terminalHigh;
vec3 rayOrigin(vec3 p,vec3 lifted,int code){
  vec3 o=(toSite*vec4(lifted,1.)).xyz;
  // Ground, water and station vertices project below the flat survey.
  // Restore the receiver's height before applying either local frame.
  if(traceStatic&&code<8)o.y+=dot(p.xz,p.xz)*chartBend;
  return o;
}
#else
const float streetRise=0.;
const vec3 terminalLow=vec3(0.),terminalHigh=vec3(0.);
#endif
bool sceneRay(vec3 o,vec3 d,bool cut,inout Hit hit){
  if(roots.w<.5)return false;
  // Walk only the occupied range, sharing a single traversal implementation.
  // 0: dropped dock, 1: survey, 2: movers. The dock needs a separate visit
  // only when it has sunk and the ray can reach its bounds. With no drop,
  // the survey covers every fixed solid. Shadows visit the movers first.
  bool split=traceStatic&&streetRise!=0.&&slab(terminalLow,terminalHigh,o,inverseDirection(d),hit.t)<FAR;
  int start=traceStatic?(split?0:1):2;
  int stop=roots.z>.5?2:1;
  for(int phase=start;phase<=stop;phase++){
    int current=cut?stop+start-phase:phase;
    float layer=streetRise==0.||current==2?0.:current==0?-1.:1.;
    vec3 origin=o;
    if(layer>0.)origin.y-=streetRise;
    if(walk(int(current==2?roots.y:roots.x),origin,d,cut,hit,layer)&&cut)return true;
  }
  return hit.solid>=0;
}
Hit castRay(vec3 o,vec3 d,float reach){
  Hit hit=Hit(reach,-1,-1,vec2(0.));
  sceneRay(o,d,false,hit);
  return hit;
}
bool blockedByMovers(vec3 o,vec3 d,float reach){
  Hit hit=Hit(reach,-1,-1,vec2(0.));
  return roots.w>.5&&roots.z>.5&&walk(int(roots.y),o,d,true,hit);
}
bool blocked(vec3 o,vec3 d,float reach){
  Hit hit=Hit(reach,-1,-1,vec2(0.));
  return sceneRay(o,d,true,hit);
}
struct Matter{vec3 albedo;vec3 normal;vec3 glow;float rough;float metal;};
Matter matterAt(Hit hit,vec3 d){
  vec4 a=cell(hit.tri),b=cell(hit.tri+1),c=cell(hit.tri+2);
  vec4 r0=cell(hit.solid),r1=cell(hit.solid+1),r2=cell(hit.solid+2),info=cell(hit.solid+3);
  vec3 n=cross(b.xyz,c.xyz);
  // Inverse transpose: the rows already hold the inverse.
  n=normalize(n.x*r0.xyz+n.y*r1.xyz+n.z*r2.xyz);
  if(dot(n,d)>0.)n=-n;
  float rgb=a.w;
  vec3 col=vec3(floor(rgb/65536.),mod(floor(rgb/256.),256.),mod(rgb,256.))/255.;
  Matter m;
  m.albedo=col*col*(info.y>0.?1.:1.);
  m.normal=n;
  m.rough=fract(b.w)*1.0001;
  m.metal=floor(b.w)*.5;
  m.glow=m.albedo*c.w;
  return m;
}
`

export const viewTraversal = '\n#define VIEW_RAYS\n' + traversal
