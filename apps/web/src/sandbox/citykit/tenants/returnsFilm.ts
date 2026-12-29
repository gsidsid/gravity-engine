import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import { optics } from '../../urban/media/optics'
import type { Capital } from '../../urban/chart'
import { streetOutlook, type StreetOutlook } from './returnsOutlook'
import { shopCoating } from '../glazing/shopCoating'
import { paneBottom, type ReturnLight } from './returnsPlan'

// These sheets use the same altitude, curvature correction, optical depth
// and transparency order as the gallery curtains. The backing and all
// merchandise are real Works solids and continue to own the depth buffer.
export const paneVertex=String.raw`
attribute vec3 position,axis,uv;
#ifdef STREET_OUTLOOK
attribute vec4 spec,opposite,pavement;
varying vec4 blockFace,streetBase;
varying float frontage;
#else
attribute vec4 spec;
#endif
varying vec3 look,profile;
varying vec4 pane;
varying float attenuation;
void main(){
  gl_Position=projection*inView(position);
  vec3 v=eye-position;
  look=vec3(dot(v.xz,vec2(axis.z,-axis.x)),v.y,dot(v,axis));
#ifdef STREET_OUTLOOK
  blockFace=opposite;
  streetBase=pavement;
  frontage=dot(position.xz,vec2(axis.z,-axis.x));
#endif
  profile=uv;
  pane=spec;
  attenuation=visibilityAt(position)*(1.-smoothstep(51.,84.,length(v)));
}
`

