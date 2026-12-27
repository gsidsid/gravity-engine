/** The three roll centres are offset from the conduit centreline by the
 * same working depth, whether the machine is upright or on its back. */
import {type V,type Axes,add,mul} from '../../../vessel/geometry.ts'
import {type Stock,signs,front,across,upright,gasket,line,oil} from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,chevrons,clip,cubic,iron,number,
  pinhead,scuff,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import {bleed,bluing,carbon,copperOxide,patch,rust,salt} from '../aging.ts'
import {isolator,manometer} from '../overhead/pressure.ts'
import {motor} from './fittings.ts'

const bend=1.06, stock=.034, groove=.145, crown=.064, feed=.137

/** A hollow 68 mm blank with bright sawn ends. Both meshes sample all three
 * points of tangency. The inner winding runs in the opposite direction. */
function conduit(a:Stock,p:V,b:Axes) {
  const {g,fine,dust}=a,rings=fine?32:12,count=fine?12:8
  const ends:V[][]=[[],[],[],[]]
  for(const s of [1,-1]) {
    const radius=s>0?stock:stock-.006,coat=s<0?carbon:dust?bronzePatina:slip
    for(let i=0;i<=rings;i++){
      const t=Math.PI*(i/rings-.5)/2,x=Math.sin(t),y=Math.cos(t)
      const c=spot(p,b,bend*x,crown-bend+bend*y,feed)
      const base=g.pos.length/3
      for(let j=0;j<count;j++) {
        const u=s*j*2*Math.PI/count
        const n=spot([0,0,0],b,x*Math.cos(u),y*Math.cos(u),Math.sin(u))
        const v=add(c,mul(n,radius))
        g.vertex(v,mul(n,s),coat)
        if(i===0||i===rings){
          const row=(s<0?2:0)+(i?1:0)
          ends[row][s>0?j:(count-j)%count]=v
        }
        if(i){
          const k=base+(j+1)%count,l=base+j
          g.idx.push(l-count,l,k,l-count,k,k-count)
        }
      }
    }
  }
  for(const end of [0,1])for(let j=0;j<count;j++){
    const k=(j+1)%count,o=ends[end],i=ends[end+2]
    g.face([o[j],o[k],i[k],i[j]],scuff,spot([0,0,0],b,end?1:-1,-1))
  }
}

function die(a:Stock,p:V,b:Axes,top:boolean){
  const {g,m,fine}=a,n=fine?32:16
  // The flanges return outside the feed channel. A reduced shaft keeps the
  // conduit clear of the backplate and a keyed cap retains the outboard die.
  g.band(iron,p,-.216,.133,.086,0,.007,a.facets,b)
  g.band(m.frame,p,-.154,-.086,.151,.072,.009,a.facets,b)
  g.turn(zinc,p,[[-.102,.081],[-.094,.138],[-.078,.164],[-.049,.164],
    [-.032,groove],[.032,groove],[.049,.164],[.072,.164],[.083,.15],[.083,.075]],n,b)
  g.band(top?m.trim:m.inlay,p,.076,.116,.134,.069,.008,a.facets,b)
  if(!fine)return
  const at=(x:number,y:number,d:number)=>spot(p,b,x,y,d)
  g.band(oil,p,.091,.121,.099,.081,.004,a.facets,b)
  bearing(a,at(0,0,.132),b,.081,scuff)
  for(let i=0;i<6;i++){
    const t=Math.PI*(i+.33)/3
    pinhead(a,at(.112*Math.cos(t),.112*Math.sin(t),.116),b,.014,i===2?rust:slip)
  }
}

/** Tray with a lip on the operator side. Spare dies ride over studs so the
 * crank and any length of stock remain clear of the lower rack. */
function bed(a:Stock){
  const {g,m,fine,frost,dust,cut}=a
  for(const s of signs){
    const x=.478*s
    g.beam(m.frame,[x,.201,-.371],[.392*s,.741,-.166],.103,.093,cut)
    g.beam(iron,[x,.206,.371],[.417*s,.756,.063],.091,.082,cut)
    if(!dust)g.beam(m.inlay,[.421*s,.692,.011],[.372*s,1.242,-.182],.086,.127,cut)
    g.box(iron,[x,.251,.364],[.118,.085,.139],cut*.5)
    if(fine){
      bolt(a,[x,.246,.4335],front,.02)
      g.beam(m.trim,[x,.328,.29],[x,.329,-.313],.066,.047,.008)
    }
  }
  g.box(m.tread,[0,.248,.032],[.855,.042,.589],cut*.5)
  g.box(m.inlay,[0,.283,.341],[.879,.094,.049],cut*.5)
  if(frost){
    g.box(iron,[0,.396,.036],[.724,.266,.497],cut)
    bezel(a,[0,.404,.319],front,.703,.222,.039,.069,.017,m.trim,m.panel)
    if(fine){
      vents(a,[-.128,.411,.324],front,.302,.107,4,iron)
      tag(a,[.196,.411,.316],front,.207,'isolation')
    }
  }else{
    for(const j of [-1,0,1]){
      const d:V=[.242*j,0,dust?.194:.137]
      g.band(iron,d,.213,.398,.029,0,.004,8,upright)
      g.band(j===1?m.trim:zinc,d,.265,.361,.098,.026,.009,a.facets,upright)
      if(fine)g.band(j===-1?rust:oil,d,.289,.323,.104,.092,.004,a.facets,upright)
    }
    if(fine)chevrons(a,[0,.278,.371],front,.419,.046,8,m.accent)
  }
}

