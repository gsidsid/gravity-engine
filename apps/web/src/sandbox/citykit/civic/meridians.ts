import { metal, formedTube } from '../../port/metalwork'
import { type V, type Axes, add, mul, cross, tau, Y } from '../../vessel/geometry'
import { arc, type Job, radial, signs, vertical } from './fabrication.ts'
import { sweep } from './seating.ts'
import { blackened, bolt, cord, fastener, tint, zinc } from './joinery.ts'

const nickel=metal.turned(0xb9c1bf)
const brass=metal.satin(0xbb8e55)
const bronze=metal.satin(0x89704a)
const grit=metal.grit(0x987454)
const umber=metal.grit(0x6d5040)
const ice=metal.enamel(0xc1cccd)
const mirror=metal.glass(0x283e57)
const jacket=metal.cord(0x374c4c)
const lead=metal.turned(0x4e5c63)
const axis:V=[0,0,-.241]
const spot=(a:number,r:number,y:number)=>add(axis,radial(a,r,y))

// Three independent, evacuated survey cells have to see the sky above the
// rim of the neighbouring tower. The azimuth and the altitude of each are
// fixed by the street. Each projects an image of one moon onto its own dial.
function cell(job:Job,a:number,h:number,r:number,pitch:number) {
  const {g,m,fine}=job
  const dir=radial(a,Math.cos(pitch),Math.sin(pitch))
  const side=radial(a+Math.PI*.5)
  const t=cross(dir,side)
  const frame:Axes=[dir,side,t]
  const centre=spot(a,1.362,h)
  const p=(u:number,v:number,z:number)=>add(centre,add(mul(side,u),add(mul(t,v),mul(dir,z))))
  const cap=(a:number,x:number,z:number)=>p(Math.cos(a)*x,Math.sin(a)*x,z)
  const n=fine?40:18
  // Ceramic vacuum bottle, rubber thermal break and segmented lens seat.
  g.turn(blackened,centre,[[-1.056,0],[-1.056,.164],[-.871,.223],[-.567,.334],
    [-.503,.391],[-.298,r*.79],[-.149,r*.871],[-.12,0]],n,frame)
  g.turn(ice,centre,[[-.531,.353],[-.509,.436],[-.377,r*.814],[-.214,r*.948],
    [-.09,r],[.132,r],[.177,r-.036],[.169,r-.099],[-.041,r-.136],
    [-.143,r-.209],[-.256,r*.542],[-.304,.214],[-.304,0]],n,frame)
  g.band(nickel,centre,-.097,-.031,r+.042,r-.053,.013,n,frame)
  g.band(m.inlay,centre,.113,.188,r-.006,r-.066,.008,n,frame)
  g.turn(lead,centre,[[-.272,0],[-.233,.423],[-.127,r*.691],[.054,r-.1],
    [.116,r-.084],[.111,r-.151],[.084,r-.174]],n,frame)
  g.turn(mirror,centre,[[-.197,0],[-.152,r*.418],[-.055,r*.623],[.093,r-.155],[.109,r-.14]],n,frame)
  // Gimballed focal stop, hood and radial vanes ahead of the primary.
  g.turn(m.panel,centre,[[-.224,0],[-.224,.049],[.246,.042],[.285,.099],[.373,.127],
    [.439,.115],[.481,.064],[.484,0]],n/2,frame)
  g.band(m.glow,centre,.386,.421,.134,.104,.004,n/2,frame)
  g.pipe(lead,p(0,0,.472),p(0,0,.512),.043,9)
  for(let j=0;j<3;j++) {
    const b=(j+.081)*tau/3
    g.pipe(nickel,cap(b,.103,.334),cap(b,r-.042,.127),.014,7)
    if(fine)g.pipe(zinc,cap(b,.093,.29),cap(b+.032,r-.051,.132),.009,6)
  }
  for(const s of signs) {
    const key:V=spot(a,.161,h-.513)
    const yoke=p(s*(r+.063),0,-.069)
    g.pipe(lead,p(s*(r-.044),0,-.073),p(s*(r+.101),0,-.073),.091,10)
    g.pipe(m.accent,p(s*(r+.093),0,-.073),p(s*(r+.143),0,-.073),.078,10,.056)
    const knee=add(key,mul(side,s*(r-.081)))
    g.beam(m.inlay,key,knee,.124,.142,fine?.027:0)
    g.beam(ice,knee,yoke,.148,.111,fine?.039:0)
    g.beam(jacket,add(key,[0,-.618,0]),p(s*(r-.099),0,-.274),.083,.081)
    if(fine) {
      const base=add(key,mul(side,.238*s))
      cord(g,jacket,base,add(base,[0,-.592,0]),add(yoke,[0,-.448,0]),yoke,.021,12)
      g.pipe(nickel,p(s*(r+.137),0,-.073),p(s*(r+.155),0,-.073),.042,6)
    }
  }
  if(!fine)return
  for(let j=0;j<24;j++) {
    const b=j*tau/24
    const frame:Axes=[add(mul(side,Math.cos(b)),mul(t,Math.sin(b))),add(mul(side,-Math.sin(b)),mul(t,Math.cos(b))),dir]
    g.box(j%6===0?m.accent:lead,cap(b,r+.009,.066),[.074,.038,.148],.006,frame)
    g.pipe(bolt,cap(b,r-.035,.177),cap(b,r-.035,.194),.014,7)
    if(j%2===0) {
      g.beam(jacket,cap(b,r-.015,-.158),cap(b,.378,-.53),.048,.058)
      g.beam(j%6?nickel:m.glow,cap(b,r-.121,.102),cap(b,r-.161,.116),.012,.013)
    }
  }
}

