import { house } from '../companies/houses'
import { cut, type Dot } from '../companies/vector'
import { castLine } from '../letterpress/cast'
import type { Outline, Typeface } from '../letterpress/measure'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Z } from '../../vessel/geometry'
import { type Bench, blackOxide, bronze, nickel, sides } from './rigBench'
import { kraft } from './cutKraft'
import { rev } from './cutRev'
import { sonar } from './cutSonar'
import { sun } from './cutSun'

const ivory=metal.ceramic(0xeadcc0),oil=metal.satin(0x312f2b)
const cadmium=metal.enamel(0xeca32a),coal=metal.enamel(0x1b1b19)
const vellum=metal.optic(0xe5d2aa), track=metal.optic(0xf1a124)
const surf=metal.enamel(0x08656a),reed=metal.enamel(0x0b353c),phosphor=metal.optic(0x7acaba)
const chalk=metal.ceramic(0xcfdcd8),wax=metal.optic(0xe5dbaa),terra=metal.ceramic(0xb8491e)
const ember=metal.enamel(0xdd631b),sand=metal.ceramic(0xccc3a0)
const shims=metal.satin(0x81765b)

export const articles = [
  {case: coal, shell: cadmium, wall: metal.satin(0x27251f), bulb: track},
  {case: reed, shell: surf, wall: metal.satin(0x0d373d), bulb: phosphor},
  {case: oil, shell: ember, wall: metal.satin(0x513b2b), bulb: wax},
] as const

// These are screen prints supplied with the exhibits. Preserve case, bearings,
// kerning, italic overhang and descenders. Fit the ink instead of the advances.
function print(q: Bench, die: Typeface[0], copy: string, x: number, y: number, z: number,
               width: number, height: number, ink: Coating, spacing=30, raise=.004) {
  const sorts:{x:number;form:Outline}[]=[]
  let last='', pen=0, left=Infinity, right=-Infinity, base=Infinity, top=-Infinity
  for(const ch of copy){
    const form=die.forms[ch]
    if(last) pen+=(die.pairs[last+ch]??0)+spacing
    const [advance,xy]=form
    for(let j=0;j<xy.length;j+=2){
      left=Math.min(left,pen+xy[j])
      right=Math.max(right,pen+xy[j])
      base=Math.min(base,xy[j+1])
      top=Math.max(top,xy[j+1])
    }
    if(xy.length) sorts.push({x:pen,form})
    pen+=advance;last=ch
  }
  const scale=Math.min(width/(right-left),height/(top-base))
  for(const s of sorts) s.x-=(right+left)/2
  castLine(q.t,{sorts,scale,width:(right-left)*scale,baseline:-(top+base)*scale/2},ink,Z,
    (u,v,d)=>q.at(x+u,y+v,z+raise+d),raise+.001,oil)
}

// House emblems come from the actual suppliers' printing plates, including the
// open joints in the K and the narrow slots through the optical collimator.
function seal(q:Bench,id:number,x:number,y:number,z:number,w:number,first:Coating,second:Coating){
  for(const [i,path]of house(id).plates.entries()){
    const m=i?second:first
    const pos=([u,v]:Dot,d:number):V=>q.at(x+(u-50)*w*.01,y+(50-v)*w*.01,z+d)
    const {tiles,sides:edge}=cut(path,q.near?6:3)
    for(const loop of tiles) q.t.face(loop.map(p=>pos(p,.006)),m,Z,loop.map(()=>Z))
    for(const [a,b,s]of edge){
      const normal:V=[s*(b[1]-a[1]),s*(b[0]-a[0]),0]
      const f=Math.hypot(...normal)
      q.t.face([pos(a,-.002),pos(b,-.002),pos(b,.006),pos(a,.006)],oil,[normal[0]/f,normal[1]/f,0])
    }
  }
}

