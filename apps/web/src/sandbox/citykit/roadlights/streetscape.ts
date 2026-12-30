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
// Box integral over a repeating cut-out. Wrapping the footprint (rather
// than just its centre) keeps a distant mullion from shimmering as the
// observer passes a column. Position and radius are in bays.
float outerCut(float at,float radius,float halfWidth){
  vec2 q=at+halfWidth+vec2(-radius,radius);
  vec2 area=2.*halfWidth*floor(q)+min(fract(q),vec2(2.*halfWidth));
  return max(0.,(area.y-area.x)*(.5/radius));
}
// Three independent channels per occupied suite. Use its address on
// the surveyed wall, never the wall's distance-sorted uniform index.
vec3 suiteLamp(vec2 room){
  vec3 h=fract(room.xyx*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}
// Coverage of a surveyed wall and its occupants is separate from
// how much of a wide lacquer return the fitted envelope may replace.
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest,out float authority,out vec4 corner);
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest){
  float unused;vec4 edge;
  return reflectedWall(survey,ray,rough,limit,normal,nearest,unused,edge);
}
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest,out float authority,out vec4 corner){
  authority=0.;
  corner=vec4(0.);
  normal=vec3(0.);
  nearest=min(123.,limit+.65);
  if(blockField.x<.5)return vec4(0.);
  vec4 wall=vec4(0.);
  vec2 frontage=vec2(0.);
  float transverse=0.;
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
    transverse=side?along.z:along.x;
    frontage=axis.xy;
    wall=vec4(side?q.z:q.x,q.y-box.z,side?box.y:box.x,box.w-box.z);
  }
  if(wall.w==0.)return vec4(0.);
  // Project the reflection cone onto each wall axis in metres. A
  // shallow hit spreads along the street, a high one across storeys.
  float cosine=max(.012,-dot(normal,ray));
  vec2 slope=vec2(dot(ray.xz,normal.zx*vec2(1.,-1.)),ray.y)/cosine;
  vec2 stretch=sqrt(1.+slope*slope);
  float halfCone=.052+.60*rough*rough*nearest;
  vec2 spreadM=halfCone*stretch;
  // The trace owns the edge of an approximate building envelope. As
  // the lobe starts to cross that edge, return smoothly to the trace,
  // including where the ray finds a real occluder before the wall.
  // Never widen the geometry test: the rail, underside, nearest wall
  // and real openings must still agree on the first intersection.
  vec2 inset=vec2(wall.z-abs(wall.x),min(wall.y,wall.w-wall.y));
  vec2 shoulder=min(vec2(.48*wall.z,.24*wall.w),1.72*spreadM);
  vec2 spanWeight=smoothstep(vec2(0.),shoulder,inset);
  // At a convex crease both lease walls occupy the cone. The second
  // slab entry has to be in front of the ray origin. An exit edge
  // still tapers to the real trace, as do roofs and open decks.
  if(inset.x<shoulder.x&&wall.x*transverse<0.){
    float cosineB=abs(transverse);
    float sideEntry=nearest-inset.x/max(.0001,cosineB);
    float sheltered=smoothstep(.035,.181,cosineB)*smoothstep(.32,.49,sideEntry);
    vec2 tangent=normal.zx*vec2(1.,-1.);
    vec2 outward=-sign(dot(ray.xz,tangent))*tangent;
    corner=vec4(outward.x,0.,outward.y,sheltered*(1.-spanWeight.x));
    spanWeight.x+=corner.w;
  }
  float barrier=min(3.6+ray.y*nearest,limit+.65-nearest);
  float retained=smoothstep(0.,min(.63,shoulder.y),barrier);
  authority=spanWeight.x*spanWeight.y*retained*smoothstep(.32,.47,nearest);
  // The aperture shares a floor datum across the elevation. Choose a
  // whole number of bays so neither corner cuts through an open window.
  float variety=fract(dot(wall.zw,vec2(.1307,.053)));
  vec2 span=vec2(2.*wall.z,wall.w);
  vec2 cells=max(vec2(1.),floor(span*vec2(.284+.056*variety,.245)+.5));
  vec2 rate=cells/span;
  vec2 bay=vec2(wall.x+wall.z,wall.y)*rate;
  float fade=(1.-smoothstep(88.,123.,nearest))*smoothstep(.012,.18,cosine);
  // A broad lobe sees only the area-average, including the reduced
  // power of work lights behind the blinds.
  vec2 radius=halfCone*rate*stretch;
  float height=.269+.064*variety;
  float mean=.844*2.*height;
  // Conditional mean behind one open pane, integrating both the cove
  // and its blind over occupied and unoccupied rooms.
  const float roomMean=.166;
  if(min(radius.x,radius.y)>=.5)return vec4(mean,roomMean,variety,fade);
  vec2 r=min(vec2(.5),radius);
  vec2 f=fract(bay);
  // Variable split between the vent leaf and fixed light. Form a
  // single aperture so a full-width footprint sees the proper area.
  float post=.355+.273*variety;
  float opening=outerCut(f.x-.5,r.x,.438)-outerCut(f.x-post,r.x,.016);
  float paneCut=outerCut(f.y-.545,r.y,height);
  float glass=clamp(opening*paneCut,0.,1.);

