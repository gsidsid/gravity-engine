import { metal } from '../../port/metalwork'
import { type Axes, X, Y, Z } from '../../vessel/geometry'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { slab, pad, intake, treated, cast, weld, recess, safety } from './armour'

const scale=metal.grit(0x776556)
const oxide=metal.enamel(0x8d412d)
const shell=metal.ceramic(0xad9373)
const black=metal.carbon(0x28282a)
const slope=Math.SQRT1_2
const fins:Axes=[X,[0,slope,slope],[0,-slope,slope]]

// Two independent suction beds straddle the centre service passage.
// Four deep lattice girders carry the shades and the inspection rail.
function girder(d:Yard,x:number,bank:number) {
  const {box,t,mid,fine}=d
  const cap=bank===0?oxide:d.lip
  box(cast,x,14.492,223.36,2.284,1.266,123.247)
  box(cap,x,19.796,223.294,2.667,1.632,123.853)
  box(black,x,18.015,223.261,1.825,1.058,122.693)
  for(let j=0;j<=6;j++){
    const p=163.18+j*20.06
    box(j===0||j===6?d.hull:cast,x,17.332,p,1.883,5.68,1.637)
    if(j===6)continue
    // Each diagonal has its own seat on the chord. The toe includes
    // the projected half-thickness of the cut at 45 degrees, so the
    // two webs never occupy the same plane at the foot of the post.
    for(const q of sides){
      const a=p+(q<0?0:20.06)
      t.beam(treated,[x,15.222,a-q*.421],[x,19.221,a-q*4.42],.974,1.116)
    }
    if(mid) {
      const a=p+10.03
      for(const q of sides)
        t.beam(weld,[x,14.997,a+q*.274],[x,19.284,a+q*4.561],.64,.946)
      box(cast,x,20.604,a,2.785,.353,1.943)
      if(fine)for(const s of sides)
        box(zinc,x+s*.947,20.779,a,.322,.156,.861)
    }
  }
  if(mid)for(const q of sides)box(ink,x+q*1.334,19.869,223.294,.218,.626,120.614)
}

function sunRack(d:Yard,s:number) {
  const {box,t,mid,fine}=d
  const x=s*15.55
  girder(d,s*8.071,0)
  girder(d,s*23.029,1)
  // A real return under every bank. The coarse drawing still shows
  // the sky gaps, ochre filter frames and dark wells between banks.
  for(let j=0;j<4;j++){
    const p=178.176+30.044*j
    box(black,x,14.221,p,13.267,.742,28.079)
    box(recess,x,14.556,p,11.932,.316,26.836)
    box(d.hull,x,17.218,p-14.548,14.531,4.513,1.385)
    const n=mid?8:5
    for(let i=0;i<n;i++) {
      const z=p+((i+.5)/n-.5)*27.577
      t.box(j===2&&s<0?oxide:scale,[x,18.226,z],
        [14.147,.586,mid?3.67:4.214],0,fins)
      if(fine) {
        // Replaceable hard edge seated on the sunward tip of the fin.
        t.box(weld,[x,17.12,z+1.384],[12.921,.341,.295],0,fins)
      }
    }
    if(!mid)continue
    box(cast,x,16.751,p,1.047,1.34,29.257)
    for(const q of sides){
      box(safety,x+q*4.181,19.344,p-14.635,3.747,.454,1.696)
      if(fine)box(weld,x+q*4.232,19.569,p-14.576,1.713,.09,1.278)
    }
  }
  box(d.hull,x,17.428,283.427,14.552,5.141,2.053)
  intake(d,x,17.476,284.4535,10.917,2.744,7)
}

