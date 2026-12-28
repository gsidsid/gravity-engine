import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, intake, lamp, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import type { Bay } from './bayframe'
import { basalt, fluorine, icebox, watch } from './headworksStock'
import { hands, steel } from './section'

// A pressurised, continuous warm return. The outer jacket breaks down
// into replaceable thermal cells. Heated risers in the central rebate
// bring the heat recovered from braking back down to the air curtains.
function exchange(d:Yard,b:Bay){
  const {ground:y}=b,{box,t,mid,fine}=d
  const lo=y+8.713,hi=6.381,h=hi-lo
  pad(d,-22.961,0,8.151,27.491,y+4.947,11.201,1.297,basalt,.496)
  pad(d,-27.133,0,7.927,10.752,y+6.662,12.124,1.832,d.service,.46)
  const back=returnWall(d,-27.0365,0,-1)
  const face=returnWall(d,11.783,0)
  b.post(d.spine,1.818,0,y,-4.816,19.93,23.831,3.276)
  b.post(basalt,5.926,0,y,-5.119,16.516,14.177,1.713)
  pad(d,3.716,0,24.414,26.144,-16.046,-4.092,2.414,d.hull,.439)
  pad(d,4.732,0,26.227,25.442,y+.157,y+9.112,2.431,d.hull,.576)
  for(const s of hands){
    const z=s*15.479
    b.post(icebox,-7.692,z,y,13.517,28.764,2.443,.864)
    b.post(basalt,8.311,z,y,14.498,13.068,2.313,.728)
    b.post(d.lip,12.236,z,y+.291,15.927,4.612,2.411,.922)
    t.pipe(d.lip,[-28.715,lo-1.607,s*10.191],[-28.715,hi+1.816,s*10.191],1.276,mid?12:7)
    box(d.hull,-27.184,(lo+hi)/2,s*10.191,3.949,h+3.068,4.779)
    box(icebox,12.496,(lo-20.781)/2,s*7.389,6.105,-20.781-lo,5.509,1.049)
  }
  const n=Math.max(2,Math.ceil(h/28.7)),pitch=h/n
  for(let i=0;i<n;i++){
    const k=lo+(i+.5)*pitch
    const span=i%4===0?26.379:21.777
    slab(back,[0,k,span,pitch-1.462,[1.037,1.037,2.319,2.319]],-1.176,4.141,icebox,.756)
    slab(back,[0,k+.019,10.92,pitch-1.217,1.046],3.387,5.061,d.hull,.223)
    if(i%4===0){
      watch(back,0,k+.681,5.061,8.118,2.832,4)
      box(d.feature,-28.461,k-.971,0,8.477,1.486,26.711)
    }else if(mid)intake(back,0,k+.031,5.061,7.912,pitch*.612,9,basalt)
    for(const s of hands){
      const wall=s>0?d:inland(d,-13.768,0)
      if(mid){
        box(basalt,-6.884,k+.018,s*16.53,24.966,pitch-.934,.661)
        for(const j of [-1,0,1]){
          const u=-6.884+j*7.961
          wall.box(j===0?d.feature:icebox,u,k-.162,16.751,7.368,pitch-2.036,.387,.172)
        }
      }
      if(fine)for(const j of hands)back.box(j>0?fluorine:steel,s*7.431,k+j*pitch*.285,4.146,1.228,.639,.416)
    }
  }
  // The road-side return stops below the incoming deck. Its snow lip
  // protects the cold-side channels and the paired isolation valves.
  const r=Math.max(1,Math.floor((-20.781-lo)/37.11))
  for(let i=0;i<r;i++){
    const k=lo+(-20.781-lo)*(i+.5)/r
    slab(face,[0,k,21.98,9.26,2.747],-1.396,5.027,d.spine,.745)
    if(mid)intake(face,0,k,5.027,16.736,5.602,7,icebox)
  }
}

function locks(d:Yard,b:Bay){
  const {box,mid,fine}=d,{ground:y}=b
  pad(d,-26.812,0,14.293,31.251,y+4.933,y+9.727,1.038,icebox,.491)
  for(const s of hands){
    b.post(d.spine,-27.185,s*14.596,y,y+7.456,12.471,3.182,.738)
    box(icebox,-32.602,y+4.427,14.137*s,2.692,8.416,2.68,.41)
  }
  const end=returnWall(d,-33.9585,0,-1)
  for(const x of [-32.748,-28.092,-23.119]){
    box(basalt,x,y+4.998,0,2.367,.693,26.831)
    if(mid)for(const j of hands){
      box(fluorine,x+j*.669,y+4.662,0,.17,.128,26.217)
      if(fine)for(const z of [4.5,9.9])box(ink,x,y+4.649,z*j,.902,.11,4.651)
    }
  }
  for(const s of hands){
    end.box(ink,s*7.066,y+6.623,-.063,10.373,2.031,.203)
    end.box(s>0?lamp:fluorine,s*7.067,y+6.667,-.031,9.173,.637,.129)
  }
}

// Stepped pressure chamber, deep covered entry and banks of raised
// recuperators. Offset their faces to leave the forward glazing visible.
function crown(d:Yard){
  const {box,mid,fine}=d
  pad(d,-2.279,0,44.896,32.826,6.182,11.336,2.843,basalt,.658)
  pad(d,-3.472,0,45.722,32.195,10.632,18.164,2.749,d.hull,.823)
  pad(d,-4.861,0,47.479,33.553,17.387,20.121,1.83,icebox,.363)
  const front=returnWall(d,19.389,0)
  const rear=returnWall(d,-26.333,0,-1)
  watch(front,0,14.134,0,25.991,3.981,12)
  for(const s of hands){
    const z=s*9.211
    pad(d,-4.361,z,37.906,13.12,19.789,23.752,2.119,d.service,.536)
    pad(d,-4.168,z,35.316,11.98,23.144,25.841,1.26,icebox,.428)
    box(ink,-4.118,25.766,z,31.719,.813,9.328)
    intake(rear,s*6.876,14.384,0,11.382,4.784,7)
    box(d.service,17.678,5.56,s*15.533,3.878,11.237,2.384,.478)
    front.box(steel,s*15.539,6.286,.407,2.531,9.912,1.104)
    front.box(d.light,s*15.469,6.552,1.023,.677,6.285,.229)
    for(let j=-2;j<=2;j++){
      const x=-4.274+j*6.37
      box(d.lip,x,26.201,z,4.271,1.023,9.86,.379)
      if(!mid)continue
      for(const q of hands)box(q>0?d.hull:steel,x+q*.927,26.837,z,1.161,.692,8.874,.274)
      if(fine)for(const k of hands)d.t.pipe(zinc,[x,26.537,z+k*3.872],[x,26.988,z+k*3.872],.363,8)
    }
    beacon(d,6.631,26.347,z+s*3.591,.557,s>0?1.4:2.1)
  }
  // The fourth white strip is daylight through the leading edge.
  for(const x of [-3.916,3.391,10.712]){
    box(d.spine,x,6.119,0,3.323,.795,30.111)
    box(fluorine,x,5.709,0,1.417,.174,27.046)
    if(mid)for(const q of hands)box(rib,x+q*1.187,5.707,0,.528,.154,27.586)
  }
}

export function snowLift(d:Yard,b:Bay){
  exchange(d,b)
  locks(d,b)
  crown(d)
}
