import { metal } from '../../port/metalwork'
import { type Axes, X } from '../../vessel/geometry'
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
}