// The west plenum takes two outsize sand filters. The east side
// exposes the split return pipe beneath the lighter compressor hood.
function separator(d:Yard,x:number,z:number,w:number,D:number,top:number,fan:boolean) {
  const {box,mid,fine}=d
  pad(d,x,z,w,D,13.857,15.596,2.331,cast,.284)
  pad(d,x,z,w-.841,D-.866,15.446,top,2.06,fan?oxide:d.spine,.531)
  const f=z+(D-.866)*.5
  intake(d,x,top-1.973,f,w-5.586,2.261,7)
  pad(d,x,z,w-2.742,D-4.811,top-.164,top+.221,1.393,recess)
  const n=fan?3:2
  const pitch=(D-6.741)/n
  for(let i=0;i<n;i++){
    const p=z+pitch*(i-(n-1)*.5)
    box(fan?shell:treated,x,top+.26,p,w-3.846,.384,pitch-1.01)
    box(ink,x,top+.474,p,w-5.539,.159,pitch-2.547)
    if(!mid)continue
    const count=fine?10:5
    for(let k=0;k<count;k++) {
      const q=p+(pitch-2.768)*((k+.5)/count-.5)
      box(fan?weld:scale,x,top+.562,q,w-5.136,.384,(pitch-2.852)*.52/count)
    }
    for(const s of sides){
      box(fan?d.feature:oxide,x+s*(w*.5-.451),top-1.479,p,.376,1.926,pitch-1.388)
      if(fine)box(zinc,x+s*(w*.5-.257),top-1.292,p,.168,.191,pitch-2.412)
    }
  }
}

function returns(d:Yard){
  const {box,t,mid,fine}=d
  const n=fine?16:mid?12:8
  for(const s of sides){
    const x=30.022+s*2.128
    t.pipe(s<0?shell:oxide,[x,16.499,199.844],[x,16.499,277.281],1.422,n)
    box(black,x,14.896,237.419,1.711,1.88,72.343)
    for(let k=0;k<5;k++){
      const p=207.645+k*15.109
      t.pipe(cast,[x,16.499,p-1.027],[x,16.499,p+1.031],1.692,n)
      if(mid){
        box(weld,x,15.209,p,3.658,2.652,1.443)
        if(fine)for(const a of sides)
          box(zinc,x+a*1.531,16.54,p,.376,.568,.817)
      }
    }
  }
  slab(d,[30.167,16.546,10.411,5.588,[.392,.392,1.431,1.431]],275.209,282.468,cast,.224,weld)
  intake(d,30.167,16.772,282.468,7.567,2.549,7)
  // A short riser chamber couples the two different filter depths.
  for(const s of sides){
    const x=-33.552+s*3.473
    t.pipe(s<0?d.lip:oxide,[x,16.452,221.312],[x,16.452,245.44],1.767,n)
    if(mid)t.pipe(cast,[x,16.452,229.106],[x,16.452,232.232],2.073,n)
  }
}

const rust = metal.grit(0x91472f)
const basalt = metal.grit(0x51483e)
const bronze = metal.satin(0x86664c)
const felt = metal.carbon(0x1f2120)
const iron = metal.carbon(0x464346)
const linerStock = metal.grit(0x837668)
const gauge = [174.731,220.49,279.636]

// Recover grit from the shade beds before it reaches the passenger
// intakes. The large main has a two-piece joint with a dark gasket.
// Only the lower bolts are exposed; the top keys into the steel saddle.
function union(d:Yard,z:number) {
  const {t,mid,fine}=d
  const x=-2.768, y=12.089
  const n=fine?20:mid?14:10
  t.turn(basalt,[x,y,z],[
    [-1.067,0],[-1.067,.811],[-.932,.946],[.932,.946],[1.067,.811],[1.067,0],
  ],n,[Z,X,Y])
  t.pipe(felt,[x,y,z-.197],[x,y,z+.197],1.071,n)
  for(const s of sides){
    const p=z+s*.304
    t.pipe(s<0?iron:bronze,[x,y,p-.139],[x,y,p+.139],1.128,n)
  }
  d.box(cast,x,13.153,z,1.171,1.242,1.334)
  if(!mid)return
  // Through-bolts follow the flange pitch circle on the visible arc.
  for(let i=-2;i<=2;i++){
    const a=i*Math.PI*.2, u=x+.993*Math.sin(a), h=y-.993*Math.cos(a)
    t.pipe(zinc,[u,h,z-.513],[u,h,z+.514],.066,6)
    if(fine)t.pipe(cast,[u,h,z+.412],[u,h,z+.547],.09,6)
  }
  for(const s of sides){
    const p=z+s*.797
    t.pipe(s<0?oxide:scale,[x,y,p-.048],[x,y,p+.048],.969,n)
  }
}

