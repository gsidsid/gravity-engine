import type { Works } from '../../port/kit'
import { formedTube, metal } from '../../port/metalwork'
import { type Shell, type Coating, type V, Z, X, Y } from '../../vessel/geometry'
import { signature } from '../merchants/lettering'
import type { Merchant } from '../merchants/shops'

export type Dispenser={
  g:Works, fine:boolean, mid:boolean, make:Merchant,
  body:Coating, trim:Coating,
  at:(x:number,y:number,z:number)=>V,
  box:(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r?:number)=>void,
  face:(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r:number)=>void
}
const rubber=metal.elastic(0x161b21),carbon=metal.carbon(0x232627)
const rim=metal.turned(0xc7c0ad),steel=metal.satin(0x818786)
const ash=metal.grit(0x554f43),porcelain=metal.ceramic(0xd2d6ce)
const red=metal.enamel(0x963321),silver=metal.turned(0xc7d0cc)

function rivet(t:Shell,[x,y,z]:V,d:number){
  t.pipe(rim,[x,y,z-.015],[x,y,z+.004],d*.55,11,d*.47)
  t.pipe(steel,[x,y,z+.003],[x,y,z+.009],d*.377,6)
  t.pipe(carbon,[x,y,z+.008],[x,y,z+.01],d*.172,6)
}

// All concessions accept the same plug and card. Keep those two apertures
// clear of every weather shield, shock mount and removable cover.
export function dispenser(b:Dispenser){
  if(b.make.name==='ROTHE')salon(b)
  else if(b.make.name==='SEN')mast(b)
  else quarry(b)
}

// A freestanding folded frame. The dark slot down each side and the
// space below the console are open to the far side of the machine.
function salon({g,fine,mid,make,body,at,box,face}:Dispenser){
  const t=g.g,ink=metal.ceramic(make.ink)
  const wine=metal.enamel(0x602331),bronze=metal.turned(make.edge)
  face(body,.028,.307,.222,.926,.291,.557,.059)
  face(rubber,.031,.42,.194,.812,.108,.508,.038)
  for(const a of [-1,1]){
    const x=.029+a*.397
    face(wine,x,1.247,.212,.127,1.722,.527,.036)
    if(!mid)continue
    box(bronze,x+a*.035,1.252,.209,.026,1.593,.019,.006)
    box(steel,x-a*.066,1.284,.043,.027,1.087,.197,.009)
    if(fine){
      box(ink,x+.002,1.909,.209,.018,.178,.017,.004)
      for(const h of [.533,1.713])rivet(t,at(x,h,.212),.032)
      for(const y of [.624,1.847]){
        const u=.029+a*.323
        t.pipe(bronze,at(u,y,-.041),at(u-a*.097,y,-.041),.049,14)
        box(carbon,u,y,-.051,.089,.117,.179,.014)
      }
    }
  }
  // Counterweighted cross-piece carries the electronics between the legs.
  box(carbon,.024,1.186,-.087,.831,.645,.377,.059)
  face(body,.025,1.211,.209,.827,1.069,.28,.086)
  face(rubber,.03,1.21,.246,.787,.95,.091,.052)
  face(bronze,.03,1.974,.238,.939,.247,.55,.056)
  face(body,.03,1.974,.259,.899,.211,.053,.034)
  if(!mid)return
  signature(g,make,at(.03,1.976,.268),.672,.127,.013,fine?2:1,'signature',Z,ink)
  // Horizontal keys and drain trough under the released connector.
  face(bronze,.03,.754,.253,.652,.061,.133,.016)
  if(fine){
    for(let j=0;j<12;j++)box(rubber,-.254+j*.051,.755,.251,.032,.027,.014,.006)
    for(const s of [-1,1]){
      const u=.026+s*.277
      formedTube(t,carbon,[at(u,1.137,-.157),at(u,1.139,-.239),at(u,1.971,-.24)],.025,.062,10)
    }
  }
}

