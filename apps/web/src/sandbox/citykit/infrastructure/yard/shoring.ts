/** The heated shoring set fits the same cut as the open ram box. Crown
 * segments lock the heads apart under a falling ice load. On the dry set,
 * each shorter sleeper is retained by the next raker down the battered cut. */
import { type V, add, Y } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright } from '../stock.ts'
import {
  aft,bearing,bolt,braid,clip,cubic,ferrule,iron,pinhead,scuff,
  side,slip,spot,stamp,table,tag,tone,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,coal,patch,rust,salt,seam } from '../aging.ts'
import { membrane,wetWood } from '../skins.ts'
import { manometer } from '../overhead/pressure.ts'

export function knife(a:Stock,s:number) {
  const {g,m,fine}=a,x=.891*s,b=side(s)
  g.loft(iron,[[0,1.379,.027,.011],[.218,1.406,.109,.036],[.262,1.406,.103,.041]],[x,0,0],upright)
  if(!fine)return
  // Replaceable cutting teeth are let into the main runner. The backs
  // of the tapered steel tips disappear into the original knife stock.
  for(let k=-4;k<=4;k++) {
    const z=k*.296
    g.loft(k===-3?scuff:m.trim,[[.006,.133,.032,.002],[.121,.143,.082,.013],[.154,.133,.088,.018]], [x,0,z],upright)
    pinhead(a,[.979*s,.153,z],b,.016)
  }
}

