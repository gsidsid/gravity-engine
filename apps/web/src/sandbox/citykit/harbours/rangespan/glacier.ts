import { type Yard, sides, ink, rib } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { beacon, cast, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gum, nickel, ochre, porcelain, rail, sight, tread } from '../lofts/fabric'
import { paint } from '../sill'
import { access, ice, line, roof, schist, soot, strake } from './joinery'
import { transfer } from './transfer'

const pane=metal.glass(0x142d36)
const train=-1128.5
const walk=322.83
const boarding=324.73

// The carriage floor is 1.9 m above the walk. Both 26 m approaches
// rise along the line to the same plinth, with the lower part of the
// cross section seated in the walk. Keep the fans and bogies clear.
function platform(d:Yard) {
  const {box,t,mid}=d
  const z=-1121.41, left=2568, right=3040
  t.loft(d.hull,[
    [left-26,.08,3.02,.045,walk-.08,z],
    [left,1.03,3.02,.045,boarding-1.03,z],
    [right,1.03,3.02,.045,boarding-1.03,z],
    [right+26,.08,3.02,.045,walk-.08,z],
  ])
  box(strake,2804,323.61,-1118.35,472,.91,.44)
  paint(d,ochre,2804,boarding+.048,-1123.21,471,.36)
  paint(d,line,2804,boarding+.053,-1122.87,471,.118)
  if(!mid)return
  const edge=-1118.72
  rail(d,left,right,boarding,edge)
  for(const s of sides){
    const x=s<0?left:right
    t.pipe(nickel,[x,boarding+1.181,edge],[x+26*s,walk+1.181,edge],.056,8)
    for(let i=1;i<=10;i++){
      const h=boarding-(boarding-walk)*i/10
      box(d.lip,x+2.6*i*s,h+.551,edge,.119,1.248,.123)
    }
  }
}

function bolster(d:Yard,x:number) {
  const {box,t,mid,fine}=d
  box(rib,x,mid?323.79:323.65,train,6.32,mid?1.42:1.68,4.61)
  if(!mid)return
  for(const s of sides){
    const u=x+s*1.64
    t.pipe(weld,[u,323.48,train-2.49],[u,323.48,train+2.49],.67,fine?16:8)
    if(fine)for(const j of sides){
      const z=train+j*2.47
      t.pipe(brass,[u,323.48,z],[u,323.48,z+.21*j],.461,12)
      t.pipe(ink,[u,323.48,z+.14*j],[u,323.48,z+.32*j],.272,6)
    }
  }
  box(nickel,x,324.01,train+2.374,5.89,.357,.381)
}

// A reversible, double-ended twelve-car express. The nose retracts to
// a narrow buffing plate. Both driving ends retain the same sill height.
function coach(d:Yard,x:number,k:number){
  const {box,t,mid,fine}=d, cab=k===0?-1:k===11?1:0
  const left=cab===-1?-11.7:-19.4,right=cab===1?11.7:19.4
  const a=x+(left+right)*.5,w=right-left
  const end=(s:number):[number,number,number,number,number,number]=>s===cab?
    [x+20*s,1.24,1.28,.49,325.61,train]:[x+20*s,2.96,2.87,.734,327.06,train]
  t.loft(porcelain,[
    end(-1),[x+left,3.23,3.14,.61,327.06,train],
    [x+right,3.23,3.14,.61,327.06,train],end(1),
  ])
  box(fir,a,330.226,train,w-.44,.451,4.71,mid?.13:0)
  box(nickel,a,330.598,train,14,.433,3.41,mid?.08:0)
  if(k<11)box(gum,x+20.5,327.04,train,1.57,5.13,5.31)
  for(const s of sides){
    bolster(d,x+s*(s===cab?9:14.7))
    const portal=a+s*w*.311
    box(nickel,portal,boarding-.068,-1124.45,4.33,.143,.646)
    if(mid){
      paint(d,ice,portal,boarding+.061,-1123.18,3.93,.81)
      for(const j of sides)paint(d,strake,portal+2.31*j,boarding+.065,-1121.67,.27,3.08)
    }
    const z=train+s*3.145
    box(pane,a,327.59,z,w-.72,2.37,.113)
    box(strake,a,325.71,z,w-.83,.75,.157)
    if(!mid)continue
    for(let i=1;i<11;i++)box(rib,a+w*(i/11-.5),327.59,z+s*.089,.174,2.58,.161)
    for(const q of sides){
      const u=a+q*w*.311
      box(ice,u,326.97,z+s*.21,3.78,4.44,.33)
      box(ink,u,326.99,z+s*.39,.103,4.35,.16)
      box(k%2?lamp:sight,u,329.21,z+s*.32,3.24,.142,.21)
      if(fine)for(const j of sides){
        box(pane,u+j*.908,327.67,z+s*.42,1.31,1.774,.133,.043)
        box(nickel,u+j*.895,324.83,z+s*.427,1.563,.147,.231)
      }
    }
  }
  if(!cab)return
  const nose=x+cab*15
  box(pane,nose,327.85,train,3.64,2.41,5.5,.78)
  box(soot,x+cab*19.2,325.41,train,2.52,1.67,3.71,.31)
  for(const s of sides){
    const u=x+cab*20.43,z=train+s*.99,m=cab>0?sight:lamp
    box(m,u,325.71,z,.14,.34,.84)
    d.g.lamp([u+.09*cab,325.71,z],m[0],1.83)
  }
}

function stop(d:Yard,x:number) {
  const {box,mid}=d
  pad(d,x,-1116,166,61,322,334,9,strake,1.1)
  pad(d,x,-1116,158,53,333,345,8,d.hull,.64)
  roof(d,x,345,-1116,128,39,5,true)
  slab(d,[x,339,129,9,1.58],-1090,-1088,ink)
  legend(d,x<2000?'TERMINAL':'GLACIER',x,339,-1087.971,97,7.4,sight)
  for(const s of sides){
    box(cast,x+s*54,327,-1086.4,41,7.82,2.12)
    if(mid)access(d,x+s*51,walk,-1085.39,'GL')
  }
  beacon(d,x,344.97,-1093,1.61,1.14)
}

export function glacier(d:Yard){
  const {box,mid,fine}=d
  pad(d,2440,-1117,3175,70,320,322.31,5,d.spine)
  box(tread,2435,322.34,train,2984,.27,14.3)
  box(ice,2435,322.53,-1104.45,2990,.6,33.01)
  for(const s of sides){
    box(nickel,2435,322.54,train+s*2.08,2986,.54,.56)
    box(gum,2435,322.41,train+s*5.17,2987,.37,1.32)
  }
  paint(d,ochre,2435,walk+.077,-1119.28,2970,1.14)
  paint(d,line,2435,walk+.057,-1118.18,2970,.56)
  for(let i=0;i<27;i++){
    const x=1100+i*101
    box(ink,x,322.77,-1088.29,91,mid?.383:.4,1.44)
    box(i%4?d.dim:lamp,x,322.934,-1088.29,76,.117,.63)
    if(!mid)continue
    paint(d,schist,x,walk+.042,-1104,1.32,25.41)
    for(const s of sides)paint(d,ice,x+6.75*s,walk+.057,-1117,4.81,.39)
    if(fine)for(let j=-3;j<=3;j++)box(weld,x+j*13,322.44,train,.61,.22,11.73)
  }
  stop(d,970)
  stop(d,3895)
  platform(d)
  transfer(d,walk)
  for(let k=0;k<12;k++)coach(d,2579+41*k,k)
}
