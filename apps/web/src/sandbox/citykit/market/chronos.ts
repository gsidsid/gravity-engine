// Passenger-deck clock service. A timing movement remains clamped open,
// a train of reference dials is being regulated, or a recovered meridian
// sensor is held on a tilt cradle with its scale facing the operator.
import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, forward, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, rust, scuffs, vent } from './fabrication.ts'
import { black, cutout, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { cashbox } from './cashbox.ts'
import { letters } from './signs.ts'
import { encoder } from './radio.ts'
import { lacquer } from './survey.ts'

const level=.937

function wheel(b:Bench,c:V,r:number,teeth:number,phase:number,s:Coating){
  const {g,fine,n}=b
  const [x,y,z]=c
  const at=(d:number,a:number,t=0):V=>[x+d*r*Math.cos(a),y+d*r*Math.sin(a),z+t]
  const d=r/teeth
  g.band(s,c,-.027,.029,r-.56*d,r*.744,.003,n*2,forward)
  g.band(aged(s,.767),c,-.04,.041,r*.241,0,.006,n,forward)
  g.pipe(aged(iron,.744),[x,y,z-.134],[x,y,z+.059],.036,n)
  g.pipe(nickel,[x,y,z+.057],[x,y,z+.083],.023,7)
  for(let j=0;j<5;j++){
    const a=phase+tau*j/5
    g.beam(aged(s,.836),at(.185,a),at(.799,a),r*.126,.041,.004)
  }
  for(let j=0;j<teeth;j++){
    const a=phase+tau*j/teeth
    const u:V=[Math.cos(a),Math.sin(a),0],v:V=[-u[1],u[0],0]
    g.box(aged(s,.928),at(1,a),[2.612*d,2.674*d,.05],fine?.003:0,[u,v,Z])
  }
  if(fine){
    g.band(aged(s,.836),c,.023,.034,r*.814,r*.791,.001,n*2,forward)
    bolt(b,[x,y,z+.083],.019)
  }
}

function face(b:Bench,c:V,r:number,hour:number,minute:number,body:Coating){
  const {g,n,fine}=b
  const light=aged(linen,1.077)
  const [x,y,z]=c
  const at=(t:number,p:number,d:number):V=>[x+r*p*Math.sin(t),y+r*p*Math.cos(t),z+r*d]
  g.band(body,c,-.38*r,.136*r,r,0,.044*r,n*2,forward)
  g.band(pewter,c,.109*r,.247*r,.932*r,.837*r,.027*r,n*2,forward)
  g.band(black,c,.116*r,.213*r,.868*r,0,.021*r,n*2,forward)
  for(let i=0;i<12;i++){
    const t=i*tau/12
    g.beam(light,at(t,.651,.213),at(t,.791,.213),r*.047,r*.033)
    if(fine&&r>.179){
      for(let k=1;k<=4;k++){
        const a=t+k*tau/60
        g.beam(haze,at(a,.743,.214),at(a,.794,.214),.003,.003)
      }
      if(i%3===0)letters(b,String(i||12),at(t,.501,.221),.143*r,light)
    }
  }
  const t=hour*tau/12+minute*tau/720,u=minute*tau/60
  g.pipe(iron,at(0,0,.194),at(0,0,.298),.083*r,10)
  g.pipe(light,at(t,-.131,.239),at(t,.513,.239),.048*r,8,.027*r)
  g.pipe(aged(b.m.accent,.866),at(u,-.221,.277),at(u,.757,.277),.034*r,8,.011*r)
  if(fine)bolt(b,at(0,0,.298),.062*r)
}

// Escapement tools on a felt mat. The sprung tweezers sit over an open
// pocket case. Different heights of brass screws have individual recesses.
function felt(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  const c:V=[x-.178,y+.019,z+.015]
  g.box(aged(lacquer,.741),[x,y+.012,z],[.786,.024,.497],.006)
  g.band(aged(brass,.731),c,0,.04,.106,0,.006,b.n*2,upright)
  g.band(linen,c,.037,.046,.091,0,.002,b.n*2,upright)
  for(const s of sides){
    g.beam(aged(nickel,.779),[x+.283,y+.041,z-.091],[x-.103+s*.016,y+.071,z+.093+s*.034],.009,.016,.003)
    const p:V=[x+.162,y+.024,z+.136*s]
    g.box(aged(ash,.789),p,[.236,.031,.091],.007)
    for(let i=-2;i<=2;i++){
      const v=x+.164+i*.041
      g.pipe(nickel,[v,y+.036,p[2]],[v,y+.047,p[2]],.012,8)
      if(fine)bolt(b,[v,y+.047,p[2]],.017,Y)
    }
  }
  g.pipe(ash,[x-.249,y+.066,z+.021],[x-.135,y+.066,z+.041],.006,7)
  g.pipe(rust,[x-.18,y+.067,z-.001],[x-.14,y+.068,z-.031],.004,6)
  if(fine){
    const u=x-.193,d=z-.148
    g.pipe(brass,[u,y+.017,d],[u,y+.073,d],.024,10)
    g.pipe(ash,[u,y+.052,d],[u-.063,y+.102,d+.091],.012,9)
    g.band(aged(m.trim,.73),[u-.063,y+.101,d+.09],-.011,.031,.049,.036,.004,12,upright)
    g.band(m.glass,[u-.063,y+.101,d+.09],-.007,.008,.039,0,.003,12,upright)
    scuffs(b,[x-.36,y+.024,z+.21],X,Y,.716,.032,42,oxide,9)
  }
}

function regulator(b:Bench){
  const {g,m,fine,tube}=b
  for(const x of [-1.132,.251,1.201]){
    shoe(b,x,-.031,.343,.861,.137,mill)
    g.box(aged(m.inlay,.695),[x,.486,-.031],[.161,.721,.664],.011)
  }
  g.box(aged(blueing,.771),[.093,.526,-.083],[2.501,.221,.353],.019)
  sill(b,[0,level,-.007],2.911,.984,aged(m.inlay,.791))
  bins(b,[.705,.237,-.009],.993,.782,3,aged(m.panel,.697))
  g.box(ash,[-.676,.517,.227],[1.091,.558,.219],.021)
  signCase(b,[-.674,.539,.347],.942,.233,'TIME',mill,linen)
  // A hinged test frame with a weighted pendulum and open ratchet train.
  const x=-.81
  g.box(aged(m.panel,.612),[x,1.619,-.183],[1.11,1.41,.216],.063)
  g.box(aged(mill,.687),[x,1.615,-.071],[.941,1.232,.097],.029)
  tube(aged(brass,.721),[[x-.486,.927,.026],[x-.486,2.241,.029],[x+.488,2.241,.023],[x+.487,.926,.026]],.024,.076)
  wheel(b,[x-.164,1.872,.083],.28,28,0,aged(brass,.738))
  wheel(b,[x+.267,1.872,.081],.151,15,0,aged(nickel,.763))
  g.pipe(aged(m.trim,.694),[x+.219,1.781,.046],[x+.107,1.173,.079],.019,11)
  g.band(aged(brass,.73),[x+.116,1.23,.071],-.047,.068,.14,0,.021,b.n*2,forward)
  face(b,[x-.216,1.375,-.002],.181,9,17,aged(m.inlay,.629))
  for(const s of sides){
    const u=x+s*.396
    g.box(ash,[u,1.085,.027],[.131,.257,.329],.011)
    boltSet(b,[u,1.087,.1915],.079,.187,.019)
  }
  cashbox(b,[1.081,level,.163],'9 8')
  jobs(b,[.667,level,-.344],1.037,['12','39','72','74'],.716)
  felt(b,[.336,level,.171])
  if(fine){
    mesh(b,[x-.541,1.635,-.032],[-1,0,0],.451,1.156,.119)
    g.box(aged(m.frame,.683),[x-.52,1.618,-.124],[.117,1.289,.301],.021)
    harness(b,[x+.36,1.973,-.183],[1.121,1.631,-.347],.289,tar,2,.011)
  }
}

function reference(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.016,2.737,.966,.134,blueing)
  g.box(aged(m.panel,.873),[.023,.495,-.079],[2.487,.798,.742],.076)
  sill(b,[0,level,.056],2.744,1.066,aged(m.trim,.78))
  cutout(b,[.849,.477,.279],.503,.484,'LOCK',aged(m.inlay,.841))
  vent(b,[-.403,.486,.292],1.283,.397,aged(m.frame,.819),7)
  g.box(aged(m.inlay,.886),[.023,1.513,-.329],[2.421,1.258,.347],.093)
  g.box(blueing,[.024,1.69,-.137],[2.343,.653,.233],.037)
  for(const [j,id] of ['PORT','LOCAL','SHIP','JUMP'].entries()){
    const x=(j-1.5)*.556
    face(b,[x,1.755,.013],.237,[2,5,9,8][j],j===2?48:34,aged(m.panel,.713))
    g.box(aged(iron,.791),[x,1.442,-.011],[.386,.094,.117],.009)
    label(b,[x,1.442,.0475],.246,.059,id,linen,tar,true)
    encoder(b,[x+.194,1.492,-.019],.047,.756*j)
  }
  g.box(aged(m.frame,.834),[.071,1.181,-.087],[1.156,.346,.251],.017)
  flaps(b,[-.141,1.208,.037],.116,'037598')
  for(let i=0;i<3;i++)push(b,[.253+.129*i,1.194,.039],.043,i===2?m.accent:pewter)
  signCase(b,[.032,2.092,-.167],1.473,.191,'SYNC',aged(m.frame,.773),m.signal)
  cashbox(b,[-.877,level,.289],'57')
  felt(b,[.193,level,.316])
  g.box(aged(m.inlay,.762),[.907,1.033,.274],[.391,.199,.399],.027)
  face(b,[.916,1.083,.469],.117,3,24,ash)
  if(fine){
    for(let i=-4;i<=4;i++)g.box(aged(m.frame,.721),[i*.219,1.525,-.493],[.131,.871,.093],.019)
    runoff(b,[-.863,1.309,-.1555],Z,.461,.266,aged(oxide,.717),15,11)
  }
}

