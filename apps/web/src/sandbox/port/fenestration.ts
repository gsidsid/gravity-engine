// A rectangular building sheet is also a fabrication drawing. Resolve the
// actual installed dimensions, including scale on rotated and repeated wings,
// before allocating window bays or cutting a louvre. All extrusion dimensions
// are in metres. The final column cannot overshoot a corner.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { add, mul, dot, unit, sub, cross, type V } from '../vessel/geometry'
import { tile, Works, carbon, steel, aluminium, cream, oxide } from './kit'

export type Elevation = { at: number; id: number; p: V[]; normal: V }
export type Opening = {
  center: V
  normal: V
  side: V
  up: V
  id: number
  width: number
  height: number
}

const length = (p:V) => Math.hypot(...p)
export const glassWall=(id:number)=>id===tile.windows || id===tile.glazing || id===tile.offices || id===tile.ribbon
const closure=(id:number)=>id===tile.door || id===tile.shutter || id===tile.service
export function surveyFace(id:number,p:V[],n:V){
  if(Math.abs(n[1])>.28 || !(glassWall(id) || closure(id) || id===tile.vent || id===tile.grid || id===tile.cladding || id===tile.hangar))return false
  const a=sub(p[1],p[0]), b=sub(p[2],p[3]), c=sub(p[0],p[3]), d=sub(p[1],p[2])
  // Trapezoids and deliberately raked supports keep the original metal
  // skin. Never hang a rectangular frame across a taper or a roof return.
  return length(a)>1.14 && length(c)>.58 &&
    length(sub(a,b))<.026 && length(sub(c,d))<.026 && c[1]>.5 &&
    Math.abs(a[1])<.03 && Math.abs(dot(unit(a),unit(c)))<.001
}
export function measuredFace(panel:Elevation,buffer?:Float32Array,k=0):Opening{
  const xyz=([x,y,z]:V):V=>!buffer?[x,y,z]:[
    x*buffer[k]+y*buffer[k+4]+z*buffer[k+8]+buffer[k+12],
    x*buffer[k+1]+y*buffer[k+5]+z*buffer[k+9]+buffer[k+13],
    x*buffer[k+2]+y*buffer[k+6]+z*buffer[k+10]+buffer[k+14],
  ]
  const a=xyz(panel.p[0]), b=xyz(panel.p[1]), c=xyz(panel.p[3])
  const width=length(sub(b,a)),height=length(sub(a,c))
  const side=unit(sub(b,a)), up=unit(sub(a,c))
  const origin=xyz([0,0,0]), toward=sub(xyz(panel.normal),origin)
  const sign=dot(cross(side,up),toward)<0?-1:1
  const normal=mul(unit(cross(side,up)),sign)
  return {center:mul(add(b,c),.5), normal, side:mul(side,sign), up, id:panel.id,width,height}
}
export function bays(w:number,h:number,id:number){
  return [Math.max(1,Math.round(w/(id===tile.glazing?2.34:1.86))), Math.max(1,Math.round(h/3.94))]
}

