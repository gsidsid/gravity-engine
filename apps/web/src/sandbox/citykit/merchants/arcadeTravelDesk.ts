import { type Axes, type V, X, add, unit, mul, cross } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { type Stall, pair, forward, walnut, tin, gold, nickel, lead, char, navy,
  ash, linen, porcelain, skin, cold, brick, reed, tan, glass, cream } from './arcadeKit'

const duck=metal.grit(0xd2c49f),ink=metal.grit(0x405356),oxblood=metal.grit(0x703927)
const brass=metal.satin(0xb9985d),paper=metal.grit(0xebdebf),blue=metal.grit(0x597d88)

export function flatFiles(b:Stall){
  const {box,at,t,detail}=b
  for(const [i,u] of [-3.45,-1.401].entries()){
    if(!detail){
      box(char,u,.066,-.055,1.891,.132,1.514)
      box(walnut,u,.481,-.018,2.009,.747,1.738)
      box(lead,u,.488,.841,1.924,.672,.092)
      continue
    }
    // Tall drawers on the binding side and shallow map files under the
    // drawing board. Flush card holders sit inside the bronze bail pulls.
    const n=i?5:3
    for(let j=0;j<n;j++){
      const step=.641/n,y=.17+step*(j+.5)
      box(i?ash:b.field,u,y,.895,1.886,step-.014,.044)
      box(brass,u,y,.918,.256,.073,.018)
      box(j%3?skin:paper,u-.005,y+.002,.928,.212,.046,.009)
      for(const s of pair){
        const x=u+s*.617
        formedTube(t,gold,[at(x-.1,y,.905),at(x-.1,y+.011,.968),
          at(x+.1,y+.011,.968),at(x+.1,y,.905)],.011,.026,6)
      }
    }
  }
  if(!detail)box(ash,-2.427,.882,.006,4.224,.088,1.936)
  else box(brass,-2.426,.883,.972,4.117,.022,.022)
}

export function drafting(b:Stall){
  const {at,t,box,rod,detail}=b
  const x=-2.511,k=.232,y=(z:number)=>1.169-k*z
  const point=(u:number,z:number,h=0):V=>[x+u,y(z)+h,z]
  if(!detail){
    const cut=(v:number)=>[v,.819,(y(v)-.909)/2,0,0,(y(v)+.909)/2] as [number,number,number,number,number,number]
    t.loft(walnut,[cut(-.132),cut(.818)],at(x,0,0),forward)
    // Folded drawing taped to a genuinely pitched drafting bed.
    t.loft(duck,[[-.061,.686,.006,0,0,y(-.061)+.002],
      [.692,.686,.006,0,0,y(.692)+.002]],at(x,0,0),forward)
    rod(linen,[-4.187,1.011,.361],[-3.455,1.011,.361],.091,19)
    rod(lead,[-1.196,.9,-.161],[-1.196,1.615,-.161],.027,13)
    b.beam(brass,[-1.198,1.608,-.159],[-1.831,1.61,.309],.032,.044)
    box(b.field,-1.841,1.593,.321,.342,.081,.166)
    return
  }
  t.band(oxblood,at(-4.128,1.011,.361),.062,.104,.096,.081,0,14)
  t.band(tan,at(-3.694,1.011,.361),.054,.09,.096,.081,0,14)
  rod(paper,[-3.466,1.011,.361],[-3.447,1.011,.361],.073,14)
  rod(char,[-3.451,1.011,.361],[-3.444,1.011,.361],.029,12)
  // Parallel rule and two stops. The feet of the compass meet the chart.
  box(lead,x,1.001,.774,1.552,.052,.044)
  box(brass,x-.094,y(.626)+.013,.626,1.016,.014,.037)
  for(let j=-6;j<=6;j++)box(ink,x-.094+j*.074,y(.626)+.021,.625,.003,.004,j%3?.013:.023)
  for(const s of pair){
    const u=.601*s
    rod(brass,point(u,.003,0),point(u,.003,.018),.024,9)
    rod(gold,point(.219,.194,.038),point(.173+.101*s,.491,.021),.009,8)
    rod(nickel,point(.173+.101*s,.482,.023),point(.159+.119*s,.524,.005),.006,7,.003)
  }
  const h=point(.219,.194,.038)
  rod(lead,point(.213,.192,.007),h,.015,9)
  rod(gold,point(.218,.192,.026),point(.218,.192,.049),.023,11)
  // Two fairway boundaries bounded by the survey pegs.
  const route=[[-.548,.331],[-.368,.247],[-.229,.328],[-.136,.306],[-.067,.191],[.113,.123]]
  for(let j=1;j<route.length;j++)for(const s of pair){
    const [u,v]=route[j-1],[a,d]=route[j]
    b.beam(s>0?blue:ink,point(u,v+.016*s,.009),point(a,d+.016*s,.009),.003,.006)
  }
  box(cold,-1.853,1.552,.344,.285,.019,.081)
  rod(gold,[-1.196,.917,-.16],[-1.196,.951,-.16],.113,14)
  rod(nickel,[-1.196,1.568,-.16],[-1.196,1.648,-.16],.041,10)
  b.g.lamp(at(-1.852,1.519,.343),cold[0],.661,-1)
}