export const paneFragment=String.raw`
precision highp float;
uniform vec4 air;
#ifdef STREET_OUTLOOK
varying vec4 blockFace,streetBase;
varying float frontage;
#endif
varying vec3 look,profile;
varying vec4 pane;
varying float attenuation;

float grit(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1179,.1337,.1031));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float line(float d,float w,float dx){
  return (1.-smoothstep(max(0.,w-dx),w+dx,abs(d)))*min(1.,1.44*w/dx);
}
void main(){
  // Coordinates and widths are actual dimensions in metres, including
  // the expansion clearance under each shoe.
  vec2 q=profile.xy;
  vec2 dl=min(q,pane.xy-q);
  vec2 stepUV=clamp(fwidth(q),vec2(.0002),vec2(.25));
  float px=max(stepUV.x,stepUV.y);
  float detail=1.-smoothstep(.009,.071,px);
  float height=pane.y-q.y;
  float bed=q.y;
  float edge=min(dl.x,dl.y);
  bool ice=pane.z==1.,dry=pane.z==2.;
  float family=pane.w;
  float night=air.y;
  float f=profile.z;
  vec2 offset=vec2(5.71*f,1.62*f);
#ifdef STREET_OUTLOOK
  float streak=(grit(floor((q+offset)*vec2(42.,.51)))-.5)*(1.-smoothstep(.005,.021,px));
  float grain=(grit(floor((q+offset)*vec2(129.,87.)))-.5)*(1.-smoothstep(.002,.011,px));
#else
  float streak=grit(floor((q+offset)*vec2(42.,.51)))-.5;
  float grain=(grit(floor((q+offset)*vec2(129.,87.)))-.5)*detail;
#endif
  float weep=1.-smoothstep(.013,.25,bed+.033*streak);
  float margin=1.-smoothstep(.018,.198,edge);
  float rim=1.-smoothstep(.008,.033+px,edge);
  float damp=margin*(.23+.21*streak+.17*grain)+weep*(.43+.21*grain);
  float dirt=clamp((dry?.93:ice?.8:.55)*damp,0.,.93);
  // Adjustable pressure shoes deflect the outer skin by a fraction
  // of a degree. Local slope is continuous across the pane centre.
  vec2 origin=q-.5*pane.xy;
  vec2 warp=.0057*origin/(.481+dot(origin,origin));
#ifndef STREET_OUTLOOK
  warp+=vec2(streak*.0011,grain*.00081);
#endif
  vec3 v=normalize(look);
  vec3 n=normalize(vec3(warp,1.));
  float nv=clamp(dot(v,n),.01,1.);
  float m=1.-nv;
  float r=.042+.958*m*m*m*m*m;
  float g=r*(1.-r)*(1.-r)*(ice?.83:.54);
  vec3 ray=reflect(-v,n);
#ifdef STREET_OUTLOOK
  // One measured wall, one pavement intersection. The projection follows
  // the reflected ray in the opposing wall's local frame. dFdx/dFdy are
  // taken before any masks so the reveals fade continuously at a distance.
  float standing=streetBase.x;
  float skew=streetBase.z,parallel=sqrt(max(.001,1.-skew*skew));
  vec2 across=vec2(ray.x*parallel-ray.z*skew,ray.y);
  float ahead=ray.z*parallel+ray.x*skew;
  float t=blockFace.y/max(.058,ahead);
  vec2 hit=vec2(blockFace.x,standing)+t*across;
  vec2 blur=.69*fwidth(hit)+(.044+.0046*min(t,126.));
  float span=blockFace.z;
  float level=hit.y-streetBase.y;
  float roof=blockFace.w-hit.y;
  float facing=smoothstep(.058,.21,ahead)*step(1.5,streetBase.w)*step(.1,span);
  float cover=facing*smoothstep(-blur.x,blur.x,span-abs(hit.x))*
    smoothstep(-blur.y,blur.y,min(level,roof));

  // The reflected street is broad and calm. An unoccupied lot stays open.
  // Keep the distant curb low and diffuse, without pin lights or grain.
  vec2 road=vec2(frontage,0.)+standing*ray.xz/max(.038,-ray.y);
  vec2 soft=.72*fwidth(road)+.065;
  vec3 sky=ice?vec3(.56,.682,.791):dry?vec3(.688,.526,.403):vec3(.508,.655,.761);
  vec3 grade=ice?vec3(.274,.297,.312):dry?vec3(.218,.165,.121):vec3(.152,.173,.167);
  vec3 daylight=mix(.67*grade,sky,.13+.87*smoothstep(.02,.42,ray.y));
  float curb=line(road.y-3.34,.114,soft.y);
  float path=1.-smoothstep(3.19-soft.y,3.45+soft.y,road.y);
  vec3 paving=grade*(.61+.47*path)+.24*curb*sky;
  float lane=line(road.y-4.44,.07,soft.y)*line(fract(road.x/7.)-.5,.19,soft.x/7.);
  paving+=.16*lane*vec3(.97,.838,.684);
  float down=1.-smoothstep(-.155,-.026,ray.y);
  vec3 day=mix(daylight,paving,down);
  vec3 shade=mix(vec3(.016,.023,.039),vec3(.041,.034,.028)+curb*.038,down);
  vec3 env=mix(day,shade,night);

  // Only model the broad luminous bays, deep spandrels and the underside
  // of the transom. Dimensions and storeys follow the surveyed elevation.
  // Neither a new sampler nor a screen-space reflection pass is required.
  if(cover>.001){
    vec2 ext=vec2(span*2.,blockFace.w-streetBase.y);
    vec2 pitch=max(vec2(.75),ext/max(vec2(1.),floor(ext/vec2(3.87,3.54)+.5)));
    vec2 cell=vec2(hit.x+span,level)/pitch;
    vec2 spread=blur/pitch;
    vec2 aperture=abs(fract(cell)-.5);
    float resolve=1.-smoothstep(.124,.375,max(spread.x,spread.y));
    float bank=1.-smoothstep(.27,.34,aperture.x+spread.x*.57);
    float bay=bank*(1.-smoothstep(.164,.244,aperture.y+spread.y*.58));
    float occupation=grit(floor(cell)+floor(ext)*.179);
    float occupied=smoothstep(.49,.85,occupation);
    float rebate=line(fract(cell.y)-.791,.047,spread.y);
    float shop=1.-smoothstep(2.46,3.68,level);
    float canopy=line(level-3.11,.163,blur.y);
    float transom=line(level-2.68,.101,blur.y);
    vec3 glazing=mix(.57*grade,sky,.23+.38*occupied);
    vec3 face=grade*(.58+.16*bank*resolve-.32*canopy);
    face+=resolve*bay*glazing*(.59+.24*shop);
    face+=sky*(.23*transom+.182*resolve*rebate);
    vec3 lamp=ice?vec3(.989,.731,.482):dry?vec3(.667,.827,.89):vec3(.981,.787,.563);
    vec3 after=mix(vec3(.013,.017,.026),vec3(.044,.034,.031),shop);
    after+=lamp*(.183*resolve*occupied*bay+shop*(.072*bank*resolve+.183*transom));
    env=mix(env,mix(face,after,night),cover);
  }
  // The inside face of a two-sided dealer sheet sees a shaded hall.
  if(streetBase.w< -1.5)env=mix(vec3(.072,.079,.081),vec3(.032,.028,.026),night);
#else
  // A hemispheric street approximation. Reflected sky is restricted to
  // high incidence above the opposite building. Keep the horizontal
  // bounce diffuse; a point highlight on a door reads as a bare bulb.
  float skyCut=.59+.09*f;
  float skyline=smoothstep(skyCut-.12,skyCut+.08,ray.y);
  vec3 sky=ice?vec3(.523,.636,.741):dry?vec3(.62,.469,.348):vec3(.482,.613,.717);
  vec3 grade=ice?vec3(.263,.281,.302):dry?vec3(.176,.127,.094):vec3(.135,.161,.152);
  float horizon=smoothstep(-.43,.09,ray.y);
  vec3 day=mix(grade,mix(.41*grade,sky,skyline),horizon);
  vec3 shade=mix(vec3(.037,.025,.018),vec3(.012,.019,.031),horizon);
  float lowReturn=1.-smoothstep(.012,.25,abs(ray.y+.128));
  shade+=lowReturn*vec3(.078,.059,.041);
  vec3 env=mix(day,shade,night);
#endif
  // Trace the real projecting lower edge of the head rail. Its black
  // flange limits the reflected overhead area on the shallow upper lip.
  float travel=height/max(.02,ray.y);
  vec2 lipHit=vec2(q.x,0.)+travel*ray.xz;
  float headShade=step(.02,ray.y)*(1.-smoothstep(.036,.055+stepUV.y,lipHit.y))
    *smoothstep(-.02,.021,min(lipHit.x,pane.x-lipHit.x));
  env=mix(env,vec3(.071,.081,.083)*(1.-.72*night),headShade);

  // A narrow ceramic mask, a second heater trace only in frost, and
  // collected silt. The changing corridor uses a ribbed lower privacy ply.
  float rib=abs(fract((q.x+f)/.041)-.5)*.041;
  float haze=family==1.?(1.-smoothstep(.093,.81,bed))*(.136+.096*line(rib,.003,stepUV.x)):0.;
  // Only the selected dining bays have a rolled lower band. Keep
  // the view across the table and the open kitchen crystal clear.
  if(family==5.||family==8.){
    float base=1.-smoothstep(.253,.474,bed+.007*streak);
    float flute=fract((q.x+.017*f)/.036);
    float lobe=1.-smoothstep(.024,.244,abs(flute-.312));
    float scale=1.-smoothstep(.003,.02,stepUV.x);
    haze+=base*(.104+scale*(.143*lobe+.073*line(rib,.003,stepUV.x)));
    env+=base*scale*lobe*vec3(.026,.031,.033)*(1.-.79*night);
  }
  // Frost's hot counter vents beside the low dining window. Heat the
  // seated and standing sightline. Condensation settles above that band
  // and by the lower gasket, well away from faces and handles.
  float dew=0.;
  if(ice&&family==2.){
    float tap=abs(origin.x)-.462;
    float mist=smoothstep(.32,1.29,bed+.039*streak);
    float boil=(1.-smoothstep(.13,.52,abs(tap)+.042*grain))*(1.-smoothstep(1.59,2.36,bed));
    float clearBand=1.-smoothstep(.389,.694,abs(bed-1.054)+.033*streak);
    float condensation=mist*(.14+.21*boil)+margin*.27+.082*weep;
    dew=clamp(condensation*(1.-.945*clearBand)+.035*grain+.041*streak,.0,.59);
    if(detail>.04){
      vec2 drops=q*vec2(61.,47.)+offset;
      vec2 cell=floor(drops);
      vec2 p=fract(drops)-vec2(.35+.29*grit(cell+13.),.4+.17*grit(cell));
      float isolated=smoothstep(.64,.95,grit(cell+9.17));
      float bead=length(p*vec2(1.07,.93));
      dew+=isolated*(1.-smoothstep(.07,.24,bead))*(p.y>0.?-.155:.24)*condensation*detail;
    }
    haze+=max(0.,dew);
  }
  float frit=ice?line(edge-.049,.00235,px):0.;
  if(dry)frit+=.56*line(height-.061,.00285,stepUV.y);
  ${shopCoating}
  float shield=clamp(.023+.31*dirt+haze+frit*.42+.54*rim,0.,.85);
  float through=max(.061,1.-r-g);
  vec3 veil=ice?vec3(.448,.511,.527):dry?vec3(.371,.259,.169):vec3(.246,.312,.292);
  veil=mix(veil,vec3(.026,.031,.032),rim);
  if(dew>.0)veil=mix(veil,vec3(.749,.591,.432),min(1.,dew*1.67));
  vec3 power=env*(r+g)+veil*shield*through*(1.-.75*night);
  float opacity=min(.948,r+g+through*shield);
  gl_FragColor=vec4(power/max(.001,opacity),opacity*attenuation*smoothstep(.005,.11,v.z));
}
`

