// Cable harness repair. Bare conductors flare to different lengths,
// new contacts are plated on a jig and the patch leads carry heat sleeves.
import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, rust, scuffs, vent } from './fabrication.ts'
import { black, cutout, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { bins, signCase, sill } from './trade.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { cubic, strand } from './tailor.ts'
import { encoder, jack, reel, scope } from './radio.ts'
import { cashbox } from './cashbox.ts'

const copper=metal.turned(0x946240),sleeve=metal.cord(0x504537)
const leads=[coal,aged(rust,.812),aged(linen,.791),haze,sleeve]
const bench=.946

function plug(b:Bench,c:V,stock:Coating){
  const {g,fine,n}=b,[x,y,z]=c
  g.band(aged(iron,.672),c,-.005,.053,.081,0,.009,8,upright)
  g.band(stock,c,.043,.131,.063,0,.009,n,upright)
  g.band(aged(nickel,.731),c,.118,.152,.074,.052,.003,n,upright)
  g.band(black,c,.128,.14,.058,0,.004,n,upright)
  for(let j=0;j<5;j++){
    const a=j*tau/5,u=x+.033*Math.cos(a),d=z+.033*Math.sin(a)
    g.pipe(brass,[u,y+.138,d],[u,y+.169,d],.007,6)
  }
  if(fine)for(let j=0;j<3;j++){
    g.band(black,c,.061+j*.017,.071+j*.017,.067,.058,.002,n,upright)
  }
}

// Slotted phenolic mat, a cut cable, stripping pliers and three new ends.
function solder(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(m.inlay,.633),[x,y+.017,z],[.991,.037,.576],.007)
  for(let i=0;i<3;i++)plug(b,[x-.361+i*.231,y+.034,z-.15],leads[i])
  const a:V=[x-.104,y+.065,z+.141]
  strand(b,coal,cubic([x-.464,y+.045,z+.204],[x-.411,y+.091,z+.096],[x-.288,y+.054,z+.15],a,13),.025,9)
  g.pipe(aged(m.accent,.759),[x-.169,y+.063,z+.144],[x-.117,y+.066,z+.142],.028,10)
  for(let i=0;i<5;i++){
    const v=z+.137+(i-2)*.043
    const p:V=[x+.14-Math.sin(i*1.72)*.021,y+.05,v]
    strand(b,leads[i],cubic(a,[x-.036,y+.072,z+.145],[x+.037,y+.047,v],p,fine?11:5),.008,7)
    g.pipe(copper,p,[p[0]+.054,p[1]-.006,p[2]+.004],.005,6)
  }
  for(const s of sides){
    g.beam(iron,[x+.356+s*.052,y+.057,z-.18],[x+.357-s*.042,y+.065,z+.151],.019,.026,.004)
    g.pipe(aged(m.trim,.668),[x+.357-s*.026,y+.062,z+.057],[x+.359-s*.069,y+.054,z+.212],.019,8)
  }
  g.pipe(pewter,[x+.357,y+.039,z+.018],[x+.357,y+.081,z+.018],.041,10)
  bolt(b,[x+.357,y+.081,z+.018],.019,Y)
  if(fine){
    scuffs(b,[x-.42,y+.0355,z+.254],X,Y,.863,.027,17,oxide,17)
    for(let j=0;j<5;j++)g.box(ash,[x+.243,y+.034,z-.197+j*.023],[.081,.009,.012],.002)
  }
}