// The central roof is higher than the two leaves. Use the pocket
// below the glass for independent suction and return pipes, terminating
// them inside clipped header boxes either side of each existing girder.
function recovery(d:Yard) {
  const {box,t,mid,fine}=d
  const n=fine?24:mid?16:10
  box(black,-.056,13.697,229.781,9.796,.559,133.404)
  box(basalt,.103,12.936,229.723,1.766,1.502,132.443)
  const seams=[168.281,197.663,248.364,289.479]
  for(let j=0;j<4;j++){
    const a=j?gauge[j-1]+2.426:163.97
    const b=j===3?295.381:gauge[j]-2.426
    const k=seams[j], c=(a+b)*.5
    t.pipe(rust,[-2.768,12.089,a],[-2.768,12.089,b],.824,n)
    t.pipe(scale,[2.737,12.296,a],[2.737,12.296,b],.558,n)
    union(d,k)
    t.pipe(cast,[2.737,12.296,k+.63],[2.737,12.296,k+1.616],.731,n)
    box(iron,2.737,13.04,k+1.082,.879,1.171,.744)
    for(const s of sides){
      // Both rails stop short of the existing lights on the crossheads.
      box(iron,s*4.704,12.878,c,.592,1.842,b-a+.716)
      if(mid)box(s>0?scale:oxide,s*4.684,11.948,c,.379,.196,b-a+.556)
      const p=s<0?a:b
      slab(d,[0,12.378,8.962,2.844,[.814,.814,.126,.126]],p-.608,p+.608,
        j===1&&s>0?rust:iron,mid?.117:0,scale)
      if(!mid)continue
      const q=p-s*.593
      box(black,.074,11.989,q,2.425,1.364,.169)
      box(oxide,.031,12.023,q-.078*s,1.948,.823,.14)
      if(fine)for(const e of sides)
        box(zinc,.092+.621*e,11.997,q-.154*s,.102,.536,.127)
    }
    if(!mid)continue
    // A slotted transport beam ends before each joint box. The heel of
    // each runner bears on the central steel channel above it.
    box(felt,.079,12.088,c,1.451,.301,b-a-1.523)
    for(const s of sides)box(treated,.079+s*.624,11.938,c,.263,.258,b-a-1.777)
    if(fine)for(let i=0;i<Math.ceil((b-a)/8.4);i++){
      const p=a+1.3+(b-a-2.6)*(i+.5)/Math.ceil((b-a)/8.4)
      box(iron,2.737,12.991,p,1.512,1.038,.36)
      t.pipe(oxide,[2.737,12.296,p-.134],[2.737,12.296,p+.134],.633,n)
    }
  }
}

// One transverse bleed from the short west cyclone. The offset clears
// the pier and takes the line under the light trough, then back into
// the vacuum main. Each mitre seats in its own replaceable knock-out.
function bleed(d:Yard) {
  const {t,box,mid,fine}=d
  const y=11.483, a=286.383, b=a+5.083, n=fine?18:mid?12:8
  pad(d,-31.531,a,3.851,4.663,11.079,12.852,.741,basalt)
  pad(d,-31.531,a,2.977,3.527,10.887,11.261,.529,iron)
  t.pipe(rust,[-31.164,y,a],[-21.557,y,a],.407,n)
  t.pipe(rust,[-21.557,y,a],[-16.474,y,b],.407,n)
  t.pipe(rust,[-16.474,y,b],[-3.839,y,b],.407,n)
  // Deep tee into the main. The housing is on the inboard side of
  // the luminous gutter, leaving the full strip visible to the floor.
  slab(d,[-3.743,11.997,2.767,2.187,[.483,.483,.177,.177]],b-.721,b+.721,cast,.112,scale)
  for(const [x,z] of [[-21.557,a],[-16.474,b]]){
    pad(d,x,z,1.638,1.653,10.946,12.16,.471,iron)
    box(bronze,x,12.314,z,.951,.756,.883)
    if(mid)box(oxide,x,10.973,z,.986,.202,.836)
  }
  if(!mid)return
  for(const [x,z] of [[-26.271,a],[-9.382,b]]){
    t.pipe(felt,[x-.203,y,z],[x+.203,y,z],.521,n)
    box(cast,x,12.154,z,.564,1.213,.531)
    for(const s of sides){
      const p=x+s*.244
      t.pipe(s<0?scale:bronze,[p-.091,y,z],[p+.091,y,z],.587,n)
    }
    if(fine)for(const s of sides)
      t.pipe(zinc,[x-.423,y-.381,z+s*.312],[x+.423,y-.381,z+s*.312],.068,6)
  }
}

