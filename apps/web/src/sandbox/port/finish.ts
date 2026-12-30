import { bindWalls, wallVertex } from '../renderer/walls'
import { bend, curve } from '../land/curve'
import type { Daylight } from '../urban/daylight'
import { cityDefinitions, cityApply } from '../urban/daylight/shading'
import { pipelineOf } from '../light/pipeline'
import { deepest } from '../light/climate'
import { substances } from '../light/substance'
import { holdLights } from '../citykit/letterpress/holdLights'
import { portDefinitions, portSurface, portVertex, portDepth } from '../light/port'
import { beamBearing, beaconSites } from '../berths/operations'
import airfields from '../berths/airfields.json' with { type:'json' }
import { reliefs, transferShader } from './relief'
import { lampUniforms, sockets, reflector, illuminate } from './practicals'
import { legendGLSL, plates } from './plates'
import { finishedStock } from './stock'
import { roadDefinition, roadSurface } from './roadStock'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { lensLibrary, fittedGlass } from './curtain'
import { resurfacing } from '../frontage/resurfacing'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { streets, routeMapName } from '../districts/streets'
import { serviceFloor } from './workFloor'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { finish as vehicleFinish, rotateDrive } from '../motorpool/finish'
import { coachDye } from '../citykit/mobility/workshop/dyes'
import { roadFrame } from '../citykit/mobility/motor/roadGlass'
import { siteNoise, deposits, roofDeposit, infield, access, yardDeposit } from './weathering'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { lampField, lightField, movingSpill, type Flux } from './irradiance'
import { ApronVisibility } from '../view/apronLight'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { halls, storage } from './layout'

// Object-space lighting keeps the reflection capture and camera-relative
// scene in agreement. The site still uses Babylon's light loop, sun PCF,
// fog, relief normal and standard texture pipeline.
const functions = String.raw`
  varying vec3 siteP, siteN;
  #ifdef PROFILE_PANES
    #define componentP lumenP
  #else
    varying vec3 componentP;
  #endif
  #ifdef MOTOR_TRACTION
    varying vec2 motorLights;
    #ifdef MOTOR_AIR
      varying float roadSpeed;
    #endif
  #endif
  uniform highp sampler3D portFlux;
  float siteLight(vec3 delta,vec3 n,float radius) {
    float r2=dot(delta,delta);
    return (.163+.837*max(0.,dot(delta,n)*inversesqrt(max(.03,r2))))/
      (1.+r2/(radius*radius));
  }
  ${siteNoise}
  float edgeFade(float v,float width) {
    return 1.-smoothstep(width*.74,width,v);
  }`

function vec(...p: number[]) {
  return 'vec' + p.length + '(' + p.map((x) => x.toFixed(3)).join(',') + ')'
}

// Each row of work lights has one nearest emitter. Evaluate one finite
// source and one broad indirect lobe instead of making every fixture a
// separate dynamic light that affects the entire scene.
const hangars = halls
  .filter((h) => h[6])
  .map(([s, x, z, w, d, h]) =>
    String.raw`
  {
    vec3 q=siteP-@origin;
    q.x*=@inward;
    vec3 n=siteN*vec3(@inward,1.,1.);
    if(q.x>-12.&&q.x<@depth&&abs(q.z)<@half){
      float walk=clamp(round((q.x-5.)/@stride),0.,4.)*@stride+5.;
      float bay=round(q.z/@bay)*@bay;
      float rim=round(q.z/@front)*@front;
      float ceiling=siteLight(vec3(walk,@high,sign(q.z)*@offset)-q,n,10.5);
      float door=siteLight(vec3(@end,7.13,bay+sign(q.z-bay)*3.112)-q,n,5.12);
      float wash=siteLight(vec3(-2.5,@high,rim)-q,n,9.7);
      float rail=siteLight(vec3(walk,@railHeight,sign(q.z)*@rail)-q,n,8.);
      float bounce=smoothstep(-9.,6.,q.x)*(1.-smoothstep(@y,.06+@y,q.y));
      float apron=max(0.,.41-.034*abs(q.x))*smoothstep(-9.,1.,q.x);
      vec3 practical=vec3(1.,.754,.462)*(door*1.36+wash*.93+rail*.95);
      practical+=vec3(.73,.832,1.)*(.57*ceiling+.21*bounce);
      color.rgb+=(baseColor.rgb+.036)*(practical+apron*vec3(.31,.338,.337));
      if(q.y>.25&&q.y<.328&&n.y>.86){
        float glint=pow(1.-clamp(abs(dot(normalW,viewDirectionW)),0.,1.),3.);
        color.rgb=workshopFloor(color.rgb,q.xz,5.44,2.,0.,glint);
      }
    }
  }`.replace(/@(\w+)/g, (_, k: string) => {
      const data: Record<string, string | number> = {
        origin: vec(x + (s * d) / 2, 0, z),
        inward: -s,
        depth: d * 0.8,
        half: w * 0.492,
        stride: d * 0.149,
        bay: w * 0.143,
        front: w / 7.6,
        high: h * (s > 0 ? 0.591 : 0.63) - 1.13,
        offset: w * 0.213,
        end: d * 0.783 - 1.25,
        railHeight: h * (s > 0 ? 0.591 : 0.63) * 0.451,
        rail: w * 0.291 - 0.65,
        y: h * (s > 0 ? 0.591 : 0.63) - 0.47,
      }
      const v = data[k]
      return typeof v === 'number' ? v.toFixed(4) : v
    }),
  )
  .join('\n')

