// A heated barrel shell sheds ice away from the moving ropes. The brake
// and motor come out through gasketed circular access ports in its ends.
import { type V } from '../../vessel/geometry'
import { at, cast, dark, die, nickel, rect, rivet, side, steel } from '../mobility/machining.ts'
import { bleed, chip } from '../mobility/yardwear.ts'
import { forward, signs, vertical } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'
import { type Lift, amber, frost, label, porcelain, soot } from './marketLiftStock.ts'

function jacket(a:Lift) {
  const {g,fine,frame}=a
  const p:V=[0,10.773,-1.966],n=fine?48:20
  g.turn(frame,p,[[-2.512,1.527],[2.512,1.527],[2.512,1.453],[-2.512,1.453]],n/2,undefined,-1.59,1.59)
  for(let j=-2;j<=2;j++){
    const x=j*.956
    g.turn(tint(porcelain,.911+.109*noise(j)),p,[[x-.469,1.497],[x-.469,1.631],[x+.469,1.631],[x+.469,1.497]],
      n/2,undefined,-Math.PI/2,Math.PI/2)
    for(const s of signs)g.box(porcelain,[x,9.93,-1.966+s*1.56],[.934,1.686,.153],fine?.007:0)
  }
  for(const s of signs){
    const b=side(s),x=s*2.48
    // A stepped casting wraps around the maintenance opening. The lower
    // saddle closes the corner below the drive without covering its hub.
    g.band(frame,p,2.341,2.571,1.667,1.013,fine?.043:0,n,b)
    g.band(porcelain,p,2.547,2.619,1.569,1.195,fine?.032:0,n,b)
    g.band(dark,p,2.559,2.664,1.179,1.041,fine?.018:0,n,b)
    g.box(frost,[x,9.444,-1.971],[.298,.757,3.407],.084)
    for(const d of signs){
      g.box(frame,[x,9.995,-1.966+d*1.42],[.245,1.672,.421],.061)
    }
    if(fine)for(let j=0;j<18;j++){
      const t=Math.PI*j/9
      rivet(a,[2.619*s,10.773+1.413*Math.sin(t),-1.966+1.413*Math.cos(t)],b,.034,j===5?frost:nickel)
    }
  }
  for(const d of signs)g.box(frame,[0,9.224,-1.968+d*1.564],[4.833,.227,.182])
  for(let j=-2;j<=2;j++){
    const x=j*.757
    g.box(frame,[x,9.801,-.311],[.632,.801,.16],fine?.039:0)
    for(let k=0;k<6;k++)g.box(k===1&&j===-2?amber:cast,[x,9.514+.113*k,-.228],[.517,.064,.041])
  }
}

function insulation(a:Lift,s:number) {
  const {g,m,frame,fine}=a,b=side(s)
  for(const h of [2.411,6.776]){
    const p:V=[s*2.31,h,-1.386]
    const q=(x:number,y:number,z=0)=>at(p,b,x,y,z)
    // Two deep battens compress the blankets around a split observation
    // light. The lower plenum carries trace heaters beneath the seals.
    die(a,frost,p,b,rect(4.172,4.187),.212,.253,fine?4:1)
    for(let j=-1;j<=1;j++){
      const x=j*1.326
      die(a,tint(porcelain,.884+.141*noise(j*7+h)),q(x,-.795,.194),b,rect(1.296,2.347),.226,.165,fine?4:1)
      g.box(frame,q(x,-1.512,.198),[.039,.994,.279],fine?.014:0,b)
      for(const d of signs)g.box(steel,q(x,-1.517+.056*d,.225),[.021,.861,.039],0,b)
      if(!fine)continue
      for(const d of signs){
        g.box(frame,q(x+d*.401,.159,.201),[.039,.157,.084],.005,b)
        rivet(a,q(x+d*.401,.159,.2205),b,.024,nickel)
        if(j===1)bleed(a.shop,q(x+d*.401,.148,.194),b,.093,.512,347+d)
      }
      chip(a.shop,q(x-.201,-.883,.194),b,.267,.052,j+84)
    }
    die(a,dark,q(0,1.093,.127),b,rect(3.941,1.191),.174,.273,fine?4:1)
    die(a,m.glass,q(0,1.093,.149),b,rect(3.76,1.023),.072,.233,fine?4:1)
    for(const d of signs)g.box(frost,q(1.141*d,1.093,.144),[.058,.093,1.051],0,b)
    g.box(nickel,q(0,.682,.166),[.063,3.299,.048],fine?.008:0,b)
    g.box(a.light,q(0,.681,.192),[.02,3.021,.013],0,b)
    g.box(frame,q(0,1.894,.061),[.174,3.841,.217],fine?.024:0,b)
    if(fine)for(let j=-16;j<=16;j++)g.box(cast,q(j*.109,1.894,.151),[.038,.051,.17],0,b)
  }
  for(const z of [-3.439,.732]){
    g.pipe(frame,[2.481*s,.324,z],[2.481*s,8.991,z],.108,fine?14:7)
    for(const y of [.46,2.28,4.543,6.67,8.726]) {
      g.box(frost,[s*2.326,y,z],[.491,.159,.231],fine?.027:0)
      g.band(nickel,[s*2.481,y,z],-.107,.107,.147,.084,fine?.019:0,fine?14:7,vertical)
    }
  }
}

