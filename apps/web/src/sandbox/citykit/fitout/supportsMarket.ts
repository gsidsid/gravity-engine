import type { PortTheme } from '../../berths/reserve'
import type { Yard } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { inscription } from '../letterpress/cast.ts'
import { setLine } from '../letterpress/measure.ts'
import { merchant,publicOffice } from '../merchants/shops'
import { signature, impression, type Treatment } from '../merchants/lettering'
import { finishes } from '../merchants/paint'
import { warm } from '../transfers/lockwork.ts'
import { marketRail } from './supportsMarketMount.ts'
import { brass, felt, gun, hands, iron, nickel, porcelain, seal, steel } from './supportsKit.ts'

export type Use='deli'|'post'|'supply'|'nursery'|'mill'|'radio'
function use(word:string):Use{
  if(/PARCELS|POST|OWLET|OWLS/.test(word))return 'post'
  if(/FLORA|VINE|CLOVER|SPROUT|FIG AND FIR|ROOT/.test(word))return 'nursery'
  if(/KNOT|HEARTH|FINCH|SWIFT/.test(word))return 'mill'
  if(/COVE|LOUPE|RELAY|FERRY/.test(word))return 'radio'
  if(/KEEL|ROOFTOP|STUDIO|OPAL/.test(word))return 'supply'
  return 'deli'
}

// The counter and its adjoining return remain on the original drawing.
// Fabricate the nameplate to fit its actual cap run in the local type.
export function marketBay(theme:PortTheme,s:number,u:number,word:string){
  const role=use(word)
  const start=4.589,end=u-2.963
  const w=Math.min((end-start)*.526,role==='post'?7.337:role==='deli'?9.83:8.362)
  const x=s*(start+w*.5)
  // Vertical placement, minimum stock length, bias in the sign rail,
  // overall height and stand-off from the projection of the warm hood.
  const [lift,portion,bias,h,stand]=cuts[role]
  const y=(theme==='ice'?4.057:theme==='badlands'?3.938:3.979)+lift
  const z=(theme==='ice'?2.414:theme==='badlands'?2.531:2.36)+stand
  const cap=h-.317
  const civic=publicOffice(word)
  const maker=merchant(theme,word,role)
  const cut:Treatment=word==='PARCELS'||word==='FLORA'||word==='ROOT'?'seal':
    maker.device==='cross'||maker.device==='grain'||role==='supply'?'signature':'name'
  const span=(civic?setLine(theme,word,w-1.569,cap,true):impression(maker,w-1.569,cap,cut)).width
  const length=Math.min(w-.741,Math.max(span+.949,w*portion))
  const q=x+s*bias*(w-.637-length)*.5
  return {role,start,end,x,w,q,y,z,h,s,word,length,cap,maker,cut,civic}
}
const cuts:Record<Use,[number,number,number,number,number]>={
  post:[-.008,.799,.416,.953,.076],
  deli:[-.067,.483,-.612,.847,-.028],
  nursery:[.043,.536,.526,.871,.08],
  mill:[-.023,.458,-.236,.946,.035],
  supply:[-.031,.684,.808,1.019,.112],
  radio:[.065,.627,-.767,.926,.022],
}
export type Bay=ReturnType<typeof marketBay>
const cherry=metal.enamel(0x662f26),brick=metal.enamel(0x884738)
const sage=metal.enamel(0x335750),leaf=metal.enamel(0x1f3835)
const navy=metal.enamel(0x1e374c),slate=metal.carbon(0x2c2d30)
const paint={post:navy,deli:cherry,nursery:leaf,mill:sage,supply:slate,radio:gun}

export function marketCase(d:Yard,b:Bay){
  const {q,y,z,h,length:w,role,word,cap}=b
  const {box}=d
  marketRail(d,b)
  const {maker,cut,civic}=b
  const tint=finishes(maker)
  const color=civic?paint[role]:tint.field
  const frame=role==='deli'||role==='post'?porcelain:role==='mill'?brass:role==='supply'?brick:d.lip
  // A dark glassless bed, pressed outside trim and fully seated type.
  const folded=role==='mill'||role==='nursery'||role==='deli'
  box(folded?tint.wall:frame,q,y,z-.243,w,folded?h-.156:h,.347)
  box(color,q,y,z-.067,w-(folded?.191:.124),h-(folded?.041:.117),.134)
  if(civic)inscription(d.g,word,[q,y,z+.028],w-.842,cap,warm,true,true)
  else signature(d.g,maker,[q,y,z+.028],w-.842,cap,.034,d.fine?2:1,cut)
  if(role==='post')postal(d,b)
  else if(role==='deli')counter(d,b)
  else if(role==='nursery')garden(d,b)
  else if(role==='mill')loom(d,b)
  else if(role==='supply')exchange(d,b)
  else radio(d,b)
}