function patchbay(b:Bench){
  const {g,m,fine}=b
  // A spare exchange frame repurposed for continuity tests and sales.
  shoe(b,-.681,.019,1.659,1.021,.141,ash)
  g.box(aged(m.frame,.671),[-.672,1.204,-.174],[1.504,2.21,.611],.036)
  for(const s of sides){
    const x=-.679+.672*s
    g.box(aged(iron,.68),[x,1.237,.163],[.147,2.131,.19],.019)
    g.box(aged(m.trim,.711),[x,1.271,.223],[.061,1.819,.096],.011)
  }
  g.box(blueing,[-.684,1.326,.141],[1.234,1.712,.173],.019)
  signCase(b,[-.676,2.131,.208],1.168,.227,'WIRING',aged(m.panel,.596),linen)
  for(let j=0;j<4;j++){
    const v=1.817-j*.269
    g.box(aged(iron,.711),[-.687,v,.256],[1.132,.241,.119],.019)
    for(let i=0;i<6;i++)jack(b,[-1.123+.173*i,v,.316],.059,leads[(i+j)%leads.length])
    if(fine){
      label(b,[-.696,v+.084,.3155],.316,.041,'LOT '+(12+j),linen,tar,true)
      boltSet(b,[-.687,v,.3155],1.043,.17,.013)
    }
  }
  for(const [i,j,k,l] of [[0,0,2,2],[1,1,3,3],[2,0,3,1],[4,0,5,3],[3,2,5,1]]){
    const x=-1.123+i*.173,u=-1.123+k*.173
    const y=1.817-j*.269,v=1.817-l*.269
    const a:V=[x,y,.421],c:V=[u,v,.421]
    for(const p of [a,c]){
      g.pipe(iron,[p[0],p[1],.321],p,.029,9)
      g.pipe(aged(m.trim,.716),[p[0],p[1],.376],[p[0],p[1],.397],.036,9)
    }
    strand(b,leads[i],cubic(a,[x,y-.688,.59],[u,v-.469,.557],c,fine?24:13),.013,8)
  }
  vent(b,[-.661,.639,.224],1.025,.277,aged(m.inlay,.616),5)
  g.box(aged(m.inlay,.697),[.746,.498,-.197],[1.326,.711,.598],.023)
  shoe(b,.815,-.024,1.309,.928,.169,mill)
  bins(b,[.784,.189,.059],1.214,.719,3,aged(m.panel,.713))
  sill(b,[.746,bench,.043],1.481,1.091,aged(m.inlay,.882))
  solder(b,[.889,bench,.267])
  cashbox(b,[.396,bench,-.256],'4 5')
  if(fine){
    harness(b,[-.854,2.219,-.42],[.781,.667,-.411],.621,tar,3,.021)
    mesh(b,[-1.427,1.343,-.179],[-1,0,0],.461,1.453,.129,mill)
  }
}

function coldLine(b:Bench){
  const {g,m,fine,tube}=b
  g.box(blueing,[0,.073,-.019],[2.981,.146,1.17],.036)
  g.box(aged(m.panel,.873),[.469,.489,-.073],[1.897,.791,.951],.077)
  sill(b,[.476,bench,.013],1.967,1.114,aged(m.trim,.735))
  cutout(b,[.073,.485,.409],.636,.597,'T4',aged(m.inlay,.783))
  vent(b,[.841,.498,.4025],.713,.397,m.frame,8)
  g.box(mill,[.092,1.341,-.264],[.981,.842,.415],.053)
  scope(b,[.096,1.371,-.038],.863,.613,'LOSS')
  solder(b,[.144,bench,.27])
  cashbox(b,[1.035,bench,.267],'065')
  for(let j=0;j<3;j++)plug(b,[.79+j*.261,bench,-.188],leads[j])
  // Bending the cold cable without preheating would crack its jacket.
  // The jaws on the left hold a warming drum above the payout table.
  const c:V=[-.95,1.032,-.038]
  for(const s of sides){
    const x=-.951+s*.411
    cheek(b,aged(m.inlay,.696),x,.14,[[.127,-.427],[.131,.359],[1.181,.154],[1.204,-.192]])
    g.box(aged(iron,.82),[x,.214,-.022],[.211,.168,.987],.027)
    g.pipe(iron,[x-.147,c[1],c[2]],[x+.143,c[1],c[2]],.099,b.n)
    g.band(aged(m.trim,.74),c,s*.292-.028,s*.292+.028,.454,0,.027,b.n*2)
  }
  g.band(black,c,-.283,.28,.341,0,.021,b.n*2)
  g.box(aged(m.panel,.758),[-.954,1.689,-.104],[1.027,.441,.836],.084)
  for(const s of sides)g.box(blueing,[-.956+.399*s,1.291,-.354],[.111,.637,.177],.029)
  signCase(b,[-.951,1.681,.312],.759,.213,'THAW',aged(m.inlay,.694),m.signal)
  tube(aged(nickel,.771),[[-.841,1.856,-.361],[-.836,2.047,-.357],[.36,2.038,-.344],[.368,1.661,-.351]],.036,.077)
  if(fine){
    for(let i=-7;i<=7;i++)g.band(i%4?tar:sleeve,c,i*.034-.015,i*.034+.015,.354,.329,.007,b.n*2)
    strand(b,black,cubic([-.673,1.036,.287],[-.537,.852,.647],[-.169,1.211,.542],[-.119,.991,.439],27),.019)
    runoff(b,[.802,.746,.4025],Z,.641,.492,aged(m.inlay,.61),79,17)
    harness(b,[.177,1.711,-.403],[1.309,.813,-.409],.473,oxide,2,.019)
  }
}

