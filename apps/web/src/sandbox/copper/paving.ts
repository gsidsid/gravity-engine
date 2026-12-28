import { apronGrid } from '../citykit/apronGrid'
import { transfer } from '../citykit/letterpress/transfer'
import { thresholdPrint } from '../citykit/letterpress/threshold'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { InkPaint, Marking } from '../light/marks'
import { PortFinish } from '../port/finish'
import { pressing } from '../berths/pressing'
import { Shoulder } from '../berths/shoulder'
import type { SurfacePrint } from '../port/mount'
import { type Site } from '../port/irradiance'
import { tile, tau } from '../port/kit'
import { random } from '../land/field'
import { plates, planCopper, apronLevel, workfaces } from './plan'
import { circuits } from './transit'
import { exchanges, receiverShadows } from './exchange'

// The pressure laminate changes scale with distance. Use derivatives in
// physical metres to keep the joints, brackets and lines from sparkling.
// Generate the shader curves from the same rounded lanes as the vehicles.
// The far atlas only gets one sample per metre, so let the shader paint the
// actual wheel tracks, expansion seals and perimeter markings up close.
const laneMasks = circuits
  .map(
    ([r]) => `{
  vec2 bounds=abs(p-vec2(${r.x}.0,${r.z}.0))-vec2(${r.width - r.radius}.0,${r.depth - r.radius}.0);
  float offset=length(max(bounds,0.))+min(max(bounds.x,bounds.y),0.)-${r.radius}.0;
  if(abs(offset)<abs(fromLane)) fromLane=offset;
 }`,
  )
  .join('\n')
// Only the active bay and nearest ceiling circuit affect a shaded point.
// Use the transfer schedule's co-ordinates in both the gate and floor passes.
const spill = exchanges
  .map(
    ({ gate: [x, z, u, v], field }) => `{
 vec2 dq=siteP.xz-vec2(${x}.0,${z}.0);
 if(dot(dq,dq)<3100.&&siteP.y<25.){
   vec2 normal=vec2(${u}.0,${v}.0);
   vec2 tangent=normal.yx*vec2(1.,-1.);
   float along=dot(dq,normal);
   float rail=clamp(round((-1.-along)/${field % 2 ? 30 : 15}.),0.,${field % 2 ? '1.' : '2.'});
   float side=dot(dq,tangent)<0.?-1.:1.;
   vec2 delta=normal*(-1.-rail*${field % 2 ? 30 : 15}.)+tangent*side*7.85-dq;
   float direct=siteLight(vec3(delta.x,13.56+.22*rail-siteP.y,delta.y),normalize(siteN),6.48);
   vec2 wall=normal*(-33.27)+tangent*8.76*side-dq;
   float back=siteLight(vec3(wall.x,11.94-siteP.y,wall.y),normalize(siteN),4.);
   float weight=1.-smoothstep(2050.,3060.,dot(dq,dq));
   color.rgb+=weight*(baseColor.rgb+.08)*(direct*vec3(${field % 2 ? '.46,.73,.94' : '.96,.607,.21'})+back*vec3(1.,.311,.066));
 }
}`,
  )
  .join('\n')
