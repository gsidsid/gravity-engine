import { flightDeck, flightOptics, flightSight } from '../citykit/glazing/flightDeck'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AirLane } from '../simulation/aviation'
import type { Theme } from '../simulation/worlds'
import type { Source } from './splice'
import type { Painter } from './web'
import { inkGLSL } from './ink'
import { inkTextures, Marking } from './marks'
import { portDefinitions } from './port'
import { layers } from './substance'

// Surfaces of the lift craft for the light stage: what they are painted with,
// how they are built from sheets, and what years of work left on them. Every
// craft gets its own livery and history from its seed.

type RGB = [number, number, number]
const linear = (rgb: number): RGB =>
  [16, 8, 0].map((k) => Math.pow(((rgb >> k) & 255) / 255, 2.2)) as RGB

/** Schemes as display colours: hull, second colour, stripe, equipment. Working
 * aircraft wear flat, slightly dirty paint, never pure white or black. */
const schemes: Record<string, readonly (readonly [number, number, number, number])[]> = {
  ice: [
    [0xc9c8c0, 0x4a5358, 0xc4531f, 0x8d8f8c],
    [0xb7421c, 0xc6c4bb, 0x23282b, 0x74797a],
    [0xc89a2b, 0x35393b, 0x23282b, 0xb5b3a9],
    [0x7f898c, 0x596268, 0xc4531f, 0x3b4245],
    [0x3d4f45, 0xa9aca3, 0xc89a2b, 0x5d6562],
    [0xc4c4bd, 0x23415c, 0xb2321f, 0x6f777a],
  ],
  badlands: [
    [0xb7a88c, 0x6d5a45, 0x9d4a22, 0x5a5d59],
    [0x8c8a7d, 0x4f4d46, 0xbd8a2a, 0x6b4a33],
    [0xc4bdac, 0x8d3d20, 0x2b2a28, 0x777366],
    [0x5f6256, 0x8f856c, 0xbd8a2a, 0x3e403b],
    [0xb98a35, 0x44423d, 0x2b2a28, 0x9a917d],
  ],
  alpine: [
    [0xbfc3c1, 0x3f5257, 0x1f6d70, 0x7c8482],
    [0x6d777b, 0x9ba2a1, 0xb9862a, 0x40484b],
    [0xc6c5bd, 0x8b2f22, 0x2a2f31, 0x73797a],
    [0x54604f, 0x858a78, 0xc0bdb0, 0x3a3f38],
    [0xbd8c2c, 0x33383a, 0x24292b, 0xb0afa6],
    [0x2f4a5e, 0xbcc0be, 0xb24a22, 0x5d676b],
    [0xa9a394, 0x5b5146, 0x1f5a7a, 0x4a4f50],
    [0x9c3b22, 0xb9b6ab, 0x24292b, 0x62696b],
  ],
}

/** Kinds that mark the livery in the craft's geometry, in the same order. */
export const liveryKinds = [0.166, 0.25, 0.086, 0.174] as const

/** Lift fans in the craft's own axes: x, distance from the keel, radius. */
const fans: Record<AirLane['fleet'], [RGB, RGB]> = {
  lighter: [
    [6.352, 7.55, 1.981],
    [-5.572, 7.55, 1.981],
  ],
  ferry: [
    [3.72, 5.354, 1.486],
    [-5.781, 7.661, 2.149],
  ],
  tender: [
    [4.844, 4.367, 1.61],
    [-4.327, 5.521, 2.214],
  ],
}

