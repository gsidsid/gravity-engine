import { pipelineOf } from '../light/pipeline'
import { substances } from '../light/substance'
import { portDefinitions, portSurface, portVertex } from '../light/port'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { streets, routeMapName } from '../districts/streets'
import { serviceFloor } from './workFloor'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { finish as vehicleFinish, rotateDrive } from '../motorpool/finish'
import { deposits, roofDeposit, infield, access, yardDeposit } from './weathering'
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
  varying vec3 siteP, siteN, componentP;
  #ifdef MOTOR_TRACTION
    varying vec2 motorLights;
  #endif
  uniform highp sampler3D portFlux;
  float siteLight(vec3 delta,vec3 n,float radius) {
    float r2=dot(delta,delta);
    return (.163+.837*max(0.,dot(delta,n)*inversesqrt(max(.03,r2))))/
      (1.+r2/(radius*radius));
  }
  float siteHash(vec2 p) {
    vec3 a=fract(p.xyx*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float siteNoise(vec2 p) {
    vec2 i=floor(p), u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(siteHash(i),siteHash(i+vec2(1.,0.)),u.x),
              mix(siteHash(i+vec2(0.,1.)),siteHash(i+vec2(1.)),u.x),u.y);
  }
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
  float damp=1.-smoothstep(.13,4.6,siteP.y);
  float facing=1.-abs(dot(normalW,viewDirectionW));
  float fresnel=pow(max(.0,facing),4.);
  float polished=smoothstep(.159,.276,specularColor.b);
  #ifdef DIFFUSE
    // Only unmarked faces accept structural courses. The footprint of a
    // pixel controls the cutoff before individual rebates become aliasing.
    // Baked emission remains sub-white on the offices. Energized strips
    // are separate stock in the atlas and retain their radiance in shadow.
    if(vDiffuseUV.x>.5&&vDiffuseUV.y>.875){
      vec3 diode=vDiffuseUV.x>.75?vec3(.614,1.124,1.296):vec3(1.374,.582,.154);
      color.rgb+=diode*(.871+.112*residue);
    }
    if(vDiffuseUV.x<0.&&abs(siteP.x)>87.){
      vec2 zone=abs(localNormal.x)>.707?siteP.zy:abs(localNormal.z)>.707?siteP.xy:siteP.xz;
      vec2 cell=zone/vec2(6.739,3.413);
      vec2 footprint=fwidth(cell);
      vec2 f=fract(cell);
      vec2 seam=min(f,1.-f);
      float panel=siteHash(floor(cell))-.5;
      float groove=1.-min(smoothstep(.002,.008+footprint.x,seam.x),smoothstep(.004,.014+footprint.y,seam.y));
      float lift=1.-smoothstep(.012,.019+footprint.y,abs(f.y-.023));
      float clarity=1.-smoothstep(.063,.471,length(footprint));
      color.rgb*=1.+clarity*(panel*.187-.263*groove+.086*lift);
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
  float sheath=pow(1.-max(0.,dot(normalW,viewDirectionW)),5.);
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
  float sheen=pow(1.-max(0.,dot(normalW,viewDirectionW)),4.);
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

export class PortFinish extends MaterialPluginBase {
  private readonly field: Flux
  private readonly surfaces?: ReturnType<typeof substances>
  constructor(material: StandardMaterial, kind: 'deck' | 'metal' | 'street', field: Flux) {
    super(
      material,
      kind === 'deck' ? 'PortDeck' : kind === 'street' ? 'PortStreet' : 'PortMetal',
      131,
      { LUMEN: false, PORT_FINISH: 0, PORT_STYLE: 0, MOTOR_TRACTION: false, PORT_ROUTES: false },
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
  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh) {
    if (mesh.isVerticesDataPresent('motorPhase')) attributes.push('motorPhase', 'motorDemand')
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
      LUMEN: !!this.surfaces,
      PORT_ROUTES: Boolean(this.guide),
      PORT_FINISH: this.name === 'PortDeck' ? 1 : this.name === 'PortStreet' ? 2 : 3,
      PORT_STYLE: this.style,
      MOTOR_TRACTION: mesh.isVerticesDataPresent('motorPhase'),
    })
  }
  override getSamplers(samplers: string[]) {
    samplers.push('portFlux')
    if (this.surfaces) samplers.push('grainMap', 'finishMap')
    if (this.name !== 'PortMetal') samplers.push('guideways')
  }
  override getUniforms() {
    return {
      ubo: [
        { name: 'portTime', type: 'float', size: 1 },
        { name: 'portClimate', type: 'float', size: 1 },
      ],
      vertex: 'uniform float portTime;',
      fragment: 'uniform float portTime, portClimate;',
    }
  }
  override bindForSubMesh(ubo: UniformBuffer) {
    if (this.guide) ubo.setTexture('guideways', this.guide)
    if (this.field.texture) ubo.setTexture('portFlux', this.field.texture)
    if (this.surfaces) {
      ubo.setTexture('grainMap', this.surfaces.grain)
      ubo.setTexture('finishMap', this.surfaces.finish)
    }
    ubo.updateFloat('portTime', this.field.time)
    ubo.updateFloat('portClimate', this.field.climate)
  }
  override getCustomCode(stage: string): Record<string, string> {
    const deck = this.name === 'PortDeck'
    if (stage === 'vertex')
      return {
        CUSTOM_VERTEX_DEFINITIONS: (this.surfaces ? portVertex.definitions : '') + String.raw`
          varying vec3 siteP,siteN,componentP;
          #ifdef MOTOR_TRACTION
            attribute vec4 motorPhase, motorDemand;
            varying vec2 motorLights;
          #endif
        `,
        // Ground crews share one draw per work posture. The helmet pans
        // about its neck socket, while an independently gloved arm signals
        // the apron team. Phase follows the local placement through seeks.
        CUSTOM_VERTEX_UPDATE_POSITION:
          rotateDrive +
          String.raw`
          #if defined(THIN_INSTANCES) && defined(UV1) && defined(NORMAL)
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
        CUSTOM_VERTEX_MAIN_END: String.raw`
      componentP=position;
      #ifdef THIN_INSTANCES
        mat4 parcel=mat4(world0,world1,world2,world3);
        siteP=(parcel*vec4(positionUpdated,1.)).xyz;
        siteN=mat3(parcel)*normalUpdated;
      #else
        siteP=position;
        siteN=normal;
      #endif
      ` + (this.surfaces ? portVertex.end : ''),
      }
    const site = this.field?.site
    const regional = this.name !== 'PortMetal'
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
        CUSTOM_FRAGMENT_DEFINITIONS: functions + deposits + serviceFloor + roadCode + portDefinitions,
        CUSTOM_FRAGMENT_BEFORE_FOG:
          (regional ? 'color.rgb=baseColor.rgb*.66;\n' : 'color.rgb=baseColor.rgb;\n') +
          marks +
          (regional ? feeder : vehicleFinish) +
          lampField(site),
        CUSTOM_FRAGMENT_MAIN_END: portSurface(
          deck ? 'deck' : this.name === 'PortStreet' ? 'street' : 'metal',
        ),
      }
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: functions + deposits + serviceFloor + roadCode,
      CUSTOM_FRAGMENT_BEFORE_FOG:
        (deck
          ? (site?.deck ?? ground + infield + yardDeposit)
          : this.name === 'PortStreet'
            ? street + (site ? '' : access + yardDeposit)
            : metal +
              (site ? '' : rangeSpill) +
              (site?.roof ?? roofDeposit) +
              (site?.wash ?? '') +
              vehicleFinish) +
        (regional ? feeder : '') +
        lightField(site) +
        (deck || site ? '' : movingSpill),
      // Babylon asks for the names before this plugin knows its scene.
      CUSTOM_FRAGMENT_MAIN_END: '',
    }
  }
}