const gateFinish = exchanges
  .map(
    ({ gate: [x, z, u, v] }) => `{
 vec2 delta=p-vec2(${x}.,${z}.);
 if(dot(delta,delta)<3300.){
   vec2 outwards=vec2(${u}.,${v}.);
   float s=dot(delta,outwards);
   float lateral=dot(delta,vec2(outwards.y,-outwards.x));
   vec2 pos=vec2(abs(lateral),s);
   float verge=1.-smoothstep(13.4,14.6,pos.x);
   float track=abs(abs(pos.x-5.7)-1.37);
   float fracture=siteNoise(pos*vec2(12.71,.263));
   float grind=smoothstep(.21,.447,fracture)*(1.-smoothstep(.16,.49,track));
   float plate=abs(mod(s+.97,1.94)-.97);
   float key=1.-smoothstep(.012,.062+narrow,plate);
   float lock=1.-smoothstep(.053,.114+narrow,abs(abs(pos.x-5.7)-3.63));
   float raised=smoothstep(-34.,-30.,s)*(1.-smoothstep(.14,1.11,s));
   float seal=(1.-smoothstep(.074,.158+narrow,abs(pos.x-.64)));
   float chalk=1.-smoothstep(.055,.162+narrow,abs(pos.x-12.7));
   float weather=.58+.44*smoothstep(.12,.72,fracture+coarse);
   float grit=siteNoise(pos*vec2(9.54,8.63));
   vec3 wear=vec3(.492,.286,.098)*seal+vec3(.413,.401,.367)*chalk;
   float taper=1.-smoothstep(2000.,3250.,dot(delta,delta));
   color.rgb*=1.+taper*verge*lens*(.27*grit-.12-.29*grind+raised*(.061-.48*key-.32*lock));
   color.rgb+=weather*taper*lens*wear;
 }
}`,
  )
  .join('\n')
const towers = plates.receiver
  .map(
    ([x, z, , , height]) => `{
    vec3 toDuct=vec3(${x}.,${(height * 0.876).toFixed(2)},${z}.)-siteP;
    color.rgb+=warm*.361*siteLight(toDuct,localNormal,79.);
}`,
  )
  .join('\n')
const mirrors = plates.heliostat
  .map(([x, z, w, d]) => `all(lessThan(abs(siteP.xz-vec2(${x}.,${z}.)),vec2(${w}.,${d}.)))`)
  .join('||')

