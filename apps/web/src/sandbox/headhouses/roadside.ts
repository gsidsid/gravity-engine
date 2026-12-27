// Along the final few metres of the drive the flexible road meets a
// fabricated sill, with a trench drain and sprung bridge plates over the
// heated trench. All upright equipment stays inside the surveyed pier.
import { receivingDoors } from './receiving'
import type { Yard } from '../port/fabrication'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal, captive, milled, formedTube } from '../port/metalwork'
import { type Coating, type V, X, Y } from '../vessel/geometry'
import { field, type PortTheme } from '../berths/reserve'
import type { pavement } from '../berths/connections'
import { core, limbs, zinc, seam, loom, skin, cool, warm, brass } from './section'

const face:V=[-1,0,0]
const asphalt=metal.grit(0x737774)
const stone=metal.grit(0xa6a298)
const ivory=metal.grit(0xe7e3d6)
const amber=metal.grit(0xefad51)

function joint(g:Works,detailed:boolean) {
  const t=g.g
  // The axis is level throughout the earthworks. At the roadside
  // let the stone disappear just under grade, well before the first bend.
  const height=(z:number)=>.08+z*.014
  function strip(m:Coating,x:number,w:number,a:number,b:number,h=0) {
    const u=x-w/2,v=x+w/2
    const front=height(a)+h,back=height(b)+h
    t.face([[u,front,a],[v,front,a],[v,back,b],[u,back,b]],m,Y)
  }
  strip(asphalt,0,11.6,-6.09,0)
  for(const s of limbs){
    t.face([[7.48*s,.048,0],[10.96*s,.048,0],[8.12*s,-.032,-6.1],[7.48*s,-.032,-6.1]],stone,Y)
  }
  for(const s of limbs){
    strip(stone,6.65*s,1.7,-6.09,0)
    strip(amber,.14*s,.128,-5.83,-2.28,.005)
    strip(amber,.14*s,.128,-1.41,0,.005)
    strip(ivory,5.56*s,.148,-5.83,-2.28,.005)
    strip(ivory,5.56*s,.148,-1.41,0,.005)
    strip(zinc,5.817*s,.057,-5.81,0,.006)
    strip(loom,6.236*s,.411,-4.18,-.616,.007)
    strip(cool,6.236*s,.143,-3.95,-.814,.009)
    strip(seam,7.41*s,.181,-5.8,0,.005)
  }
  strip(seam,0,11.54,-2.19,-1.51,.007)
  for(const z of [-2.17,-1.53])strip(zinc,0,11.54,z-.035,z+.035,.009)
  if(!detailed)return
  for(let i=-5;i<=5;i++){
    const x=i*1.038
    for(const s of limbs)strip(loom,x+s*.45,.127,-2.132,-1.563,.011)
    for(let j=-4;j<=4;j++){
      strip(zinc,x+j*.081,.036,-2.124,-1.57,.012)
    }
    for(const z of [-2.068,-1.625])strip(loom,x,.967,z-.043,z+.043,.015)
  }
}

