import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal, ash, rust, elm } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

const blue=metal.enamel(0x25434a),lacquer=metal.enamel(0x204449)
const gum=metal.ceramic(0x9ea48c),iron=metal.satin(0x554b42),saddle=metal.satin(0x754330)
const cupro=metal.turned(0xa16a41),worn=metal.turned(0x9b998a)
const manila=metal.grit(0xc4af87),stub=metal.grit(0x997446)
const ink=metal.carbon(0x322d26),vermilion=metal.grit(0x893224)

// Shallow impressions in the slip, cut into the substrate on one
// edge. A single band of ink never needs a hidden back and side walls.
function stripe(r:Bank,m:Coating,x:number,y:number,z:number,w:number,h:number){
  const {t,at}=r
  t.face([at(x-w/2,y-h/2,z-.0002),at(x+w/2,y-h/2,z+.0017),
    at(x+w/2,y+h/2,z+.0017),at(x-w/2,y+h/2,z-.0002)],m,Z)
}

// Freight tally, printed on a continuous two-part roll. The issued
// receipt runs over the rubber capstan and hangs above the tear edge.
// The slugs in each column follow the local rake of their section.
function docket(r:Bank,x:number){
  const {at,t}=r
  const path=[[1.54,.525],[1.397,.589],[1.384,.663],[1.357,.713],
    [1.298,.766],[1.191,.801],[1.135,.829]]
  for(let j=1;j<path.length;j++){
    const [y,z]=path[j-1],[h,d]=path[j]
    t.face([at(x-.118,y,z),at(x+.118,y,z),at(x+.118,h,d),at(x-.118,h,d)],
      manila,[0,d-z,y-h])
    if(j!==1&&j!==5)continue
    const word=(u:number,v:number,w:number,b:number,m:Coating)=>{
      const p=(s:number,f:number,i:number)=>at(x+s,y+(h-y)*f,z+(d-z)*f+i)
      t.face([p(u,v,-.0002),p(u+w,v,.0016),p(u+w,v+b,.0016),p(u,v+b,-.0002)],
        m,[0,d-z,y-h])
    }
    if(j===1){
      word(-.1,.14,.122,.093,vermilion)
      word(.044,.139,.05,.067,ink)
      for(let i=0;i<4;i++){
        word(-.1,.318+i*.149,i%3?.072:.112,.036,ink)
        word(.056,.325+i*.149,i===0?.021:.036,.044,ink)
      }
    }else{
      for(let i=0;i<11;i++)word(-.09+i*.012,.14,i%4?.004:.008,.43,ink)
      word(.061,.15,.036,.397,vermilion)
      word(-.092,.72,.18,.029,ink)
    }
  }
}

// Hard feet and a slotted hinge at the rear carry the paper drum.
// Two turned bronze collars run on the same shaft as the tractor.
function platen(r:Bank,x:number){
  const {box,t,at,wear}=r
  box(soot,x,1.048,.436,.768,.08,.583)
  t.loft(lacquer,[[-.303,.362,.115,.021],[.226,.362,.115,.021],
    [.297,.326,.082,.017,0,-.031]],at(x,1.164,.451),r.view)
  box(coal,x,1.258,.544,.571,.067,.313)
  box(steel,x,1.296,.593,.513,.034,.169)
  for(const s of pair){
    const u=x+s*.293
    box(iron,u,1.405,.335,.087,.423,.234)
    box(steel,u,1.343,.501,.107,.144,.33)
    box(blue,u+.007,1.285,.481,.092,.097,.447)
    box(nickel,u,1.381,.647,.064,.023,.112)
    t.turn(cupro,at(u,1.51,.403),s>0?
      [[-.047,.056],[.058,.056],[.058,0]]:
      [[-.058,0],[-.058,.056],[.047,.056]],9,r.across)
    box(brass,u,1.162,.743,.039,.027,.021)
  }
  t.turn(steel,at(x,1.51,.403),[[-.329,.029],[.327,.029]],9,r.across)
  t.pipe(stub,at(x-.126,1.51,.403),at(x+.126,1.51,.403),.134,16)
  for(const s of pair){
    const a=x+s*.161
    t.turn(iron,at(a,1.51,.403),[[-.04,.046],[.041,.046]],8,r.across)
  }
  // Paper leaves from under the rubber pressure wheel. The blade
  // and the reader's roller have exposed replaceable steel ends.
  t.turn(seal,at(x,1.31,.646),[[-.271,.061],[.269,.061]],10,r.across)
  box(saddle,x+.011,1.232,.743,.492,.046,.055)
  box(steel,x,1.229,.774,.382,.021,.018)
  for(let j=0;j<3;j++)stripe(r,j===1?rust:gum,x-.253+j*.04,1.144,.748,.025,.023)
  wear(x+.196,1.19,.748,.195,.038,6,91)
  docket(r,x)
}