// Bound the dry volume to actual heated rooms, not to the camera or a
// global climate control. The exterior and underside of a moving shutter
// can be in the same frame. Don't push a white frost tint onto indoor steel.
function chamber(name?:string) {
  const f=name==='FROST'?airfields.ice:name==='COPPER'?airfields.badlands:null
  if(!f)return 'float heated=0.;\n'
  const tests=f.bays.map(([x,z])=>
    '(siteP.y<98.&&all(lessThan(abs(siteP.xz-vec2('+x+'.,'+z+'.)),vec2(74.,80.))))')
  const {x,z,roof,u,v,leaves}=f.capital
  tests.push('(siteP.y<'+(roof-8*(leaves-1)-1)+'.&&all(lessThan(abs(siteP.xz-vec2('+x+'.,'+z+'.)),vec2('+(u+50)+'.,'+(v+65)+'.))))')
  return 'float heated=('+tests.join('||')+')?1.:0.;\n'
}

const metal = String.raw`
  vec3 localNormal=normalize(siteN);
  // Blend projected rain streaks at the crowns. Using a single interpolated
  // face axis across a dome would stretch the zinc like a wood grain.
  vec3 axes=localNormal*localNormal;
  float wet=siteNoise(siteP.xz*.133+siteP.y*vec2(.076,-.109));
  float streak=axes.x*siteNoise(siteP.zy*vec2(.837,.131))+
    axes.z*siteNoise(siteP.xy*vec2(.937,.141))+axes.y*siteNoise(siteP.xz*.456);
  float residue=siteNoise(siteP.xz*.392-siteP.y*vec2(.313,.228));
  float stain=clamp(.41*streak+.44*wet+.41*residue-.233,0.,1.);
  float damp=(1.-heated)*(1.-smoothstep(.13,4.6,siteP.y));
  float facing=1.-abs(dot(normalW,viewDirectionW));
  float fresnel=pow(max(.0,facing),4.);
  float polished=smoothstep(.159,.276,specularColor.b);
  #ifdef DIFFUSE
    // Baked emission remains sub-white on the offices. Energized strips
    // are separate stock in the atlas and retain their radiance in shadow.
    if(vDiffuseUV.x>.5&&vDiffuseUV.y>.875){
      vec3 diode=vDiffuseUV.x>.75?vec3(.614,1.124,1.296):vec3(1.374,.582,.154);
      color.rgb+=diode*(.871+.112*residue);
    }
  #endif
  color.rgb*=mix(vec3(1.093,1.062,1.017),vec3(.776,.751,.727),stain);
  color.rgb*=1.-.31*damp*(.49+.8*streak);
  vec3 vault=mix(vec3(.19,.23,.251),vec3(.598,.726,.81),smoothstep(-.3,.74,localNormal.y+.25*facing));
  vec3 R=reflect(-viewDirectionW,normalW);
  float skyWeight=smoothstep(-.19,.431,R.y+.12*wet);
  vec3 horizon=mix(vec3(.113,.096,.071),vec3(.482,.58,.702),skyWeight);
  color.rgb+=vault*(.177*fresnel)+horizon*(.012+polished*(.129+.69*fresnel));
  float rim=pow(max(0.,facing),2.6);
  color.rgb+=vec3(.064,.071,.079)*rim*clamp(1.27-stain,.0,1.);
  #ifdef DIFFUSE
    // The small field equipment and suits use component-space coordinates,
    // so the coating stays attached under motion, local turns and seeks.
    if(vDiffuseUV.y< -1.76 && vDiffuseUV.y> -3.45){
      vec3 P=componentP;
      vec2 st=P.xy+P.zy*vec2(.668,.297);
      float zoom=1.-smoothstep(.0019,.009,length(fwidth(P)));
      float nick=siteNoise(st*vec2(38.5,45.9));
      float dust=siteNoise(st*vec2(18.7,6.21));
      float grain=siteHash(floor(st*621.))-.5;
      float weave=cos(1631.*(st.x-st.y))*sin(1357.*(st.x+st.y));
      float abrasion=.61*nick+.39*dust;
      float patina=smoothstep(.622,.852,abrasion);
      float catchLight=pow(max(0.,dot(R,normalize(vec3(.66,.689,-.136)))),13.);
      float gloss=pow(max(0.,dot(R,normalize(vec3(-.293,.387,.81)))),29.);
      float alloy=step(-1.85,vDiffuseUV.y);
      float fabric=1.-alloy;
      color.rgb*=1.158+.133*(abrasion-.5)-.233*patina;
      color.rgb*=1.+zoom*(.081*grain+fabric*.047*weave);
      color.rgb+=horizon*(.036+.048*alloy)+vec3(.129,.098,.067)*(gloss+catchLight)*(.518+.76*alloy);
      color.rgb+=vec3(.046,.038,.027)*patina;
      if(vDiffuseUV.y< -3.32){
        color.rgb=vec3(2.154,.582,.091)*(1.+.14*normalW.y);
      } else if(vDiffuseUV.y< -2.72 && vDiffuseUV.y> -3.14){
        // Double pane, rubber brow, thin gold solar film. Preserve the
        // surrounding apron in the lower half and a cold arc at the crown.
        float cloud=siteNoise(R.xz*6.+R.yy*vec2(4.,15.));
        float sky=smoothstep(-.06,.058,R.y+.093*cloud);
        float band=edgeFade(abs(R.y-.24-.061*R.x),.067);
        float polar=.5+.5*cos(7.6*R.y+1.7*R.x);
        float spots=pow(max(.0,dot(R,normalize(vec3(.394,.467,.74)))),131.);
        float heatWire=step(.953,fract(342.*P.y))*zoom;
        vec3 film=mix(vec3(.548,.687,.712),vec3(.841,.555,.252),polar);
        vec3 mirror=vec3(.016,.028,.039)+color.rgb*.167+film*(.064+.114*fresnel);
        mirror+=film*mix(vec3(.036,.029,.016),vec3(.242,.331,.464),sky)*(.58+.697*cloud);
        mirror+=vec3(1.04,.802,.553)*(spots+.25*band+.154*gloss);
        mirror+=vec3(.217,.371,.471)*catchLight+.021*heatWire;
        color.rgb=mirror*(1.+zoom*(.046*grain+.034*nick));
      }
    }
  #endif
`
const rangeSpill =
  String.raw`
  if(siteP.x< -107. && siteP.x> -129. && abs(siteP.z-@fuelZ)<29. && siteP.y<8.){
    vec3 origin=@fuel;
    vec3 delta=origin-siteP;
    delta.x-=sign(delta.x)*4.061;
    delta.z-=round(delta.z/11.422)*11.422;
    color.rgb+=baseColor.rgb*siteLight(delta,localNormal,4.21)*vec3(1.,.747,.47);
  }`
    .replace('@fuelZ', storage[1][1].toFixed(1))
    .replace('@fuel', vec(storage[1][0], 7.59, storage[1][1])) + hangars