// Transverse hangers take both roof leaves through to the strap below
// the main. The toe of the strap is 93 mm above the original soffit low
// point. Its open triangular knees have 1:1 faces in elevation.
function gantry(d:Yard,z:number,reverse:boolean) {
  const {t,box,mid,fine}=d
  box(cast,0,10.997,z,54.096,.306,1.073)
  for(const s of sides){
    const x=26.186*s
    box(d.spine,x,11.965,z,1.113,1.83,1.256)
    for(const r of [5.274,9.164,23.958]){
      const a=s*r, y=r<6?12.954:12.735
      const dx=s*(r<6||reverse?1:-1)*(y-11.061)
      t.beam(r<6?oxide:linerStock,[a,11.061,z],[a+dx,y,z],.354,.796)
    }
    if(!mid)continue
    box(black,s*5.013,11.745,z,.382,1.527,.708)
    box(reverse?oxide:scale,s*17.11,11.167,z,15.489,.303,.826)
    for(const h of [1.246,10.793,25.986]){
      const p=s*h
      box(h>20?oxide:d.lip,p,11.006,z,.725,.415,1.301)
      if(fine)for(const k of sides)
        box(zinc,p,10.798,z+k*.398,.426,.068,.17)
    }
  }
}

// Raking prefilters over the moving walks. A deep black well remains
// visible between independent 45-degree blades. Each bank has a long
// pressure lip and a short removable cassette at the service end.
function suction(d:Yard,s:number,z:number,depth:number,long:boolean) {
  const {box,t,mid,fine}=d
  const x=s<0?-23.898:21.262
  const width=s<0?14.728:12.66
  const direction=long?s:-s
  pad(d,x,z,width,depth,11.986,12.793,1.846,felt)
  for(const e of sides){
    const a=x+e*(width/2-.753)
    t.loft(s===e?rust:iron,[
      [a-.635,.792,depth/2-.264,.652],
      [a+.635,.792,depth/2-.264,.652],
    ],[0,11.881,z])
    if(mid)box(e===s?bronze:scale,a,11.063,z,.816,.178,depth-2.093)
  }
  const w=width-2.419, n=long?7:5
  const top=z+direction*(depth/2-2.586)
  box(s<0?basalt:d.spine,x,11.72,top,w,1.342,3.791)
  box(black,x,11.04,top,w-1.7,.227,2.356)
  const pitch=(depth-6.26)/n
  const axes:Axes=[X,[0,slope,direction*slope],[0,-direction*slope,slope]]
  for(let i=0;i<n;i++){
    const p=z+direction*((i+.5)*pitch-depth/2+1.137)
    t.box(i===0?oxide:s>0?iron:scale,[x,11.739,p],[w,.208,1.953],0,axes)
    if(fine){
      // Stainless sacrificial strip at the downstream edge of the vane.
      t.box(treated,[x,11.093,p+direction*.646],[w-.431,.282,.213],0,axes)
    }
  }
  if(!mid)return
  for(const h of sides){
    const a=x+h*(w*.342)
    box(h===s?oxide:linerStock,a,10.961,top,1.517,.166,1.418)
    if(fine)for(const e of sides)
      box(ink,a+e*.377,10.866,top,.171,.105,1.129)
  }
}