// Coaxial hand advance and locking dog. Two opposing mounting cheeks
// bear into the chase rather than floating against the wall.
function wheel(r:Bank,u:number,y:number){
  const {t,box,at}=r
  box(saddle,u-.061,y-.007,.253,.412,.27,.318)
  box(iron,u,y,.406,.285,.214,.187)
  t.turn(steel,at(u,y,0),[[.463,.087],[.568,.087],[.568,.042]],12,r.view)
  t.turn(cupro,at(u,y,0),[[.55,.052],[.674,.052],[.674,.029]],10,r.view)
  t.turn(iron,at(u,y,0),[[.663,.032],[.697,.032],[.697,0]],6,r.view,0,Math.PI*2,true)
  // A spun rim with the return left open to the wall. The spokes
  // terminate inside the inner lip rather than in front of the hoop.
  t.turn(worn,at(u,y,0),[[.586,.17],[.624,.181],[.646,.165],
    [.641,.139],[.591,.134]],24,r.view)
  for(let j=0;j<3;j++){
    const a=j*2*Math.PI/3+.38
    t.beam(steel,at(u+.022*Math.cos(a),y+.022*Math.sin(a),.587),
      at(u+.164*Math.cos(a),y+.164*Math.sin(a),.621),.026,.024)
  }
  const h=u+.155*Math.cos(.38),v=y+.155*Math.sin(.38)
  t.turn(brass,at(h,v,0),[[.619,.02],[.687,.02]],6,r.view)
  t.turn(elm,at(h,v,0),[[.672,.016],[.705,.029],[.792,.026],[.799,0]],9,r.view)
  box(iron,u-.112,y-.147,.373,.069,.106,.112)
}

// A brass fork retains a few individual delivery tallies. The return
// spring behind the slot keeps the ticket out of the extraction path.
function slips(r:Bank,x:number){
  const {box,t,at}=r
  box(iron,x,2.047,.152,.595,.769,.084)
  box(soot,x,2.193,.19,.539,.381,.043)
  for(let j=0;j<3;j++){
    const y=[2.326,2.297,2.355][j],a=x+(j-1)*.156
    t.face([at(a-.066,2.077,.2255),at(a+.066,2.077,.2255),
      at(a+.066,y+.016,.2255),at(a-.066,y+.016,.2255)],j===1?stub:manila,Z)
    stripe(r,j===2?vermilion:ink,a-.009,y-.018,.2255,.075,.022)
    for(let n=0;n<3;n++)stripe(r,ink,a-.015,y-.055-.018*n,.2255,
      n===1?.067:.083,.006)
  }
  box(coal,x,2.101,.224,.489,.14,.054)
  box(cupro,x,2.159,.24,.523,.025,.041)
  box(steel,x+.001,1.893,.201,.491,.158,.058)
  box(soot,x,1.881,.225,.451,.114,.024)
  for(let j=0;j<3;j++){
    const y=1.848+.034*j
    t.face([at(x-.208,y-.015,.274),at(x+.209,y-.015,.274),
      at(x+.209,y+.014,.234),at(x-.208,y+.014,.234)],worn,[0,1,1])
  }
  for(const s of pair){
    box(brass,x+.257*s,2.284,.198,.026,.22,.041)
    stripe(r,worn,x+.252*s,1.739,.194,.058,.056)
  }
  box(coal,x,1.74,.19,.425,.036,.023)
}

function gate(r:Bank,u:number){
  const {t,box,at,wear}=r
  box(iron,u,2.107,.263,.993,.775,.293)
  box(soot,u,2.284,.429,.957,.316,.053)
  box(ash,u+.001,2.455,.401,1.022,.051,.146)
  box(steel,u-.004,2.443,.477,.998,.013,.034)
  tradeStamp(r,u-.017,2.287,.4555,.831,.17,metal.ceramic(0xe6de9e))
  wear(u+.133,2.159,.4555,.231,.008,4,47)
  box(brass,u-.012,2.114,.44,.932,.036,.104)
  box(lacquer,u,1.955,.438,.891,.283,.104)
  box(soot,u-.013,1.975,.488,.789,.136,.042)
  box(steel,u-.01,2.035,.503,.747,.027,.067)
  for(const s of pair){
    const x=u+.384*s
    box(iron,x,1.939,.502,.092,.214,.077)
    box(worn,x,1.97,.537,.064,.165,.047)
    box(rust,x,1.872,.548,.051,.046,.041)
  }
  t.turn(worn,at(u,1.992,.521),[[-.391,.023],[.398,.023]],8,r.across)
  box(ash,u,1.89,.512,.761,.031,.19)
  box(steel,u,1.872,.599,.787,.025,.048)
  box(stub,u-.136,1.916,.567,.184,.025,.308)
  stripe(r,ink,u-.138,1.915,.721,.082,.009)
  for(let i=0;i<8;i++){
    const a=u-.2+.017*i,w=i%3?.005:.012
    t.face([at(a,1.9283,.645),at(a+w,1.9283,.645),
      at(a+w,1.9305,.699),at(a,1.9305,.699)],i===0?vermilion:iron,[0,1,0])
  }
  box(soot,u,1.781,.418,.784,.071,.053)
  box(brass,u-.116,1.78,.446,.22,.019,.017)
}

export function dorsa(r:Bank) {
  const {box,lamp}=r
  // The handwheel feeds the gated dock. The tallies use the same
  // printed stock as the issue roll on the counter directly below.
  box(blue,2.359,1.966,.072,1.921,1.613,.098)
  box(iron,2.34,2.019,.117,1.832,1.381,.034)
  box(worn,2.346,2.481,.144,1.691,.05,.058)
  slips(r,1.856)
  gate(r,2.753)
  wheel(r,2.985,1.476)
  platen(r,2.274)
  box(saddle,2.441,1.553,.177,.528,.231,.135)
  box(soot,2.444,1.564,.239,.489,.164,.056)
  stripe(r,worn,2.592,1.57,.267,.123,.091)
  for (const u of [1.593,3.066])box(steel,u,2.802,.332,.083,.091,.616)
  lamp(2.323,2.665,.538,1.697,1.405)
}
