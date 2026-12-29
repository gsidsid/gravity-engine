import { deckMirror } from './deckReturn'
import type { StreetOutlook } from '../tenants/returnsOutlook'

const capacity = 14
type Eye = {x:number;y:number;z:number}

// The reflection contains both sides of the road, including the one
// behind the observer. Keep a small set of oriented envelopes from the
// same street index that supplies the shop glass. No second spatial index,
// geometry upload, cubemap render or dependence on view direction.
export class StreetFaces {
  private readonly score = new Float32Array(capacity)
  readonly rows = new Float32Array(8 * capacity)
  count = 0
  private x = Infinity
  private y = Infinity
  private z = Infinity

  update(eye:Eye, nearby?:StreetOutlook['nearby']) {
    if (!nearby) {
      this.count = 0
      this.x = Infinity
      return
    }
    const {x,y,z} = eye
    if ((x-this.x)**2 + (z-this.z)**2 + (y-this.y)**2 < 2.25) return
    this.x = x
    this.y = y
    this.z = z
    this.count = 0
    const {rows,score} = this
    score.fill(Infinity)
    for (const [a,b,u,v,floor,h,c,s] of nearby(x,z)) {
      if (u < 2 || v < 2 || h < 3.5) continue
      const dx = Math.max(0,Math.abs(c*(x-a)-s*(z-b))-u)
      const dz = Math.max(0,Math.abs(c*(z-b)+s*(x-a))-v)
      const dy = Math.max(0,floor-y,y-floor-h)
      const d2 = dx*dx + dz*dz + dy*dy
      if (d2 > 124**2) continue
      // Rank by distance with a modest bias towards tall walls instead of
      // allowing kiosks at an intersection to evict the whole skyline.
      const rank = d2 / (1 + .009*Math.min(h,130))
      let j = capacity-1
      if (rank >= score[j]) continue
      while (j && rank < score[j-1]) j--
      if (j < capacity-1) {
        rows.copyWithin(8*(j+1),8*j,8*(capacity-1))
        score.copyWithin(j+1,j,capacity-1)
      }
      score[j] = rank
      const k = 8*j
      rows[k]=a
      rows[k+1]=b
      rows[k+2]=c
      rows[k+3]=s
      rows[k+4]=u
      rows[k+5]=v
      rows[k+6]=floor
      rows[k+7]=floor+h
      if (this.count < capacity) this.count++
    }
  }
}

export const facadeInputs = ['blockFrame','blockField','blockRow','railCount','railRow']