export function transit(job:Job) {
  const {g,m,fine,w}=job
  const n=fine?48:18
  g.turn(lead,axis,[[.014,0],[.014,1.119],[.078,1.159],[.187,1.152],[.234,1.081],
    [.273,.864],[.407,.821],[.637,.564],[.724,.532],[.725,0]],n,vertical)
  g.band(nickel,axis,.147,.191,1.179,1.13,.008,n,vertical)
  g.turn(m.panel,axis,[[.707,.527],[.863,.533],[1.279,.357],[1.347,.281],
    [3.623,.251],[4.184,.169],[4.293,.122],[4.417,.119],[4.422,0]],n,vertical)
  g.band(blackened,axis,.749,.839,.548,.501,.014,n,vertical)
  g.pipe(m.inlay,spot(0,0,4.392),spot(0,0,4.892),.068,12,.039)
  g.pipe(m.glow,spot(0,0,4.798),spot(0,0,4.961),.052,10,.024)
  w.lamp(spot(0,0,4.928),m.glow[0],.662,-.376)
  for(const [a,h,r,pitch] of [[-.793,2.498,1.086,.413],[1.071,2.138,.919,.211],[3.107,3.687,1.222,.673]]) {
    cell(job,a,h,r,pitch)
    g.band(m.inlay,axis,h-.567,h-.439,.339,.178,.013,n,vertical)
    const step=radial(a+Math.PI/2)
    const frame:Axes=[Y,radial(a),step]
    g.loft(ice,[[.037,.356,.371,.142,1.096],[.194,.389,.373,.143,1.096],
      [.286,.364,.326,.136,1.054],[.649,.261,.187,.087,.794],[1.241,.128,.114,.063,.35]],axis,frame)
    g.beam(m.accent,spot(a,1.449,.192),spot(a,1.041,.656),.041,.129)
    for(const s of signs) {
      const t=a+s*.847
      const u=spot(t,.287,h-.548)
      formedTube(g,s>0?jacket:lead,[u,spot(t,.491,h-.559),spot(t,.439,1.082),spot(t,.616,.417)],.044,.084,fine?10:6)
      if(fine) {
        const p=spot(a,1.362,.331)
        const head=add(p,mul(step,s*.167))
        g.pipe(lead,add(head,[0,-.125,0]),head,.048,8)
        fastener(g,head,.035,true)
        g.beam(zinc,add(spot(a,1.209,.13),mul(step,.282*s)),add(spot(a,.578,.821),mul(step,.13*s)),.057,.041)
      }
    }
  }
  if(fine)for(let j=0;j<18;j++) {
    const a=tau*j/18
    g.beam(jacket,spot(a,.512,.882),spot(a,.359,1.258),.064,.029)
    g.beam(ice,spot(a,.806,.401),spot(a,.559,.639),.047,.089)
    g.beam(j%3===0?m.signal:m.frame,spot(a,1.084,.228),spot(a,1.144,.192),.037,.072)
  }
}

export function stoneBench(job:Job,a:number,b:number) {
  const {g,m,fine}=job
  const r=3.632
  const n=fine?16:8
  const o:V=[0,0,0]
  sweep(g,umber,o,[[r-.272,.032],[r+.343,.032],[r+.289,.189],[r-.196,.189]],a,b,n)
  sweep(g,grit,o,[[r-.193,.177],[r+.262,.177],[r+.247,.417],[r-.209,.411]],a+.026,b-.033,n)
  arc(g,bronze,[0,.423,0],r,.544,.064,a+.01,b-.01,n)
  const count=fine?9:4
  for(let j=0;j<count;j++) {
    const c=a+(b-a)*j/count,d=c+(b-a)/count
    const stone=tint(j===5?grit:metal.grit(0xbfa388),1+.073*Math.cos(3.571*j))
    sweep(g,stone,o,[[r-.282,.431],[r+.318,.431],[r+.33,.472],[r+.294,.497],
      [r-.274,.496],[r-.304,.478],[r-.305,.457]],c+.002,d-.002,3)
    if(j%2===0&&fine) {
      g.beam(m.inlay,radial(c+.034,r-.266,.353),radial(d-.034,r-.266,.348),.069,.15,.012)
      for(const t of [c+.032,d-.032])g.pipe(brass,radial(t,r-.242,.354),radial(t,r-.179,.354),.037,8)
    }
  }
}
