import { metal } from '../../port/metalwork'
import type { Station } from '../fitout/ballastKit'
import { type Yard, iron, nickel, seal, sides, steel } from './yard'

const purlin=metal.satin(0x786350),bronze=metal.satin(0xae8f5f)
const oxide=metal.enamel(0x793b27),ore=metal.grit(0x78503c)
const cable=metal.cord(0x45382d),lamp=metal.optic(0xffd6a7)

// The crane above the transfer floor serves the full pallet cages.
// This lower traveller carries empty spreader beams to the service
// bay over the ramp. It runs behind an open knee-braced guard truss,
// in front of the full-height shutter tracks at the back of the slab.
export function transferStage(b:Yard,{block,point,nut,t}:Station){
  const {fine,mid,family}=b
  const n=family===99?7:family===100?9:11
  const pitch=2.911,right=3.339,span=pitch*n,left=right-span,x=(left+right)*.5
  const pickup=right-(family===99?4:family===100?6:5)*pitch
  block(b.frame,x,span+.667,9.244,9.936,-1.416,-.161)
  block(oxide,x,span+.887,12.468,12.998,-2.847,-.443)
  const treads=[left,pickup+pitch,right]
  for(const u of treads)
    block(ore,u,.596,9.364,12.761,-2.709,-.509)
  block(iron,pickup,3.442,11.938,13.836,-2.437,-.725)
  block(ore,pickup-.233,3.966,8.457,9.378,-.722,-.277)
  // An eccentric knee, clipped back at the right to keep the driver's
  // approach and the vertical inspection marker unobstructed.
  t.beam(b.frame,point(-3.148,6.642,-.813),point(-1.622,8.168,-.813),.294,.463)
  block(iron,-3.047,.427,6.418,7.025,-.971,-.391)
  block(steel,-1.719,.493,8.017,8.234,-1.049,-.331)
  if(!mid)return
  block(steel,x+.081,span+.792,12.463,12.594,-2.576,-.317)
  block(purlin,x+.041,span+.696,9.751,9.991,-1.627,-.126)
  block(iron,x-.31,span+.061,8.694,9.084,-.799,-.246)
  block(purlin,x-.271,span+.161,8.727,8.811,-.393,-.179)
  for(let j=0;j<n;j++){
    const a=left+j*pitch,up=j%2===0
    const l=a+.139,r=a+pitch-.139
    const h=up?9.867:12.5,k=up?12.5:9.867
    t.beam(up?b.paint:purlin,point(l,h,-.578),point(r,k,-.578),.178,.546)
    if(!fine)continue
    // Inset the wear strip along the diagonal. Its two square cuts
    // stop short of the gussets and expose the rolled edge of the web.
    const lift=up?.117:-.117
    t.beam(steel,point(l+.117,h+lift,-.3),point(r-.117,k-lift,-.3),.117,.052)
    const y=up?9.976:12.463
    block(iron,a,.555,y-.132,y+.133,-.589,-.198)
    nut(bronze,a+.117,y,-.198,.077,.035)
    nut(nickel,a-.114,y,-.198,.058,.029)
  }
  for(const a of treads){
    block(purlin,a,.889,9.315,10.238,-1.553,-.262)
    block(ore,a,.939,12.224,12.672,-1.329,-.178)
    if(!fine)continue
    block(oxide,a,.347,10.133,12.407,-.634,-.328)
    t.beam(iron,point(a,10.486,-2.337),point(a,9.529,-3.294),.208,.241)
  }
  // The hoist and its supply chain are carried behind the forward
  // guard, with a continuous clear lifting path behind the top rail.
  block(iron,x-.081,span+.483,12.219,12.531,-2.984,-2.297)
  block(steel,pickup,3.591,13.502,13.923,-2.581,-.613)
  block(b.paint,pickup+.029,3.109,12.701,13.619,-.92,-.261)
  block(iron,pickup+.018,2.163,12.873,13.451,-.599,-.179)
  for(let j=0;j<(fine?4:2);j++){
    const y=12.976+j*(fine?.121:.361)
    block(purlin,pickup,2.033,y-.038,y+.043,-.259,-.118)
  }
  for(const s of sides){
    const a=pickup+s*1.367
    t.pipe(iron,point(a,12.677,-.975),point(a,12.677,-.273),.248,fine?14:8)
    if(fine)t.pipe(bronze,point(a,12.677,-.348),point(a,12.677,-.143),.152,12)
    t.pipe(cable,point(a,10.911,-2.137),point(a,12.044,-2.137),.063,fine?8:5)
    block(b.paint,a,.436,10.539,11.017,-2.486,-1.897)
    if(fine)block(bronze,a,.24,10.577,10.818,-2.003,-1.824)
  }
  block(iron,pickup,4.332,10.456,10.794,-2.537,-2.118)
  block(oxide,pickup-.022,4.411,10.366,10.521,-2.668,-1.91)
  for(const a of [left+pitch*1.5,right-pitch*1.5]){
    block(iron,a,1.685,12.337,12.598,-1.564,-1.103)
    block(lamp,a,1.497,12.298,12.374,-1.428,-1.262)
  }

  block(oxide,-2.802,.614,7.072,8.217,-1.09,-.636)
  block(iron,-2.236,4.983,8.491,8.859,-1.132,-.312)
  block(steel,-2.918,.302,6.774,7.068,-.813,-.269)
  block(ore,-2.704,.759,5.391,6.706,-1.068,-.31)
  t.beam(steel,point(-3.123,6.645,-.564),point(-1.607,8.161,-.564),.159,.063)
  // Pressure straps separate three replaceable inspection cells. Their
  // lowest edge sits outside the useful cone of the recessed diffuser.
  for(const s of sides){
    const a=.744+s*.665
    block(iron,a,.124,8.003,8.243,-1.962,-1.432)
    block(b.paint,a,.093,7.991,8.133,-1.918,-1.346)
  }
  if(!fine)return
  block(seal,-2.685,.47,5.586,6.351,-.485,-.264)
  for(let j=0;j<4;j++){
    const y=5.734+.156*j
    block(purlin,-2.685,.423,y-.041,y+.034,-.348,-.189)
  }
  for(const u of [-3.011,-2.811])nut(iron,u,6.892,-.269,.051,.037)
  for(const a of [left+.809,pickup-1.131,right-.816]){
    block(b.frame,a,.819,8.853,9.857,-.537,-.149)
    block(iron,a,.552,9.129,9.561,-.301,-.104)
    for(const s of sides)nut(nickel,a+s*.129,9.344,-.104,.073,.033)
  }
}
