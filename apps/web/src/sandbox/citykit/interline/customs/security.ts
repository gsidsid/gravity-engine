import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { pad, slab, cast, weld, recess, beacon, lamp, intake } from '../../fabric/armour'
import { inland, returnWall } from '../../harbours/reveal'
import { hands, rim, steel, ochre } from '../section'
import { gatepost, saddle } from './booths'
import { splitter, heading, soffit } from './signals'
import { inspection } from './inspection'
import { innerPosts } from './inspectionPost'
import { inspectionCabin } from './inspectionCabin'

// Two independent scan gantries, each with a shutter roll housed above
// truck height. No gate leaf occupies a live lane. Their side channels
// sit in the median and splitter, clear of the lane reflectors.
function shutter(d:Yard,s:1|-1){
  const {box,mid,fine,t}=d,x=11.271*s
  pad(d,x,0,4.335,32.412,9.277,12.378,.634,d.lip,.193)
  pad(d,x,0,3.413,2.642,1.064,12.698,.433,d.service,.169)
  box(cast,x,8.542,0,2.922,1.936,26.019,.264)
  innerPosts(d,s)
  for(const a of hands){
    gatepost(d,x,a,true)
    const z=7.2*a
    box(d.hull,x-.867*s,9.516,z,2.138,2.407,10.438,.253)
    for(const k of hands){
      const v=z+k*a*2.7
      soffit(d,x-.878*s,7.401,v)
      inspection(d,s,v)
      // The scanner rails run up both sides of the open lane.
      if(!mid)continue
      box(ink,x,7.781,v,2.431,.783,4.714,.134)
      for(let i=-2;i<=2;i++)
        box(weld,x+.876*s,7.946+i*.247,v,1.511,.153,4.429)
      if(fine)for(const j of hands){
        box(d.lip,x+1.243*s,7.948,v+2.176*j,.983,.963,.184,.033)
        t.pipe(zinc,[x+1.627*s,7.929,v+j*2.176],[x+1.815*s,7.929,v+j*2.176],.09,8)
      }
    }
    // An under-canopy boom carries the reader pair above each true axle plate.
    box(d.service,s*5.734,9.353,z,2.402,1.276,11.363,.161)
    for(const k of hands){
      const v=7.2*a+k*3.017
      box(cast,s*8.143,10.273,v,6.417,1.857,1.278,.141)
      if(mid)t.pipe(steel,[s*4.488,9.938,v],[s*9.519,9.938,v],.232,fine?10:6)
    }
  }
}

// Passengers in Range see the control room spanning both roadways.
// The long windows turn onto the two end walls above the blast apron.
function watch(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,0,0,13.726,36.345,9.231,12.334,1.742,d.spine,.372)
  pad(d,0,0,12.943,35.402,11.986,13.353,1.119,d.service,.171)
  pad(d,0,0,11.414,34.226,13.069,17.672,1.434,d.glass,.126)
  pad(d,0,0,13.318,36.67,17.411,18.983,1.682,d.alum,.33)
  pad(d,0,0,9.576,27.793,18.614,19.554,1.032,d.lip,.166)
  for(const s of hands){
    const r=returnWall(d,0,0,s)
    for(let i=-4;i<=4;i++){
      const x=i*3.694
      r.box(weld,x,15.46,5.603,.371,4.317,.548,mid?.071:0)
      if(mid)r.box(steel,x,15.358,5.898,.163,3.966,.153,.033)
    }
    // The pressure return occupies the blind corner over the median.
    // The station name sits above its approach on the outer gantry.
    slab(r,[0,15.437,4.013,4.611,.614],5.411,6.328,cast,.169)
    intake(r,0,15.518,6.326,3.109,3.011,6)
    box(rib,0,8.918,8.127*s,3.492,.988,10.043,.147)
    for(const a of hands){
      const v=7.2*s+a*2.7
      soffit(d,0,8.171,v)
      box(d.service,a*2.717,19.646,7.342*s,2.673,1.117,8.545,.148)
      if(mid)for(let j=-2;j<=2;j++)box(weld,a*2.717,20.179,7.342*s+j*1.37,2.214,.243,.588)
    }
    if(fine)t.pipe(zinc,[-3.541,19.478,s*12.731],[3.662,19.478,s*12.731],.154,10)
  }
}

