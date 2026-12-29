import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, glass, gun, milk, nickel, pair, seal, soot, warm } from './kit'
import { downlight } from './houseWash'

const stone=metal.grit(0x383333),claret=metal.enamel(0x682937)
const brass=metal.turned(0xd1a964),silk=metal.optic(0xf2c986)

// A narrow fluted brass pilaster grows out of a three-step stone plinth.
// Its capital widens above the programme rail, within the glazing rebate.
function jamb(b:Rig,x:number,end:boolean){
  const {p,box,fine}=b,d=p.depth
  box(bronze,x,1.522,d+.065,end?.116:.093,2.802,.109)
  box(stone,x,.209,d+.074,.197,.4,.216)
  box(bronze,x,.416,d+.089,.177,.071,.152)
  box(stone,x,.479,d+.081,.144,.084,.138)
  box(brass,x,1.518,d+.124,.039,2.051,.041)
  box(bronze,x,2.523,d+.09,.152,.134,.147)
  box(nickel,x,2.577,d+.096,.194,.062,.164)
  if(!fine)return
  for(const s of pair)box(nickel,x+s*.039,1.523,d+.117,.009,1.976,.021)
  box(gun,x,.121,d+.177,.158,.018,.025)
}

// Enamel burgundy and limestone, with a short reflected return in the sill.
function bay(b:Rig,x:number,width:number,i:number){
  const {p,box,rod,fine}=b,d=p.depth
  const w=width-.17
  box(stone,x,.228,d+.027,w+.031,.384,.127)
  box(claret,x,.259,d+.086,w-.013,.257,.061)
  box(bronze,x,.398,d+.091,w+.02,.081,.084)
  box(nickel,x,.441,d+.04,w+.064,.039,.224)
  box(claret,x,2.847,d+.044,w+.052,.541,.137)
  box(bronze,x,2.606,d+.085,w+.036,.074,.141)
  if(!fine)return
  const run=w*.5-.048
  rod(brass,[x-run,.168,d+.117],[x+run,.168,d+.117],.009,7)
  const q=x+(i%2?-1:1)*(run-.182)
  for(let j=0;j<3;j++)box(bronze,q+j*.052,.257,d+.115,.018,.09+.037*j,.024)
}

// One stepped frieze for the entire house. The two shallow outer trays
// line up with the capitals, the centre breaks forward over the pavement.
function crown(b:Rig){
  const {p,box,rod,mid:x,span:w,fine}=b,d=p.depth
  const width=w*(p.scheme===1?.58:.69)
  box(stone,x,3.043,d+.105,w+.07,.161,.115)
  box(bronze,x,3.12,d+.149,w+.104,.043,.089)
  box(gun,x,2.847,d+.136,w-.17,.201,.103)
  box(brass,x,2.918,d+.182,w-.196,.041,.074)
  box(claret,x,2.812,d+.199,width,.173,.109)
  box(brass,x,2.731,d+.241,width+.041,.038,.073)
  const a=width*.316
  box(stone,x,2.716,d+.203,2*a,.144,.089)
  box(bronze,x,2.711,d+.262,2*a+.024,.152,.056)
  box(seal,x,2.69,d+.289,2*a-.098,.079,.028)
  rod(silk,[x-a+.08,2.685,d+.307],[x+a-.08,2.685,d+.307],.018,9)
  for(const s of pair){
    const u=x+s*(width*.5+.097),v=x+s*(w*.5-.157)
    rod(warm,[u,2.806,d+.191],[v,2.806,d+.191],.018,9)
    box(bronze,u,2.839,d+.192,.072,.18,.099)
    if(fine){
      box(nickel,v,2.831,d+.177,.043,.179,.065)
      box(brass,x+s*(a+.072),2.835,d+.251,.029,.102,.026)
      box(nickel,x+s*(a+.124),2.844,d+.25,.022,.085,.021)
    }
  }
}

function entry(b:Rig,u:number){
  const {p,box,rod,t,at,fine}=b
  const {depth:d,door:x,hand:h,entry:e}=p
  // The outer pair of stiles carry a stepped half-vault. Each light
  // faces inward across the reveals, out of the admission queue.
  for(const s of pair){
    const v=x+s*(e*.5-.098)
    box(stone,v,1.299,d-.053,.129,2.557,.407)
    box(bronze,v,1.358,d+.129,.093,2.599,.093)
    box(nickel,v,.166,d+.145,.146,.273,.165)
    box(brass,v,2.412,d+.156,.159,.192,.143)
    box(seal,v,1.331,d+.172,.052,2.014,.025)
    box(silk,v,1.367,d+.185,.019,1.822,.015)
    if(fine){
      box(claret,v,1.385,d-.192,.139,2.049,.139)
      rod(nickel,[v,.911,d+.237],[v,1.386,d+.237],.016)
      for(const y of [.938,1.36])rod(bronze,[v,y,d+.165],[v,y,d+.243],.021,9)
    }
  }
  box(claret,x,2.804,d+.06,e+.038,.709,.143)
  for(let j=0;j<3;j++){
    const w=e+.128-j*.245,z=d+.131+.051*j,y=2.826-j*.144
    box(stone,x,y,z,w,.159,.154)
    box(j===0?brass:bronze,x,y+.043,z+.061,w+.018,.044,.087)
  }
  box(milk,x,2.486,d+.313,.827,.029,.026)
  box(brass,x,3.044,d+.137,.651,.043,.066)
  box(nickel,x,3.092,d+.128,.434,.029,.05)

  // A bowed admission case with dark glass returns, a small bronze
  // speaking diaphragm, a collection tray and a slot for the ticket roll.
  const first=t.pos.length
  box(stone,u,1.581,d+.019,.647,3.132,.138)
  box(claret,u,.544,d+.092,.568,.876,.114)
  box(bronze,u,.141,d+.12,.621,.108,.153)
  const a=at(u,1.683,d)
  t.loft(bronze,[[.067,.309,.71,.021],[.169,.265,.662,.026]],a,ahead)
  t.loft(glass,[[.113,.279,.644,.023],[.187,.213,.59,.019]],a,ahead)
  for(const s of pair){
    box(brass,u+s*.247,1.689,d+.166,.035,1.328,.079)
    if(fine)box(nickel,u+s*.267,.597,d+.152,.018,.746,.041)
  }
  box(bronze,u,1.044,d+.173,.661,.126,.334,.015)
  box(stone,u,1.11,d+.191,.674,.04,.35,.012)
  box(nickel,u,.941,d+.152,.312,.124,.081)
  box(soot,u,.956,d+.192,.263,.038,.028)
  if(fine){
    box(brass,u,.932,d+.218,.284,.017,.079)
    box(milk,u+h*.092,.972,d+.206,.039,.008,.006)
  }
  const y=1.566
  rod(bronze,[u,y,d+.171],[u,y,d+.232],.121,20,.111)
  rod(seal,[u,y,d+.224],[u,y,d+.241],.089,19)
  if(fine)for(let j=-2;j<=2;j++)box(brass,u,y+.034*j,d+.242,
    2*Math.sqrt(.093**2-(j*.034)**2),.009,.009)
  box(bronze,u,2.334,d+.137,.657,.142,.291)
  box(silk,u,2.262,d+.236,.461,.036,.064)
  for(let j=0;j<3;j++)box(j===1?claret:brass,u,2.439+j*.132,d+.098-j*.015,
    .574-.146*j,.159,.139-.025*j)
  downlight(b,first,u,2.249,d+.26,.464)
}

export const coda={jamb,bay,crown,entry}
