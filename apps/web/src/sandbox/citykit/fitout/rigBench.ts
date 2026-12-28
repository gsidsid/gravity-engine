import type { Drawing } from '../../urban/estates/front'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z, add, sub, mul, unit, cross } from '../../vessel/geometry'

export const sides = [-1, 1] as const
export const upright: [V,V,V] = [Y,Z,X]
export const towards: [V,V,V] = [Z,X,Y]
export const soot = metal.carbon(0x1d2325)
export const gasket = metal.elastic(0x161c1d)
export const nickel = metal.turned(0x8d9695)
export const titanium = metal.satin(0x5b666a)
export const blackOxide = metal.satin(0x354043)
export const fired = metal.ceramic(0xa5a298)
export const bronze = metal.turned(0x9a7043)
export const tube = metal.satin(0x876346)
export const seal = metal.enamel(0x73412b)
export const legend = metal.ceramic(0xc3bfae)
export const cable = metal.cord(0x272d30)

// The floor, rebate, lens and half-width are shared by the three articles.
// All shop dimensions remain in metres in their respective lease.
export function toolroom(b:Drawing, centre:number, near:boolean){
  const t=b.g.g
  const at=(x:number,y:number,z:number):V=>[centre+x,y,b.face+z]
  const block=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,chamfer=0)=>{
    t.box(m,at(x,y,z),[w,h,d],near?chamfer:0)
  }
  const stud=(x:number,y:number,z:number,r=.013,m=nickel)=>{
    const l=at(x,y,z)
    t.turn(m,l,[[-r*.65,0],[-r*.65,r],[r*.52,r],[r*.74,r*.78],[r*.74,0]],6,towards,0,2*Math.PI,true)
  }
  const pad=(x:number,z:number,w:number,d:number)=>{
    block(gasket,x,1.157,z,w+.027,.052,d+.034,.008)
    block(titanium,x,1.197,z,w,.054,d,.011)
    block(blackOxide,x,1.228,z,w-.062,.023,d-.041,.004)
    if(near)for(const s of sides)
      t.pipe(nickel,at(x+s*(w*.5-.039),1.216,z+d*.5-.047),
        at(x+s*(w*.5-.039),1.251,z+d*.5-.047),.019,6)
  }
  // Continuous bent tubing. A planar, bisected mitre at the formed
  // corners leaves no open ends, duplicate caps or overlapping elbows.
  const union=(m:Coating,path:V[],r:number,plane:V=Z)=>{
    const n=near?9:5
    for(let j=0;j<path.length;j++){
      const p=path[j],prev=path[Math.max(0,j-1)],next=path[Math.min(j+1,path.length-1)]
      const axis=j===0||j===path.length-1?unit(sub(next,prev)):
        unit(add(unit(sub(p,prev)),unit(sub(next,p))))
      const across=unit(cross(plane,axis)),out=unit(cross(axis,across))
      const base=t.pos.length/3
      for(let k=0;k<n;k++){
        const a=2*Math.PI*k/n
        const normal=add(mul(across,Math.cos(a)),mul(out,Math.sin(a)))
        t.vertex(add(at(...p),mul(normal,r)),normal,m)
        if(j){
          const b=base+k,c=base+(k+1)%n
          t.idx.push(b-n,b,c,b-n,c,c-n)
        }
      }
    }
  }
  const count=near?32:16
  const tint=b.cold?metal.enamel(0x546b73):b.hot?metal.enamel(0x86654b):metal.enamel(0x49625b)
  return {b,t,at,block,stud,pad,union,near,count,tint}
}
export type Bench=ReturnType<typeof toolroom>

// UV1 is spare on this stock. Keep material, wear and orientation in the
// ordinary workshop draw. Only the laminating film needs a pane coordinate.
export function laminate(b:Drawing,x:number,start:number,span:number) {
  const {pos,uv,tint}=b.g.g.content()
  // Sixteen cabinet widths at a 30 mm pitch. Packing the slot in v
  // keeps the remaining component a continuous measure of glass depth.
  const width=Math.max(0,Math.min(15,Math.floor((span/2-.086-1.18)/.03)))
  for(let i=start;i<pos.length/3;i++){
    const u=pos[i*3]-x,v=pos[i*3+1],z=pos[i*3+2]-b.face
    uv[2*i]=-13+.125*u
    uv[2*i+1]=21+(width+.94*Math.min(.99,Math.max(.001,1.122-z)))/16
    // The back of the cabinet and the bed under its mount are occluded
    // even without contact shadows. Keep a bright edge at the rolled lip.
    const low=Math.min(1,Math.max(0,(1.54-v)*2.55))
    const dark=Math.min(1,Math.max(0,(.58-z)*3.6))
    const k=(1-.25*low)*(1-.19*dark)
    for(let j=0;j<3;j++)tint[4*i+j]*=k
  }
}
