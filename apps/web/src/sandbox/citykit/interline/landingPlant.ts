import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, intake, legend, pad, slab, weld } from '../fabric/armour'
import { inland } from '../harbours/reveal'
import { bronze, frost, jade, shade } from '../transfers/finishes'
import { hands, ochre, steel } from './section'

// Three insulated phases run to the existing power pier, centre X43.277.
// A full-width cross-arm takes the thrust before the cables enter the
// wall at |Z|=21.9155. Keep the switchboard side of each tank clear.
function bus(d:Yard,s:-1|1) {
  const {box,t,mid,fine}=d
  const x=43.277,n=fine?14:mid?10:7
  for(const k of hands){
    const a=x+3.568*k
    pad(d,a,17.627*s,.928,.923,74,79.246,.144,d.lip)
    box(rib,a,74.707,17.627*s,1.351,1.293,1.463,.165)
  }
  box(d.service,x,79.241,17.627*s,8.799,.553,.859,.079)
  for(const i of [-1,0,1]){
    const a=x+2.277*i,z=12.268*s
    t.pipe(ink,[a,77.774,z],[a,80.243,z],.257,n)
    t.pipe(shade,[a,80.133,z-.162*s],[a,80.133,22.211*s],.177,n)
    box(i===1?ochre:steel,a,80.144,z,.745,.571,.718,.107)
    t.pipe(bronze,[a,79.418,s*17.627],[a,80.168,s*17.627],.192,n)
    t.pipe(d.alum,[a,80.133,21.217*s],[a,80.133,22.113*s],.443,n)
    if(!mid)continue
    for(let j=0;j<5;j++){
      const y=78.591+.279*j
      t.pipe(frost,[a,y,z],[a,y+.117,z],.463,n,.312)
    }
    for(let j=0;j<2;j++){
      const y=79.556+.221*j
      t.pipe(frost,[a,y,17.627*s],[a,y+.128,17.627*s],.316,n)
    }
    if(fine)t.pipe(zinc,[a,80.327,z],[a,80.548,z],.186,6)
  }
}

function oil(d:Yard,s:-1|1){
  const {t,box,mid,fine}=d
  const z=s*10.327,x=43.277
  pad(d,x,z,8.842,6.358,74.395,78.113,.721,d.hull,.17)
  pad(d,x,z,9.428,6.776,77.951,78.374,.667,rib,.082)
  const n=fine?23:mid?13:8
  for(const k of hands){
    const u=x+2.521*k
    box(d.service,u,78.643,s*8.844,.654,.768,1.358)
    t.pipe(weld,[u-.163,79.337,s*8.844],[u+.163,79.337,s*8.844],.899,n)
  }
  t.pipe(d.lip,[39.391,79.337,s*8.844],[47.161,79.337,s*8.844],.829,n)
  if(mid)for(let i=-6;i<=6;i++){
    box(i%3===0?weld:cast,x+i*.561,76.439,s*7.124,.183,2.298,.834,.049)
  }
  for(const k of hands){
    const y=76.197+k*.985
    t.pipe(steel,[36.147,y,s*10.719],[39.187,y,s*10.719],.247,n)
  }
  box(ink,36.408,76.318,s*10.698,3.166,4.192,6.224,.337)
  const count=mid?11:5
  for(let j=0;j<count;j++)box(d.service,36.247,76.277,s*10.698+5.368*(j/(count-1)-.5),3.748,3.607,.229,.072)
  if(fine)for(const a of hands)t.pipe(zinc,[x+a*3.791,79.337,s*8.844],[x+a*4.031,79.337,s*8.844],.453,12)
}

function resin(d:Yard,s:-1|1){
  const {box,t,mid,fine}=d
  const x=43.277,z=s*10.401
  pad(d,x,z,9.974,7.816,74.337,78.408,1.284,d.hull,.313)
  const face=s<0?d:inland(d,2*x,0)
  for(const i of [-1,0,1]){
    const a=x+i*2.279
    slab(face,[a,76.467,2.014,3.341,.392],-6.756,-6.122,d.alum,.139)
    if(!mid)continue
    face.box(d.spine,a,76.814,-6.123,1.569,1.805,.253,.065)
    face.box(jade,a,76.96,-5.985,.936,.192,.173)
    if(fine)for(const k of hands)face.t.pipe(zinc,[a+.743*k,75.144,-6.188],[a+.743*k,75.144,-6.056],.089,6)
  }
  pad(d,36.071,z,2.93,6.139,74.361,79.387,.716,d.service,.206)
  box(weld,36.071,78.295,z,3.116,.495,6.531,.089)
  for(const k of hands){
    const v=z+k*1.22,n=mid?12:7
    t.pipe(d.lip,[36.755,78.634,v],[40.159,78.634,v],.407,n)
    t.pipe(steel,[39.876,78.058,v],[39.876,78.93,v],.484,n)
    if(mid)t.pipe(d.feature,[37.84,78.634,v],[38.226,78.634,v],.468,n)
  }
}

function dry(d:Yard,s:-1|1){
  const {box,t,mid,fine}=d
  const x=43.277,z=s*10.311
  box(rib,x,74.998,z,9.547,1.302,6.439,.287)
  box(d.hull,x,78.002,z,9.369,.817,6.923,.184)
  const n=fine?18:mid?12:7
  for(const i of [-1,0,1]){
    const a=x+2.777*i
    t.pipe(ink,[a,75.413,z],[a,77.716,z],1.103,n)
    for(let j=0;j<(mid?7:3);j++){
      const y=75.731+j*(mid?.269:.811)
      t.pipe(bronze,[a,y,z],[a,y+(mid?.162:.374),z],1.261,n)
    }
  }
  // Two separate sand catchers below the hood. The inlets tuck
  // behind a deep return and the dust drawers withdraw toward the aisle.
  for(const k of hands) {
    const v=z+k*1.939
    box(d.service,36.463,75.741,v,3.541,2.929,3.263,.263)
    t.pipe(weld,[36.463,76.474,v],[36.463,78.684,v],1.236,n,.811)
    t.pipe(d.hull,[36.463,78.527,v],[36.463,79.042,v],1.161,n)
    t.pipe(ink,[36.463,79.004,v],[36.463,79.091,v],.913,n)
    if(mid)for(let j=-2;j<=2;j++)
      box(steel,36.463+j*.294,79.107,v,.126,.119,1.587-Math.abs(j)*.161)
  }
  box(d.lip,38.486,77.808,z,2.551,.982,4.438,.211)
}

export function traction(d:Yard,s:-1|1){
  const {box,mid}=d
  pad(d,42.514,s*10.142,17.613,10.916,74,74.509,.673,d.spine,.111)
  if(d.ice)resin(d,s)
  else if(d.dry)dry(d,s)
  else oil(d,s)
  bus(d,s)
  const panel=s<0?d:inland(d,2*49.606,0)
  pad(d,49.606,s*9.384,2.569,7.245,74.374,77.814,.372,d.service,.112)
  slab(panel,[49.606,76.861,2.268,1.127,.182],-5.969,-5.496,shade,.083)
  legend(panel,s>0?'TX A':'TX B',49.606,76.856,-5.476,1.788,.614,frost)
  box(jade,49.606,77.601,s*5.742,1.867,.127,.212)
  if(mid)intake(panel,49.606,75.49,-5.764,1.863,1.226,6)
}