const deck = String.raw`
{
 ${spill}
 vec2 p=siteP.xz;
 float meter=max(.007,max(length(dFdx(p)),length(dFdy(p))));
 float grit=siteBand(p*.237+23.67,meter*.237);
 float sand=.59*siteBand(p*.017,meter*.017)+.41*siteBand(p*.038+grit,meter*.038);
 vec2 wind=siteWind(p);
 float outcrop=siteBand(wind*vec2(.0019,.0048)+.37*sand,meter*.0048);
 float braid=siteBand(wind*vec2(.019,.117)+.61*outcrop,meter*.117);
 // The lighting pipeline wants dry reflectance here. Apply soot and
 // skid wear to it before the world lights, rather than baking shadows.
 #ifdef LUMEN
   color.rgb*=1.23+.15*outcrop;
 #endif
 float narrow=max(.014,meter);
 float sh=siteNoise(p*vec2(.082,.034)+grit*.24);
 float fe=siteNoise(vec2(p.x*2.2,p.y*.09));
 float rubble=siteNoise(p*14.)-.5;
 float lens=1.-smoothstep(.09,1.,meter);
 color.rgb*=.927+.145*grit+.107*sand;
 color.rgb*=1.+lens*(sh*.137-.093+.142*rubble);
 float radial=length(p);
 float angle=atan(p.x,p.y);
 float lip=(1.-smoothstep(.13,.23+narrow,abs(radial-39.8)));
 float plateRing=abs(fract(angle*11.45916+.5)-.5);
 float hot=1.-smoothstep(12.,29.,radial+grit);
 float bolts=1.-smoothstep(.043,.069+narrow,length(vec2(abs(plateRing)*3.1,radial-33.8)));
 color.rgb*=1.-.273*hot-.25*bolts*lens;
 color.rgb+=vec3(.392,.291,.145)*lip/(1.+meter);
 float fromLane=5000.;
 ${laneMasks}
 float dist=abs(fromLane);
 float road=(1.-smoothstep(4.54,4.96+narrow,dist));
 // Recesses belong to accessible drain covers on the service verge.
 vec2 joint=vec2(dist-4.44,mod(p.y+abs(p.x)*.037,29.6));
 vec2 strip=vec2(2.7,2.26);
 vec2 cell=joint;
 vec2 hinge=abs(cell-.5*strip);
 vec2 stud=hinge-vec2(.604,.381);
 float screw=length(stud);
 float recess=1.-smoothstep(.037,.055+narrow,screw);
 float pin=1.-smoothstep(.012,.026+narrow,screw);
 float line=1.-smoothstep(.011,.033+narrow,abs(dist-4.69));
 float scuff=siteNoise(p*vec2(5.113,23.5));
 float fleck=siteNoise(p*vec2(27.,11.03)+sh);
 float gritFine=siteHash(floor(p*101.))-.5;
 vec2 cut=abs(cell-vec2(1.35,1.13))-.5*vec2(1.38,.891);
 float hatch=length(max(cut,0.))+min(max(cut.x,cut.y),0.);
 float lockRing=1.-smoothstep(.012,.032+narrow,abs(hatch-.086));
 float utility=step(.51,sh)*(1.-smoothstep(.043,.084+narrow,hatch));
 float slots=1.-smoothstep(.020,.03+narrow,abs(mod(cell.x,.12)-.06));
 float grate=slots*(1.-smoothstep(.31,.33+narrow,abs(cell.y-1.13)));
 float coarse=.123*scuff+.21*fleck+.117*gritFine-.162;
 color.rgb*=1.+lens*(-.157*line+coarse
        +utility*(.133-.39*recess+.29*pin-.45*lockRing-.65*grate*(1.-smoothstep(.04,.14,meter))));
 ${gateFinish}
 vec2 tireNoise=vec2(siteNoise(p*vec2(.24,.056)),siteNoise(p*vec2(8.94,.186)));
 float rubber=abs(dist-1.394+.21*(tireNoise.x-.5));
 float tread=(1.-smoothstep(.17,.52+narrow,rubber))*(.17+.29*tireNoise.y);
 float drag=1.-smoothstep(.013,.082+narrow,abs(rubber-.222));
 float edgeLine=1.-smoothstep(.067,.115+narrow,abs(dist-4.138));
 float edgeFine=1.-smoothstep(.016,.038+narrow,abs(dist-3.873));
 float weathered=.42+.56*smoothstep(.07,.51,scuff+.24*rubble-.31*line);
 float separator=1.-smoothstep(.045,.109+narrow,dist);
 float repeatBolt=length(vec2(dist-3.77,abs(mod(p.y+floor(p.x*.002)*.5,6.15)-3.075)));
 float bead=1.-smoothstep(.047,.114+narrow,repeatBolt);
 float dash=1.-smoothstep(3.21,3.33+narrow,abs(mod(abs(p.y)+.075*abs(p.x),27.4)-13.7));
 color.rgb*=1.-road*(tread+drag*.163*lens+.178*weathered*line);
 color.rgb+=(vec3(.351,.218,.098)*(edgeLine+.41*edgeFine)+vec3(.35,.34,.31)*separator*dash)
               *weathered/(1.+meter*3.);
 color.rgb+=(vec3(.447,.36,.194)*bead)*lens;
 vec3 v=normalize(vEyePosition.xyz-vPositionW);
 vec3 slope=normalize(vec3(.72+coarse*.17,.225+coarse*.31+line*.042,.63));
 float glint=pow(max(0.,dot(v,slope)),42.);
 color.rgb+=vec3(1.,.722,.391)*(glint*(.048+.19*grit)+.009)*(.32+.68*fe+.68*tread*road);
 // Silt banks up in the lee of the wedge, down to individual pieces
 // of ballast at the seam. No screen-space alpha or camera-indexed hash.
 float rock=siteBand(wind*vec2(3.16,5.82)+.38*braid,meter*5.82);
 float granular=siteBand(p*19.13+rock,meter*19.13);
 float lee=.37*outcrop+.22*braid+.17*sand+.14*grit+.10*rock;
 float shoulder=apronEdge.x;
 float edgeReach=apronEdge.y*max(0.,1.-shoulder);
 float creep=smoothstep(.02,.92,shoulder+(.17+shoulder*.38)*(lee-.46));
 // Dust deposition follows distance from the swept centreline and the
 // prevailing wind across adjoining yards. Their type only affects the
 // residual fines retained in the different grades of aggregate.
 float windFetch=length(p*vec2(.00068,.00046));
 float drift=smoothstep(.026,1.01,windFetch+.28*(outcrop-.5));
 float thin=(.18*apronEdge.z+.321*drift)*(.38+smoothstep(.23,.82,lee));
 float plough=1.-smoothstep(4.7,7.6,dist);
 float yardReach=1.-max(.96*plough,1.-smoothstep(46.,54.,abs(p.x)));
 float deposit=clamp(max(thin*yardReach,creep*(1.-.94*plough)),0.,1.);
 float breakup=(.92+.19*grit+.07*rock+.11*granular-.141);
 vec3 gritBed=mix(vec3(.55,.446,.342),vec3(.771,.637,.439),lee);
 #ifndef LUMEN
   gritBed*=min(vec3(1.2),diffuseBase*.86+vec3(.153,.148,.131));
 #endif
 vec3 sandBed=gritBed*breakup;
 color.rgb=mix(color.rgb,sandBed,deposit);
 // Fine dark lip where the compacted layer meets loose stone. At
 // altitude it disappears and only the broader deposits remain.
 float lipBand=1.-smoothstep(.09,.39+narrow,abs(edgeReach-.84-.34*rock));
 color.rgb*=1.-.21*lipBand*lens*step(3.,apronEdge.y);
 color.rgb+=vec3(.022,.013,.006)*smoothstep(.47,.8,sand)*(.5+grit);
}
`
function marks(slot: number, c: CanvasRenderingContext2D) {
  if (slot !== tile.terminal && slot !== tile.company && slot !== tile.sector) return
  c.save()
  c.fillStyle = slot === tile.company ? '#2c2c29' : '#e0d6c5'
  c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#a44821'
  c.fillRect(0, 0, 7, 256)
  for (let i = 0; i < 3; i++) {
    const x = 24 + 12 * i
    c.beginPath()
    c.moveTo(x, 78)
    c.lineTo(x + 6, 78)
    c.lineTo(x - 2, 181)
    c.lineTo(x - 8, 181)
    c.fill()
  }
  c.fillStyle = slot === tile.company ? '#ecdcc0' : '#272826'
  transfer(c, slot === tile.terminal ? 'COPPER  17' : slot === tile.company ? 'SUNFORGE' : 'D 17',
    61, 174, 179, 96)
  c.restore()
}