export type Collector={
  begin():void
  set(panel: ReturnLight,x:number,y:number,z:number,c:number,s:number):void
}
type Seat={panel:ReturnLight,x:number,y:number,z:number,c:number,s:number}

// Four vertices per clear leaf. The mirrored shop basis is identical to
// workbench.bench(g,...,[0,0,-1]). Do not rotate the actual glass twice.
export function packLights(seats:readonly Seat[],n:number,theme:PortTheme,survey?:StreetOutlook) {
  let quads=0
  for(let i=0;i<n;i++)quads+=seats[i].panel.bars.length-1
  const p=new Float32Array(quads*12),axis=new Float32Array(quads*12)
  const uv=new Float32Array(quads*12),spec=new Float32Array(quads*16)
  // The survey is one immutable range per batch. Keep the optical sheet
  // contract intact for legacy windows and the uncharted standalone lens.
  const opposite=survey?new Float32Array(quads*16):undefined
  const pavement=survey?new Float32Array(quads*16):undefined
  const index=new Uint32Array(quads*6)
  const climate=theme==='ice'?1:theme==='badlands'?2:0
  let j=0
  for(let i=0;i<n;i++){
    const {x,y,z,c,s,panel:{glass,span,bars,head,name}}=seats[i]
    const wall=survey?.(seats[i])
    const kind=seats[i].panel.display
    const stock=kind==='warm'?6:kind==='work'?7:kind==='ribbed'?8:seats[i].panel.reed?5:0
    for(let b=1;b<bars.length;b++){
      const left=span*(bars[b-1]-.5)+.019,right=span*(bars[b]-.5)-.019
      const bottom=paneBottom(seats[i].panel,b-1)
      const w=right-left,h=head-bottom-.024
      const ticket=(Math.floor(x*2+z*3+b*7)%23)/23
      for(let k=0;k<4;k++){
        const a=k===1||k===2?w:0,m=k<2?0:h
        const u=-(left+a),v=glass
        p.set([x+c*u+s*v,y+bottom+m,z-s*u+c*v],(j+k)*3)
        axis.set([-s,0,-c],(j+k)*3)
        uv.set([a,m,ticket],(j+k)*3)
        if(wall&&opposite&&pavement){
          const along=left+a
          opposite.set([wall.u+along*wall.cos,wall.d-along*wall.sin,wall.width,wall.rise],(j+k)*4)
          pavement.set([bottom+m,wall.base,wall.sin,wall.inward?-2:2],(j+k)*4)
        }
        spec.set([w,h,climate,stock|| (name==='BROTH'&&climate===1&&b===1?2:+(name==='BATHS'))],(j+k)*4)
      }
      index.set([j,j+2,j+1,j,j+3,j+2],j*1.5)
      j+=4
    }
  }
  return {p,axis,uv,spec,index,opposite,pavement}
}