const ground = String.raw`
  vec2 p=siteP.xz;
  vec2 a=abs(p);
  float rim=53.+max(.0,272.-a.y)*.72414-max(0.,a.y-787.)*.91-a.x;
  float edge=a.y<243.&&a.x>74.?min(243.-a.y,min(245.-a.x,469.-a.x-a.y)):min(798.-a.y,rim);
  if(edge<8.&&edge> -7.){
    float dirt=siteNoise(p*1.65)*.72+siteNoise(p*.314)+.61*siteNoise(p*6.43);
    edge=abs(edge-dirt*.43);
    color.rgb=mix(color.rgb,color.rgb*vec3(.61,.572,.461),edgeFade(edge,5.+dirt));
    color.rgb+=vec3(.092,.081,.065)*edgeFade(edge,6.)*(dirt-1.);
  }
  float wear=siteNoise(p*.148);
  float residue=siteNoise(p*vec2(.727,.348));
  float oil=smoothstep(.548,.873,.54*wear+.54*residue);
  float cracks=0.;
  #ifdef DETAIL
    vec2 aggregate=texture2D(detailSampler,p/vec2(12.37,17.54)).rb;
    cracks=max(0.,.5-aggregate.r)*.319;
    oil*=.31+aggregate.g;
  #endif
  float sheath=pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),5.);
  color.rgb*=1.037-(.097*oil+.09*(.6-wear)+cracks);
  color.rgb+=vec3(.156,.178,.185)*sheath*(.34+.68*oil);
  if(a.x>51.&&a.x<124.){
    float mz=a.y>201.?232.:p.y>112.?174.:p.y< -110.?148.:69.;
    vec3 delta=vec3(83.06-a.x,mz>200.?13.:18.,mz-a.y);
    float spot=siteLight(delta,siteN,8.61);
    color.rgb+=baseColor.rgb*vec3(.54,.419,.247)*spot;
  }
  if(a.x<51.&&a.y<51.){
    vec2 dir=normalize(p+vec2(.001));
    float rad=length(p)-43.721;
    float az=atan(dir.x,dir.y)*5.092958;
    float beam=6.5*(fract(az)-.5);
    color.rgb+=vec3(.231,.092,.027)*exp(-1.17*rad*rad-1.33*beam*beam);
  }`