export function vault(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  const bays=[-1.258,-.421,.416,1.253]
  for(const s of signs){
    const x=.891*s,b=side(s),inside=side(-s)
    knife(a,s)
    // Retaining skin and dovetailed sliding inner panel. The loose heel
    // wedges stop the section from creeping out of the lower shoe.
    g.box(m.inlay,[x,.827,0],[.157,1.26,2.761],cut)
    g.box(m.frame,[x,1.449,0],[.243,.169,2.809],cut)
    g.box(iron,[.802*s,.34,0],[.191,.174,2.711],cut*.51)
    for(let i=0;i<3;i++) {
      const z=bays[i]+.4185
      const p:V=[.991*s,.813,z],q:V=[.792*s,.91,z]
      stamp(a,m.panel,p,b,clip(.799,1.154,[.088,.038,.121,.042]),.076,.017)
      stamp(a,m.tread,q,inside,clip(.752,.931,.077),.055,.013)
      if(!fine)continue
      // Thin hydroformed lands on the outer skin and the insulated
      // glycol return on the inner face. The land stiffens the wide sheet.
      for(let k=-1;k<=1;k++){
        stamp(a,tone(m.panel,m.inlay,.17),spot(p,b,.204*k,.007,.019),b,
          clip(.096,.869-(k===1?.112:0),[.043,.007,.046,.006]),.027,.01)
      }
      for(const j of signs){
        const u=spot(q,inside,.186*j,0)
        g.pipe(m.trim,add(u,[0,-.361,0]),add(u,[0,.321,0]),.019,9)
        for(const y of [-.25,.197])g.box(bluing,add(u,[0,y,0]),[.061,.043,.088],.006)
        for(const y of [.315,.619,1.278])bolt(a,[.991*s,y,z+j*.343],b,.018)
      }
      bleed(a,spot(p,b,.343,.462),b,.091,i===1?.584:.767,m.panel,salt)
      if(i===1&&s<0)patch(a,spot(q,inside,.038,.156),inside,.171,.225)
    }
    for(const z of bays){
      g.box(m.frame,[.831*s,.898,z],[.259,1.275,.139],cut*.62)
      g.box(m.trim,[.992*s,.886,z],[.083,1.329,.103],cut*.42)
      g.box(iron,[.797*s,1.434,z],[.223,.217,.243],cut*.91)
      if(fine) {
        bearing(a,[.6855*s,1.443,z],inside,.084,m.trim)
        for(const y of [.364,1.269])bolt(a,[1.0335*s,y,z],b,.028)
        seam(a,[.703*s,.511,z+.069],[.704*s,.827,z+.069],.009)
      }
    }
  }
  // A long heated weather hood leaves the end bay open at the work face.
  // Arches are linked by interrupted ties at the crown. Flat cheeks on
  // the struts receive the latch bars from the adjacent arch.
  const angle=1.383
  const point=(t:number,z:number):V=>[.875*Math.sin(angle*(2*t-1)),1.316+.868*Math.cos(angle*(2*t-1)),z]
  for(let i=0;i<2;i++){
    const z=bays[i]
    membrane(a,(t,v)=>point(t,z+.011+.816*v),Y,fine?22:9,2,.066,i?m.panel:tone(m.panel,m.inlay,.21))
    if(fine){
      for(const s of signs){
        const t=.5+s*.311
        g.pipe(zinc,point(t,z+.029),point(t,z+.819),.022,10)
        for(const d of [.21,.691]){
          const p=point(t,z+d)
          g.box(bluing,p,[.062,.064,.049],.009)
          pinhead(a,add(p,[0,.032,0]),table,.014)
        }
      }
    }
  }
  for(const z of bays){
    const segments=fine?24:10
    // Rolled hollow rectangular section including the intrados of the
    // curved band. Radial cuts at either spring close against the shoes.
    g.turn(m.inlay,[0,1.316,z],[[-.066,.809],[-.066,.918],[-.053,.935],[.053,.935],
      [.066,.918],[.066,.809]],segments,front,Math.PI*.5-angle,Math.PI*.5+angle)
    const intrados=(t:number,j:number):V=>[.809*Math.sin(t),1.316+.809*Math.cos(t),z+.066*j]
    for(let k=0;k<segments;k++){
      const t=angle*(2*k/segments-1),u=t+2*angle/segments
      g.face([intrados(t,-1),intrados(u,-1),intrados(u,1),intrados(t,1)],iron,[-Math.sin(t),-Math.cos(t),0])
    }
    const p:V=[0,2.157,z]
    g.box(iron,p,[.432,.165,.207],cut)
    if(fine){
      g.box(m.trim,[0,2.216,z],[.241,.079,.253],.011)
      for(const s of signs){
        bolt(a,[.153*s,2.2395,z],table,.024)
        g.band(slip,p,.186,.291,.048,0,.005,10,side(s))
        pinhead(a,[.065*s,2.219,z+.1265],front,.017)
      }
    }
  }
  for(const j of signs) {
    const z=j<0?bays[0]:bays[3],b=j<0?aft:front,p:V=[0,.387,z]
    g.band(slip,p,-.735,.732,.082,0,.008,n,across)
    g.band(m.inlay,p,-.598,.135,.131,0,.013,n,across)
    g.band(m.trim,p,.071,.194,.152,.069,.011,n,across)
    for(let k=0;k<6;k++)g.band(m.tread,p,.193+.058*k,.234+.058*k,.116,.067,.007,n,across)
    for(const s of signs){
      g.box(iron,[s*.657,.391,z],[.21,.239,.201],cut)
      if(fine)bearing(a,[s*.657,.386,z+.1005*j],b,.073,m.trim)
    }
    if(j>0){
      const q:V=[-.693,1.042,1.32]
      g.box(bluing,q,[.223,.373,.159],cut)
      g.box(m.trim,add(q,[0,.043,.079]),[.201,.23,.044],cut*.27)
      if(fine){
        manometer(a,add(q,[0,.06,.111]),b,.075)
        pinhead(a,add(q,[0,-.118,.0795]),front,.022,m.accent)
        const r:V=[-.349,.458,1.339],u:V=[-.661,.911,1.339]
        braid(a,cubic(r,[-.296,.623,1.478],[-.695,.515,1.394],u),.026,m.inlay)
        ferrule(a,r,[0,1,1],.029)
        tag(a,[.831,1.45,1.407],front,.132,'lift')
      }
    }
  }
}