export function returnPanes(root:TransformNode,theme:PortTheme,city?:Capital,stakes?:Float32Array|((i:number)=>boolean)) {
  const survey=city?streetOutlook(city,stakes):undefined
  const scene=root.getScene(),air=new Vector4(),focus=new Vector3()
  const seats:Seat[]=[]
  let mesh:Mesh|undefined,mat:ReturnType<typeof optics>|undefined
  let n=0,old=0,dirty=false
  function begin(){n=0;dirty=false}
  function set(panel: ReturnLight,x:number,y:number,z:number,c:number,s:number) {
    const seat=seats[n]
    if(!seat||seat.panel!==panel||seat.x!==x||seat.z!==z||seat.y!==y||seat.c!==c||seat.s!==s){
      seats[n]={panel,x,y,z,c,s}
      dirty=true
    }
    n++
  }
  function publish(){
    if(!dirty&&n===old)return
    old=n
    if(!n){mesh?.setEnabled(false);return}
    if(!mesh){
      // Uncharted installations compile the original four-attribute program.
      const mode=survey?'#define STREET_OUTLOOK\n':''
      mat=optics(scene,'City • counter glass',mode+paneVertex,mode+paneFragment)
      if(survey)mat.options.attributes.push('opposite','pavement')
      mat.alphaMode=Constants.ALPHA_COMBINE
      mesh=new Mesh('City • return hatches',scene)
      mesh.metadata={city:true,skipRadiance:true}
      mesh.isPickable=false
      mesh.material=mat
      mesh.parent=root
    }
    const {p,axis,uv,spec,index,opposite,pavement}=packLights(seats,n,theme,survey)
    mesh.setEnabled(true)
    // A street typically shows one or two cases. Only replace immutable
    // buffers when survey membership changes, never on idle animation.
    mesh.setVerticesData('position',p,false,3)
    mesh.setVerticesData('axis',axis,false,3)
    mesh.setVerticesData('uv',uv,false,3)
    mesh.setVerticesData('spec',spec,false,4)
    if(opposite&&pavement){
      mesh.setVerticesData('opposite',opposite,false,4)
      mesh.setVerticesData('pavement',pavement,false,4)
    }
    mesh.setIndices(index)
  }
  function update(eye:{x:number;y:number;z:number},sun:number){
    if(!old||!mat)return
    const night=Math.max(0,Math.min(1,(.19-sun)/.27))
    air.set(0,night,scene.fogMode?scene.fogDensity:0,1)
    mat.setVector3('eye',focus.set(eye.x,eye.y,eye.z)).setVector4('air',air)
  }
  function dispose(){mesh?.dispose();mat?.dispose()}
  return {begin,set,publish,update,dispose,nearby:survey?.nearby}
}