// Each column already carries twin drain lines on the outside and a
// single compression knee inside. Add a separable strainer chest around
// those lines and a broad second pair of legs behind the steel shoe.
function pier(d:Yard,s:number,z:number,j:number) {
  const {box,t,mid,fine}=d
  const x=35.716*s
  const axes:Axes=[[s,0,0],Y,[0,0,s]]
  const casing=j===1?rust:basalt
  t.loft(casing,[
    [-.628,1.174,2.864,.608],[.388,1.174,2.864,.608],[.554,1.008,2.698,.511],
  ],[x,6.779,z],axes)
  box(felt,36.253*s,6.828,z,.178,1.391,3.758)
  // Two braces reach the existing girder outside the 50 m clear aisle.
  box(cast,30.588*s,7.826,z,1.439,5.293,4.664)
  box(iron,26.212*s,11.071,z,1.419,1.113,4.847)
  for(const e of sides){
    const p=z+2.059*e
    t.beam(j===1?oxide:linerStock,[30.249*s,6.597,p],[26.023*s,10.823,p],.621,.425)
    box(iron,s*35.249,3.888,p,1.104,4.932,.481)
    box(rust,29.973*s,6.354,p,.682,.958,.926)
    if(!mid)continue
    box(oxide,s*35.739,4.243,p,.336,2.882,.561)
    box(zinc,s*35.923,4.279,p,.164,1.775,.202)
    const at=z+e*1.141
    t.pipe(bronze,[s*35.734,4.177,at],[s*35.734,4.673,at],.419,fine?14:9)
    t.pipe(black,[s*35.734,4.306,at],[s*35.734,4.527,at],.447,fine?14:9)
    if(fine){
      box(treated,s*30.212,5.882,p,.592,.34,1.082)
      t.beam(cast,[30.106*s,6.603,p+.19*e],[26.221*s,10.488,p+.19*e],.291,.229)
      box(safety,s*36.267,6.723,z+e*2.219,.131,1.262,.337)
    }
  }
  if(mid){
    for(let i=-2;i<=2;i++)
      box(i===-2?bronze:treated,s*36.337,6.828+i*.232,z,.173,.105,3.447)
    box(cast,s*35.268,2.274,z,1.544,1.271,4.099)
    box(iron,s*36.037,2.272,z,.224,.724,3.386)
    if(fine)for(const e of sides)
      box(safety,s*36.155,2.263,z+e*1.487,.171,.608,.211)
  }
}

function passengerPlant(d:Yard) {
  recovery(d)
  bleed(d)
  for(const [a,b] of [[182.721,212.726],[230.4,271.73]]){
    gantry(d,a,false)
    gantry(d,b,true)
    for(const s of sides)suction(d,s,(a+b)*.5,b-a-3.279,b-a>33)
  }
  for(const [j,z] of gauge.entries())
    for(const s of sides)pier(d,s,z,j)
}

export function filterGallery(d:Yard){
  // Dust-proof glass above the passenger ribbon. Twin dark steel ribs
  // frame the inspection slot down the middle of the shade structure.
  d.box(d.glass,0,14.129,229.74,12.327,.572,134.173)
  for(const s of sides){
    d.box(cast,s*5.653,14.431,229.91,1.046,1.432,134.187)
    sunRack(d,s)
  }
  for(let j=0;j<7;j++){
    const z=164.233+j*21.851
    d.box(weld,0,14.77,z,11.37,.83,1.398)
    if(d.mid)d.box(d.lip,0,15.214,z,8.727,.268,.843)
  }
  separator(d,-33.377,192.496,15.681,61.471,21.033,true)
  separator(d,-33.133,269.393,15.726,56.287,19.496,false)
  separator(d,30.133,181.442,11.512,39.792,20.576,false)
  returns(d)
  passengerPlant(d)
}