// A compact dry-card compass tilted to the customer's eye. Pitch both
// the printed dial and the divisions on the same axis as the brass case.
export function compass(b:Stall){
  const {at,t,box,rod,detail}=b
  const x=2.52
  const c=at(x,1.224,.294),n=unit([0,.721,.693]),side=cross(n,X)
  const axes:Axes=[n,X,side]
  const p=(u:number,v:number,h:number)=>add(add(c,mul(X,u)),add(mul(side,v),mul(n,h)))
  if(!detail){
    box(walnut,x,1.011,.296,.814,.148,.767)
    box(oxblood,x,1.082,.294,.744,.029,.712)
    b.plate(walnut,x,1.305,-.109,.819,.685,.076,.03)
    for(const j of pair)rod(brass,[x+.241*j,1.065,.29],[x+.241*j,1.232,.29],.023,12)
    t.turn(gold,c,[[-.074,0],[-.074,.189],[-.027,.238],[.021,.238],[.021,0]],18,axes)
    return
  }
  b.plate(b.field,x,1.318,-.071,.736,.61,.029,.026)
  b.plate(glass,x,1.432,-.054,.461,.263,.022,.014)
  for(const s of pair){
    rod(gold,[x+.27*s,1.072,-.082],[x+.27*s,1.08,.037],.039,9)
    rod(nickel,[x+.206*s,1.213,.303],[x+.278*s,1.213,.303],.021,8)
    box(gold,x+.274*s,1.012,.681,.068,.093,.024)
    box(lead,x+.274*s,1.014,.692,.032,.059,.017)
  }
  t.band(lead,c,.014,.055,.228,.209,.004,24,axes)
  t.turn(porcelain,c,[[.019,0],[.019,.213],[.036,.213],[.036,0]],22,axes)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,u=Math.cos(a),v=Math.sin(a),r=i%4?.183:.163
    t.beam(char,p(u*r,v*r,.037),p(.201*u,.201*v,.037),.004,i%4?.004:.009)
  }
  for(const s of pair){
    const end=p(.043*s,.14*s,.047),left=p(-.026,.007,.045),right=p(.026,-.007,.045)
    t.face([end,left,right],s>0?brick:navy,n)
  }
  t.pipe(brass,p(0,0,.033),p(0,0,.064),.021,11)
  castText(t,b.m.theme,'N',.043,.035,char,n,(u,v,h)=>p(u,v+.132,h+.038),.004)
  castText(t,b.m.theme,'E',.04,.033,char,n,(u,v,h)=>p(u+.146,v,h+.038),.004)
}

// Three accordion-fold route cards under a low reading light. Recess
// the paper stock to leave the whole front edge beside the reader clear.
export function editions(b:Stall){
  const {box,detail,at,rod,t}=b
  const x=3.841
  if(!detail){
    box(walnut,x,1.034,.023,1.125,.177,.812)
    b.plate(lead,x,1.315,-.192,1.088,.466,.096,.022)
    box(brass,x,1.554,-.14,1.145,.044,.25)
    box(paper,3.491,1.144,.247,.292,.059,.263)
    return
  }
  box(cream,x,1.532,-.091,1.042,.019,.068)
  for(const [i,u] of [3.534,3.84,4.156].entries()){
    const stock=[reed,brick,b.wall][i]
    const height=[.264,.319,.239][i]
    box(paper,u,1.111+height*.5,-.103,.194,height,.106)
    box(stock,u,1.116+height*.5,-.05,.188,height-.009,.017)
    box(skin,u,1.129+height*.5,-.042,.168,height-.064,.011)
    for(let j=0;j<3;j++){
      const a=u-.047+j*.05
      b.beam(ink,[a,1.167+j*.013,-.035],[a-.022,1.089+height-j*.009,-.035],.005,.005)
    }
    rod(gold,[u+.017,1.183,-.043],[u+.017,1.183,-.028],.019,9)
  }
  box(brass,x,1.171,-.033,.964,.027,.025)
  for(const i of pair)box(tin,x+.481*i,1.163,-.092,.024,.126,.172)
  // A continuous accordion fold spans the copies at either end.
  t.loft(duck,[[0,.0055,.1295,0],[.093,.0055,.1295,0,.036],
    [.186,.0055,.1295,0],[.279,.0055,.1295,0,.036],
    [.372,.0055,.1295,0]],at(3.618,1.159,.237))
  box(navy,3.974,1.141,.234,.194,.056,.282)
}