const street = String.raw`
  vec2 p=siteP.xz;
  float pools=siteNoise(p*.0571)+.43*siteNoise(p*.374);
  float damp=smoothstep(.66,1.17,pools);
  float sheen=pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),4.);
  color.rgb*=.967+.081*(pools-.68)-damp*.207;
  color.rgb+=vec3(.104,.167,.197)*sheen*(.61+damp);
  color.rgb+=vec3(.027,.021,.013)*pools;`

// Read the terrain's metre-space routes on the overlapping apron, too.
// There is no second set of lane coordinates and the terminal remains
// usable on its own when the adjoining relief has no district network.
const feeder = String.raw`
  #if defined(PORT_ROUTES) && defined(WEBGL2)
  {
    vec2 xy=siteP.xz;
    float footprint=max(.047,.58*max(length(dFdx(xy)),length(dFdy(xy))));
    if(siteP.y<.109&&siteN.y>.91&&(abs(xy.x)>931.||abs(xy.y)>923.)){
      vec4 guide=roadAt(xy);
      if(guide.x<11.+footprint) {
        vec2 mineral=vec2(siteNoise(xy*.172),siteNoise(xy*.037));
        float verge=2.21+4.83*mineral.x+2.41*mineral.y;
        float cover=1.-smoothstep(-footprint,verge+footprint,guide.x);
        float sunward=dot(diffuseBase,vec3(.21,.64,.15));
        color.rgb=pave(color.rgb,guide,cover,footprint,mineral,.163,.739,
          clamp(.756*sunward,.092,.949),portTime);
      }
    }
  }
  #endif`

// A rotating reflector lights only the quadrant beneath its head. The
// light uses the true bearing, focal height and radius of the mount.
const lockLight = String.raw`
  if(lockAngle.z>0. && siteP.y>lockLens.y-66.){
    vec2 gap=siteP.xz-lockBay.xy;
    vec2 s=sign(gap);
    vec3 rel=(siteP-vec3(lockBay.x+s.x*lockLens.x,lockLens.y,lockBay.y+s.y*lockLens.z))/lockLens.w;
    float rr=dot(rel,rel);
    if(rr<16400.){
      vec2 axis=s.y>0.?-lockAngle.xy:lockAngle.xy;
      if(s.x*s.y<0.)axis=vec2(-axis.y,axis.x);
      float axial=dot(axis,rel.xz);
      float w=.64+.192*max(0.,axial);
      float spread=exp(-max(.0,rr-axial*axial)/(w*w))*smoothstep(-.22,.46,axial);
      vec3 n=normalize(siteN);
      vec3 source=-rel*inversesqrt(.001+rr);
      vec3 v=normalize(apronEye.xyz-siteP+.0001);
      float spec=pow(max(0.,dot(n,normalize(source+v+.00001))),57.);
      float cosine=max(0.,dot(n,source));
      float pool=1./(1.+.08*rr);
      float radiance=.49*pool+spread*5.4/(1.+.00187*rr);
      vec3 paint=baseColor.rgb*(.074+.716*cosine)+vec3(.43*spec);
      float lens=(1.-smoothstep(.15,.315,rr))*step(.266,axial);
      color.rgb+=lockAngle.z*vec3(1.,.106,.023)*(radiance*paint+lens*2.84);
    }
  }
`

// Test a single casting's unscaled extent. A row of many small instances can
// have a larger world bound than the harbour. Only the kilometre-scale leaves
// and street plates use the additional depth check.
function terminalSheet(mesh: AbstractMesh, site?: string) {
  const meta = mesh.metadata
  // Range is the default port and supplies no site. In that case only
  // its city street batches opt in, never other site-less traffic.
  if (site === undefined ? !meta?.streetInstances :
      site !== 'FROST' && site !== 'RANGE' && site !== 'COPPER') return false
  if (meta?.cityShapes || !mesh.hasThinInstances) return false
  // Fixed abutments with a pair of placements bypass the moving roof
  // and street uploaders. The long bearing tracks on them have exactly
  // the same grazing angles as the bridges resting on those tracks.
  const fixed = (site === 'FROST' || site === 'COPPER') && !meta?.gravityMobile &&
    !meta?.city && !meta?.streetInstances && meta?.movingRoof === undefined
  if (!fixed && !(meta?.gravityMobile && (meta.streetInstances || meta.movingRoof !== undefined))) return false
  const box = mesh.geometry?.extend
  return !!box && Math.max(box.maximum.x - box.minimum.x, box.maximum.z - box.minimum.z) >= 1000
}

