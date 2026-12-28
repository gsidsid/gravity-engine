import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { yard, type Yard, zinc, ink, front } from '../../urban/admiralty/works'
import { type V, type Coating } from '../../vessel/geometry'
import { inscription } from '../../urban/estates/front'
import { amber as sodium, opal as ivory, lightbox } from '../roadlights/lightbox'
import { pad, slab, cast, weld } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { arrow } from '../transfers/approachMarks'
import { a1 } from '../interline/motorpostMarks'
import type { Reading } from './advance'
import type { Hand } from '../mobility/interlock'

const ends=[-1,1] as const
const sea=metal.enamel(0x153d38),ocean=metal.enamel(0x1c354a)
const reflector=metal.amber(0xc5822a),oxide=metal.enamel(0x85482d)

// Cold-formed luminous tape with a solid metal return. Each section
// spans from the outside corner to the inside mitre. All the strokes,
// including the counter of 0, survive the low-detail pass.
type Station=[number,number,number,number]
function tape(d:Yard,x:number,y:number,z:number,scale:number,sections:Station[],m:Coating){
  const point=(u:number,v:number,w:number):V=>[x+scale*u,y+scale*v,z+w]
  const side=(p:V,q:V)=>{
    const [u,v]=p,[a,b]=q
    d.t.face([p,q,[a,b,z-.014],[u,v,z-.014]],weld,[b-v,u-a,0])
  }
  const lip=.04+scale*.021
  const pair=([u,v,a,b]:Station)=>[point(u,v,lip),point(a,b,lip)]
  const loop=sections[0].every((v,i)=>v===sections[sections.length-1][i])
  let [p,q]=pair(sections[0])
  if(!loop)side(q,p)
  for(let i=1;i<sections.length;i++){
    const [a,b]=pair(sections[i])
    d.t.face([p,a,b,q],m,front)
    side(p,a)
    side(b,q)
    p=a
    q=b
  }
  if(!loop)side(p,q)
}

const zero:Station[]=[
  [-.376,-.32,-.208,-.25],[-.196,-.5,-.126,-.332],
  [.196,-.5,.126,-.332],[.376,-.32,.208,-.25],
  [.376,.32,.208,.25],[.196,.5,.126,.332],
  [-.196,.5,-.126,.332],[-.376,.32,-.208,.25],
  [-.376,-.32,-.208,-.25]
]
const five:Station[]=[
  [-.34,-.5,-.34,-.332],[.196,-.5,.126,-.332],
  [.376,-.32,.208,-.25],[.376,-.061,.208,-.131],
  [.196,.119,.126,-.049],[-.195,.119,-.363,-.049],
  [-.195,.332,-.363,.5],[.321,.332,.321,.5]
]
const seven:Station[]=[[-.368,.33,-.368,.5],[.122,.33,.358,.5],
  [-.291,-.5,-.093,-.5]]

function chevron(d:Yard,x:number,y:number,z:number,scale:number,turn:Hand) {
  const shape:Station[]=[
    [-.34,-.5,-.013,-.5],[.159,0,.486,0],[-.34,.5,-.013,.5]
  ]
  // The outline is reflected with the two returns interchanged.
  const bent=shape.map(([a,b,c,e]):Station=>turn>0?[c,e,a,b]:[-a,b,-c,e])
  tape(d,x,y,z,scale,bent,sodium)
}