#ifdef STREET_COAT_PASS
  // Opaque glass and varnish share the HDR exposure. In broad daylight
  // avoid the suite hash and the two filtered ceiling cuts entirely.
  // The separate transparent pass uses its own twilight exposure.
  if(urbanNight.x<=0.)return vec4(glass,0.,variety,fade);
#endif
  float spread=max(r.x,r.y);
  float pane=roomMean;
  if(spread<.47&&glass>.002){
    // Rooms occupy two to four bays under a common lighting circuit.
    // Higher spandrels screen the fittings on the floor above. Under
    // the lintel only a short length of the recessed light is visible.
    float row=floor(bay.y);
    float width=2.+floor(3.*fract(.421*row+variety));
    vec2 suite=vec2(floor(bay.x/width),row);
    vec3 lamp=suiteLamp(suite+floor(frontage+.5));
    float on=smoothstep(.14,.52,lamp.x);
    float rail=.708+.067*lamp.z;
    float arc=outerCut(f.y-rail,r.y,.024)*outerCut(f.x-.5,r.x,.342);
    float bounce=.062+.24*smoothstep(.215,.734,f.y)+.089*lamp.z;
    float shade=.836-.478*lamp.y*lamp.y;
    float visibleBand=1.-.64*smoothstep(shade-r.y,shade+r.y,f.y);
    float room=.033+on*(.65+.43*lamp.z)*visibleBand*(bounce+.635*arc);
    // Blend only where the footprint reaches a neighbouring suite.
    // A mullion inside a dark room must not create a luminous edge.
    float along=bay.x-width*suite.x;
    vec2 border=vec2(min(along,width-along),min(f.y,1.-f.y));
    // Fade over the entire projected radius, including at the sill.
    // Shrinking it by frame width leaves an impulse as a slot closes.
    vec2 edge=smoothstep(vec2(0.),r,border);
    float visible=edge.x*edge.y*smoothstep(.002,.25,glass);
    pane=mix(pane,room,visible*(1.-smoothstep(.097,.47,spread)));
  }
  return vec4(glass,pane,variety,fade);
}
`

export const streetFacing = String.raw`
#define STREET_COAT_PASS
${reflectionSurvey}
#undef STREET_COAT_PASS
uniform mat4 blockFrame;
${deckMirror}
vec4 streetElevation(vec3 world,vec3 reflection,float rough,float limit){
  vec3 survey=(blockFrame*vec4(world+vec3(0.,dot(world.xz,world.xz)*blockField.y,0.),1.)).xyz;
  vec3 normal;
  float nearest,authority;
  vec3 dir=mat3(blockFrame)*reflection;
  vec4 corner=vec4(0.);
  vec4 data=reflectedWall(survey,dir,rough,limit,normal,nearest,authority,corner);
  vec4 road=vec4(0.);
  if(railCount>.5)road=deckImage(survey,dir,rough,nearest);
  if(data.w<=0.||road.w>.999)return road;
  normal=normal*mat3(blockFrame);
  // Integrate the two projected areas, not an invented round face.
  // The return at the seam is flashed metal: it carries no office
  // aperture. Keep the diffuse sky at its broadest mip throughout.
  float join=corner.w;
  float glass=data.x*(1.-join),pane=data.y,variety=mix(data.z,.5,join);
  float face=max(0.,dot(normal,sunward));
  vec3 skyAxis=normal;
  if(join>0.){
    vec3 next=corner.xyz*mat3(blockFrame);
    face=mix(face,max(0.,dot(next,sunward)),.5*join);
    skyAxis=mix(normal,next,.5*join);
  }
  vec3 metal=mix(vec3(.178,.201,.219),vec3(.246,.101,.061),blockField.z*(.49+.51*variety));
  vec3 plate=mix(metal,vec3(.042,.071,.098),glass);
  vec3 bounce=skyGain*skyward(normalize(skyAxis+vec3(0.,.47,0.)),skyMips-1.);
  vec3 incoming=plate*(sunLight*face*.253+bounce*(.258+.124*max(0.,reflection.y)));
  float angle=1.-clamp(dot(-normal,reflection),0.,1.);
  incoming+=glass*(.063+.141*angle*angle)*skyward(reflect(reflection,normal),rough*skyMips+.6);
  incoming+=urbanNight.x*glass*pane*mix(vec3(.586,.313,.149),vec3(.244,.397,.482),variety);
  // Metal seen through the louvres is still backed by the opposing
  // wall. Both terms are coverage, not a second coat of lighting.
  float wallAlpha=data.w*authority*(1.-road.w),alpha=road.w+wallAlpha;
  return vec4((incoming*wallAlpha+road.rgb*road.w)/max(alpha,.00001),alpha);
}
`