function lobby(a:Lift) {
  const {g,fine,frame,light,m}=a
  g.loft(frame,[[.097,2.436,.389,.163,0,9.526],[1.425,2.589,.407,.233,0,9.133],
    [3.962,2.58,.242,.172,0,8.578]],[0,0,0],forward)
  g.loft(porcelain,[[.079,2.384,.127,.074,0,9.945],[1.529,2.625,.182,.131,0,9.567],
    [4.122,2.607,.198,.149,0,8.842]],[0,0,0],forward)
  g.box(frost,[-.322,8.451,3.999],[4.407,.184,.168],fine?.027:0)
  g.box(soot,[-.334,8.415,4.07],[4.16,.116,.077])
  g.box(light,[-.352,8.404,4.113],[3.97,.029,.021])
  // Raised heater ducts connect to the jacket at the high end of the
  // windbreak. Paired nickel strips mark the replaceable inserts.
  for(const s of signs) {
    const x=1.726*s
    g.box(frame,[x,9.719,-.043],[.507,.786,.651],.047)
    g.beam(frost,[x,10.041,.081],[x,8.987,4.103],.166,.298,fine?.022:0)
    for(const d of signs)g.beam(nickel,[x+.087*d,10.123,.079],[x+.087*d,9.058,4.072],.027,.039)
    if(fine)for(let i=0;i<6;i++){
      g.box(frame,[x,9.991-.178*i,.412+.679*i],[.356,.131,.093],.008)
    }
  }
  for(const s of signs) {
    for(const h of s===1?[2.528,6.976]:[2.528]){
      const height=h<4?4.531:2.967
      const p:V=[s*2.496,h,2.697],b=side(s)
      g.box(frame,at(p,b,0,0,-.097),[.181,2.451,height],fine?.032:0,b)
      die(a,m.glass,p,b,rect(2.264,height-.302),.061,.189,fine?4:1)
      g.box(porcelain,at(p,b,.928,0,.025),[.071,.142,height-.178],fine?.018:0,b)
      for(const d of signs){
        const y=d*(height*.5-.233)
        g.box(frost,at(p,b,0,y,.024),[.126,2.368,.211],fine?.027:0,b)
        if(fine)for(let j=-4;j<=4;j++)rivet(a,at(p,b,j*.237,y,.087),b,.022)
      }
      if(h<4) {
        g.box(porcelain,at(p,b,0,-1.009,.063),[.161,2.338,1.433],fine?.041:0,b)
        g.box(frost,at(p,b,0,-.734,.161),[.064,1.914,.533],fine?.016:0,b)
        label(a,at(p,b,0,-.741,.193),'LIFT 04',.227,soot,b)
        for(let j=-4;j<=4;j++)g.box(cast,at(p,b,j*.199,-1.356,.153),[.027,.073,.31],0,b)
      }
    }
    g.beam(frame,[s*2.315,7.907,1.391],[s*2.388,8.382,3.69],.194,.259,fine?.025:0)
  }
}

export function snowTower(a:Lift) {
  jacket(a)
  lobby(a)
  for(const s of signs)insulation(a,s)
}
