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
  uint other;  // key of the cell across that crack
};
/** The cell at q. loose: 0 a square grid, 1 as irregular as it gets. */
Cell cellAt(vec2 q,uint key,float loose){
  vec2 i=floor(q),f=q-i;
  ivec2 c=ivec2(i);
  float best=9.;ivec2 won=ivec2(0);
  vec2 mine=vec2(0.);
  Cell s;
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+o,key);
    vec2 at=vec2(o)+.5+loose*(pairOf(h)-.5)-f;
    float d=dot(at,at);
    if(d<best){best=d;won=o;mine=at;s.key=h;}
  }
  // Counted again and not kept: a list is slow memory on a graphics card.
  s.middle=-mine;s.edge=9.;s.other=0u;s.out_=vec2(1.,0.);
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    if(o==won)continue;
    uint h=keyOf(c+o,key);
    vec2 at=vec2(o)+.5+loose*(pairOf(h)-.5)-f;
    vec2 way=normalize(at-mine);
    float d=dot(.5*(mine+at),way);
    if(d<s.edge){s.edge=d;s.out_=way;s.other=h;}
  }
  // The ring beyond can hold a neighbour too. It is never nearer than this.
  s.key=mixed(s.key+1u);s.other=mixed(s.other+1u);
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
