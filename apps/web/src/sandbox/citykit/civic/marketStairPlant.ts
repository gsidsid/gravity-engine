// The pump bay occupies the blind corner below the high landing. The
// relief wheel, dial and strainer basket are serviced from street level.
import { type V, roll, tau } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { cord, tint } from './joinery.ts'
import { bronze, glass, silver, stripLight } from './viaductWorks.ts'
import { yard } from '../mobility/coachwork.ts'
import { at, cast, die, gun, rect, rivet, screw, side, sole, steel, top } from '../mobility/machining.ts'
import { gauge, meterBox, stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { concrete, core, duct, flange, jacket, rain, seal, stocks, stripe, tile, trace } from './marketStairStock.ts'

function portal(job:Job) {
  const {g,m,fine,ice,dry}=job
  const {frame,trim,cut}=stocks(job)
  const a=yard(job.w,job.theme,fine)
  for(const z of [1.835,3.862]) {
    const x=-2.377
    slab(g,dry?concrete:flange,[x,.184,z],.486,.28,.483,.046)
    g.box(frame,[x,1.66,z],[.229,2.777,.274],cut)
    for(const y of [.348,1.227,2.603,2.957]){
      g.box(trim,[x,y,z],[.319,.117,.346],cut)
      if(fine)for(const t of signs)rivet(job,[x-.1595,y,z+t*.092],side(-1),.025)
    }
    g.box(frame,[-1.129,2.983,z],[2.796,.228,.177],cut)
    for(const t of signs)g.beam(trim,[-1.127+1.253*t,2.338,z],[-1.127+.712*t,2.977,z],.112,.13,cut)
    if(fine) {
      g.box(seal,[x,1.89,z+.133],[.143,.677,.039],.009)
      for(let i=0;i<3;i++)g.box(i===1?stripe:cast,[x,1.673+i*.19,z+.156],[.081,.136,.015],.004)
      bleed(a,[x-.1145,2.454,z],side(-1),.56,.144,74)
    }
  }
  g.box(frame,[-2.368,3.017,2.841],[.182,.22,2.451],cut)
  if(dry) {
    for(let i=0;i<7;i++) {
      const z=2.113+i*.305
      g.box(i===4?tile:flange,[-1.13,3.198,z],[2.774,.071,.286],cut,roll(.264))
    }
    for(const x of [-2.313,-.035])g.box(trim,[x,3.107,3.015],[.105,.184,2.261],cut)
  }else {
    g.box(ice?silver:jacket,[-1.156,3.132,2.963],[2.843,.154,2.381],cut)
    for(let j=0;j<=7;j++){
      const x=-2.477+j*.38
      g.box(ice?seal:trim,[x,3.21,2.968],[.047,.063,2.357],cut)
      if(fine)for(const z of [1.969,3.847])rivet(job,[x,3.2415,z],top,.018)
    }
  }
  if(ice||dry) {
    for(let j=0;j<5;j++) {
      const y=.607+.462*j
      g.box(ice?glass:j%2?tile:frame,[-2.364,y,2.838],[.084,ice?.431:.295,1.974],cut)
      g.box(trim,[-2.361,y+.203,2.833],[.124,.058,2.023],cut)
    }
  }else {
    for(const d of signs)g.beam(trim,[-2.418+d*.039,.384,2.839+.96*d],
      [-2.418+d*.039,2.893,2.839-.96*d],.084,.073,cut)
    g.box(frame,[-2.418,1.591,2.837],[.189,.251,.25],cut)
    if(fine)rivet(job,[-2.5125,1.591,2.837],side(-1),.044)
  }
  // A backlit name and a three-step symbol share the same deep reveal.
  g.box(gun,[-1.152,2.784,3.976],[2.429,.573,.212],cut)
  g.box(trim,[-1.151,2.791,4.075],[2.355,.504,.073],cut)
  g.box(seal,[-1.149,2.797,4.115],[2.296,.448,.028],cut*.41)
  stamp(a,[-.914,2.776,4.129],forward,'MARKET',.285,m.glow)
  for(let k=0;k<3;k++)g.box(ice?m.signal:trace,[-2.127+.104*k,2.687+.084*k,4.13],[.106,.043,.02],cut*.3)
  for(const d of signs) {
    const p:V=[-1.149+d*1.185,2.794,4.086]
    g.box(flange,p,[.073,.549,.091],cut)
    if(fine)for(const t of signs)screw(job,at(p,forward,0,.197*t,.0455),forward,.033)
  }
  if(fine) {
    fretting(a,[-1.181,2.573,4.1115],forward,.673,.019,13,673)
    stripLight(job,[-1.149,2.863,1.852],sole,1.367)
    meterBox(a,[-2.373,1.273,4.105],forward,'OPEN','02')
    cord(g,seal,[-2.434,1.142,4.066],[-2.439,.835,4.087],[-2.369,.866,4.04],[-2.335,1.059,3.966],.021,11)
  }
}

function valve(job:Job) {
  const {g,fine,ice,dry}=job
  const {frame,trim,cut}=stocks(job)
  const a=yard(job.w,job.theme,fine)
  const p:V=[.637,1.197,3.972]
  g.box(frame,[.637,1.414,3.627],[.509,2.194,.641],cut)
  g.box(seal,[.637,1.694,3.952],[.441,.602,.056],cut)
  g.box(trim,[.639,1.693,3.977],[.404,.558,.043],cut)
  const axle=(d:number):V=>at(p,forward,0,0,d)
  g.pipe(steel,axle(-.137),axle(.135),.058,fine?14:7)
  g.band(dry?stripe:bronze,p,.088,.141,.189,.151,cut,fine?26:10,forward)
  for(let i=0;i<4;i++) {
    const t=tau*(i+.207)/4
    g.pipe(cast,axle(.107),at(p,forward,.177*Math.cos(t),.177*Math.sin(t),.115),.019,fine?9:6)
  }
  g.box(seal,[.642,2.224,3.946],[.413,.288,.042],cut)
  for(let j=-2;j<=2;j++)g.box(trim,[.643,2.224+j*.051,3.976],[.344,.022,.064],cut*.56)
  if(!fine) {
    g.pipe(glass,[.637,1.749,3.977],[.637,1.749,4.063],.133,9)
    return
  }
  gauge(a,[.637,1.749,4.066],forward,.133)
  screw(job,axle(.135),forward,.087)
  stamp(a,[.637,1.509,3.9985],forward,ice?'HEAT':dry?'VENT':'SUMP',.053,gun)
  for(const d of signs)for(const t of signs)screw(job,[.639+d*.164,1.693+t*.242,3.9985],forward,.021)
  chip(a,[.647,.778,3.9475],forward,.22,.077,236)
  bleed(a,[.636,1.091,3.9475],forward,.385,.24,444)
  for(const s of signs) {
    const x=.637+s*.126
    formedTube(g,s<0?rain:steel,[[x,2.466,3.833],[x,2.731,3.833],
      [x,2.935,3.512],[x,3.753,3.512]],.042,.094,9)
    for(const y of [3.15,3.554])g.box(flange,[x,y,3.316],[.108,.059,.498],.009)
  }
}

function receiver(job:Job,x:number,r:number) {
  const {g,fine,ice,dry}=job
  const {frame,trim,cut}=stocks(job)
  const z=3.494,p:V=[x,0,z],n=fine?26:9
  g.turn(ice?duct:dry?frame:rain,p,[[.323,0],[.323,.583*r],[.601,.687*r],[.837,.954*r],
    [.932,r],[2.817,r],[2.942,.928*r],[3.08,.679*r],[3.126,.276*r],[3.126,0]],n,vertical)
  g.pipe(trim,[x,3.071,z],[x,3.714,z],.194*r,fine?12:6)
  for(const y of [.954,2.767]) {
    g.band(flange,[x,y,z],-.081,.083,r+.037,r-.039,cut,n,vertical)
    g.box(gun,[x,y,z-.666*r],[1.512*r,.193,.45],cut)
  }
  if(ice) {
    for(let j=0;j<6;j++){
      const h=1.184+j*.259
      g.band(j%2?seal:core,[x,h,z],-.106,.107,r+.042,r-.036,cut,fine?20:8,vertical)
      if(fine)g.band(trim,[x,h,z],-.019,.017,r+.053,r+.023,.007,20,vertical)
    }
    for(const d of signs)g.box(trim,[x+d*r*.427,1.857,z+.974*r],[.08,1.889,.091],cut)
    g.box(frame,[x,1.864,z+r+.032],[.178,1.96,.085],cut)
    for(let j=0;j<5;j++)g.box(j===0?gun:trace,[x,1.191+j*.34,z+r+.077],[.041,.242,.019],cut*.37)
  }else {
    for(const y of [1.404,2.284])g.band(trim,[x,y,z],-.028,.033,r+.017,r-.018,cut,n,vertical)
    g.box(flange,[x,1.89,z+r-.014],[.817*r,.381,.128],cut)
    if(fine) {
      const a=yard(job.w,job.theme,true)
      stamp(a,[x,1.92,z+r+.05],forward,dry?'P6':'R12',.094)
      rust(a,[x,1.779,z+r+.05],forward,r*.632,.048,232)
      for(const d of signs)for(const t of signs)rivet(job,[x+d*r*.342,1.89+t*.127,z+r+.05],forward,.016)
      for(let j=0;j<9;j++) {
        const t=tau*j/9
        rivet(job,[x+Math.cos(t)*r,2.85,z+Math.sin(t)*r],top,.019)
      }
    }
  }
}

function plant(job:Job) {
  const {g,fine,dry,ice}=job
  const {frame,trim,cover,cut}=stocks(job)
  const a=yard(job.w,job.theme,fine)
  slab(g,dry?concrete:gun,[1.258,.198,3.197],1.998,.329,1.648,.093)
  g.box(core,[1.264,2.489,2.819],[1.898,4.368,.637],cut)
  g.box(frame,[1.266,3.737,3.436],[1.908,.368,.786],cut)
  for(const d of signs) {
    const x=1.268+d*.912
    g.box(trim,[x,2.262,3.188],[.122,3.866,.227],cut)
    g.box(flange,[x,2.441,2.291],[.071,4.577,1.423],cut)
    for(let j=0;j<7;j++) {
      const y=.547+j*.579
      g.box(tint(ice?trim:cover,.861+j*.026),[x+d*.039,y,2.308],[.042,.491,1.298],cut)
      if(fine)for(const h of signs)
        g.box(frame,[x+d*.06,y+h*.147,2.292],[.05,.056,1.16],.008)
    }
  }
  if(dry)for(const x of [1.259,1.897])receiver(job,x,.269)
  else receiver(job,1.573,.462)
  valve(job)
  if(fine) {
    for(let j=0;j<8;j++) {
      const x=.473+j*.222
      g.box(j===2?stripe:trim,[x,3.728,3.844],[.159,.162,.077],.009)
      rivet(job,[x,3.728,3.8825],forward,.021)
    }
    const xs=dry?[1.259,1.897]:[1.573]
    for(const x of xs)for(const d of signs) {
      const u=x+d*(dry?.136:.253)
      formedTube(g,ice?seal:bronze,[[u,.86,3.529],[u,.595,3.529],
        [u,.595,3.986],[u,.328,3.986]],.047,.106,11)
      g.band(trim,[u,.469,3.986],-.047,.025,.071,.033,.008,11,vertical)
    }
    die(job,frame,[1.269,4.287,3.267],forward,rect(1.591,.594),.188,.064,2)
    for(let i=0;i<6;i++)g.box(trim,[1.265,4.087+i*.079,3.277],[1.441,.036,.117],.013,roll(-.243))
    for(const s of signs) {
      formedTube(g,seal,[[.515,2.353,3.506],[.304,2.691,3.535],[.304,3.827,3.522],
        [.451,4.078,3.253],[.659,4.078,3.253]].map(([x,y,z]):V=>[1.272+(x-1.272)*s,y,z]),.032,.091,9)
    }
    chip(a,[1.322,.179,4.021],forward,.429,.083,611)
    bleed(a,[.936,.297,4.021],forward,.214,.234,733)
  }
  // Replaceable level number above the plant bay, still visible when
  // the insulated gallery screens are drawn behind the upper rail.
  g.box(gun,[1.292,4.879,4.044],[1.084,.405,.143],cut)
  g.box(frame,[1.29,4.879,4.106],[.993,.339,.061],cut)
  stamp(a,[1.292,4.867,4.1365],forward,'02',.223)
  for(const d of signs) {
    g.box(d<0?job.m.signal:trace,[1.29+d*.353,4.874,4.138],[.131,.041,.019],cut*.46)
    if(fine)rivet(job,[1.29+d*.454,4.738,4.1365],forward,.019)
  }
}

export function frontage(job:Job) {
  portal(job)
  plant(job)
}