function meridian(b:Bench){
  const {g,n,m,fine}=b
  g.box(aged(oxide,.846),[0,.058,-.021],[2.916,.116,1.064],.021)
  for(const x of [-1.189,-.479,.316,1.167]){
    cheek(b,aged(m.panel,.729),x,.168,[[.111,-.327],[.113,.379],[.887,.223],[.875,-.263]])
    g.box(ash,[x,.166,.012],[.263,.154,.816],.014)
  }
  sill(b,[0,level,.019],2.797,.931,aged(m.trim,.746))
  g.box(ash,[.014,.534,.053],[2.291,.389,.422],.029)
  signCase(b,[-.204,.517,.271],1.069,.187,'SUN',aged(m.inlay,.674),linen)
  cashbox(b,[-.981,level,.204],'22')
  felt(b,[-.231,level,.176])
  jobs(b,[-.84,level,-.294],.821,['44','46'],.673)
  const c:V=[.719,1.579,-.068]
  g.box(aged(m.frame,.867),[.715,1.034,-.049],[1.203,.2,.674],.027)
  g.band(aged(m.trim,.836),c,-.073,.097,.551,.466,.017,n*3,forward)
  g.band(aged(iron,.817),c,.064,.139,.51,.479,.007,n*3,forward)
  g.band(aged(m.inlay,.721),c,-.026,.061,.416,.359,.011,n*3,forward)
  g.pipe(nickel,[.107,1.582,-.061],[1.327,1.582,-.061],.036,n)
  g.beam(ash,[.531,1.216,-.043],[.921,1.923,-.043],.051,.087,.009)
  face(b,[.722,1.584,.002],.226,6,15,aged(m.inlay,.721))
  for(const s of sides){
    const x=.719+s*.539
    g.box(iron,[x,1.329,-.051],[.087,.647,.151],.009)
    g.pipe(ash,[x-.067,1.577,-.066],[x+.073,1.577,-.066],.081,9)
    bolt(b,[x+s*.067,1.577,-.066],.031,[s,0,0])
  }
  for(let j=0;j<(fine?36:12);j++){
    const a=tau*j/(fine?36:12)
    const at=(r:number):V=>[.719+r*Math.cos(a),1.579+r*Math.sin(a),.028]
    g.beam(tar,at(j%3?.522:.506),at(.544),.008,.009)
  }
  // A split vernier bracket and a pinhole sight are offset from the
  // rotating inner ring. Both can be locked from the operator side.
  g.box(aged(iron,.829),[.715,2.078,-.024],[.244,.132,.171],.017)
  g.pipe(mill,[.718,2.103,-.219],[.718,2.109,.191],.049,n)
  g.pipe(nickel,[.718,2.109,.156],[.718,2.109,.201],.036,11)
  g.pipe(black,[.718,2.109,.199],[.718,2.109,.207],.014,9)
  g.box(aged(brass,.681),[.196,1.578,.071],[.143,.307,.069],.011)
  for(const s of sides)bolt(b,[.198,1.578+s*.111,.1055],.021)
  encoder(b,[.194,1.582,.104],.058,.286)
  if(fine){
    for(let i=-4;i<=4;i++)g.box(aged(brass,.731),[.196+i*.013,1.519,.107],[.003,.013,.006])
    wheel(b,[1.031,1.217,.022],.094,14,.211,aged(brass,.741))
    g.pipe(iron,[1.032,1.217,-.06],[1.041,1.104,-.093],.023,9)
    encoder(b,[.967,1.032,.288],.081,1.137)
    label(b,[.568,1.039,.288],.603,.097,'ALIGN',linen,tar,true)
  }
}

export function clocks(b:Bench){
  if(b.theme==='alpine')regulator(b)
  else if(b.theme==='ice')reference(b)
  else meridian(b)
}