// Draws are by manufactured section, independent of how many windows are
// visible. Steel channels, outside caps and rubber breaks have different
// cross-sections. In profile even a thin dark line has an actual return.
const parts = {
  jamb(g:Works) {
    g.box(carbon,[0,0,.16],[.99,1,.32])
    g.box(0x5b6265,[0,0,.545],[.5,1,.65])
    g.box(aluminium,[0,0,.92],[.89,1,.16])
    g.box(0x454c4b,[.23,0,1.006],[.044,.999,.016])
  },
  ledge(g:Works){
    g.box(carbon,[0,0,.13],[1,1,.26])
    g.box(steel,[0,0,.49],[1,.74,.5])
    g.box(0x8a8b87,[0,.18,.72],[1,.45,.56])
    g.box(0xb3b4ac,[0,.416,.52],[1,.068,.94])
    g.box(0x242a2c,[0,.041,.98],[1,.193,.076])
  },
  rib(g:Works) {
    g.box(steel,[0,0,.5],[1,1,.97])
    g.box(0x8b8e8e,[0,.337,.97],[.994,.27,.08])
  },
  blade(g:Works){
    g.beam(0x4a5256,[-.5,.16,.47],[.5,.16,.47],.87,.23)
    g.box(0x949891,[0,.22,.937],[1,.23,.117])
  },
  runner(g:Works){
    g.box(0x393d42,[0,0,.19],[.99,.999,.38])
    for (const s of [-1,1]) {
      g.box(steel,[s*.34,0,.52],[.19,.999,.83])
      g.box(aluminium,[s*.321,0,.92],[.16,.999,.16])
    }
    g.box(0x151c1e,[0,0,.42],[.32,.999,.18])
  },
  lock(g:Works){
    g.box(carbon,[0,0,.5],[1,1,1],.12)
    g.box(oxide,[0,0,.89],[.91,.83,.41],.053)
    for(const s of [-1,1])g.pipe(aluminium,[s*.27,-.3,1.1],[s*.27,.3,1.1],.091,10)
    g.box(cream,[0,.31,1.13],[.65,.12,.08])
  },
  actuator(g:Works){
    g.box(0x252a2b,[0,0,.066],[.39,.649,.152],.025)
    g.box(0x797d7d,[0,0,.168],[.327,.582,.178],.017)
    g.box(0x31383c,[0,.061,.268],[.269,.353,.035],.012)
    g.box(0x0c1416,[0,.096,.296],[.205,.105,.02])
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      g.box(i===1&&j===-1?oxide:0x9ba49f,[i*.05,-.04+j*.038,.304],[.041,.026,.016])
    g.face(tile.equipment,.165,0,.179,.118,.41,1)
    for(let i=-1;i<=1;i++) {
      const x=i*.065
      g.sheet(i===1?tile.ice:tile.orange,0xffffff,[
        [x-.018,.205,.29],[x+.018,.205,.29],[x+.018,.187,.29],[x-.018,.187,.29]
      ],[0,0,1])
    }
    g.box(0x131617,[0,.326,.189],[.462,.069,.381])
    g.box(0xe0b356,[0,-.191,.26],[.255,.053,.021])
    for(const s of [-1,1])for(const t of [-1,1]){
      const x=.135*s,y=.255*t
      g.pipe(0xd2cdbb,[x,y,.255],[x,y,.269],.011,6)
    }
  },
  anchor(g:Works){
    g.pipe(carbon,[0,0,-.02],[0,0,.12],.5,12)
    g.pipe(aluminium,[0,0,.12],[0,0,.53],.36,6)
    g.pipe(0x262c2d,[0,0,.53],[0,0,.54],.17,6)
  },
}
type Part=keyof typeof parts
type Fit=(part:Part,x:number,y:number,offset:number,w:number,h:number,depth:number)=>void

export function fittings(face:Opening,distance:number,fit:Fit){
  const {width:w,height:h,id}=face, x=w/2,y=h/2
  const fine=distance<61
  if(glassWall(id)){
    const [n,floors]=bays(w,h,id), pitch=h/floors
    const depth=Math.min(.84,pitch*.205)
    const frame=Math.min(.145,w/n*.17,h*.12)
    for(let i=0;i<=n;i++){
      const major=i===0||i===n||!(i%4)
      const width=frame*(major?1:.56)
      const X=(w-width)*(i/n-.5)
      fit('jamb',X,0,.001,width,h,depth*(major?.69:.43))
      if(fine&&major)for(let j=0;j<floors;j++)
        for(const dir of [-1,1])fit('anchor',X,-y+(j+.5)*pitch+dir*pitch*.31,depth*.69,.041,.041,.041)
    }
    for(let j=0;j<=floors;j++){
      const edge=j===0||j===floors
      const H=Math.min(pitch*(edge?.083:.138),edge?.21:.39)
      const z=(h-H)*(j/floors-.5)
      fit('ledge',0,z,0,w+.012,H,depth*(j===floors?1.53:.91))
      if(fine&&j<floors&&pitch>2.15)
        fit('rib',0,-y+(j+.73)*pitch,.012,w,.069,depth*.42)
    }
    return
  }
  if(closure(id)){
    const v=Math.min(.62,.034*w+.098)
    for(const s of [-1,1]) {
      const edge=s*(x-v*.5)
      fit('runner',edge,0,0,v,h,v*.76)
      if(fine){
        for(let i=0;i<Math.floor(h/2.4);i++)fit('lock',edge,-y+.56+i*2.4,v*.44,.68*v,.92*v,.41*v)
      }
    }
    fit('ledge',0,y-.11,0,w,.23,Math.min(1.1,v*2.12))
    const fold=Math.max(3,Math.round(h/.62))
    if(w>2&&h>2.7&&id!==tile.service){
      for(let j=1;j<fold;j++)fit('rib',0,-y+h*j/fold,.008,w-v*2,.066,.057)
    }
    if(fine&&h>1.57)fit('actuator',x-Math.max(.23,v*.5),-y+1.33,v*.77,1,1,1)
  }
  if(id===tile.vent){
    fit('ledge',0,y-.052,.002,w,.138,.421)
    fit('ledge',0,-y+.052,.002,w,.115,.252)
    const runs=Math.max(4,Math.floor(h/.346))
    for(let i=0;i<runs;i++)fit('blade',0,(h-.145)*((i+.5)/runs-.5),.011,w,.19,.367)
    const bays=Math.ceil(w/2.37)
    for(let j=0;j<=bays;j++)fit('jamb',(w-.1)*(j/bays-.5),0,.017,.104,h,.421)
  }else if((id===tile.grid||id===tile.hangar||id===tile.cladding)&&h>4.5){
    const bays=Math.max(1,Math.round(w/4.24))
    for(let j=0;j<=bays;j++)fit('jamb',(w-.22)*(j/bays-.5),0,.01,.207,h,.285)
    const n=Math.max(1,Math.round(h/6.05))
    for(let i=1;i<=n;i++)fit('ledge',0,-y+(h-.18)*i/n,.013,w,.161,.422)
  }
}