// A small ceramic pay head on an extruded stem. The cast left pod is
// hinged separately so a damaged plug can be exchanged without opening
// the reader. A visible flex tail and drain connect the two housings.
function mast({g,fine,mid,make,body,at,box,face}:Dispenser){
  const t=g.g,cyan=metal.optic(0x84e7d4),fern=metal.enamel(make.edge)
  face(carbon,.128,.252,.196,.529,.187,.521,.048)
  face(porcelain,.126,.762,.124,.329,1.064,.391,.077)
  face(body,.121,1.038,.134,.224,1.46,.244,.054)
  face(fern,.133,1.453,.169,.688,1.449,.46,.103)
  face(porcelain,.151,1.443,.245,.637,1.317,.233,.074)
  face(body,.146,1.389,.269,.583,1.034,.125,.068)
  t.pipe(steel,at(-.253,1.151,-.119),at(-.253,1.151,.176),.202,mid?18:9)
  t.pipe(fern,at(-.253,1.151,.12),at(-.253,1.151,.256),.174,mid?22:8,.158)
  box(carbon,.069,1.281,-.251,.778,.361,.22,.056)
  if(!mid)return
  face(body,.15,1.809,.286,.518,.193,.128,.058)
  signature(g,make,at(.15,1.813,.295),.395,.115,.013,fine?2:1,'name',Z,cyan)
  t.pipe(body,at(-.283,1.857,-.226),at(-.283,1.857,.131),.163,20)
  box(body,-.207,1.869,-.212,.391,.119,.194,.023)
  t.pipe(fern,at(-.283,1.857,.11),at(-.283,1.857,.142),.134,20)
  signature(g,make,at(-.283,1.857,.151),.191,.186,.013,1,'seal',Z,carbon)
  formedTube(t,rubber,[at(-.317,1.177,-.089),at(-.317,.794,-.089),at(.053,.671,-.084)],
    .052,.149,fine?11:6)
  if(!fine)return
  for(const v of [.409,.468,.527,.586,.645])box(body,.124,v,.128,.19,.016,.021,.005)
  box(fern,.091,1.582,.273,.235,.024,.02,.005)
  for(let j=0;j<6;j++)box(steel,.07+j*.043,2.025,.244,.023,.039,.017,.007)
  for(const z of [-.133,.017]){
    t.pipe(steel,at(-.167,1.531,z),at(-.228,1.531,z),.074,14)
    t.pipe(carbon,at(-.214,1.531,z),at(-.237,1.531,z),.054,14)
  }
}

// Field charger: separate impact cage, wide vented shoe and dry
// pressure dial. No glass at shin height. The louvers and their mesh
// are set into a deeper shadow than the replaceable face cartridge.
function quarry({g,fine,mid,make,body,trim,at,box,face}:Dispenser){
  const t=g.g,dust=metal.grit(0x74402c),caution=metal.amber(make.ink)
  face(ash,.02,.753,.147,.834,1.133,.568,.058)
  face(body,.01,1.411,.206,.863,1.247,.473,.045)
  face(carbon,.027,1.244,.254,.801,.873,.121,.036)
  face(trim,.097,1.855,.282,.712,.446,.113,.044)
  face(body,.146,1.848,.308,.537,.279,.087,.018)
  face(rubber,.008,.6,.189,.74,.405,.147,.021)
  box(dust,.01,.291,.051,.958,.258,.494,.023)
  for(const s of [-1,1]){
    const x=.018+.457*s
    box(caution,x,1.169,.167,.091,1.816,.148,.017)
    box(carbon,x,.597,.206,.109,.553,.153,.028)
    if(mid)for(const y of [1.677,1.949])box(steel,x,y,.226,.093,.094,.061,.017)
    if(fine)for(const y of [1.677,1.949])rivet(t,at(x,y,.257),.048)
  }
  if(!mid)return
  for(let j=0;j<6;j++)t.beam(j===5?trim:steel,at(-.335,.438+.064*j,.208),
    at(.349,.438+.064*j,.208),.034,.095,.005)
  signature(g,make,at(.145,1.856,.318),.466,.149,.019,fine?2:1,'name',Z,caution)
  const dial=at(-.277,1.807,0)
  t.turn(steel,dial,[[.131,0],[.131,.144],[.322,.144],[.343,.129],[.343,.115],[.332,.107],[.332,0]],
    fine?24:12,[Z,X,Y])
  t.pipe(porcelain,at(-.277,1.807,.318),at(-.277,1.807,.335),.107,fine?24:12)
  t.beam(red,at(-.307,1.776,.339),at(-.214,1.875,.339),.013,.012)
  if(fine){
    t.pipe(carbon,at(-.277,1.807,.328),at(-.277,1.807,.35),.015,10)
    for(let j=0;j<13;j++){
      const a=-2.19+.365*j
      const pt=(r:number)=>at(-.277+r*Math.sin(a),1.807+r*Math.cos(a),.336)
      t.beam(j>9?red:carbon,pt(.096),pt(j%3?.082:.071),.006,.005)
    }
    for(let j=0;j<4;j++){
      const x=-.288+.19*j
      box(carbon,x,.295,.308,.155,.139,.034,.016)
      for(let i=0;i<4;i++)box(steel,x-.046+.031*i,.301,.321,.012,.079,.02)
    }
    face(caution,-.193,1.563,.283,.308,.083,.112,.009)
    signature(g,make,at(-.193,1.56,.292),.089,.067,.013,1,'seal',Z,carbon)
    for(const y of [1.563,1.171])for(const x of [-.439,.475])rivet(t,at(x,y,.241),.035)
    t.pipe(silver,at(-.277,1.664,.091),at(-.277,1.626,.091),.043,10)
  }
}