// The engine exchange leases its tools as well as the space. Its enamel
// tongue wraps over the drawer lip. The black field behind the engine is an
// actual service placard: model, turnaround and a stepped timing diagram.
function exchange(q:Bench,r:number) {
  const {block,stud,near}=q
  const left=-r+.205
  block(cadmium,left+.583,.927,1.122,1.166,.278,.058,.012)
  block(blackOxide,left+.144,.927,1.155,.254,.246,.019,.006)
  seal(q,1,left+.144,.927,1.1645,.203,cadmium,ivory)
  print(q,kraft,'KERN',left+.705,.927,1.151,.729,.171,coal,41)
  const w=r-.338
  block(oil,0,2.745,.354,2*w,.459,.056,.012)
  block(coal,-w*.41,2.747,.378,w*1.123,.397,.024,.005)
  print(q,rev,'M90',-w*.425,2.747,.39,w*1.018,.323,vellum,6,.007)
  block(cadmium,w*.625,2.746,.381,w*.666,.394,.019,.003)
  print(q,kraft,'48 H',w*.613,2.75,.3905,w*.566,.168,coal,18)
  if(!near)return
  for(let i=0;i<12;i++){
    const x=w*(.186+.008*(i%3)+.006*i)
    block(i<6?cadmium:shims,x,2.614+i*.024,.383,.034,.011,.012)
  }
  block(track,0,2.512,.362,w*1.91,.017,.026,.002)
  for(const s of sides) {
    stud(left+.705+s*.41,.926,1.156,.014,oil)
    block(shims,s*(w-.027),2.532,.388,.034,.058,.031,.004)
  }
}

// Pelagos' two-pass brine package. A long pressure scale in pearl lacquer
// continues from the gauge into the engraved collimator on its end plate.
function sounding(q:Bench,r:number) {
  const {block,near,stud}=q
  const left=-r+.216
  block(reed,left+.681,.934,1.118,1.362,.344,.063,.027)
  block(surf,left+.181,.937,1.15,.341,.288,.018,.018)
  seal(q,3,left+.175,.937,1.159,.238,chalk,phosphor)
  print(q,sonar,'Pelagos',left+.811,.93,1.1495,.758,.204,phosphor,2)
  const u=r-.477
  block(reed,0,3.129,.371,u*2,.308,.083,.024)
  print(q,sonar,'CL4',-u+.292,3.124,.4125,.474,.173,chalk,60)
  block(phosphor,.28,3.102,.415,2*u-.724,.012,.009)
  if(!near)return
  for(let j=0;j<=32;j++){
    const a=-u+.664+(2*u-.752)*j/32
    const h=j%8===0?.106:j%4===0?.072:.036
    block(j===24?ember:j%4?nickel:phosphor,a,3.118+h/2,.414,j%4?.005:.009,h,.014)
  }
  for(const s of sides)stud(left+1.294,.937+s*.112,1.15,.012)
}

// Solstice returns the intake on a rack of ceramic sunscreens. The orange
// anodised nameplate is retained by a rolled bronze hem and two locking dogs.
function collector(q:Bench,r:number){
  const {block,stud,near}=q
  const left=-r+.195
  block(sand,left+.709,.932,1.116,1.418,.313,.061,.009)
  block(terra,left+.149,.94,1.149,.287,.279,.021,.01)
  seal(q,6,left+.148,.94,1.1595,.224,wax,ivory)
  print(q,sun,'SOLSTICE',left+.852,.934,1.1465,.955,.129,oil,117)
  block(bronze,left+.854,.782,1.148,1.13,.028,.033,.004)
  const end=r-.337
  block(oil,0,3.128,.375,end*2,.305,.089,.008)
  block(ember,end-.341,3.128,.421,.629,.269,.021,.005)
  print(q,sun,'AF8',end-.34,3.13,.4315,.482,.172,oil,42)
  const count=near?23:9
  const run=end*2-.812
  for(let j=0;j<count;j++) {
    const x=-end+.061+run*j/(count-1),h=.184-.078*Math.sin(j/(count-1)*Math.PI)
    block(j===0?wax:j%3?shims:bronze,x,3.123,.423,.014,h,.032,.003)
  }
  if(near)for(const s of sides)stud(left+.853+s*.507,.942,1.153,.016)
}

export function campaign(q:Bench,rig:number,half:number){
  if(rig===0)exchange(q,half)
  else if(rig===1)sounding(q,half)
  else collector(q,half)
}
