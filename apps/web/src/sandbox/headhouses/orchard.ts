// Raised root boxes on the sheltered public face. The field and the
// nursery grow the same spruce and larch. In a yard we can afford the
// actual limbs down to the branch junction, without billboard foliage.
import type { Works } from '../port/kit'
import type { Yard } from '../port/fabrication'
import { branchSystem } from '../land/morphology'
import { add, sub, mul, unit, cross, Y, X, type V, type Coating } from '../vessel/geometry'
import { metal } from '../port/metalwork'
import { core, limbs, loom, seam, zinc, warm } from './section'
import { place, type Pier } from './plan'

const stone = metal.grit(0xb3aea2)
const earth = metal.grit(0x423627)
const timber = metal.grit(0x945732)
const shades = [0x23412e, 0x2e5038, 0x32583b, 0x436743, 0x577644, 0x657743]
const bark = [0x554134, 0x48352b, 0x5c4532, 0x665340, 0x725b43]

function crown(g:Works,species:number,close:boolean) {
  const {limbs:wood,sprays}=branchSystem(species,1+species)
  const t=g.g
  const h=species===2?6.14:7.86
  const p=(v:V):V=>[v[0]*h,v[1]*h+.646,v[2]*h]
  if(close){
    for(const {base,tip,radius,end,tone}of wood){
      const paint:Coating=[bark[Math.min(4,Math.floor(tone*5))],.871,.26]
      t.pipe(paint,p(base),p(tip),h*radius,radius>.008?11:4,h*end)
    }
  }else{
    t.pipe(earth,p(wood[0].base),p(wood[19].tip),h*.018,6,h*.002)
    for(const limb of wood.slice(20))if(limb.radius>.00431){
      t.pipe(earth,p(limb.base),p(limb.tip),h*limb.radius,3,h*limb.end)
    }
  }
  const stride=close?1:6
  for(let i=0;i<sprays.length;i+=stride){
    const {base,tip,width,roll,tone}=sprays[i]
    const a=p(base),b=p(tip)
    const stem=sub(b,a)
    const direction=unit(stem)
    const u=unit(cross(direction,Math.abs(direction[1])>.95?X:Y))
    const v=cross(direction,u)
    const radius=h*width*(close?.81:1.92)
    const hue=Math.min(shades.length-1,Math.floor(tone*shades.length))
    const leaf:Coating=[shades[hue],.774,.55]
    const under:Coating=[shades[Math.max(0,hue-1)],.839,.6]
    const cap=close?b:add(a,mul(stem,1.69))
    const blade=(k:number,f:number)=>{
      const point=add(a,mul(stem,f))
      const angle=roll+k*.287
      const normal=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)))
      const side=mul(normal,k*radius)
      return add(add(point,side),[0,-radius*f*.373,0])
    }
    const left=blade(-1,.486),right=blade(1,.562)
    if(!close){
      t.face([a,left,cap],leaf,Y)
      t.face([a,right,cap],leaf,Y)
      t.face([a,left,cap],under,[0,-1,0])
      t.face([a,right,cap],under,[0,-1,0])
      continue
    }
    // Paired needles turn towards the open edge of each lateral.
    const mid=add(add(a,mul(stem,.47)),[0,radius*.331,0])
    for(const [s,edge] of [[-1,left],[1,right]] as const) {
      const heel=blade(s*.45,.18), tip=blade(s*.46,.849)
      for(const facet of [[a,heel,mid],[heel,edge,mid],[edge,tip,mid],[tip,cap,mid]]) {
        t.face(facet,leaf,Y)
        t.face(facet,under,[0,-1,0])
      }
    }
  }
}

function bed(g:Works,species:number,close:boolean){
  const t=g.g
  core(g,0,0,[
    [-.21,2.04,3.772,.65,loom],
    [.296,2.04,3.772,.65,stone],
    [.66,2.263,3.997,.73,stone],
    [.716,2.264,3.997,.731,zinc],
    [.747,2.184,3.917,.692,stone],
    [.777,1.911,3.658,.571,stone],
    [.724,1.871,3.611,.537,earth],
  ])
  crown(g,species,close)
  for(const s of limbs) {
    const x=s*2.274
    t.box(seam,[x,.414,0],[.297,.184,5.781])
    t.box(warm,[s*2.422,.365,0],[.016,.05,5.58])
    if(!close)continue
    for(const z of [-2.334,0,2.334]){
      t.beam(loom,[x,.276,z],[s*2.82,.458,z],.078,.11)
      t.box(zinc,[s*2.605,.449,z],[.573,.059,.121],.012)
    }
    for(let j=0;j<4;j++) {
      const u=s*(2.395+.136*j)
      t.box(timber,[u,.511,0],[.127,.062,5.314],.017)
    }
  }
}

export function plantedSeat(yard:Yard,p:Pier){
  const species=p.kind===1?0:2
  const key='Headhouse • '+(species?'larch seat':'spruce seat')
  const [x,,z,t=0]=place(p,-21.324,0,p.front-12.341)
  yard.order(key,g=>bed(g,species,false),[x,0,z,t])
  yard.detail(key,g=>bed(g,species,true),91)
  yard.imprints.push([x,.048,z,t,3.87,5.62,.55])
  for(const s of limbs)yard.imprints.push([x+Math.cos(Math.PI*t*.5)*2.483*s,.048,z-Math.sin(Math.PI*t*.5)*2.483*s,t,.744,3.163,.381])
}