// Read from the stem upward. The first elbow turns in the same
// direction as the marker posts immediately after this sign.
function reverseCurve(d:Yard,x:number,y:number,z:number,turn:Hand){
  const path:Station[]=[
    [-.224,-1.028,-.53,-1.028],[-.224,-.849,-.53,-.705],
    [.679,-.298,.367,-.141],[.679,.092,.367,-.071],
    [-.294,.562,-.608,.388],[-.294,.727,-.608,.727],
  ]
  tape(d,x,y,z,1,path.map(([a,b,c,e]):Station=>turn>0?[a,b,c,e]:[-c,e,-a,b]),sodium)
  // Solid arrowhead with a buried root and rolled edges. Keep the
  // cap separate from the stem so neither end produces a thin face.
  const u=x-.451*turn
  const ring:V[]=[[u-.505,y+.648,z+.106],[u+.505,y+.648,z+.106],[u,y+1.154,z+.106]]
  d.t.face(ring,sodium,front)
  for(let i=0;i<3;i++){
    const a=ring[i],b=ring[(i+1)%3]
    d.t.face([a,b,[b[0],b[1],z-.019],[a[0],a[1],z-.019]],weld,
      [b[1]-a[1],a[0]-b[0],0])
  }
}

function foot(d:Yard,small:boolean){
  const {box,t,mid,fine}=d
  const h=small?4.127:9.96
  pad(d,0,0,.664,small?.851:1.94,1.033,2.18,.103,cast,.061)
  pad(d,0,0,.531,small?.469:.911,1.815,h,.087,d.lip,.043)
  box(d.service,0,2.213,.324,.628,.491,.464,.051)
  if(!mid)return
  for(const a of ends){
    box(d.spine,a*.317,1.591,0,.087,.699,small?.616:1.657,.017)
    if(!small){
      box(ink,a*.264,4.373,0,.057,4.09,.423)
      box(d.feature,a*.281,5.746,.079,.054,.803,.153)
      if(fine){
        t.pipe(weld,[a*.284,2.164,-.063],[a*.284,6.532,-.063],.042,8)
        for(const j of ends)box(zinc,a*.293,4.47+j*1.426,-.071,.091,.134,.441,.019)
      }
    }
    if(fine)for(const j of ends)t.pipe(zinc,[a*.302,1.419,j*(small?.194:.641)],
      [a*.388,1.419,j*(small?.194:.641)],.054,6)
  }
}

function blade(d:Yard,turn:Hand){
  const {box,mid,fine}=d
  slab(d,[0,3.709,1.424,2.026,.196],.173,.529,d.ice?d.alum:reflector,.063)
  lightbox(d,[0,3.718,1.253,1.873,.132],.482,.633,ink,'blade')
  chevron(d,-turn*.074,3.724,.625,1.316,turn)
  box(d.dry?oxide:cast,0,4.666,.621,1.475,.151,d.ice?.951:.653,.03)
  if(!mid)return
  for(const side of ends){
    box(weld,side*.349,3.698,.184,.187,1.237,.206,.039)
    box(d.fire,side*.359,2.891,.637,.284,.056,.052)
    if(fine)for(const k of ends)d.t.pipe(zinc,[side*.503,3.817+k*.654,.587],[side*.503,3.817+k*.654,.664],.032,6)
  }
}

