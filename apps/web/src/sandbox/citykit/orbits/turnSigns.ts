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

// Folded arrows are distinct from the smooth, through-cut digit plates.
type Station=[number,number,number,number]
function tape(d:Yard,x:number,y:number,z:number,scale:number,sections:Station[],m:Coating,head=false){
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
  if(head){
    // Continue the return along the two wings. Splitting the head at
    // both shaft corners keeps the face flush, even from the outer lane.
    const v=(p[0]+q[0])*.5
    const tip:V=[v,p[1]+.506,p[2]]
    const a:V=[v+.505,p[1],p[2]], b:V=[v-.505,q[1],q[2]]
    for (const [start,end] of [[b,q],[q,p],[p,a]])d.t.face([start,end,tip],m,front)
    side(p,a)
    side(a,tip)
    side(tip,b)
    side(b,q)
  }else if(!loop)side(p,q)
}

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
    [-.294,.562,-.608,.388],[-.294,.648,-.608,.648],
  ]
  tape(d,x,y,z,1,path.map(([a,b,c,e]):Station=>turn>0?[a,b,c,e]:[-c,e,-a,b]),sodium,true)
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
  slab(d,[0,3.709,1.424,2.026,d.ice?.064:d.dry?[.031,.126,.038,.126]:[.196,.196,.042,.042]],.173,.529,d.ice?d.alum:reflector,.063)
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
    slab(d,[3.12*k,8.512,6.671,3.68,[.157,.157,.073,.073]],-.817,.271,d.spine,.201)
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

function tack(d:Yard,x:number,y:number,z:number,r:number){
  d.t.pipe(zinc,[x,y,z],[x,y,z+.051],r,8)
  if(d.fine)d.t.pipe(ink,[x,y,z+.044],[x,y,z+.072],r*.626,6)
}

export function turnSign(g:Works,theme:PortTheme,lod:number,{text,arrow:turn,reverse}:Reading){
  const d=returnWall(yard(g,theme,lod),0,0,-1)
  const {box,mid,fine}=d
  foot(d,text==='marker')
  if(text==='marker')return blade(d,turn)
  const speed=text==='50'||text==='70',k=speed?turn:-turn
  cantilever(d,k)
  const x=3.129*k,z=.686
  if(d.dry){
    // The carrier is two pressed channels and a riveted zinc sheet.
    // Its turned-up ends are open to shed wind-blown dust.
    box(cast,x,8.342,.061,6.633,3.219,.496,.022)
    box(speed?reflector:d.spine,x,8.367,.385,6.493,3.067,.202,.017)
    for(const e of ends){
      const v=8.327+e*1.619
      box(oxide,x,v,.207,6.932,.215,.589,.027)
      box(weld,x,v+.068*e,.493,6.719,.074,.061)
      const u=x+3.221*e
      for(let i=0;i<3;i++){
        const p=7.332+i*1.023
        box(i===1?d.lip:cast,u,p,.447,.238,.991,.279,.019)
        if(!mid)continue
        for(const q of ends)tack(d,u,p+q*.358,.573,.044)
      }
    }
    if(mid){
      for(const e of ends){
        const u=x+1.417*e
        box(d.spine,u,9.978,.519,2.526,.156,.633,.014)
        box(weld,u,10.041,.823,2.429,.068,.073)
        if(fine)for(let i=-3;i<=3;i++)
          box(ink,u+i*.306,9.968,.842,.228,.036,.039)
      }
    }
  }else if(d.ice){
    // Continuous heated sill. Slots on the two ends of the scupper
    // discharge behind the barrier. Keep the A1 route tab above it.
    box(d.hull,x,8.352,.309,6.618,3.316,.319,.047)
    box(ink,x,8.348,.416,6.433,3.097,.181,.018)
    box(d.alum,x,6.722,.385,6.547,.319,.917,.048)
    box(d.lip,x,6.681,.82,6.292,.117,.126,.021)
    if(mid){
      for(const e of ends){
        const u=x+e*3.192
        box(d.lip,u,8.379,.493,.177,2.953,.326,.021)
        box(d.spine,u,8.277,.634,.105,2.287,.09)
        box(d.alum,u,8.313,.671,.057,1.44,.054)
        if(fine)for(let i=0;i<5;i++)
          box(ink,x+e*(1.95+.182*i),6.705,.881,.126,.063,.051)
      }
    }
  }else{
    // Range uses a low gutter folded to the uphill end. Keep the
    // shoulder sign rectangular where the visor beds onto the jamb.
    slab(d,[x,8.349,6.716,3.387,[.119,.119,.052,.052]],-.198,.306,cast,.049)
    slab(d,[x,8.362,6.506,3.176,[.066,.066,.041,.041]],.267,.482,speed?reflector:d.alum,.033)
    for(const e of ends){
      const v=x+e*1.894
      box(d.service,v,9.967,.393,1.496,.171,.848,.026)
      box(d.lip,v,10.043,.783,1.544,.064,.131,.012)
      if(mid){
        box(d.spine,x+e*3.282,8.475,.301,.154,2.988,.446,.019)
        box(d.lip,x+e*3.305,8.347,.511,.105,2.299,.137,.011)
      }
    }
    if(mid){
      box(ink,x,6.739,.332,5.214,.172,.538,.019)
      box(weld,x,6.746,.571,4.684,.116,.196,.014)
      if(fine)for(let i=-3;i<=3;i++)
        box(cast,x+i*.638,6.722,.674,.503,.049,.043)
    }
  }
  lightbox(d,[x,8.374,6.271,2.954,.168],.432,z,speed?ink:text==='PORT'?ocean:sea,
    speed?'advisory':text==='PORT'?'port':'way')
  // Measure to the light guide, not the outer casting. Keep the point of
  // the second chevron and the end numerals comfortably inside the frame.
  if(speed){
    inscription(d.g,text,[x-1.371*turn,8.373,z+.016],2.641,1.832,ivory,true,true,.064)
    if(reverse)reverseCurve(d,x+turn*1.546,8.317,z-.011,turn)
    else for(const j of ends)chevron(d,x+turn*1.433+.484*j,8.373,z-.011,1.629,turn)
  }else{
    const port=text==='PORT',h=port?8.158:8.371
    inscription(d.g,text,[x-turn*.934,h,z+.014],3.462,1.294,ivory,true,true,.112)
    arrow(d,x+turn*1.978,h,z-.007,1.436,turn>0?1:3,ivory)
    if(port){
      // The previous route tab passed through the heated cover on Frost.
      // Its clear lower edge stays above the tallest route-name cap.
      lightbox(d,[x,9.489,1.868,.968,.119],.234,.814,d.service,'route')
      a1(d,x,9.489,.829,.663,ivory)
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
