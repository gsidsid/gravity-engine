/** Cells with cracks between them, for ground that shrinks: drying clay,
 * freezing soil. Every cell comes from its own lattice address and a key, so
 * nothing repeats. Give the key of a cell to the cells inside it, and the
 * cracks of the small ones end at those of the large one, as in nature. */
export const cellsGLSL = `
uint mixed(uint h){h^=h>>16;h*=2246822519u;h^=h>>13;h*=3266489917u;return h^(h>>16);}
uint keyOf(ivec2 c,uint key){uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);return mixed(q.x^q.y^key);}
vec2 pairOf(uint h){return vec2(h&65535u,h>>16)/65535.;}
struct Cell{
  float edge;  // distance to the nearest crack, in cells
  vec2 out_;   // which way that is
  vec2 middle; // from the middle of the cell to here
  uint key;
};
/** The cell at q. loose: 0 a square grid, 1 as irregular as it gets. */
Cell cellAt(vec2 q,uint key,float loose){
  vec2 i=floor(q),f=q-i;
  ivec2 c=ivec2(i);
  vec2 at[9];
  float best=9.;int won=4;
  Cell s;
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+o,key);
    at[k]=vec2(o)+.5+loose*(pairOf(h)-.5)-f;
    float d=dot(at[k],at[k]);
    if(d<best){best=d;won=k;s.key=h;}
  }
  vec2 mine=at[won];
  s.middle=-mine;s.edge=9.;s.out_=vec2(1.,0.);
  for(int k=0;k<9;k++){
    if(k==won)continue;
    vec2 way=at[k]-mine;
    float far=length(way);way/=far;
    float d=dot(.5*(mine+at[k]),way);
    if(d<s.edge){s.edge=d;s.out_=way;}
  }
  // The ring beyond can hold a neighbour too. It is never nearer than this.
  s.key=mixed(s.key+1u);
  return s;
}
/** A crack with upright walls seen from above at a slant: how deep the eye sees
 * into it, 0 at the brim and 1 on its floor, and how much sun gets there.
 * edge: distance to the middle of the crack, half_: half its width, deep: its
 * depth, all in metres. The way across is out_. */
vec2 intoCrack(float edge,float half_,float deep,vec2 out_,vec3 v,vec3 sun){
  float to=-dot(v.xz,out_)/max(.05,v.y);
  // Where on the brim the eye enters, counted along out_ from the middle.
  float s=-edge;
  float reach=to>0.?(half_-s)/to:to<0.?(half_+s)/-to:1e3;
  float down=min(deep,max(0.,reach));
  float at=s+to*down,back=dot(sun.xz,out_)/max(.08,sun.y);
  float over=abs(at+back*down);
  return vec2(down/deep,1.-smoothstep(half_*.8,half_*1.15,over));
}
`