// The extrusion runs back to a continuous moment connection. Copper
// leaves both truss chords and the gussets exposed, Frost encloses the
// bus bar in a deep heated hood, Range hangs the tray on a twin girder.
function cantilever(d:Yard,k:number) {
  const {box,t,mid,fine}=d
  if(d.dry){
    for(const j of ends)box(oxide,3.094*k,8.331+j*1.349,-.494,6.513,.349,.582,.078)
    for(let i=0;i<4;i++){
      const y=i%2?9.675:6.987
      // The webs stop on opposite sides of each gusset. A shared
      // corner would duplicate both flat faces of the steel channel.
      const foot=y+(i%2?-.104:.104)
      t.beam(weld,[(i*1.554+.136)*k,foot,-.625],[((i+1)*1.554-.136)*k,16.662-foot,-.625],.241,.26)
      if(mid)box(zinc,i*1.554*k,y,-.787,.459,.511,.121,.046)
    }
  }else if(d.ice){
    slab(d,[3.12*k,8.512,6.671,3.68,[.382,.526,.224,.224]],-.817,.271,d.spine,.201)
    box(cast,3.132*k,10.211,.083,6.814,.357,1.975,.076)
    box(d.alum,3.093*k,10.401,.078,6.746,.149,1.897,.051)
    if(mid)for(let i=1;i<=5;i++){
      box(weld,(i-.143)*k*1.229,8.462,-.815,.328,3.176,.172,.041)
    }
  }else{
    for(const j of ends){
      box(weld,3.029*k,8.192+j*1.071,-.394,6.268,.302,.741,.041)
      if(mid)box(d.spine,3.044*k,8.202+j*1.069,-.765,6.181,.427,.107,.029)
    }
    t.beam(d.lip,[0,6.524,-.242],[2.927*k,9.451,-.242],.281,.263)
    if(mid)for(const a of [1.841,5.989])box(cast,k*a,8.161,-.439,.319,2.787,.472,.053)
  }
  if(!mid)return
  for(const j of ends){
    const y=8.32+j*1.247
    box(cast,0,y,-.255,.744,.567,1.181,.079)
    box(d.feature,0,y,-.841,.543,.207,.171)
    if(fine)for(const a of ends)t.pipe(zinc,[a*.254,y,-.802],[a*.254,y,-.941],.056,8)
  }
  if(fine){
    // The cable clamp lands on the return of the mounting plate.
    box(weld,.093*k,8.383,-.599,.236,.251,.573,.033)
    t.pipe(ink,[.03*k,8.399,-.937],[4.674*k,8.399,-.937],.046,8)
    for(const u of [.093,1.42,3.197,4.654])box(zinc,k*u,8.401,-.863,.109,.204,.318,.017)
  }
}

export function turnSign(g:Works,theme:PortTheme,lod:number,{text,arrow:turn,reverse}:Reading){
  const d=returnWall(yard(g,theme,lod),0,0,-1)
  const {box,mid,fine}=d
  foot(d,text==='marker')
  if(text==='marker')return blade(d,turn)
  const speed=text==='50'||text==='70',k=speed?turn:-turn
  cantilever(d,k)
  const x=3.129*k,z=.686
  slab(d,[x,8.349,6.716,3.387,[.357,.503,.226,.219]],-.198,.306,cast,.073)
  slab(d,[x,8.362,6.506,3.176,.227],.267,.482,speed?reflector:d.alum,.073)
  lightbox(d,[x,8.374,6.271,2.954,.168],.432,z,speed?ink:text==='PORT'?ocean:sea,
    speed?'advisory':text==='PORT'?'port':'way')
  if(speed){
    tape(d,x-1.413*turn-.794,8.35,z-.009,1.817,text==='50'?five:seven,ivory)
    tape(d,x-1.413*turn+.794,8.35,z-.009,1.817,zero,ivory)
    if(reverse)reverseCurve(d,x+turn*1.649,8.376,z-.011,turn)
    else for(const j of ends)chevron(d,x+turn*1.607+.546*j,8.4,z-.011,1.789,turn)
  }else{
    inscription(d.g,text,[x-turn*.995,8.324,z+.014],3.835,1.342,ivory,true,true,.112)
    arrow(d,x+turn*1.993,8.331,z-.007,1.643,turn>0?1:3,ivory)
    if(text==='PORT'){
      lightbox(d,[x,9.839,2.068,1.164,.169],.234,.814,d.service,'route')
      a1(d,x,9.837,.829,.761,ivory)
    }
  }
  if(!mid)return
  for(const j of ends){
    const u=x+j*2.68
    box(d.lip,u,9.857,.37,.217,.332,.774,.047)
    box(sodium,u,9.887,.754,.121,.12,.104)
    if(fine){
      for(const side of ends)d.t.pipe(zinc,[u+j*.232,8.337+side*1.14,.612],[u+j*.232,8.337+side*1.14,.722],.049,8)
      for(let i=0;i<4;i++)box(weld,u+j*(.094-.146*i),6.945,.663,.053,.108,.147)
    }
  }
}