export const copperFinish: Site = {
  name: 'COPPER',
  code: '17',
  extent: [1690, 1600, 680],
  obstacles: planCopper(),
  artwork: marks,
  deck,
  wash: String.raw`{
    float silt=siteNoise(siteP.xz*.047+vec2(.21,.081)*siteP.y);
    vec3 warm=vec3(1.,.475,.157);
    color.rgb+=(1.-heated)*warm*max(0.,siteN.y)*(.022+.036*silt);
    ${towers}
    ${spill}
    #ifdef DIFFUSE
    if(siteP.y<24.&&vDiffuseUV.x>.5&&vDiffuseUV.x<.75&&vDiffuseUV.y>.625&&vDiffuseUV.y<.75&&(${mirrors})){
       vec3 refl=reflect(-viewDirectionW,localNormal);
       float sky=smoothstep(-.085,.17,refl.y);
       vec3 horizon=mix(vec3(.224,.138,.088),vec3(.39,.542,.677),sky);
       horizon=mix(horizon,vec3(.984,.73,.511),.63*exp(-5.*abs(refl.y)));
       float sun=max(0.,dot(refl,normalize(vec3(-.72,.225,-.63))));
       float sheen=.69+.22*fresnel-.16*stain;
       color.rgb=mix(color.rgb,horizon,sheen*.637);
       color.rgb+=(.17*pow(sun,6.)+1.57*pow(sun,245.))*vec3(1.,.834,.589);
    }
    #endif
  }`,
}