function coils(b:Bench){
  const {g,m,fine,tube}=b
  for(const x of [-1.323,-.216,1.281]){
    shoe(b,x,0,.323,1.012,.173,mill)
    for(const s of sides){
      g.beam(aged(m.panel,.64),[x+s*.047,.112,s*.348],[x+s*.047,.919,-s*.167],.093,.089,.011)
    }
    g.pipe(iron,[x-.111,.642,-.021],[x+.113,.642,-.021],.069,b.n)
    bolt(b,[x+.113,.642,-.021],.049,X)
  }
  g.box(aged(m.inlay,.712),[0,.514,.247],[2.752,.286,.227],.013)
  signCase(b,[.119,.511,.371],1.776,.191,'WINDING',aged(m.frame,.776),linen)
  sill(b,[.019,bench,.015],3.029,1.039,aged(m.trim,.761))
  const z=-.292
  tube(aged(m.trim,.732),[[-1.32,.812,z],[-1.319,2.291,z],[-.518,2.293,z],[.379,.877,z]],.061,.129)
  g.pipe(aged(iron,.72),[-1.301,1.771,z],[-.141,1.771,z],.061,b.n)
  g.pipe(aged(iron,.719),[-1.315,1.269,z],[.156,1.269,z],.054,b.n)
  for(const [j,[x,y,r]] of [[-1.126,1.743,.254],[-.587,1.782,.247],[-.828,1.24,.211],[-.352,1.27,.202]].entries()){
    reel(b,x,y,-.127,r,j===2?aged(m.inlay,.811):aged(copper,.797+.087*j))
    g.pipe(iron,[x,y,-.331],[x,y,-.163],.047,b.n)
  }
  g.box(aged(iron,.802),[.467,1.028,.193],[.776,.172,.537],.027)
  for(const s of sides){
    const x=.477+s*.279
    g.box(aged(m.panel,.793),[x,1.214,.174],[.103,.326,.217],.017)
    g.pipe(mill,[x-.137,1.316,.17],[x+.141,1.316,.17],.069,b.n)
  }
  g.band(copper,[.477,1.316,.17],-.218,.216,.112,0,.009,b.n*2)
  g.pipe(iron,[.817,1.312,.169],[.826,1.464,.31],.018,9)
  g.pipe(pewter,[.803,1.464,.31],[.951,1.464,.31],.028,9)
  flaps(b,[.344,1.024,.462],.091,'1324')
  push(b,[.746,1.037,.461],.039,m.accent)
  encoder(b,[.585,1.038,.462],.056,1.347)
  strand(b,aged(copper,.842),cubic([-.998,1.699,.011],[-.677,1.657,.017],[-.281,1.531,.159],[.491,1.391,.217],15),.006,6)
  for(let j=0;j<4;j++)plug(b,[-1.181+j*.231,bench,.331],leads[j])
  cashbox(b,[1.13,bench,-.113],'7 5')
  if(fine){
    for(let j=-8;j<=8;j++)g.band(aged(copper,.769),[.477,1.316,.17],j*.021-.007,j*.021+.007,.116,.107,.003,19)
    harness(b,[-1.29,2.261,z],[-.529,2.248,z],.167,tar,2,.014)
    label(b,[.454,1.096,.4615],.237,.037,'TURNS',linen,tar,true)
    g.box(ash,[1.161,1.007,.325],[.347,.123,.207],.013)
    for(let i=0;i<6;i++){
      const x=1.04+.047*i
      g.pipe(copper,[x,1.054,.289],[x+.013,1.113,.377],.013,7)
    }
  }
}

export function wireShop(b:Bench){
  if(b.theme==='alpine')patchbay(b)
  else if(b.theme==='ice')coldLine(b)
  else coils(b)
}