export class Fronts {
  private survey:Opening[]=[]
  collect(source:Elevation[],matrices?:Float32Array){
    if(!source.length)return
    for(let i=0;i<(matrices?.length??1);i+=16)
      for(const wall of source)this.survey.push(measuredFace(wall,matrices,i))
  }
  build(root:TransformNode,material:StandardMaterial){
    if(!this.survey.length||!material)return
    const scene=root.getScene(), world=Matrix.Identity(), eye=new Vector3(), prior=new Vector3(Infinity,0,0)
    const stock=new Map<Part,{mesh:Mesh, data:Float32Array, count:number}>()
    const radius=155
    const frames=this.survey.map(face=>({face, distance:0}))
    function cull(f:Opening){
      const v:V=[eye.x-f.center[0],eye.y-f.center[1],eye.z-f.center[2]]
      const face=dot(v,f.normal)
      if(face< -4||face>radius)return Infinity
      return Math.hypot(Math.max(0,Math.abs(dot(v,f.side))-f.width/2),Math.max(0,Math.abs(dot(v,f.up))-f.height/2),face)
    }
    const near:typeof frames=[]
    return ()=>{
      if(!scene.activeCamera)return
      root.getWorldMatrix().invertToRef(world)
      Vector3.TransformCoordinatesToRef(scene.activeCamera.globalPosition,world,eye)
      if(Vector3.DistanceSquared(eye,prior)<1)return
      prior.copyFrom(eye)
      near.length=0
      for(const row of frames){
        row.distance=cull(row.face)
        if(row.distance<radius)near.push(row)
      }
      if(!near.length&&!stock.size)return
      near.sort((a,b)=>a.distance-b.distance)
      for(const part of stock.values())part.count=0
      let remaining=3900
      for(const {face,distance} of near){
        if(remaining<=0)break
        const {center,side,up,normal}=face
        fittings(face,distance,(kind,x,y,z,w,h,d)=>{
          if(remaining--<=0)return
          let part=stock.get(kind)
          if(!part){
            const unit=new Works()
            parts[kind](unit)
            const mesh=unit.upload(material,root,'Architecture • '+kind+' • close')
            mesh.receiveShadows=true
            mesh.alwaysSelectAsActiveMesh=true
            mesh.metadata={gravityMobile:true,skipRadiance:true}
            stock.set(kind,part={mesh,data:new Float32Array(0),count:0})
          }
          const i=(part.count++)*16
          if(i>=part.data.length){
            const bigger=new Float32Array(Math.max(16*32,part.data.length*2))
            bigger.set(part.data)
            part.mesh.thinInstanceSetBuffer('matrix',bigger,16,false)
            part.data=bigger
          }
          const a=part.data
          for(let j=0;j<3;j++){
            a[i+j]=w*side[j]
            a[i+4+j]=h*up[j]
            a[i+8+j]=d*normal[j]
            a[i+12+j]=center[j]+side[j]*x+up[j]*y+normal[j]*z
          }
          a[i+15]=1
        })
      }
      for(const {mesh,count} of stock.values()){
        mesh.isVisible=!!count
        mesh.thinInstanceCount=count
        if(count)mesh.thinInstanceBufferUpdated('matrix')
      }
    }
  }
}