// Service counters follow the shutter below. The code drums have
// individual catches and a captive pull on the opening side.
function postal(d:Yard,b:Bay){
  const {q,s,y,z,h,length:w}=b
  const {box,fine}=d
  const end=q-s*(w*.5-.174)
  box(steel,end,y,z-.188,.338,h+.111,.384)
  box(navy,q,y+h*.5+.046,z-.252,w+.113,.156,.392)
  if(!fine)return
  box(seal,end,y+.011,z+.002,.223,h-.058,.052)
  for(let i=0;i<4;i++)
    box(i===2?warm:nickel,end,y-.284+i*.193,z+.031,.14,.074,.049)
  const x=q+s*(w*.5-.131)
  box(steel,x,y,z-.081,.134,.556,.218)
  box(brass,x,y,z+.024,.071,.392,.079)
}

// Paired enamel leaves folded over the top of the servery. The lower
// brass rail is inset to keep the actual text clear on a close approach.
function counter(d:Yard,b:Bay){
  const {q,y,z,length:w,h}=b
  const {box,fine}=d
  const top=y+h*.5
  box(cherry,q,top-.016,z-.157,w+.412,.126,.349)
  box(d.alum,q,top+.067,z-.237,w+.203,.092,.286)
  if(!fine)return
  box(brass,q,y-h*.5+.038,z-.049,w-.251,.048,.113)
  for(const a of hands){
    const u=q+a*(w*.5-.134)
    box(porcelain,u,y,z-.085,.127,h-.042,.18)
    box(cherry,u,top+.095,z-.231,.079,.342,.167)
    d.t.pipe(brass,[u,y-.004,z-.008],[u,y-.004,z+.041],.052,8)
  }
}

// Water from the propagation beds returns through a copper standpipe.
// The sign is carried by straps inboard of the deep removable end cups.
function garden(d:Yard,b:Bay){
  const {q,y,z,length:w,h,s}=b
  const {box,t,fine}=d
  const bottom=y-h*.5
  box(sage,q,bottom,z-.183,w+.287,.161,.377)
  for(const k of hands){
    const a=q+k*(w*.5-.176)
    box(brass,a,y+.133,z-.076,.089,h+.316,.122)
    if(!fine)continue
    box(d.lip,a,bottom-.012,z-.131,.232,.227,.301)
    t.pipe(nickel,[a,y+.266,z-.04],[a,y+.266,z+.026],.051,7)
  }
  if(fine){
    const a=q+s*(w*.5+.027)
    t.pipe(brass,[a,bottom-.035,z-.22],[a,4.738,z-.22],.069,9)
    box(iron,a,4.595,z-.274,.177,.169,.219)
  }
}

// A turned roller and separate thrust collars carry a short cloth
// maker's board. The open space above the board reveals the axle.
function loom(d:Yard,b:Bay){
  const {q,y,z,length:w,h}=b
  const {t,box,fine}=d
  const rod=y+h*.5+.126
  t.pipe(d.lip,[q-w*.5-.151,rod,z-.183],[q+w*.5+.151,rod,z-.183],.084,fine?10:7)
  for(const k of hands){
    const a=q+k*(w*.5-.126)
    box(brass,a,y+.168,z-.121,.114,h+.172,.229)
    if(!fine)continue
    t.pipe(nickel,[a+k*.077,rod,z-.183],[a+k*.185,rod,z-.183],.137,9)
    box(gun,a,y-h*.5+.052,z-.121,.223,.137,.271)
  }
}

// Liftable front guard between two bolted side plates. The outboard
// cleat is wide enough to remove the short sign without moving the rail.
function exchange(d:Yard,b:Bay){
  const {q,y,z,length:w,h}=b
  const {box,t,fine}=d
  for(const k of hands){
    const a=q+k*(w*.5-.163)
    box(iron,a,y,z-.209,.351,h+.137,.446)
    if(!fine)continue
    box(steel,a,y,z+.014,.239,h-.082,.063)
    for(const j of hands)
      t.pipe(brass,[a,y+j*.327,z+.028],[a,y+j*.327,z+.086],.059,6)
  }
  if(fine){
    box(brick,q,y-h*.5-.015,z-.117,w-.277,.079,.178)
    box(nickel,q,y+h*.5+.044,z-.073,w-.387,.122,.139)
  }
}

// One end carries an independently cooled receiver head. The short
// row of fins leaves the cap clear even at an oblique viewing angle.
function radio(d:Yard,b:Bay){
  const {q,y,z,length:w,h,s}=b
  const {box,fine}=d
  const end=q+s*(w*.5-.078)
  box(navy,end,y+.041,z-.213,.505,h+.228,.477)
  box(steel,q,y-h*.5+.017,z-.139,w+.123,.099,.302)
  if(!fine)return
  box(felt,end,y+.058,z+.021,.316,h-.016,.049)
  for(let i=0;i<5;i++)
    box(i===3?d.light:nickel,end,y-.212+i*.133,z+.049,.272,.057,.044)
  box(satin,q-s*(w*.5-.147),y,z-.048,.129,h+.059,.119)
}
const satin=metal.satin(0x858c8b)