function reader(g:Works,theme:PortTheme,publicSide:boolean,detail:boolean){
  const t=g.g
  const {dark,white,accent}=skin[theme]
  const x=9.487,z=2.216
  const led=publicSide?cool:warm
  const tint=publicSide?0xa2dce7:0xffbd76
  core(g,x,z,[
    [-.57,1.364,.804,.22,loom],
    [.131,1.364,.804,.22,stone],
    [.21,1.296,.739,.186,stone],
    [.269,.693,.521,.138,seam],
    [1.412,.49,.434,.112,dark],
    [1.506,.433,.403,.112,accent],
    [2.577,.331,.343,.097,zinc]
  ])
  if(detail){
    milled(t,white,[x,2.362,z],2.67,1.916,.629,.214,.096,6)
    milled(t,loom,[x,2.431,z-.308],2.517,1.532,.231,.17,.066,6)
    milled(t,metal.glass(),[x,2.444,z-.413],2.377,1.374,.072,.063,.021)
    for(const a of limbs){
      for(const b of limbs)captive(t,[x+a*1.23,2.361+b*.834,z+.303],.089)
      t.beam(led,[x+a*.91,1.541,z-.329],[x+a*1.195,1.541,z-.329],.062,.053)
      t.beam(loom,[x+a*.821,2.11,z+.348],[x+a*.821,2.82,z+.348],.047,.096)
    }
    t.box(seam,[x,2.38,z+.328],[1.384,1.172,.078],.017)
    for(let i=0;i<8;i++)
      t.box(zinc,[x,2.143+.069*i,z+.378],[1.184,.027,.053],.006)
    for(const a of limbs)formedTube(t,loom,[[x+a*.31,2.02,z+.346],[x+a*.31,1.86,z+.587],[x+a*.23,.912,z+.592],[x+a*.23,.827,z+.346]],.048,.095,8)
    legend(t,label.isolation,[x,1.937,z+.376],1.134,.263,.06,X)
    milled(t,seam,[x,.939,z-.467],.733,.627,.107,.089,.024)
    for(let i=0;i<6;i++)t.box(zinc,[x,.753+i*.078,z-.547],[.563,.031,.081],.008)
    t.box(accent,[x,3.308,z-.227],[2.566,.063,.58],.024)
    t.box(led,[x,3.26,z-.443],[2.307,.041,.122],.01)
  } else {
    t.box(dark,[x,2.362,z], [2.66,1.912,.636])
    t.box(loom,[x,2.431,z-.38],[2.512,1.533,.131])
    t.box(led,[x,3.263,z-.293],[2.301,.079,.253])
  }
  legend(t,label.identity,[x,2.765,z-.454],2.289,.554,.402,face)
  legend(t,publicSide?label.transit:theme==='ice'?label.pressure:label.cargo,[x,2.117,z-.454],2.289,.554,.43,face)
  g.lamp([x,3.226,z-.596],tint,1.54,-1)
  // International amber markers are breakaway at the base. There is
  // no barrier across the truck swept path or the pedestrian shoulder.
  for(const u of limbs){
    const k=u*8.379
    const up:[V,V,V]=[Y,X,[0,0,-1]]
    t.turn(loom,[k,0,.726],[[-.241,.273],[.251,.273],[.389,.191],[1.199,.137],[1.239,.137]],detail?14:6,up)
    t.pipe(led,[k,1.211,.726],[k,1.512,.726],.132,detail?16:6)
    t.pipe(dark,[k,1.512,.726],[k,1.571,.726],.151,detail?16:6,.116)
    if(detail){
      t.turn(brass,[k,0,.726],[[.449,.196],[.834,.177],[.874,.161]],16,up)
      t.pipe(zinc,[k,1.179,.726],[k,1.225,.726],.165,16)
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        const r=k+.211*Math.cos(a),v=.726+.211*Math.sin(a)
        t.pipe(zinc,[r,.257,v],[r,.341,v],.029,6)
      }
    }
  }
}

export function roadside(yard:Yard,plan:ReturnType<typeof pavement>){
  const {theme,gates}=plan
  receivingDoors(yard,theme)
  const piers=field(theme).piers
  for(const [index,{x,z,dx,dz}] of gates.entries()){
    const turn=dx?-dx:dz===1?2:0
    const use=piers[index][5]
    const publicSide=theme==='alpine'&&use!==2&&use!==5
    const name='Headhouse • '+(publicSide?'station approach':'checkpoint')
    const build=(g:Works,fine:boolean)=>{
      joint(g,fine)
      reader(g,theme,publicSide,fine)
    }
    yard.order(name,g=>build(g,false),[x,0,z,turn])
    yard.detail(name,g=>build(g,true),43)
    yard.imprints.push([x-9.487*dz-2.216*dx,0,z+9.487*dx-2.216*dz,turn,2.213,1.346,.581])
  }
}