// Frost passes through an insulated pressure lock. Radiators and return
// trunks wrap two horizontal cooling intakes on the windward face.
function lock(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,0,0,30.633,42.86,12.033,15.012,2.149,d.spine,.442)
  pad(d,0,0,24.733,39.687,14.758,17.517,2.618,d.hull,.518)
  for(const a of hands){
    const z=a*18.427
    pad(d,0,z,16.216,6.436,7.824,18.476,1.581,d.service,.362)
    pad(d,0,z,13.283,6.624,17.695,20.371,.861,d.spine,.235)
    const r=a>0?d:inland(d,0,0)
    slab(r,[0,14.659,12.613,7.333,[1.461,.361,.361,1.461]],21.17,22.18,cast,.193)
    slab(r,[0,14.788,11.673,6.318,.713],22.07,22.521,recess,.143)
    for(const k of hands){
      pad(d,6.271*k,4.81*a,9.213,7.164,17.276,18.116,.693,d.lip,.123)
      box(ink,6.211*k,18.053,4.76*a,7.76,.364,6.226,.088)
      if(mid)for(let j=-3;j<=3;j++)box(d.hull,6.218*k+j,18.278,4.76*a,.61,.25,5.744)
      t.pipe(weld,[k*9.572,16.909,a*13.224],[k*9.572,17.958,a*13.224],2.971,mid?16:8)
      t.pipe(d.service,[k*9.571,17.776,a*13.224],[k*9.571,19.326,a*13.224],2.563,mid?16:8)
      if(mid)t.pipe(ink,[k*9.571,19.28,a*13.224],[k*9.571,19.538,a*13.224],1.937,fine?20:10)
    }
    for(let i=-3;i<=3;i++){
      r.box(i===-3?d.feature:weld,0,14.776+i*.718,22.568,10.665,.471,.423,.066)
    }
    box(d.lip,0,10.911,a*8.107,17.479,3.647,10.416,.283)
    box(ink,0,9.317,a*7.463,3.52,1.256,10.972,.247)
    for(const v of [4.5,9.9])soffit(d,0,8.456,a*v)
  }
}

// Twin extractor runs and exposed maintenance bridges above an open
// grating. Externally serviced filter packs shelter a short redoubt.
function clinker(d:Yard){
  const {box,t,mid,fine}=d
  for(const s of hands){
    const z=s*16.675
    pad(d,0,z,8.687,7.571,7.647,18.422,1.281,d.hull,.372)
    pad(d,0,z,9.186,6.865,17.687,20.153,1.237,d.service,.243)
    box(ink,0,13.684,s*20.383,6.44,6.689,.651,.17)
    for(let j=-2;j<=2;j++)box(steel,0,13.724+j*1.138,s*20.843,6.012,.823,.557,.083)
    t.pipe(cast,[0,19.861,z],[0,21.886,z],2.693,mid?18:10)
    t.pipe(ochre,[0,21.728,z],[0,22.42,z],2.775,mid?18:10)
    t.pipe(ink,[0,22.211,z],[0,22.963,z],2.364,mid?18:10)
    if(mid)for(let i=-3;i<=3;i++)
      box(weld,i*.512,23.016,z,.244,.219,2*Math.sqrt(4.77-(i*.512)**2),.041)
    for(const k of hands){
      const x=4.741*k
      t.beam(d.service,[11.356*k,11.393,z],[1.254*k,16.768,z],1.873,3.476,.139)
      box(weld,x,11.413,s*7.256,1.231,2.646,14.595,.141)
      if(s===1)t.pipe(d.lip,[x,13.287,-13.981],[x,13.287,13.981],.783,mid?14:8)
      if(mid)for(const v of [2,6,10,13])box(cast,x,13.032,v*s,1.946,2.537,.416,.117)
    }
    box(d.lip,0,10.315,s*7.31,14.332,1.241,14.577,.246)
    box(ink,0,9.746,s*7.814,2.733,.946,11.694,.133)
    for(const v of [4.5,9.9])soffit(d,0,9.082,s*v)
    for(let i=-2;i<=2;i++){
      const a=i*1.207
      box(rib,a,11.143,s*7.574,.466,.664,14.244,.051)
      if(fine)box(rim,a,11.476,s*7.574,.261,.118,13.812)
    }
  }
}
function refuge(d:Yard,s:-1|1){
  const {box,t,mid,fine}=d,z=s*18.888,x=13.831*s
  pad(d,x,z,6.74,6.771,1.673,15.893,1.315,d.lip,.421)
  pad(d,x,z,7.429,7.658,11.751,16.913,1.648,d.service,.369)
  pad(d,x,z,6.956,7.203,16.567,17.852,1.114,d.hull,.218)
  const r=returnWall(d,x,z,s)
  slab(r,[0,13.861,5.297,2.637,.297],3.401,3.934,d.glass,.093)
  box(lamp,x+s*3.583,16.874,z,.294,.273,4.757,.044)
  beacon(d,x,17.797,z,.574)
  if(!mid)return
  for(const k of hands){
    const p=z+k*1.881
    box(rib,x+3.367*s,7.424,p,.471,8.942,.768,.092)
    t.pipe(zinc,[x+s*3.534,3.522,p],[x+s*3.534,11.868,p],.133,fine?10:6)
    if(fine)for(let i=0;i<4;i++)box(d.feature,x+3.567*s,4.134+i*1.816,p,.361,.456,.514,.062)
  }
}

export function security(d:Yard){
  for(const s of hands){
    saddle(d,s,true)
    inspectionCabin(d,s)
    splitter(d,s,true)
    shutter(d,s)
    heading(d,s,true)
    refuge(d,s)
  }
  if(d.ice)lock(d)
  else if(d.dry)clinker(d)
  else watch(d)
}