// Unbend the receiver before changing from the render origin into the
// capital survey. A viewer under an arcade is already inside that lease's
// envelope, so ignore its fictitious entry face. The true screen hit owns
// nearby shop windows, vehicle paint, neighbours, poles and lamps.
export const reflectionSurvey=String.raw`
uniform vec3 blockField; // count, curvature, oxidation
uniform vec4 blockRow[${capacity*2}];
float windowInterval(float p,float width,float blur){
  return 1.-smoothstep(max(.0,width-blur),width+blur,abs(fract(p)-.5));
}
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest){
  normal=vec3(0.);
  nearest=min(123.,limit+.65);
  if(blockField.x<.5)return vec4(0.);
  vec4 wall=vec4(0.);
  for(int j=0;j<${capacity};j++){
    if(float(j)>=blockField.x)break;
    vec4 axis=blockRow[j*2],box=blockRow[j*2+1];
    vec2 dx=vec2(axis.z,-axis.w),dz=axis.wz;
    vec2 offset=survey.xz-axis.xy;
    vec3 local=vec3(dot(offset,dx),survey.y,dot(offset,dz));
    vec3 along=vec3(dot(ray.xz,dx),ray.y,dot(ray.xz,dz));
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),along))/max(abs(along),vec3(.00001));
    vec3 l=(vec3(-box.x,box.z,-box.y)-local)*inv;
    vec3 h=(vec3(box.x,box.w,box.y)-local)*inv;
    vec3 lo=min(l,h),hi=max(l,h);
    float t=max(lo.x,max(lo.z,lo.y)),exitM=min(hi.x,min(hi.y,hi.z));
    if(t<.32||t>=nearest||exitM<t||t==lo.y)continue;
    // Do not reflect a tower underneath the road through its deck.
    vec3 q=local+along*t;
    if(q.y<survey.y-3.6)continue;
    bool side=lo.x>lo.z;
    vec2 outward=side?-dx*sign(along.x):-dz*sign(along.z);
    normal=vec3(outward.x,0.,outward.y);
    nearest=t;
    wall=vec4(side?q.z:q.x,q.y-box.z,side?box.y:box.x,box.w-box.z);
  }
  if(wall.w==0.)return vec4(0.);
  // Four metres per floor with a continuous spandrel and recessed
  // louvres. At distance preserve the average window area instead of
  // aliasing a train of bright strips across a moving door.
  float footprint=.025+.47*rough*rough*nearest;
  float pitch=wall.w/max(1.,floor(wall.w*.245+.5));
  vec2 bay=vec2((wall.x+wall.z)/3.26,wall.y/pitch);
  float variety=fract(dot(wall.zw,vec2(.1307,.053)));
  float a=windowInterval(bay.x,.419,footprint*.24);
  float b=windowInterval(bay.y-.047,.25+.085*variety,footprint/pitch);
  float glass=mix(a*b,.42+.13*variety,smoothstep(.42,1.98,footprint));
  float lit=fract(dot(floor(bay),vec2(.31137,.6951))+variety);
  float pane=mix(smoothstep(.527,.77,lit),.36,smoothstep(.32,1.31,footprint));
  float fade=(1.-smoothstep(88.,123.,nearest))*smoothstep(.012,.18,-dot(normal,ray));
  return vec4(glass,pane,variety,fade);
}
`

export const streetFacing = String.raw`
${reflectionSurvey}
uniform mat4 blockFrame;
${deckMirror}
vec4 streetElevation(vec3 world,vec3 reflection,float rough,float limit){
  vec3 survey=(blockFrame*vec4(world+vec3(0.,dot(world.xz,world.xz)*blockField.y,0.),1.)).xyz;
  vec3 normal;
  float nearest;
  vec3 dir=mat3(blockFrame)*reflection;
  vec4 data=reflectedWall(survey,dir,rough,limit,normal,nearest);
  vec4 road=vec4(0.);
  if(railCount>.5)road=deckImage(survey,dir,rough,nearest);
  if(data.w<=0.||road.w>.999)return road;
  normal=normal*mat3(blockFrame);
  float glass=data.x,pane=data.y,variety=data.z;
  vec3 metal=mix(vec3(.178,.201,.219),vec3(.246,.101,.061),blockField.z*(.49+.51*variety));
  vec3 plate=mix(metal,vec3(.042,.071,.098),glass);
  float face=max(0.,dot(normal,sunward));
  vec3 bounce=skyGain*skyward(normalize(normal+vec3(0.,.47,0.)),skyMips-1.);
  vec3 incoming=plate*(sunLight*face*.253+bounce*(.258+.124*max(0.,reflection.y)));
  float angle=1.-clamp(dot(-normal,reflection),0.,1.);
  incoming+=glass*(.063+.141*angle*angle)*skyward(reflect(reflection,normal),rough*skyMips+.6);
  incoming+=urbanNight.x*glass*pane*mix(vec3(.586,.313,.149),vec3(.244,.397,.482),variety);
  // Metal seen through the louvres is still backed by the opposing
  // wall. Both terms are coverage, not a second coat of lighting.
  float wallAlpha=data.w*(1.-road.w),alpha=road.w+wallAlpha;
  return vec4((incoming*wallAlpha+road.rgb*road.w)/max(alpha,.00001),alpha);
}
`