/** Heated carriage with a captive crosshead above the moving die. */
function carriage(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(m.panel,[[.537,.209,.391,.067],[.702,.233,.533,.063],
    [1.246,.241,.513,.077],[1.556,.177,.266,.039]],[0,0,-.218],upright)
  g.box(m.inlay,[0,1.512,.077],[.446,.187,.665],cut)
  g.box(iron,[0,1.202,.384],[.198,.211,.137],cut)
  g.band(slip,[0,0,.354],1.278,1.493,.061,0,.006,a.facets,upright)
  g.band(m.trim,[0,0,.354],1.358,1.464,.088,.047,.007,a.facets,upright)
  for(const s of signs){
    const x=.262*s
    g.box(m.trim,[x,1.429,-.109],[.102,.186,.324],cut*.6)
    g.beam(m.frame,[x,1.484,-.092],[.159*s,1.527,.327],.064,.066,cut*.47)
    g.box(iron,[.483*s,.924,-.227],[.151,.498,.379],cut)
    if(fine){
      const q:V=[.576*s,.94,-.231]
      stamp(a,m.inlay,q,side(s),clip(.297,.433,.046),.057,.01)
      vents(a,add(q,[s*.01,.031,0]),side(s),.217,.194,6,m.trim)
      bleed(a,add(q,[0,-.082,0]),side(s),.118,.119,m.inlay,salt)
      bolt(a,[x,1.522,-.148],table,.028)
    }
  }
  manometer(a,[-.295,1.227,.159],front,.094)
  g.pipe(iron,[-.295,1.227,.128],[-.295,1.227,.043],.047,a.facets)
  if(!fine)return
  stamp(a,m.inlay,[0,.747,-.478],aft,clip(.693,.177,.018),.069,.008)
  patch(a,[-.164,.749,-.478],aft,.264,.107,m.frame)
  tag(a,[.193,.749,-.482],aft,.236,'isolation')
  for(const s of signs){
    line(a,zinc,[[.251*s,.724,-.429],[.428*s,.734,-.495],[.431*s,1.23,-.494],[.331*s,1.302,-.358]],.024,.062)
    g.box(iron,[s*.409,.938,-.486],[.102,.058,.097],.011)
  }
  vents(a,[0,1.042,-.479],aft,.565,.291,6,iron)
  bezel(a,[0,1.516,.43],front,.384,.119,.017,.056,.013,iron,m.glass)
  number(a,'C11',[-.041,1.516,.42402],front,.059,m.signal)
  for(let i=0;i<3;i++)g.box(i===2?m.accent:m.signal,[.084+.029*i,1.517,.425],[.016,.042,.005])
  bearing(a,[0,1.202,.4525],front,.072,zinc)
  braid(a,cubic([-.126,1.547,-.104],[-.403,1.771,-.112],[-.677,1.219,-.303],[-.492,1.083,-.226]),.024,gasket)
}

/** The low table exposes the reduction gear at the front. The foot brake
 * runs behind its shield, below the conduit, with the return hose at rear. */
function gearbox(a:Stock){
  const {g,m,fine,cut}=a
  motor(a,[.219,.553,-.087],side(-1),.148,.588,m.inlay)
  g.box(iron,[0,.663,-.041],[.517,.152,.399],cut)
  line(a,copperOxide,[[.182,.547,-.103],[.489,.547,.077],[.489,.635,.284],[.476,.783,.281]],.037,.081)
  stamp(a,m.panel,[0,.611,.469],front,clip(.755,.267,[.091,.097,.053,.081]),.172,.019)
  for(const s of signs){
    const q:V=[.247*s,.609,.475]
    g.band(iron,q,-.054,.037,.121,0,.009,a.facets,front)
    g.beam(iron,[.249*s,.63,.331],[.14*s,.591,-.072],.119,.091,cut*.55)
    if(fine)bearing(a,add(q,[0,0,.034]),front,.093,m.trim)
  }
  line(a,m.trim,[[-.287,.213,.358],[-.327,.156,.548],[.263,.156,.548],[.277,.211,.368]],.023,.049)
  g.box(m.tread,[-.027,.174,.534],[.394,.053,.114],cut*.54)
  g.box(m.frame,[.042,.897,-.434],[1.113,.155,.157],cut)
  g.box(m.inlay,[-.323,1.047,-.446],[.297,.293,.201],cut)
  manometer(a,[-.325,1.047,-.304],front,.092)
  if(fine){
    for(let i=-3;i<=3;i++)g.box(i===-3?rust:scuff,[.049*i-.027,.203,.532],[.027,.016,.091],.003)
    line(a,gasket,[[.133,.554,-.198],[.393,.294,-.266],[.012,.357,-.38],[-.311,.988,-.465]],.021,.059)
    stamp(a,iron,[-.322,1.041,-.56],aft,clip(.188,.187,.016),.051,.006)
    tag(a,[-.328,1.069,-.564],aft,.166,'pressure')
    vents(a,[-.32,1.003,-.57],aft,.153,.048,2,m.trim)
    vents(a,[.003,.595,.481],front,.204,.112,4,iron)
    patch(a,[.249,.905,-.356],front,.224,.083,rust)
    bleed(a,[-.244,.578,.469],front,.061,.074,m.panel,carbon)
    line(a,bronzePatina,[[-.226,1.073,-.469],[.291,1.073,-.468],[.291,.872,-.419]],.021,.051)
  }
}

