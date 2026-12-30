/**
 * Roofs outside the port atlas. The street survey already visits every
 * nearby lot in metres, before horizon curvature. Keep the closest rigid
 * soffits and decks instead of rasterising another map over the whole city.
 * The same sections drive storm particles and deposited water/snow.
 */
import { plans } from '../../urban/fronts/plans.ts'

const eaves = 8
const decks = 3
type Axis = { x:number; y:number; z:number }

export class RainShadow {
  readonly rows = new Float32Array((eaves + decks) * 8)
  private readonly distance = new Float32Array(eaves + decks)
  private level = 0
  roofs = 0
  streets = 0

  begin(eye: Axis) {
    this.level = eye.y
    this.roofs = this.streets = 0
    this.distance.fill(Infinity)
  }

  private record(deck:boolean, d:number, x:number, y:number, z:number, c:number, s:number,
                 u:number, v:number, ceiling:number) {
    const first=deck?eaves:0, end=deck?eaves+decks:eaves
    let j=end-1
    if (d>=this.distance[j]) return
    while (j>first && d<this.distance[j-1]) j--
    if (j<end-1) {
      this.distance.copyWithin(j+1,j,end-1)
      this.rows.copyWithin((j+1)*8,j*8,(end-1)*8)
    }
    this.distance[j]=d
    const p=j*8
    this.rows[p]=x
    this.rows[p+1]=z
    this.rows[p+2]=c
    this.rows[p+3]=s
    this.rows[p+4]=u
    this.rows[p+5]=v
    this.rows[p+6]=y
    this.rows[p+7]=y+ceiling
    if(deck) this.streets=Math.min(decks,this.streets+1)
    else this.roofs=Math.min(eaves,this.roofs+1)
  }

  pavement(d:number,x:number,y:number,z:number,c:number,s:number,u:number,v:number,street=0) {
    if(d>130||this.level<y-4||this.level>y+112)return
    // Deck records have no ceiling. Use that lane for the distance from
    // the carriageway axis to the first lease. Zero means no heated loop.
    this.record(true, d, x,y,z,c,s,u,v,street)
  }

  /** A through arcade has a continuous slab over both the passage and
   * the outside piers. A dealership has an open apron and a recessed
   * roof under the car park, not a roof over the whole lot. */
  address(d:number, type:number, x:number,y:number,z:number,c:number,s:number,u:number,v:number) {
    const id=(type>>2)-90, edition=type&3
    if(id<0||id>=plans.length||d>110||this.level<y-5||this.level>y+57)return
    if(id>=9&&edition!==0) {
      // The 4.17 m parking deck continues west over the public way and
      // charger, up to the open ramp at rampX + rampHalf (garages/ramp).
      // Keep the curb and inclined vehicle approach exposed. The east
      // and rear edges still stop at the recessed sales-hall envelope.
      const west=-10.67, east=u-.618, rear=-v+.311, front=v-.406
      if(east<=west||front<=rear)return
      const a=(west+east)*.5,b=(rear+front)*.5
      this.record(false,d,x+a*c+b*s,y,z-a*s+b*c,c,s,(east-west)*.5,(front-rear)*.5,3.69)
      return
    }
    // The half-depth is asymmetric by 43 mm in fronts/passage.
    const shift=-.0215
    this.record(false,d,x+shift*s,y,z+shift*c,c,s,u-.148,v-.1925,Math.min(7.19,plans[id].base-1.133))
  }
}

export const cityWeatherUniforms = ['localMap','localCeiling','localSection']
export const cityWeatherShader = String.raw`
uniform mat4 localMap;               // from the unbent world to the active ward
uniform vec4 localCeiling;           // roof count, deck count, inverse diameter, exposure
uniform vec4 localSection[${2*(decks+eaves)}];
vec2 fromEdge(vec3 point,int i){
  vec4 axis=localSection[i];
  vec2 d=point.xz-axis.xy;
  return localSection[i+1].xy-abs(vec2(dot(d,vec2(axis.z,-axis.w)),dot(d,axis.wz)));
}
// Result: sky exposure and height relative to the occupied street. A
// negative sentinel distinguishes uncharted land from a lower terrace.
vec2 streetWeather(vec3 world,bool pavement,out vec4 walk,out float dripEdge){
  dripEdge=2000.;
  walk=vec4(0.,0.,0.,3.);
  vec2 report=vec2(1.,-2000.);
  if(localCeiling.w<=0.)return report;
  float range2=dot(world.xz,world.xz);
  vec3 point=(localMap*vec4(world+vec3(0.,range2*localCeiling.z,0.),1.)).xyz;
  for(int i=0;i<${decks};i++){
    if(float(i)>=localCeiling.y)break;
    int p=2*(i+${eaves});
    float h=point.y-localSection[p+1].z;
    if(h< -3.||h>125.)continue;
    vec2 inside=fromEdge(point,p);
    if(min(inside.x,inside.y)>=0.&&abs(h)<abs(report.y)){
      report.y=h;
      if(pavement){
        vec4 bounds=localSection[p+1];
        walk.xyz=vec3(bounds.xy-inside,bounds.w-bounds.z);
      }
    }
  }
  for(int i=0;i<${eaves};i++){
    if(float(i)>=localCeiling.x)break;
    int p=2*i;
    vec2 levels=localSection[p+1].zw;
    if(point.y<levels.x-.34||point.y>=levels.y+.18)continue;
    vec2 d=fromEdge(point,p);
    if(walk.z>0.&&abs(report.y)<.11&&abs(point.y-levels.x)<.11){
      // A sheltered sill can't support a ridge of fresh snow between
      // its heater loop and the architectural drip edge. The central
      // transfer in a through arcade continues to the public walk;
      // recessed parking decks have an offset drive instead.
      float overhang=-min(d.x,d.y);
      dripEdge=min(dripEdge,overhang);
      float lip=overhang-.26;
      if(levels.y-levels.x>4.){
        float across=localSection[p+1].x-d.x;
        lip=min(lip,max(across-1.51,-d.y-walk.z+8.3));
      }
      walk.w=min(walk.w,lip);
    }
    float shelter=smoothstep(-.085,.16,min(d.x,d.y))*(1.-smoothstep(levels.y,levels.y+.18,point.y));
    report.x=min(report.x,1.-shelter*localCeiling.w);
    if(report.x<=0.)break;
  }
  return report;
}
vec2 streetWeather(vec3 world,bool pavement,out vec4 walk){
  float dripEdge;
  return streetWeather(world,pavement,walk,dripEdge);
}
vec2 streetWeather(vec3 world){
  vec4 unused;
  return streetWeather(world,false,unused);
}
`