export class PortFinish extends MaterialPluginBase {
  private readonly field: Flux
  private readonly surfaces?: ReturnType<typeof substances>
  constructor(material: StandardMaterial, kind: 'deck' | 'metal' | 'street', field: Flux) {
    super(
      material,
      kind === 'deck' ? 'PortDeck' : kind === 'street' ? 'PortStreet' : 'PortMetal',
      131,
      { LUMEN: false, CITY_COVER:false, CITY_SHAPES:false, CITY_OPAQUE:false, PORT_FINISH: 0, PORT_STYLE: 0, PORT_SHEET: false, MOTOR_TRACTION: false, MOTOR_LOAD: false, MOTOR_AIR: false, INTERCITY_TRACK: false, PORT_ROUTES: false, PORT_FACE:false, SURVEYED_PARTS:false },
      true,
      true,
    )
    this.field = field
    const scene = material.getScene()
    if (pipelineOf(scene)) {
      this.surfaces = substances(scene)
      material.disableLighting = true
      material.fogEnabled = false
    } else new ApronVisibility(material)
    let style = 0
    if (field.site) {
      const { code, name, extent, wash, deck, roof } = field.site
      for (const ch of [name, code, extent, wash, deck, roof].join('|')) {
        style = (Math.imul(31, style) + ch.charCodeAt(0)) & 0x3fffffff
      }
    }
    this.style = style
  }
  private readonly style: number
  private guide?: BaseTexture
  private print?: ReturnType<typeof plates>
  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh) {
    if (mesh.isVerticesDataPresent('portFace')) attributes.push('portFace')
    if (mesh.metadata?.cityShapes) attributes.push('cityDrawing')
    if (mesh.isVerticesDataPresent('motorPhase')) attributes.push('motorPhase', 'motorDemand')
    if (mesh.isVerticesDataPresent('motorLoad')) attributes.push('motorLoad')
    if (mesh.isVerticesDataPresent('motorSpeed')) attributes.push('motorSpeed')
  }
  // The light stage wants normals although no light is evaluated here.
  override prepareDefinesBeforeAttributes(defines: MaterialDefines) {
    if (this.surfaces) defines._needNormals = true
  }
  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh) {
    // Material plugins can inject distinct source into identical StandardMaterial
    // effects. Keep their shader cache keys distinct during world switches.
    if (this.name !== 'PortMetal' && !this.guide) {
      this.guide = _scene.textures.find(
        (t) => t.name === routeMapName && Array.isArray(t.metadata?.districts),
      )
    }
    Object.assign(defines, {
      // Only WebGPU reads this. Here it makes the same shader twice, once for
      // meshes with long indices.
      VERTEX_PULLING_INDEX_BUFFER_32BITS: false,
      LUMEN: !!this.surfaces,
      CITY_COVER:!!this.surfaces&&!!mesh.metadata?.daylight,
      CITY_SHAPES:!!this.surfaces&&!!mesh.metadata?.cityShapes,
      // A city assembled before control has no preview for its lifetime.
      // A live arrival always carries the entry object, including once its
      // share reaches one. Never switch programs in the middle of a fade.
      CITY_OPAQUE:!!this.surfaces&&!!mesh.metadata?.daylight&&!!mesh.metadata?.streetInstances&&!mesh.metadata.cityEntry,
      SURVEYED_PARTS:reliefs.has(mesh),
      PORT_FACE: mesh.isVerticesDataPresent('portFace'),
      PORT_ROUTES: Boolean(this.guide),
      PORT_FINISH: this.name === 'PortDeck' ? 1 : this.name === 'PortStreet' ? 2 : 3,
      PORT_STYLE: this.style,
      PORT_SHEET: !!this.surfaces && this.name === 'PortMetal' && terminalSheet(mesh, this.field.site?.name),
      MOTOR_TRACTION: mesh.isVerticesDataPresent('motorPhase'),
      MOTOR_LOAD: mesh.isVerticesDataPresent('motorLoad'),
      MOTOR_AIR: mesh.isVerticesDataPresent('motorSpeed'),
      // Hero and distant carriages are separate meshes with a common
      // chart parent. Only Scene UBO programs supply the projection row.
      INTERCITY_TRACK: mesh.parent?.metadata?.intercityTrack === true &&
        _scene.getEngine().supportsUniformBuffers,
    })
  }
  override getSamplers(samplers: string[]) {
    const shell = this.name === 'PortMetal'
    if (this.surfaces && shell) {
      // Keep the common units before the optional legend for terminal shells.
      samplers.push('portFlux','portScene','portHeights','grainMap','finishMap','legendMap','legendFar')
    } else {
      samplers.push('portFlux','portScene','legendMap','legendFar','portHeights')
      if (this.surfaces) samplers.push('grainMap','finishMap')
    }
    // Streets and buildings share the metal finish. Always register the
    // directional and overhead surveys together, or WebGL will sample
    // diffuseSampler on unit zero for the missing inputs.
    if (this.surfaces) samplers.push('citySurvey','cityRoofs','cityPosters','cityShapes','cityDepth','cityRelief')
    if (!shell) samplers.push('guideways')
  }
  override getUniforms() {
    return {
      ubo: [
        ...['cityEye','partSpan','apronEye','lockLens','lockAngle','lockBay','citySun','cityFrame','streetFloor','streetCentre','streetAcross','streetVertical','streetTowards','terminalOrigin','canopyNear','canopyMid','canopyFar','projectionA','projectionB','projectionC',...lampUniforms].map(name=>({name,type:'vec4',size:4})),
        { name: 'legendGrid', type:'vec4',size:4 },
        { name: 'legendPlace', type:'vec4',size:4 },
        { name: 'portFocus', type:'vec4',size:4 },
        { name: 'portStar', type:'vec4',size:4 },
        { name: 'portDust', type:'vec4',size:4 },
        { name: 'portTime', type: 'float', size: 1 },
        { name: 'portClimate', type: 'float', size: 1 },
        { name: 'portShare', type: 'float', size: 1 },
        { name: 'motorWeather', type: 'float', size: 1 },
      ],
      vertex: 'uniform float portTime; uniform vec4 cityEye;',
      fragment: 'uniform float portTime, portClimate, portShare, motorWeather; uniform vec4 legendGrid, legendPlace, portFocus, portStar, portDust, partSpan, apronEye, lockLens, lockAngle, lockBay, citySun, cityFrame, streetFloor, streetCentre, streetAcross, streetVertical, streetTowards, terminalOrigin, canopyNear, canopyMid, canopyFar, projectionA, projectionB, projectionC, '+lampUniforms.join(', ')+';',
    }
  }
  // The forward material shades its own lamps, relief and reflections.
  // The deferred material only records surfaces and reads the irradiance
  // volume. Its light stage already owns those lighting inputs.
  private bindForward(ubo:UniformBuffer,scene:Scene,engine:AbstractEngine,sub:SubMesh,face:boolean) {
    if(face){
      const d=(scene.getLightByName('Sun') as DirectionalLight | null)?.direction
      const env=scene.metadata
      const focus=env?.gravityRadianceOrigin
      const cube=env?.gravityRadiance
      if(!env?.portCapture && env?.gravityRadianceTarget==='vessel'&&focus&&cube?.isCube&&cube.isReady()){
        sub.effect?.setTexture('portScene',cube)
        ubo.updateFloat4('portFocus',focus.x,focus.y,focus.z,1)
      }else{
        sub.effect?._bindTexture('portScene',engine.emptyCubeTexture)
        ubo.updateFloat4('portFocus',0,0,0,0)
      }
      ubo.updateFloat4('portStar',-(d?.x??0),-(d?.y??-1),-(d?.z??0),1)
    }
    const survey=reliefs.get(sub.getMesh())
    if(survey){
      const {width,height,bottom,top}=survey.bounds
      ubo.updateFloat4('partSpan',width,height,bottom,top)
      ubo.setTexture('portHeights',survey.texture)
    }
    const lock=this.field.lock
    if(lock){
      const {bay,warning,seconds,lift,open}=lock
      const [x,y,z]=beaconSites(bay)[0], a=beamBearing(seconds,0)
      ubo.updateFloat4('lockBay',bay.x,bay.z,bay.deck+lift*(bay.capital?.hoist??34),open)
      ubo.updateFloat4('lockLens',bay.x-x,y,bay.z-z,bay.capital?2.22:1)
      ubo.updateFloat4('lockAngle',Math.cos(a),Math.sin(a),warning,1)
    }else ubo.updateFloat4('lockAngle',0,0,0,0)
    const fixtures=this.field.local
    const eye=fixtures?.eye
    ubo.updateFloat4('apronEye',eye?.x??0,eye?.y??0,eye?.z??0,fixtures?.lights.length?1:0)
    for(let j=0;j<sockets;j++){
      const source=fixtures?.lights[j]
      if(source){
        const {lamp:{at:[x,y,z],size,color,mode=0},strength}=source
        const lamp=mode<0
        const glow=(lamp?-mode:.211)*strength/255
        ubo.updateFloat4(lampUniforms[j*2],x,y,z,lamp?size:Math.min(8,size*1.29))
        ubo.updateFloat4(lampUniforms[j*2+1],(color>>16)*glow,((color>>8)&255)*glow,(color&255)*glow,mode)
      }else{
        ubo.updateFloat4(lampUniforms[j*2],0,0,0,0)
      }
    }
  }
  override bindForSubMesh(ubo: UniformBuffer, scene:Scene, engine:AbstractEngine, sub:SubMesh) {
    const mesh=sub.getMesh(),face=mesh.isVerticesDataPresent('portFace')
    if(face){
      const site=this.field.site?.name
      if(!this.print){
        this.print=plates(scene,site??'RANGE')
        this._material.onDisposeObservable.addOnce(()=>{this.print?.map.dispose();this.print?.small.dispose()})
      }
      ubo.setTexture('legendMap',this.print.map)
      ubo.setTexture('legendFar',this.print.small)
      ubo.updateFloat4('legendGrid',...this.print.grid)
      ubo.updateFloat4('legendPlace',...this.print.place)
      if(site==='FROST')ubo.updateFloat4('portDust',.79,.86,.95,.62)
      else if(site==='COPPER')ubo.updateFloat4('portDust',.663,.436,.237,.317)
      else ubo.updateFloat4('portDust',.618,.602,.521,.196)
    }
    if(!this.surfaces)this.bindForward(ubo,scene,engine,sub,face)
    if (this.guide) ubo.setTexture('guideways', this.guide)
    if (this.field.texture) ubo.setTexture('portFlux', this.field.texture)
    // A hidden first use may precede the irradiance bake. Until it
    // arrives the 3D sampler still needs its own unit, separate from ink.
    else sub.effect?._bindTexture('portFlux', engine.emptyTexture3D)
    if (this.surfaces) {
      const light=mesh.metadata?.daylight as Daylight|undefined
      if(light){
        light.bind(ubo)
        const shapes=mesh.metadata?.cityShapes
        if(shapes){
          ubo.setTexture('cityShapes',shapes)
          bindWalls(ubo,scene,mesh)
        }
      }else if(mesh.metadata?.gravityMobile&&mesh.metadata?.city&&mesh.metadata?.parked){
        // Parked city traffic has no building relief binding. The dealer
        // clear coat uses the same scene light gain as the galleries.
        ubo.updateFloat4('citySun',0,0,0,pipelineOf(scene)?.frame.kindled??1)
      }
      if (mesh.isVerticesDataPresent('motorSpeed')) {
        // Write the temporary vehicle coating only when rain() will resolve
        // the surface in this very frame. Dry frames use the ordinary G-buffer.
        const weather = pipelineOf(scene)?.frame.weather
        ubo.updateFloat('motorWeather', !weather ? 0 :
          deepest(weather) > 0 || weather.hoar > 0 ? 2 : weather.wet > .01 ? 1 : 0)
      }
      ubo.setTexture('grainMap', this.surfaces.grain)
      ubo.setTexture('finishMap', this.surfaces.finish)
    }
    ubo.updateFloat('portTime', this.field.time)
    ubo.updateFloat('portClimate', this.field.climate)
    ubo.updateFloat('portShare', Math.min(pipelineOf(scene)?.portShare ?? 1, mesh.metadata?.cityEntry?.share ?? 1))
  }
  override getCustomCode(stage: string): Record<string, string> {
    const deck = this.name === 'PortDeck'
    if (stage === 'vertex')
      return {
        // PortDeck and PortStreet inject the chart curvature into a
        // StandardMaterial. Supply the same coefficient as the terrain.
        CUSTOM_VERTEX_DEFINITIONS: '\n#ifndef BEND\n' + bend() + '\n#endif\n' + curve + (this.surfaces ? portVertex.definitions : '') + String.raw`
          varying vec3 siteP,siteN;
          #ifndef PROFILE_PANES
            varying vec3 componentP;
          #endif
          #ifdef CITY_SHAPES
            attribute float cityDrawing;
            uniform highp sampler2D cityShapes;
          #endif
          #ifdef PORT_FACE
            attribute vec4 portFace;
            varying vec4 fitted;
            varying vec3 installedUp;
          #endif
          #ifdef MOTOR_TRACTION
            attribute vec4 motorPhase, motorDemand;
            #ifdef MOTOR_LOAD
              attribute float motorLoad;
            #endif
            varying vec2 motorLights;
            #ifdef MOTOR_AIR
              attribute float motorSpeed;
              varying float roadSpeed;
            #endif
          #endif
        `,
        // Ground crews share one draw per work posture. The helmet pans
        // about its neck socket, while an independently gloved arm signals
        // the apron team. Phase follows the local placement through seeks.
        CUSTOM_VERTEX_UPDATE_POSITION:
          rotateDrive +
          String.raw`
          #if defined(CITY_SHAPES) && defined(THIN_INSTANCES)
          ${wallVertex}
          #endif
          #if defined(THIN_INSTANCES) && defined(UV1) && defined(NORMAL) && !defined(PROFILE_PANES)
          if(uv.y < -1.87 && uv.y > -3.45){
            float phase=world3.x*.751+world3.z*.523;
            float scan=sin(phase+.987*portTime);
            float breath=sin(.591*phase+1.371*portTime);
            if(uv.y< -3.17){
              vec2 hinge=vec2(1.436,.033);
              float wave=.306*sin(phase+portTime*3.37)*smoothstep(.02,.81,scan);
              mat2 swing=mat2(cos(wave),sin(wave),-sin(wave),cos(wave));
              positionUpdated.yz=hinge+swing*(positionUpdated.yz-hinge);
              normalUpdated.yz=swing*normalUpdated.yz;
            }
            if(uv.y< -2.32 && uv.y> -3.17){
              float angle=.56*scan+.21*sin(phase+.426*portTime);
              mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
              positionUpdated.xz=rot*positionUpdated.xz;
              normalUpdated.xz=rot*normalUpdated.xz;
            }
            float weight=smoothstep(.81,1.23,positionUpdated.y);
            positionUpdated+=vec3(.011*scan,.007*breath,.017*breath)*weight;
          }
          #endif
        `,
        // Chart positions and contact elevations remain in physical metres.
        // The picture of a distant street bends with its own ground vertex.
        CUSTOM_VERTEX_UPDATE_WORLDPOS: 'worldPos.y-=fall(worldPos.xyz);',
        CUSTOM_VERTEX_MAIN_END: String.raw`
      #if defined(MOTOR_AIR) && defined(MOTOR_TRACTION)
        roadSpeed=motorSpeed;
      #endif
      #ifndef PROFILE_PANES
        #ifdef CITY_SHAPES
          componentP=positionUpdated;
        #else
          componentP=position;
          ${roadFrame}
          #if defined(THIN_INSTANCES) && defined(UV1)
            // The transit window code already carries its metre coordinates.
            // Supply the grade here, even on stock without a face attribute.
            if(uv.x>.96875&&uv.x<.98828125&&uv.y< -10.&&uv.y> -11.){
              componentP=normalize(finalWorld[1].xyz);
            }
          #endif
        #endif
      #endif
      #ifdef PORT_FACE
        fitted=portFace;
        ${coachDye}
        installedUp=normalize(finalWorld[1].xyz);
      #endif
      #ifdef THIN_INSTANCES
        mat4 parcel=mat4(world0,world1,world2,world3);
        siteP=(parcel*vec4(positionUpdated,1.)).xyz;
        siteN=mat3(parcel)*normalUpdated;
        #ifdef PORT_FACE
          if(portFace.z>.5&&portFace.z<32.){
            vec3 side=normalize(vec3(normal.z,0.,-normal.x));
            fitted.xy*=vec2(length(mat3(parcel)*side),length(parcel[1].xyz));
          }
        #endif
      #else
        siteP=position;
        siteN=normal;
      #endif
      ` + (this.surfaces ? portVertex.end : '\n#ifdef INTERCITY_TRACK\n' + portDepth + '\n#endif\n'),
      }
    const site = this.field?.site
    const regional = this.name !== 'PortMetal'
    const stopBars = deck && site?.name === 'FROST' ? holdLights : ''
    const weather =
      site?.name === 'FROST' ? '#define GLACIAL' : site?.name === 'COPPER' ? '#define BADLANDS' : ''
    const roadCode = regional
      ? '\n#if defined(PORT_ROUTES)\n#define STREETS\n' + weather + '\n' + streets + '\n#endif\n'
      : ''
    if (this.surfaces) {
      const marks = deck
        ? (site?.deck ?? ground + infield + yardDeposit)
        : this.name === 'PortStreet'
          ? street + (site ? '' : access + yardDeposit)
          : ''
      return {
        // The preview and the real terminal partition the very same pixels.
        // This also works when a new facade is in front of its old footprint.
        CUSTOM_FRAGMENT_MAIN_BEGIN: String.raw`
          #if defined(PORT_SHEET) && defined(THIN_INSTANCES)
            // Almost edge-on terminal strips can collapse during raster setup.
            // An unordered window depth beats even a solid foreground wall on
            // some drivers. Reject only impossible clip coordinates, retaining
            // the hardware depth and ordinary coverage of every valid sample.
            if(!(gl_FragCoord.z>=0.&&gl_FragCoord.z<=1.&&gl_FragCoord.w>0.))discard;
          #endif
          #ifndef CITY_OPAQUE
            if(portShare<1.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=portShare)discard;
          #endif`,
        CUSTOM_FRAGMENT_DEFINITIONS: functions + deposits + serviceFloor + roadCode + portDefinitions + cityDefinitions +
          (regional ? '' : roadDefinition + '\n#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES)\n' + legendGLSL + '\n#endif\n'),
        CUSTOM_FRAGMENT_BEFORE_FOG:
          (regional ? 'color.rgb=baseColor.rgb*.66;\n' : 'color.rgb=baseColor.rgb;\n') +
          (this.name === 'PortMetal' ? chamber(site?.name) : '') +
          marks +
          (regional ? feeder : vehicleFinish) +
          lampField(site) + stopBars,
        CUSTOM_FRAGMENT_MAIN_END: (regional ? portSurface(deck ? 'deck' : 'street')
          : roadSurface(portSurface('metal'))) + cityApply,
      }
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: functions + transferShader + reflector + lensLibrary + deposits + serviceFloor + roadCode,
      CUSTOM_FRAGMENT_BEFORE_FOG:
        (deck
          ? (site?.deck ?? ground + infield + yardDeposit)
          : this.name === 'PortStreet'
            ? street + (site ? '' : access + yardDeposit)
            : chamber(site?.name) + metal +
              (site ? '' : rangeSpill + resurfacing) +
              (site?.roof ?? roofDeposit) +
              (site?.wash ?? '') +
              fittedGlass + finishedStock + vehicleFinish) +
        (regional ? feeder : '') +
        lightField(site) + stopBars + illuminate + (site ? lockLight : '') +
        (deck || site ? '' : movingSpill),
      // Babylon asks for the names before this plugin knows its scene.
      CUSTOM_FRAGMENT_MAIN_END: '',
    }
  }
}
