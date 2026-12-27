// Repaired lattice piers stand on the old iron viaduct. Copper gutters
// serve the head house and the separate lean-to over the transfer deck.
import { type V } from '../../vessel/geometry'
import { at, cast, die, gun, nickel, rivet, side, steel } from '../mobility/machining.ts'
import { bleed, fretting } from '../mobility/yardwear.ts'
import { forward, signs, vertical } from './fabrication.ts'
import { cord, tint } from './joinery.ts'
import { noise } from './wear.ts'
import { type Lift, brass, lead, spruce, strand, tar } from './marketLiftStock.ts'

function lattice(a:Lift,s:number) {
  const {g,frame,fine,skin}=a
  const b=side(s)
  for(const [lo,hi] of [[.391,4.805],[4.882,8.921]]){
    const h=hi-lo
    for(let j=0;j<5;j++){
      const z=-3.496+(j+.5)*.907
      g.box(j===2?frame:a.m.glass,[2.181*s,lo+h*.578,z],[.093,h*.763,.875],fine?.016:0)
      g.box(tint(tar,.78+.273*noise(j+h)),[2.18*s,lo+h*.093,z],[.114,.226*h,.878])
      g.box(nickel,[2.218*s,lo+h*.48,z+.443],[.119,.918*h,.057])
      if(fine)for(let i=0;i<5;i++)g.box(tint(spruce,.8+.27*noise(i+j*.223)),[2.25*s,lo+h*.094,z+.174*(i-2)],[.076,.184*h,.161],.007)
    }
    for(const y of [lo+h*.214,hi-.023])g.box(frame,[s*2.317,y,-1.236],[.22,.141,4.679])
    for(const d of signs){
      const brace=(t:number):V=>[s*(2.353+d*.087),lo+h*t,-1.239+2.311*d*(2*t-1)]
      g.beam(d>0?spruce:tar,brace(.009),brace(.991),.306,.211,fine?.021:0)
      if(fine)for(const v of signs){
        const offset:V=[.102*s,v*.089,0]
        const layer=(t:number)=>brace(t).map((n,i)=>n+offset[i]) as V
        g.beam(tint(spruce,.78+.138*v),layer(.034),layer(.966),.062,.034,.004)
      }
    }
    const pivot:V=[2.571*s,lo+h*.5,-1.239]
    if(fine){
      die(a,frame,pivot,b,[[-.427,0],[-.072,-.427],[.072,-.427],[.427,0],[.074,.427],[-.074,.427]],.107,.039,2)
      for(const d of signs)for(const t of signs)rivet(a,at(pivot,b,d*.165,t*.154),b,.031)
      bleed(a.shop,at(pivot,b,-.043,-.176),b,.121,.217,h*7)
    }else g.box(frame,at(pivot,b,0,0,-.052),[.106,.574,.547],0,b)
    g.band(brass,pivot,-.022,.063,.166,0,fine?.021:0,fine?16:8,b)
    g.band(steel,pivot,.056,.097,.111,0,0,6,b)
  }
  g.box(skin,[2.347*s,4.827,-1.238],[.391,.393,4.77])
  for(const y of [4.661,4.991,8.857]){
    g.box(gun,[2.403*s,y,-1.248],[.384,.078,4.914])
    if(fine)for(let j=0;j<21;j++)rivet(a,[2.595*s,y,-3.563+.231*j],b,.022,nickel)
  }
  // Downpipes run outside the back cleats and finish in a cast shoe.
  g.pipe(brass,[s*2.519,.26,-3.958],[s*2.519,11.719,-3.958],.078,fine?14:7)
  for(const y of [.553,3.268,4.873,8.819,10.727]){
    g.box(frame,[2.391*s,y,-3.839],[.343,.109,.327])
    g.band(gun,[2.519*s,y,-3.958],-.071,.071,.099,.056,0,fine?12:6,vertical)
  }
  g.band(cast,[2.519*s,0,-3.958],.043,.326,.118,0,fine?.018:0,10,vertical)
}