export function batteredCut(a:Stock) {
  const {g,m,fine,facets:n,cut}=a
  for(const s of signs){
    knife(a,s)
    const x=.891*s,b=side(s),inside=side(-s)
    // The dry set follows the free slope of the road fill toward +Z. The
    // lagging steps down in pairs, retaining a square face behind the work.
    for(let k=0;k<9;k++){
      const y=.311+.188*k
      const end=k<3?1.388:1.315-.323*(k-2)
      const w=1.386+end,z=(end-1.386)*.5
      const skin=k===3||k===7?m.tread:tone(wetWood,rust,.12*(k%4))
      g.box(skin,[x,y,z],[.146,.184,w],cut*.41)
      if(fine){
        g.box(iron,[x,y,end-.046],[.174,.172,.121],.008)
        bolt(a,[.978*s,y,end-.049],b,.028)
        for(const t of [-1.199,-.551,.191,.694,1.172])if(t<end-.178)
          bolt(a,[.964*s,y,t],b,.021,k===3?scuff:iron)
        if(k===4||k===6)
          bleed(a,[.964*s,y+.077,-1.184],b,.108,.162,skin,rust)
        g.pipe(tone(skin,bitumen,.477),[.965*s,y-.054,-1.343],[.967*s,y-.056,end-.128],.009,6)
      }
    }
    for(const [z,h] of [[-1.199,2.057],[-.551,1.867],[.191,1.453],[.694,1.092],[1.172,.783]]) {
      g.box(m.inlay,[.797*s,h*.5+.093,z],[.195,h-.186,.113],cut*.59)
      g.box(iron,[.712*s,h*.5+.147,z],[.068,h-.216,.209],cut*.48)
      g.box(m.trim,[.792*s,h-.022,z],[.277,.073,.224],cut*.63)
      if(fine) {
        for(const y of [.359,h-.152])bolt(a,[.678*s,y,z+.061],inside,.024)
        for(const k of signs)pinhead(a,[.782*s,h+.0145,z+.064*k],table,.021)
        g.box(bluing,[.812*s,.345,z],[.217,.187,.211],.014)
      }
    }
    // One-way diagonal moves thrust from the tall pair of soldiers down
    // into the short end's toe shoe. Through pins hold both outer straps.
    for(const [z,y,w,h] of [[-1.236,1.861,.702,.378],[-.569,1.641,1.193,.482]]){
      g.beam(iron,[.981*s,y,z],[.981*s,h,w],.097,.112,cut*.61)
      for(const [u,v] of [[z,y],[w,h]]){
        const p:V=[1.039*s,v,u]
        stamp(a,m.frame,p,b,clip(.231,.219,[.032,.037,.071,.018]),.099,.011)
        if(fine)bearing(a,p,b,.054,zinc)
      }
    }
    g.box(coal,[.771*s,.583,0],[.136,.149,2.74],cut*.73)
    g.box(iron,[.775*s,1.731,-.882],[.193,.121,.887],cut*.56)
    // Eyes welded to the tall rear and low forward soldiers. All four
    // are accessible with the tie screws installed.
    for(const [z,h] of [[-1.197,2.114],[1.167,.85]]){
      const p:V=[.814*s,h,z]
      g.band(iron,p,-.072,.073,.134,.061,.011,n,across)
      if(fine)g.band(scuff,p,-.084,.081,.081,.057,.005,n,across)
    }
    if(fine){
      patch(a,[.964*s,.694,-.867],b,.277,.15)
      g.pipe(m.trim,[.938*s,1.915,-1.38],[.938*s,1.915,-.651],.024,9)
    }
  }
  for(const [z,y,j] of [[1.172,.558,1],[-1.199,.537,-1],[-1.199,1.731,-1]]) {
    const p:V=[0,y,z],b=j>0?front:aft
    // Salvaged rolled section, twin threaded turnouts, independent lock
    // nuts. No hydraulic hoses to foul with grit in the sliding quarter.
    g.box(m.frame,p,[.982,.2,.091],cut*.4)
    for(const s of signs) {
      g.box(iron,add(p,[0,.091*s,0]),[1.013,.042,.197],cut*.45)
      g.band(slip,p,.432,.721,.068,0,.008,n,side(s))
      g.band(m.trim,p,.434,.546,.124,0,.011,6,side(s))
      g.box(m.inlay,[s*.649,y,z],[.126,.296,.241],cut)
      if(fine){
        for(let k=0;k<4;k++)g.band(k===2?rust:bluing,p,.547+k*.019,.559+k*.019,.078,.055,.003,9,side(s))
        bearing(a,[.649*s,y,z+.1205*j],b,.068,iron)
        bleed(a,[.302*s,y+.071,z+.0455*j],b,.047,.132,m.frame,rust)
        g.box(zinc,[s*.406,y,z],[.024,.177,.167],.006)
      }
    }
  }
}

