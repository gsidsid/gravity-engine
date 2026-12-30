import { type Stand, stand, charcoal, cord, edge, honey, ink, iron, ivory, leather,
  rubber, sizes, teal, tin, wine } from './merchStand'
import { type Room, gun, stool, taskbar, trestle } from './refectoryKit'
import { pottery } from './refectoryKiln'
import { backshop } from './refectoryTrades'
import { darkroom, binding } from './refectoryPrint'
import { pipeBench } from './refectoryWorkshop'
import { reelHood } from './benchroomGauge'

// A low copy press with two separate steel rollers and a transverse bar.
function press(q:Stand,x:number,h:number){
  const {pipe,box,round,paint}=q
  box(iron,x,h+.068,-.982,2.237,.163,.843)
  for(const s of sizes){
    box(paint,x+s*.911,h+.679,-1.012,.19,1.136,.526)
    box(charcoal,x+s*.911,h+.571,-.761,.118,.618,.073)
    box(edge,x+s*.911,h+.38,-.726,.074,.178,.034)
  }
  box(paint,x,h+1.234,-1.03,2.183,.231,.48)
  round(tin,x,h,-1.045,[[.779,.091],[1.51,.091],[1.531,.115],[1.632,.115],[1.664,0]],12)
  pipe(honey,[x-.533,h+1.575,-1.045],[x+.343,h+1.575,-1.045],.037,12)
  box(iron,x,h+.834,-.987,1.674,.137,.669)
  for(let i=0;i<2;i++){
    const k=h+.309+i*.312
    pipe(i?rubber:tin,[x-.939,k,-.929],[x+.939,k,-.929],.153,16)
  }
  box(edge,x,h+.231,-.652,1.542,.061,.338)
  box(ivory,x,h+.262,-.656,1.259,.013,.281)
}

// A dye pot or a flanged supply valve. The gauge aperture has a rolled
// lip around a recessed dial.
function vessel(q:Stand,x:number,h:number,n:number){
  const {box,face,id,round,pipe,paint}=q
  const liquid=id===3,m=liquid?[wine,ink,teal][n]:paint
  const r=liquid?.261:.364,k=liquid?.571+.122*n:.856
  box(charcoal,x,h+.077,-.948,2*r+.181,.188,2*r+.091)
  round(m,x,h,-.961,[[.111,r*.89],[.209,r],[k,r],[k+.096,.81*r],[k+.124,0]],16)
  round(tin,x,h+k,-.961,[[-.114,.984*r],[-.087,r+.024],[-.041,r+.024],[-.021,.99*r]],16)
  if(liquid){
    round(charcoal,x,h+k,-.961,[[.084,.107],[.157,.091],[.159,0]])
    box(ivory,x,h+.308,-.709,.27,.112,.061)
    return
  }
  round(honey,x,h+k,-.961,[[.092,.084],[.443,.078],[.443,0]])
  round(wine,x,h+k,-.961,[[.327,.271],[.38,.271],[.38,.227],[.327,.227],[.327,.271]],16)
  pipe(wine,[x-.249,h+k+.35,-.961],[x+.25,h+k+.35,-.961],.026)
  pipe(wine,[x,h+k+.351,-1.21],[x,h+k+.351,-.712],.026)
  face(edge,x,h+.562,-.693,[[0,.164],[.17,.178],[.179,.143],[.133,.14]],16)
  face(ivory,x,h+.562,-.693,[[.154,.163],[.161,0]],16)
  pipe(iron,[x-.052,h+.493,-.529],[x+.041,h+.639,-.531],.011)
}

// Two film feed reels share a common transport. For the ferry slip the
// same turned stock gets rope flanges, a brake face and a bearing stand.
function transport(q:Stand,x:number,h:number,film:boolean){
  const {box,face,paint}=q
  box(iron,x,h+.072,-.975,2.373,.173,.823)
  box(paint,x,h+.627,-1.259,2.172,1.018,.372)
  for(const s of sizes){
    const a=x+s*.557,y=h+.781,r=film?.382:.469
    face(film?rubber:cord,a,y,-1.116,[[0,.392],[.398,r*.91]],18)
    face(tin,a,y,-.742,[[0,r],[.047,r],[.053,r*.928],[.032,r*.883],[.037,.069]],20)
    if(film){
      for(let i=0;i<5;i++){
        const theta=1.25664*i
        face(charcoal,a+.229*Math.cos(theta),y+.229*Math.sin(theta),-.719,
          [[0,.091],[.019,.084],[.021,0]],10)
      }
    }else box(iron,a,y-.36,-.695,.193,.664,.223)
    face(film?honey:paint,a,y,-1.121,[[0,.074],[.559,.082],[.58,.049],[.581,0]],12)
  }
  box(tin,x,h+.233,-.754,.714,.208,.409)
  for(let j=-2;j<=2;j++)box(j===-2?wine:ivory,x+j*.108,h+.227,-.549,.08,.091,.056)
}

export function workshop(r:Room){
  const {name,w,d,b}=r
  if(b.id===9)return pottery(r)
  if(name==='STILL LAB')return darkroom(r)
  if(name==='BINDING')return binding(r)
  const q=stand(b,r.x,0,w)
  const hand=name==='CHAIN FERRY'||name==='DYES'||name==='EDIT'||name==='BLUE RUN'?-1:1
  const x=hand*(w*.5-2.094),h=name==='CHAIN FERRY'?.626:.815
  if(name==='FITTING'){
    pipeBench(r,x,d-1.124)
    backshop(r,hand,x)
    return
  }
  const vesselBay=b.id===10,edit=name==='EDIT'
  trestle(r,x,d-.967,2.988,h,b.id===6?leather:tin,1.164,true)
  if(b.id===6)press(q,x,h)
  else if(edit||name==='CHAIN FERRY')transport(q,x,h,edit)
  else if(vesselBay||b.id===3){
    vessel(q,x-.389,h,1)
    stool(r,x+.68,d-1.848)
    r.box(gun,x+.71,h+.074,d-.972,.636,.157,.491)
    r.box(leather,x+.701,h+.173,d-.953,.561,.057,.418)
    if(b.id===3)vessel(q,x+.71,h+.198,2)
  }
  if(edit||name==='CHAIN FERRY')reelHood(r,x,h,edit)
  else taskbar(r,x,d-1.053,2.327,b.id===6?2.823:2.499,b.id!==6)
  backshop(r,hand,x)
}