const halfX = 1655,
  halfZ = 1555
const pixels = 3072
// Colours that are laid on as paint. Everything else is the ground itself.
const paints = [
  '#9a7547',
  '#be875a',
  '#b19b82',
  '#dfc7a1',
  '#c2975e',
  '#bdac91',
  '#ba805e',
  '#f9e1b5',
  '#c69058',
  '#7cacaf',
  '#c3854f',
  '#d1c5a6',
  '#a69d8a',
  '#cabcab',
  '#d6ac72',
  '#99836e',
  '#d7c8aa',
  '#efce9e',
  '#b4a78d',
  '#967448',
  '#bfa074',
  '#bab2a1',
  '#e2dfce',
  '#b69873',
  '#d4cdb6',
  '#c3beac',
  '#dbd6c8',
  '#beb49b',
  '#d4cbb5',
  '#d7bc79',
  '#c5bfae',
  '#a78254',
  '#928677',
  '#d7d0af',
]
function* pavement() {
  const rng = random(713239)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pixels
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [-halfX, -halfZ, 2 * halfX, 2 * halfZ],
    paints,
  )
  const c = marking.ctx
  c.fillStyle = '#9a8975'
  c.fillRect(0, 0, pixels, pixels)
  c.translate(pixels / 2, pixels / 2)
  c.scale(pixels / (2 * halfX), pixels / (2 * halfZ))
  marking.zone([-halfX, -halfZ, 2 * halfX, 2 * halfZ])
  function round(
    x: number,
    z: number,
    w: number,
    d: number,
    r: number,
    color: string,
    stroke?: number,
  ) {
    c.beginPath()
    c.roundRect(x - w, z - d, 2 * w, 2 * d, r)
    if (stroke) {
      c.strokeStyle = color
      c.lineWidth = stroke
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function line(x: number, z: number, u: number, v: number, w: number, color: string) {
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(u, v)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  function letter(word: string, x: number, z: number, size: number, tint = '#d4cbb5') {
    c.fillStyle = tint
    transfer(c, word, x, z, word.length * .607 * size, size * .8, 'centre')
  }
  // Set large works into the yard by their actual loading and heat
  // clearances. The drive-through solar fields are unsealed gravel.
  // Separate foundations should never read as a grid of parking stalls.
  for (const [name, rows] of Object.entries(plates)) {
    if (name === 'heliostat' || name === 'flume' || name === 'conveyor') continue
    yield
    const hot = name === 'receiver' || name === 'lift'
    const freight = name === 'sheds' || name === 'dispatch'
    const plant = name === 'reactor' || name === 'kiln' || name === 'ore'
    for (const [x, z, w, d] of rows) {
      if (!hot && !freight && !plant) continue
      const reach = hot ? 22 : freight ? 13 : 9
      const pad = hot ? '#726458' : freight ? '#796f65' : '#907c6a'
      round(x, z, w + reach, d + reach, reach + 7, pad)
      round(x, z, w + 2, d + 2, 10, '#2b211c56')
      if (!hot) continue
      round(x, z, w + 16, d + 16, 18, '#be875a', 1.32)
      for (const side of [-1, 1])
        for (let j = -d + 10; j < d; j += 13)
          line(x + side * (w + 8), z + j, x + side * (w + 15), z + j - 4, 2.11, '#be875a7a')
    }
  }
  // Keep the spine clear. Individual berths acquire their own burn marks
  // and wayfinding. Lengths below are in site metres, including the gaps.
  for (const [i, [x, z, n, m, dx, dz]] of workfaces.entries()) {
    yield
    const u = x + (n - 1) * dx * 0.5,
      v = z + (m - 1) * dz * 0.5
    round(u, v, n * dx * 0.5, m * dz * 0.5, 4, i % 2 ? '#413f3f' : '#524945')
    round(u, v, n * dx * 0.5, m * dz * 0.5, 4, '#b19b8277', 1.61)
    for (let r = 0; r < m; r++)
      for (let j = 0; j < n; j++) {
        const a = x + dx * j,
          b = z + dz * r
        if ((r % 5 === 3 && m > 6) || (j % 6 === 4 && n > 9)) {
          if (j % 6 === 4 && n > 9) line(a, b - 4, a, b + 6, 1, '#dfc7a168')
          else line(a - 5, b, a + 4, b, 1, '#dfc7a168')
          continue
        }
        for (const s of [-1, 1]) {
          line(
            a + s * dx * 0.41,
            b - 7,
            a + s * dx * 0.41,
            b + 7,
            0.89,
            r % 2 ? '#c2975ebc' : '#bdac917a',
          )
          line(a + s * dx * 0.41, b + 7, a + s * dx * 0.22, b + 7, 0.96, '#ba805ec2')
        }
        if (rng() > 0.4) round(a - 1, b, dx * 0.361, 7, 3, '#110e0d28')
      }
    letter('0' + (i + 1), x, z - 2, 6.5, '#f9e1b590')
  }
  for (const {
    gate: [x, z, u, v],
    field,
  } of exchanges) {
    c.save()
    c.translate(x, z)
    c.rotate(-Math.atan2(u, v))
    const accent = ['#c69058', '#7cacaf', '#c3854f', '#d1c5a6'][field]
    round(0, -28, 73, 68, 16, '#323134')
    round(0, -28, 73, 68, 16, '#a69d8a', 1)
    round(0, 15, 16.6, 51, 3, '#3c3d40')
    round(0, -13, 13.5, 17, 2, '#27292a')
    for (const side of [-1, 1]) {
      line(side * 0.78, -33, side * 0.78, 57, 0.8, accent)
      line(side * 13.6, -26, side * 13.6, 57, 1.31, '#cabcab')
      for (let n = 0; n < 11; n++) {
        const y = 27 - 5.07 * n
        line(side * 14, y, side * 17.5, y - 2.7, 1.28, '#d6ac72')
      }
      for (let n = 0; n < 6; n++) {
        const y = -5 - 4 * n
        line(side * 1.7, y, side * 13, y, 0.62, '#99836e')
      }
      for (const track of [-1, 1]) {
        const a = 5.7 * side + 1.38 * track
        line(a, 63, a, -25, 1.65, '#1413125b')
        line(a + track * 0.15, 15, a + track * 0.12, -5, 0.91, '#1717175f')
        const tip = 16 - side * 6
        line(side * 6.4, tip, side * 6.4 + track * 3.3, tip + side * 4.5, 1.27, '#d7c8aa')
      }
      line(side * 1.46, 0.5, side * 13, 0.5, 1.6, '#efce9e')
      letter('G' + (field + 1), side * 30, 21, 12, accent)
      for (let n = 0; n < 3; n++)
        line(side * 21, 23 + 3 * n, side * (37 - 3 * n), 23 + 3 * n, 1, '#b4a78d')
    }
    c.restore()
  }
  yield
  for (const [index, [ring]] of circuits.entries()) {
    const { x, z, width: w, depth: d, radius: r } = ring
    round(x, z, w, d, r, '#25272b', 10)
    round(x, z, w, d, r, '#434448', 8.92)
    for (const s of [-1, 1]) round(x, z, w + s * 4.15, d + s * 4.15, r + s * 4.15, '#967448', 0.82)
    c.setLineDash([9, 31])
    round(x, z, w, d, r, index === 3 ? '#bfa074' : '#bab2a1', 0.55)
    c.setLineDash([])
  }
  yield
  round(0, 0, 46.8, 1350, 22, '#4b4947')
  for (const s of [-1, 1]) {
    line(43 * s, -1340, 43 * s, 1340, 1.94, '#e2dfce')
    line(38 * s, -1340, 38 * s, 1340, 0.93, '#b69873')
    for (let i = 0; i < 32; i++) {
      const z = s * (59 + i * 40.1)
      // The aim point and the threshold bars have separate clear
      // fields. Stop the centre sequence before either die.
      if (Math.abs(z) + 16 < 1170) line(0, z, 0, z + 16 * s, 1.76, '#d4cdb6')
      line(34 * s, z, 39 * s, z, 1.47, '#c3beac')
      if (i % 4 === 2) line(-32, z, -16, z, 4.51, '#d4cdb6')
    }
    // Preserve the ten threshold keys, paired about the landing axis.
    for (const hand of [-1, 1]) for (let j = 0; j < 5; j++) {
      const x = hand * (5.82 + j * 6.47)
      line(x, 1285 * s, x, 1326 * s, 2.81, '#dbd6c8')
    }
    for (let j = 0; j < 10; j++) line(s * 82, j * 22 - 121, s * 98, j * 22 - 110, 2.33, '#beb49b')
  }
  for (let i = 0; i < 96; i++) {
    const x = 43 * (rng() - 0.5),
      z = rng() * 2350 - 1175
    line(x, z, x + rng() - 0.5, z + 74 * rng(), 1.2, '#251d1640')
  }
  // Inbound from the negative-Z end, the 17 crew look south.
  // Keep the old horizontal fit, stretch along the approach alone.
  thresholdPrint(c, '17', 0, -1214, 1, 49 * 1.214, 64, '#d4cbb5', 49 * .8)
  thresholdPrint(c, '35', 0, 1214, -1, 49 * 1.214, 64, '#d4cbb5', 49 * .8)
  function circle(r: number, w: number, color: string) {
    c.strokeStyle = color
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.lineWidth = w
    c.stroke()
  }
  circle(35, 14, '#302e2d')
  circle(36, 6, '#845d39')
  circle(38.8, 1.55, '#d7bc79')
  circle(32.6, 1.45, '#c5bfae')
  circle(23, 0.9, '#a78254')
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24)
    line(32, 0, i % 3 ? 35 : 40, 0, i % 3 ? 0.93 : 1.61, i % 3 ? '#928677' : '#d7d0af')
  }
  // The centre pad is read vertically through the cockpit floor.
  // Fill the clear inner ring for the coarser foundry atlas.
  c.fillStyle = '#d4cbb5'
  transfer(c, '17', 0, 0, 28.7, 18.8, 'middle')
  yield
  receiverShadows(c)
  yield
  return { marking, bitmap: new Uint8Array(c.getImageData(0, 0, pixels, pixels).data.buffer) }
}
export const copperSheet: SurfacePrint = function* (scene, root, flux) {
  const { marking, bitmap } = yield* pavement()
  yield
  const diffuse = RawTexture.CreateRGBATexture(bitmap, pixels, pixels, scene, true, false)
  diffuse.name = 'Copper • blast paint and lane markings'
  diffuse.wrapU = diffuse.wrapV = Texture.CLAMP_ADDRESSMODE
  diffuse.anisotropicFilteringLevel = 12
  const stone = new StandardMaterial('Copper • pressure tiles', scene)
  new Shoulder(stone)
  new PortFinish(stone, 'deck', flux)
  stone.diffuseTexture = diffuse
  new InkPaint(stone, scene, marking, 0.3, 'runway')
  stone.specularPower = 49
  stone.specularColor = new Color3(0.112, 0.093, 0.072)
  stone.zOffset = -1.26
  stone.zOffsetUnits = -2
  const mesh = new Mesh('Copper • pressure apron', scene)
  const { p, n, idx, uv, weather } = pressing('badlands', apronLevel)
  const faces = apronGrid(p, idx, [n,3], [uv,2], [weather,3])
  mesh.setVerticesData('position', new Float32Array(p))
  mesh.setVerticesData('normal', new Float32Array(n))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('vergeProfile', new Float32Array(weather), false, 3)
  mesh.setIndices(faces)
  mesh.material = stone
  mesh.isPickable = false
  mesh.parent = root
  return () => {
    stone.dispose()
    diffuse.dispose()
  }
}