export type Dress = {
  /** Linear hull, second, stripe and equipment colours, 12 numbers. */
  coats: Float32Array
  /** Worn paint, dirt, soot and the age of the paint, each 0 to 1. */
  wear: [number, number, number, number]
  fans: Float32Array
}
export function draw(seed: number) {
  let v = (seed ^ 0x9e3779b9) | 0
  return () => {
    v = (v + 0x6d2b79f5) | 0
    let t = Math.imul(v ^ (v >>> 15), v | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Livery and condition of one craft. `place` keeps neighbours apart. */
export function dress(theme: Theme, fleet: AirLane['fleet'], seed: number, place: number): Dress {
  const next = draw(Math.imul(seed, 31) + place * 7919)
  const list = schemes[theme] ?? schemes.alpine
  // Neighbouring lanes never share a scheme.
  const scheme = list[place % list.length]
  const coats = new Float32Array(12)
  scheme.forEach((rgb, i) => {
    // Two batches of the same paint never match, and sun bleaches them.
    const shade = 0.86 + 0.26 * next()
    linear(rgb).forEach((c, k) => (coats[i * 3 + k] = c * shade * (0.97 + 0.06 * next())))
  })
  const age = next()
  return {
    coats,
    wear: [0.15 + 0.85 * age * next(), 0.25 + 0.75 * next(), 0.3 + 0.7 * next(), age],
    fans: Float32Array.from(fans[fleet].flat()),
  }
}

/** Middle and height of the registration on the flank, in units of the model:
 * a row of panels that no window, door or open frame interrupts. */
export const plates: Record<AirLane['fleet'], readonly [x: number, y: number, height: number]> = {
  ferry: [0.3, -0.32, 0.8],
  lighter: [0, 1.64, 0.56],
  tender: [2.35, 0.68, 0.56],
}

/** Stencilled registrations, one row for each craft. Only alpha counts. */
export function stencils(scene: Scene, theme: Theme, lanes: readonly AirLane[]) {
  const rows = Math.max(1, lanes.length),
    canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = rows * 128
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [0, 0, 512, rows * 128],
    ['#ffffff'],
    8,
    true,
  )
  const c = marking.ctx
  const letters = theme === 'ice' ? 'FR' : theme === 'badlands' ? 'CP' : 'RG'
  c.fillStyle = '#ffffff'
  lanes.forEach(({ seed, fleet }, i) => {
    const y = i * 128
    c.font = '700 76px "Arial Narrow", Arial, sans-serif'
    c.fillText(`${letters}-${String((seed >>> 0) % 8192).padStart(4, '0')}`, 10, y + 72, 380)
    c.font = '700 21px "Arial Narrow", Arial, sans-serif'
    const role = fleet === 'lighter' ? 'HEAVY LIFT' : fleet === 'ferry' ? 'REGIONAL' : 'SURVEY'
    c.fillText(`${role}   MAX GROSS ${38 + ((seed >>> 5) % 61)} 000 KG`, 12, y + 104, 380)
  })
  return inkTextures(scene, marking)
}

export const craftAttributes = ['position', 'normal', 'color', 'uv', 'uv2', 'bent']
export const craftUniforms = [
  'world',
  'worldViewProjection',
  'seconds',
  'serial',
  'size',
  'body',
  'rows',
  'plate',
  'inkGrid',
  'inkPlace',
  'wear',
  'coats',
  'fans',
]
export const craftSamplers = ['inkMap', 'inkFar', 'grainMap', 'finishMap']

/** Lift craft. Metres are those of the finished craft, axes its own: x to the
 * nose, y up, z to starboard. */
export const craft: Source = {
  vertexSource: String.raw`
precision highp float;
attribute vec3 position,normal,bent;
attribute vec2 uv,uv2;
attribute vec4 color;
uniform mat4 worldViewProjection,world;
varying vec3 vPositionW,vNormalW,lumenP,lumenN;
varying vec4 finish,base;
varying vec3 flightRay;
void main(){
  vNormalW=normalize(mat3(world)*normal);
  vPositionW=(world*vec4(position,1.)).xyz;
  lumenP=position;lumenN=normal;
  finish=vec4(uv,uv2);base=color;
  gl_Position=worldViewProjection*vec4(position,1.);
${flightSight}
}`,
  fragmentSource:
    String.raw`
precision highp float;
varying vec3 vPositionW,vNormalW;
varying vec4 finish,base;
varying vec3 flightRay;
uniform mat4 world;
uniform float seconds,serial,size,body,rows;
uniform vec4 wear;
uniform vec3 coats[4],fans[2];
uniform highp sampler2D inkMap;
uniform sampler2D inkFar;
uniform vec4 inkGrid,inkPlace;
uniform vec3 plate;
` +
    portDefinitions +
    inkGLSL +
    flightOptics +
    String.raw`
struct Sheet{float seam,rivets,id;vec2 at,half_;};
// Sheets cut to fit: every bay is split again and again at its own places,
// some along a slant, so no two are alike and no joint runs on for long.
Sheet sheets(vec2 p,vec2 bay,float seed,float px){
  float row=floor(p.y/bay.y);
  p.x+=bay.x*lumenHash(vec2(row,seed+2.3));
  vec2 cell=vec2(floor(p.x/bay.x),row),lo=cell*bay,hi=lo+bay;
  vec2 e0=min(p-lo,hi-p);
  float edge=min(e0.x,e0.y),along=e0.x<e0.y?p.y:p.x,id=lumenHash(cell*1.7+seed);
  for(int i=0;i<5;i++){
    vec2 s=hi-lo;
    float a=lumenHash(vec2(id*91.7,float(i)+3.1)),b=lumenHash(vec2(id*57.3,float(i)+9.4)),c=lumenHash(vec2(id*73.9,float(i)+5.7));
    if(i>1&&a<.3)break;
    // Mostly across the long side. Long thin strips stay possible.
    bool x=s.x*(.55+.9*c)>s.y*1.5;
    if((x?s.x:s.y)<.42)break;
    float cut=mix(.27,.73,b);
    float mid=x?lo.x+s.x*cut:lo.y+s.y*cut;
    float d=(x?p.x:p.y)-mid;
    if(abs(d)<edge){edge=abs(d);along=x?p.y:p.x;}
    if(d>0.){if(x)lo.x=mid;else lo.y=mid;}else{if(x)hi.x=mid;else hi.y=mid;}
    id=lumenHash(vec2(id*37.1+float(i),d>0.?7.7:1.3));
  }
  float seen=1.-smoothstep(.05,.5,px);
  float seam=(1.-smoothstep(.004,.008+px,edge))*min(1.,.011/(.004+px)+.2)*seen;
  // A third of the sheets are bonded and show no fasteners.
  float pitch=mix(.07,.15,fract(id*13.7)),dot_=length(vec2(fract(along/pitch)-.5,(edge-.04)/pitch))*pitch;
  float rivets=step(.33,fract(id*7.1))*(1.-smoothstep(.006,.008+px,dot_))*(1.-smoothstep(.004,.012,px));
  return Sheet(seam,rivets,id,p-.5*(lo+hi),.5*(hi-lo));
}
void main(){
  vec3 N=normalize(vNormalW),n=normalize(lumenN);
  // Everything on the skin is measured in metres of the finished craft.
  vec3 at=lumenP*size,dpx=dFdx(at),dpy=dFdy(at);
  float px=.5*(length(dpx)+length(dpy)),kind=finish.w,ao=base.a;
  vec3 glow=vec3(0.),bump=vec3(0.),albedo=pow(base.rgb,vec3(2.2));
  if(kind>3.8){
    // Lamps and the lift stages. Their lenses are glass over a lit reflector.
    float flash=pow(max(0.,cos(seconds*4.72+serial)),36.);
    float power=kind>7.5?2.2:kind>6.5?.15+26.*flash:kind>5.5?5.+3.*flash:4.;
    if(kind>7.5){
      // Hot vanes seen through the stage: rings, blades and a dark hub.
      vec3 q=vec3(abs(lumenP.z),lumenP.xy);
      vec2 a=vec2(q.y-fans[0].x,q.x-fans[0].y)/fans[0].z,b=vec2(q.y-fans[1].x,q.x-fans[1].y)/fans[1].z;
      vec2 c=dot(a,a)<dot(b,b)?a:b;
      float r=length(c),blades=.5+.5*sin(atan(c.y,c.x)*22.);
      power*=(.12+.88*smoothstep(.12,.62,r))*mix(.55+.45*blades,.78,smoothstep(.02,.2,px));
      albedo=vec3(.16,.47,.9);
    }
    gl_FragColor=vec4(pack(albedo*power),0.);
    lumenSurface(N,vec3(.03),.25,0.,1.,1.,1.,body);
    return;
  }
${flightDeck}
  if(kind>2.9){
    // Dark optics on camera lenses, probes and ranging gear.
    float film=cloudy(at.xz*1.7+serial);
    gl_FragColor=vec4(0.,0.,0.,0.);
    lumenSurface(N,vec3(.008,.011,.012),.03+.05*film*wear.y,0.,1.,1.,2.,body);
    return;
  }
  // The livery. Tags in the geometry say which coat a face carries.
  int coat=abs(kind-.166)<.003?0:abs(kind-.25)<.003?1:abs(kind-.086)<.003?2:abs(kind-.174)<.003?3:-1;
  bool painted=coat>=0;
  if(painted)albedo=coats[coat];
  float metal=painted?0.:smoothstep(.3,.75,kind),rough=finish.z;
  vec3 w=abs(n);int major=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2;
  // Along the craft first, so that sheets and streaks run with the airflow.
  vec2 st=major==0?at.zy:major==1?at.xz:at.xy;
  vec3 su=major==0?vec3(0.,0.,1.):vec3(1.,0.,0.),sv=major==1?vec3(0.,0.,1.):vec3(0.,1.,0.);
  int layer=metal>.4?${layers.steel}:${layers.enamel};
  Skin skin=lumenSkin(layer,at+serial*3.1,n,dpx,dpy,.55);
  float close=1.-smoothstep(.02,.3,px),fine=1.-smoothstep(.002,.02,px);

  // Sheets with butt joints and flush fasteners. Now and then one is new.
  float rivets=0.,seam=0.,sheet=0.,hatch=0.;
  float returnLip=0.,revealed=0.;
  // The physical panel chart already describes the rolled edge. Resolve
  // the nearest edge in metres, before the branch to avoid divergent dFdx.
  vec2 plateUV=vec2(-finish.x-2.,finish.y);
  vec2 footprint=max(vec2(.00001),fwidth(plateUV));
  vec2 border=min(plateUV,1.-plateUV)/footprint*px;
  if(painted){
    Sheet part=sheets(st+vec2(.37,.21),vec2(5.4,3.6),serial*7.3+float(major)*3.,px);
    vec2 cell=vec2(part.id*211.,part.id*97.);
    // The real joints are in the model. These are lighter laps within a skin.
    seam=.34*part.seam;rivets=.76*part.rivets;sheet=lumenHash(cell+11.)-.5;
    if(finish.x< -1.5){
      float lip=min(border.x,border.y);
      returnLip=(1.-smoothstep(.008,.043+px*.5,lip))*close;
      // A narrow polished strip above the sealant heel. Plate height
      // changes cannot slide this mark into the adjoining panel.
      float seal=(1.-smoothstep(.001,.005+px,abs(lip-.037)))*fine;
      ao*=1.-.19*seal;
      albedo*=1.-.279*seal;
    }
    // Thin sheet bows between its frames, so a flat face never shines evenly.
    vec2 bow=clamp(part.at/max(part.half_,vec2(.1)),-1.,1.);
    bow*=(1.-bow*bow)*(.031+.043*lumenHash(cell+41.));
    bump+=(su*(bow.x+.026*(lumenHash(cell+31.)-.5))+sv*(bow.y+.026*(lumenHash(cell+57.)-.5)))*close;
    float lot=lumenHash(cell+23.);
    // A replaced sheet keeps the shade of its own batch, or bare primer.
    if(lot>.9)albedo*=mix(vec3(.8),vec3(1.22,1.2,1.14),lumenHash(cell+5.));
    else if(lot<.018*wear.w)albedo=vec3(.2,.21,.12);
    // Service doors: a rounded outline, two latches and their stencil.
    float door=lumenHash(cell*1.31+17.);
    vec2 half_=min(vec2(.22+.3*lumenHash(cell+61.),.13+.13*lumenHash(cell+67.)),part.half_-.09);
    if(door>.6&&min(half_.x,half_.y)>.1){
      vec2 q=part.at;
      vec2 d=abs(q)-half_+.045;
      float edge=length(max(d,0.))+min(max(d.x,d.y),0.)-.045;
      hatch=(1.-smoothstep(.003,.006+px,abs(edge)))*min(1.,.008/(.003+px)+.15)*close;
      float latch=length(max(abs(vec2(abs(q.x)-half_.x*.55,q.y+half_.y-.035))-vec2(.028,.007),0.));
      hatch=max(hatch,.8*(1.-smoothstep(.002,.005+px,latch))*fine);
      if(door>.93&&edge<0.){
        // Louvred cooling outlet.
        float slat=fract(q.y/.045);
        bump+=sv*(slat-.4)*1.4*(1.-smoothstep(.008,.03,px));
        ao*=mix(.62,.35+.65*slat,1.-smoothstep(.008,.03,px));
      }
    }
  }
  float broken=cloudy(st*3.3+serial*1.7);
  // Registration, sprayed through a stencil on both flanks. Its screen
  // derivatives are taken ahead of the branch.
  vec2 q=vec2((lumenP.x-plate.x)*sign(n.z)/(4.*plate.z),(plate.y-lumenP.y)/plate.z)+.5;
  vec2 row=vec2(q.x,serial+q.y);
  float ink=inkPaint(row*vec2(512.,128.),row/vec2(1.,rows)).a,wide=max(fwidth(q.y)*128.,.01);
  // The engine pods stand further out than any hull is wide.
  if(painted&&major==2&&abs(lumenP.z)<2.7){
    if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){
      // Stencil bridges: the gaps that hold a cut letter's middle in place.
      float gap=abs(q.y*128.-43.5);
      ink*=1.-clamp((1.5-gap)/wide+.5,0.,1.)*min(1.,3./wide);
      ink*=.72+.28*smoothstep(.25,.6,broken);
      vec3 dark=dot(albedo,vec3(.3,.6,.1))>.16?vec3(.018,.02,.022):vec3(.52,.51,.47);
      albedo=mix(albedo,dark,ink*.92);
    }
  }
  if(painted){
    // Sun bleaches what faces up and chalks the gloss away.
    float up=max(0.,n.y),fade=wear.w*(.25+.75*up)*(.6+.8*cloudy(st*.31+serial));
    float g=dot(albedo,vec3(.3,.6,.1));
    // Acrylic topcoat on the cabin, lower-gloss equipment covers.
    // Weathering changes the returned sky before bleaching pigment.
    albedo=mix(albedo,vec3(g+.008),.24*fade);
    float service=coat==3?.073:coat==1?.028:0.;
    rough=clamp(.248+service+.123*fade+.17*(skin.rough-.39)+.056*sheet,.207,.484);
    rough=mix(rough,.193,returnLip*.58);
    albedo*=(.934+.112*sheet)*(1.-.065*max(-n.y,0.));
  }else{
    // Bare frames and composites: machined joints, handled and oiled unevenly.
    Sheet part=sheets(st+vec2(.6,.1),vec2(2.9,1.9),serial*5.1+float(major)*7.,px);
    rivets=part.rivets;seam=.6*part.seam;sheet=lumenHash(vec2(part.id*211.,11.))-.5;
    vec2 bow=clamp(part.at/max(part.half_,vec2(.1)),-1.,1.);
    bow*=(1.-bow*bow)*.05;
    bump+=(su*bow.x+sv*bow.y)*close;
    rough=clamp(mix(rough,skin.rough,.5)+.22*(cloudy(st*1.3+serial)-.5)+.1*sheet,.12,1.);
    albedo*=.836+.329*cloudy(st*.9+serial*3.)+.18*sheet;
    if(kind>.57&&kind<1.){
      // Rolled nickel and machined aluminium. The tooling travels
      // around each rail, rather than on the screen or across the sky.
      float stroke=fine>0.?fine*(lumenPick(st*vec2(6.,126.)+serial)-.5):0.;
      float baseFinish=clamp(.126+finish.z*.385+.074*stroke,.149,.321);
      rough=mix(baseFinish,rough,.18);
      metal=max(metal,.755+.181*smoothstep(.66,.9,kind));
      bump+=sv*(.018*stroke);
    }else if(finish.z>.54&&kind<.36){
      // Elastomers, graphite infill and the black air path behind a vane.
      float recessed=1.-smoothstep(.007,.034,dot(albedo,vec3(.3,.6,.1)));
      ao*=1.-.43*recessed;
      albedo*=1.-.281*recessed;
      rough=max(rough,.647+.142*recessed);
      metal=0.;
    }else if(kind>.35&&kind<.52){
      rough=clamp(.235+.267*finish.z+.088*sheet,.245,.471);
      metal=.157;
    }
  }
  albedo*=mix(vec3(1.),skin.tint,painted?.55:.8);
  bump+=skin.bump*(painted?.205:metal>.6?.31:.63)*close;
  ao*=1.-.25*seam-.2*hatch;
  albedo*=(1.-.3*seam)*(1.-.26*hatch)*(1.-.16*rivets);

  // Panel edges of the solid itself, where hands and hail find them first.
  if(painted&&finish.x< -1.5){
    float rim=min(border.x,border.y);
    float load=clamp(.23+.77*max(n.x,0.)+.29*max(n.y,0.),0.,1.);
    // Leading edges shed the topcoat first, revealing two different
    // substrates: the warm bond primer and the bare alloy beneath it.
    float scuff=(1.-smoothstep(.0,.012+.042*wear.x*load,rim-.028*(broken-.61)*wear.x))
      *smoothstep(.39,.618,broken)*close;
    revealed=scuff*smoothstep(.532,.722,broken+.081*load);
    albedo=mix(albedo,vec3(.195,.139,.071),scuff*.71);
    albedo=mix(albedo,vec3(.351,.367,.364),revealed);
    metal=mix(metal,.926,revealed);
    rough=mix(mix(rough,.542,scuff),.231,revealed);
  }
  // Chips flake off fasteners and door edges down to the primer.
  float chip=smoothstep(.66-.1*wear.x,.7-.1*wear.x,lumenPick(st*23.+serial))*max(rivets,max(seam,hatch))*fine*wear.x;
  if(painted){albedo=mix(albedo,vec3(.27,.26,.2),chip);rough=mix(rough,.6,chip);}

  // Dirt. Water carries it down the flanks and the wind along the belly.
  float side=1.-abs(n.y);
  vec2 run=major==1?vec2(st.x*.22,st.y*2.6):vec2(st.x*3.4,st.y*.34);
  float streak=smoothstep(.38,.72,cloudy(run+serial*2.3))*(.35+.65*smoothstep(.3,.7,cloudy(st*.6+3.)));
  float pocket=1.-smoothstep(.25,.85,base.a);
  float film=clamp(wear.y*(.8*streak*side+.7*streak*max(0.,-n.y)+.8*pocket*(.5+broken)+.3*max(0.,n.y)*broken+.35*seam*broken),0.,.85);
  // Dust accumulates in the returns and leaves a thin wake behind a
  // pressure break. Exposed metal sheds loose powder in the slipstream.
  float draft=0.;
  if(close>.0&&major!=0){
    float track=lumenPick(st*vec2(.46,21.)+serial*2.1);
    draft=smoothstep(.58,.868,track)*close*wear.y*(.024+.127*streak);
  }
  film=clamp(film*(.61+.21*side)-.15*returnLip+draft,.0,.74)*(1.-.55*revealed);
  albedo=mix(albedo,vec3(.048,.044,.039),film*.69);
  rough=mix(rough,.811,film*.72);
  metal*=1.-.61*film;
  // Soot behind the drives and around the lift stages, oil below them.
  float soot=smoothstep(5.6,9.4,-lumenP.x)*(.45+.55*cloudy(vec2(st.x*.35,st.y*3.1)+serial));
  for(int i=0;i<2;i++){
    vec2 q=vec2(lumenP.x-fans[i].x,abs(lumenP.z)-fans[i].y)/fans[i].z;
    float ring=length(q),low=1.-smoothstep(-.55,.25,lumenP.y);
    float round_=atan(q.y,q.x);
    soot=max(soot,(1.-smoothstep(1.,1.5,ring))*low*(.35+.65*lumenPick(vec2(round_*7.,lumenP.y*.8)+serial)));
    // The fan itself: blades blurred by their speed, bright at the tips.
    if(ring<.655&&abs(lumenP.y-.37-.225*fans[i].z)<.02&&n.y>.5){
      float turn=fract((round_+.9*ring-seconds*31.)*2.8648);
      float blade=mix(.5,smoothstep(.1,.5,turn)*(1.-smoothstep(.8,1.,turn)),.35*(1.-smoothstep(.01,.06,px)));
      albedo=vec3(.27,.28,.29)*(.35+blade);metal=.8;rough=.38;ao=.25+.4*ring;soot=0.;
      bump=vec3(-q.y,0.,q.x)*.35/max(.05,ring);
    }
  }
  soot*=wear.z;
  albedo=mix(albedo,vec3(.02,.019,.018),soot*.78);
  // Hot running oil can remain glossy under the dry exhaust stain.
  float wet=smoothstep(.62,.91,broken)*soot*max(-n.y,0.)*close;
  rough=mix(mix(rough,.8,soot*.65),.213,.58*wet);
  metal*=1.-.7*soot;

  // Tilt the world normal by the slope found in the craft's own axes.
  if(dot(bump,bump)>1e-7){
    // Tiny tooling slopes need body-local derivatives. Differencing
    // distant world positions quantizes a polished edge as the ship moves.
    vec3 r1=cross(dpy,n),r2=cross(n,dpx);
    float det=dot(dpx,r1);
    vec3 grad=(r1*dot(bump,dpx)+r2*dot(bump,dpy))/(abs(det)<1e-12?1e-12:det);
    grad*=min(1.,1.2/max(1e-5,length(grad)));
    N=normalize(N+mat3(world)*grad/max(size,.001));
  }
  vec3 nx=dFdx(N),ny=dFdy(N);
  rough=sqrt(sqrt(clamp(pow(clamp(rough,.1,1.),4.)+min(.18,.25*(dot(nx,nx)+dot(ny,ny))),0.,1.)));
  gl_FragColor=vec4(0.);
  lumenSurface(N,clamp(albedo,.004,.9),rough,metal,1.,mix(.4,1.,ao),1.,body);
}`,
}

/** What a ray sees of a craft in the given livery. */
export function craftPaint(mesh: Mesh, dress: Dress): Painter {
  const color = mesh.getVerticesData('color')!,
    finishes = mesh.getVerticesData('uv2')!
  return (t, index, out) => {
    const a = index[t * 3],
      kind = finishes[a * 2 + 1],
      coat = liveryKinds.findIndex((k) => Math.abs(k - kind) < 0.003)
    const rgb = [0, 1, 2].map((k) =>
      coat < 0 ? color[a * 4 + k] : Math.pow(dress.coats[coat * 3 + k], 1 / 2.2),
    )
    ;[out.r, out.g, out.b] = rgb
    // Approximate the broad material on the reduced traffic mesh. A
    // reflected ferry keeps its paint gloss and the dark heated laminate.
    const stock = finishes[a * 2]
    const bright = coat < 0 && kind > .57 && kind < 1
    out.rough = coat >= 0 ? .273 + .095 * dress.wear[3] + (coat === 3 ? .073 : coat === 1 ? .028 : 0)
      : bright ? Math.min(.37, .146 + stock * .385) : stock
    out.metal = bright ? Math.max(.75, kind) : coat < 0 && kind < 2 ? Math.max(0, .52 * kind) : 0
    if (kind > 3.8) out.glow = 3
    else if (kind > 2.9) {
      out.r = out.g = out.b = 0.1
      out.rough = kind > 3.04 && kind < 3.59 ? .134 : .05
    }
  }
}