function crank(a:Stock){
  const {g,m,fine,cut}=a
  g.box(m.frame,[-.324,1.039,-.137],[.247,.498,.182],cut)
  isolator(a,[-.321,1.023,-.221],aft,.267,m.trim)
  g.band(iron,[.263,.863,-.109],-.142,.072,.177,0,.011,a.facets,front)
  motor(a,[.263,.863,-.183],aft,.15,.294,m.panel)
  // The handle turns in front of all three bearing caps.
  const hub:V=[0,1.194,.424],end:V=[-.451,1.571,.424]
  g.band(iron,hub,-.118,.047,.087,0,.009,a.facets,front)
  g.beam(m.panel,hub,end,.087,.056,cut*.61)
  g.band(m.trim,end,-.041,.158,.055,0,.006,a.facets,front)
  g.band(gasket,end,.039,.196,.061,.019,.008,a.facets,front)
  g.box(m.trim,[0,1.354,-.023],[.412,.197,.171],cut)
  g.band(bluing,[0,0,-.029],1.429,1.584,.081,0,.009,8,upright)
  g.pipe(iron,[-.17,1.548,-.029],[.172,1.548,-.029],.021,a.facets)
  if(!fine)return
  bearing(a,[0,1.194,.471],front,.074,iron)
  for(const s of signs){
    bolt(a,[s*.151,1.379,.0625],front,.024)
    g.band(m.accent,[s*.139,1.548,-.029],-.029,.03,.028,0,.004,8,across)
  }
  g.beam(iron,[-.086,1.265,.451],[-.373,1.507,.451],.033,.018,.004)
  for(let i=0;i<3;i++)g.band(scuff,end,.067+i*.037,.077+i*.037,.064,.056,.002,12,front)
  stamp(a,m.panel,[-.132,.777,-.129],aft,clip(.562,.324,.08),.096,.019)
  vents(a,[-.079,.756,-.14],aft,.309,.163,4,iron)
  line(a,iron,[[-.312,.766,-.133],[-.312,.584,-.248],[.258,.594,-.243],[.276,.816,-.198]],.024,.068)
  for(const s of signs)bolt(a,[.102,.914+s*.022,-.129],aft,.014)
  patch(a,[-.075,.75,.078],front,.241,.123)
}

export function rollBender(a:Stock){
  const {g,m,frost,dust,fine,cut}=a,b=dust?table:front
  const p:V=dust?[0,.842,0]:[0,.951,.078]
  const at=(x:number,y:number,d=0)=>spot(p,b,x,y,d)
  bed(a)
  stamp(a,m.inlay,p,b,clip(1.179,.819,[.067,.079,.191,.086]),.158,.031)
  for(const s of signs){
    // Cast bosses around the two fixed axles. Slotted rails are behind
    // the material path, so neither guide can catch the bent stock.
    const x=s*(bend-stock-groove)*Math.sin(Math.PI/8)
    const y=crown-bend+(bend-stock-groove)*Math.cos(Math.PI/8)
    stamp(a,iron,at(x,y,.023),b,clip(.372,.371,.091),.041,.009)
    g.box(m.trim,at(.182*s,.234,.018),[.061,.044,.318],cut*.34,b)
    die(a,at(x,y,feed),b,false)
    if(fine) {
      for(const h of [-.122,.123])bolt(a,at(x+s*.142,y+h,.023),b,.019)
      for(let i=0;i<7;i++)g.box(i===5?m.accent:oil,at(.183*s,.126+i*.036,.049),[.004,i%3?.019:.032,.007],0,b)
    }
  }
  conduit(a,p,b)
  die(a,at(0,crown+stock+groove,feed),b,true)
  if(frost)carriage(a)
  else if(dust)gearbox(a)
  else crank(a)
  if(fine){
    for(const j of signs)bolt(a,at(.511*j,.172),b,.023)
    tag(a,at(.328,.198,.004),b,.228,'warning')
    if(dust)patch(a,at(-.286,.194),b,.189,.129)
  }
}