function gable(a:Lift) {
  const {g,fine,frame,skin}=a
  for(const z of [-3.749,1.162]){
    g.box(frame,[0,11.407,z],[4.893,.199,.207])
    g.box(spruce,[0,12.051,z],[.187,1.478,.19])
    for(const s of signs){
      g.box(frame,[s*2.29,10.289,z],[.158,2.449,.164],fine?.017:0)
      g.beam(tar,[s*2.471,11.49,z],[s*.077,12.818,z],.229,.206,fine?.016:0)
      g.beam(spruce,[s*.877,11.44,z],[s*2.277,10.124,z],.146,.123,fine?.012:0)
      g.beam(brass,[s*.121,11.456,z],[s*1.207,12.161,z],.098,.109)
      g.pipe(lead,[s*2.213,9.176,z],[s*2.158,11.38,z],.052,8)
      if(fine)for(const x of [.127,1.101,2.243]){
        const u=s*x
        g.box(gun,[u,11.399,z+.093],[.272,.329,.082],.016)
        for(const d of signs)rivet(a,[u+.069*d,11.394,z+.134],forward,.031)
      }
    }
  }
  for(const s of signs){
    const eave=(z:number,h:number):V=>[s*2.523,11.535+h,z]
    const ridge=(z:number,h:number):V=>[s*.027,12.926+h,z]
    g.box(tar,[s*2.352,11.523,-1.316],[.167,.236,5.374])
    g.box(brass,[s*2.542,11.507,-1.315],[.241,.177,5.532],fine?.021:0)
    for(let j=0;j<8;j++){
      const z=-4.026+(j+.5)*.677
      g.beam(tint(skin,.8+.289*noise(j*.748+s)),eave(z,0),ridge(z,0),.103,.674)
      g.beam(lead,eave(z-.337,.061),ridge(z-.337,.061),.052,.038)
    }
  }
  g.pipe(frame,[0,12.924,-4.059],[0,12.924,1.428],.097,fine?14:8)
}

export function rainTower(a:Lift) {
  const {g,fine,frame}=a
  gable(a)
  for(const s of signs) {
    lattice(a,s)
    g.beam(spruce,[s*2.287,8.227,1.294],[s*2.359,8.558,3.717],.186,.207,fine?.014:0)
    g.beam(tar,[s*2.281,8.137,1.42],[s*2.347,8.806,2.727],.131,.143)
    g.pipe(steel,[s*2.276,10.799,1.188],[s*2.339,8.662,3.668],.036,8)
    if(fine){
      g.box(lead,[s*2.274,10.771,1.267],[.243,.282,.084],.019)
      rivet(a,[s*2.274,10.767,1.309],forward,.061)
    }
  }
  for(let j=-5;j<=5;j++){
    const x=j*.465
    g.beam(tint(frame,.821+.321*noise(j)),[x,9.3,1.18],[x,8.548,4.02],.105,.462)
    g.beam(brass,[x+.225,9.35,1.181],[x+.225,8.584,4.039],.074,.032)
  }
  g.box(tar,[0,8.474,3.943],[5.148,.182,.189],fine?.018:0)
  g.box(brass,[-.34,8.516,4.082],[4.533,.139,.148],fine?.019:0)
  g.box(frame,[0,9.248,1.216],[4.879,.324,.235])
  g.pipe(brass,[-2.537,5.199,3.881],[-2.537,8.519,3.999],.048,fine?12:6)
  for(const y of [5.581,6.22,8.347])g.band(lead,[-2.537,y,3.881+(y-5.199)*.118/3.32],-.047,.047,.068,.039,0,8,vertical)
  if(fine){
    fretting(a.shop,[-1.461,8.479,4.156],forward,.994,.037,19,336)
    cord(g,strand,[2.291,11.44,1.165],[2.471,10.462,1.956],[2.478,9.519,1.57],[2.449,8.692,3.911],.024,21)
  }
}
