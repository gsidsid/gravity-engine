import { freightBounds } from '../../citykit/harbours/freight/contacts.ts'
import type { Deck } from '../../citykit/harbours/freight/plan'
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import type { Program, Rise } from '../../citykit/spine/plan'
import type { Station, Use } from './decks'

// Passenger seats and freight banks sit inside the already reserved
// terminal plan. Values are metres from the touchdown plane, with +z
// facing the approach. Leave the runway wall and the launch flues open.
export type Transfer =
  | { use:'bank', face:Program, section:Rise[], well?:'shaft' }
  | { use:'concourse', face:Use, section:Station[], well?:Deck }
  | { use:'fork', lower:V, crown:V, width:number }
  | { use:'sign', name:string, place:V, span:number }

// The load centres match the permanent feet in foundations.json. A
// single pair of half-spans carries each shaft all the way to the plate.
// A station across the piers has one common sill, lintel and centreline.
const bank=(face:Program,x:number,z:number,u:number,v:number,base:number,top:number,well?:'shaft'):Transfer=>({
  use:'bank',face,well,section:[[base,x,z,u,v],[top,x,z,u,v]],
})
const line=(face:Use,left:number,right:number,base:number,back:number,front:number,height:number,well?:Deck):Transfer=>({
  use:'concourse',face,well,section:[[left,base,back,front,height],[right,base,back,front,height]],
})
// A knee carries a real vertical load between a pier and a level chord.
// The two fabrication planes give exactly 45 degrees in elevation.
const fork=(x:number,z:number,top:number,run:number,width:number,across=false):Transfer=>({
  use:'fork',lower:[x,top-Math.abs(run),z],
  crown:[x+(across?0:run),top,z+(across?run:0)],width,
})
const sign=(name:string,place:V,span:number):Transfer=>({use:'sign',name,place,span})

// The sheltered passenger walk and the machinery floor frame opposite
// sides of the central baggage shaft. A pair of knees carries the apron.
const range = [
  bank('shaft',-273,51,54,67,-558,-110),
  bank('core',249,51,73,81,-455,-102),
  bank('armour',-35,173,64,67,-488,-118),
  bank('duct',460,29,59,68,-455,-139),
  line('public',-231,188,-314,-6,94,53),
  line('platform',140,481,-227,-109,13,41),
  line('operations',-251,226,-349,111,243,57),
  fork(45,454,-126,-121,18),
  fork(87,454,-126,114,17),
  fork(-93,173,-341,-83,14),
  fork(181,57,-308,-91,14),
  fork(514,29,-141,145,18),
  sign('RANGE',[3,-321,255],126),
]

// Copper keeps the freight hall under the west wing. A separate low
// carrier gallery leaves a clear vertical gap under the process plant.
const copper = [
  bank('core',-200,-109,74,79,-649,-111),
  bank('armour',-310,155,45,63,-576,-117),
  bank('shaft',265,-8,65,87,-619,-111),
  bank('armour',-191,463,81,64,-612,-121),
  bank('duct',268,424,42,62,-439,-115),
  bank('shaft',-771,34,81,88,-550,-127,'shaft'),
  bank('armour',882,135,67,68,-552,-124),
  bank('duct',618,-21,58,66,-409,-123),
  line('hangar',-903,-177,-272,-147,-12,66,'upper'),
  line('platform',-788,-172,-383,-45,64,49,'lower'),
  line('operations',-148,235,-352,-73,54,68),
  line('public',-306,304,-238,128,236,64),
  line('platform',-181,261,-336,382,504,63),
  line('operations',225,884,-209,-22,104,45),
  fork(-650,-99,-264,130,18),
  fork(-693,23,-378,103,15),
  fork(297,147,-231,-152,15),
  fork(-115,437,-331,136,18),
  fork(230,407,-327,-82,13),
  fork(565,-18,-202,-132,16),
  fork(821,99,-205,-107,17),
  sign('COPPER',[0,-304,516],212),
]

// The sealed long walk has intermediate bearings at the workshop piers.
// A low public link and two independent de-icer levels face the apron.
const frost = [
  bank('armour',-186,-154,70,59,-618,-107),
  bank('core',159,150,84,92,-662,-119),
  bank('shaft',-207,330,74,78,-546,-108),
  bank('duct',162,455,66,72,-604,-119),
  bank('shaft',797,1,95,86,-612,-114),
  bank('armour',-850,75,87,66,-616,-114),
  line('hangar',-867,-166,-339,-143,39,64),
  line('platform',-615,807,-228,-104,88,63),
  line('public',-164,176,-454,-122,87,53),
  line('operations',-207,165,-349,319,480,66),
  line('platform',-201,159,-219,293,415,44),
  fork(289,47,-222,-154,18),
  fork(101,435,-342,-104,16),
  fork(-119,-108,-449,109,14),
  fork(701,-23,-221,-126,17),
  fork(-596,-6,-332,137,18),
  sign('FROST',[1,-316,492],185),
]

const transfers={alpine:range,badlands:copper,ice:frost}
export function undercity(theme:PortTheme) {
 return transfers[theme]
}

export type Envelope=[a:number,b:number,u:number,v:number,low:number,high:number]
export function transferBounds(part:Transfer):Envelope[]{
 if(part.use==='sign'){
  const {place:[x,y,z],span:w}=part
  return [[x,z-10,w*.555,14,y-21,y+20]]
 }
 const sections:Envelope[]=[]
 if(part.use==='fork'){
   const {lower:[x,y,z],crown:[a,b,c],width}=part
   const n=Math.ceil(Math.hypot(a-x,b-y,c-z)/61), w=width*1.41
   for(let i=0;i<n;i++){
     const u=(i+.5)/n
     sections.push([x+(a-x)*u,z+(c-z)*u,Math.abs(a-x)/n*.5+w,Math.abs(c-z)/n*.5+w,y+(b-y)*i/n-w,y+(b-y)*(i+1)/n+w])
   }
   return sections
 }
 for(let i=1;i<part.section.length;i++){
   const prev=part.section[i-1],next=part.section[i]
   if(part.use==='bank'){
    const [a,x,z,u,v]=prev,[b,r,s,p,q]=next
    const l=Math.min(x-u,r-p),h=Math.max(x+u,r+p),back=Math.min(z-v,s-q),front=Math.max(z+v,s+q)
    sections.push([(l+h)/2,(back+front)/2,(h-l)/2+1,(front-back)/2+1,a-1,b+1])
   }else{
     const [x,a,z,u,h]=prev,[r,b,p,q,g]=next
     const back=Math.min(z,p),front=Math.max(u,q)
     sections.push([(x+r)/2,(front+back)/2,(r-x)/2+2,(front-back)/2+2,Math.min(a,b)-2,Math.max(a+h,b+g)+2])
   }
 }
 return part.well ? freightBounds(part.well,sections) : sections
}
