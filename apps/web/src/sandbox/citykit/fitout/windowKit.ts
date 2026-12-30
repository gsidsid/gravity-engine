import type { Drawing } from '../../urban/estates/front'
import type { Recess } from './windowPlan'
import { fixtureLight } from '../merchants/fixtureLight'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Z } from '../../vessel/geometry'

export const edge=metal.carbon(0x191f21), slat=metal.satin(0x3f494a), bronze=metal.turned(0xa97c52)
export const pale=metal.grit(0xbbae99), slate=metal.grit(0x484c50), tile=metal.ceramic(0xcebfa6)
export const teak=metal.grit(0x875036), cork=metal.grit(0xb68154), walnut=metal.grit(0x53392f)
export const rust=metal.enamel(0xa44c2c), ochre=metal.enamel(0xd69b40), bottle=metal.enamel(0x2d5c54)
export const ink=metal.enamel(0x30435a), alloy=metal.satin(0x747c7c), steel=metal.turned(0xa9aba1)
export const leather=metal.cord(0x823e30), cloth=metal.cord(0x365458), graphite=metal.cord(0x353839)
export const warm=metal.optic(0xffca86), cool=metal.optic(0xc4e1e1), milk=metal.optic(0xffe6bf)
export const hands=[-1,1] as const
type Source={x:number,y:number,z:number,r:number,reach:number,gain:number}

// Use building axes for the whole facade. Positive depth goes into the
// building on either side, with a common datum at the exterior wall.
export function studio(b:Drawing,p:Recess,near:boolean,piece:number){
  const t=b.g.g,top=p.top,h=p.width*.5,d=p.depth
  const first=t.pos.length/3
  const lights:Source[]=[]
  const chilled=b.works&&piece%2===1
  const at=(x:number,y:number,z:number):V=>[x+p.x,y,b.face-z]
  const box=(m:Coating,x:number,y:number,z:number,w:number,height:number,depth:number,cut=0)=>
    t.box(m,at(x,y,z),[w,height,depth],near?cut:0)
  const bar=(m:Coating,a:V,c:V,w:number,v=w)=>t.beam(m,at(...a),at(...c),w,v)
  const pipe=(m:Coating,a:V,c:V,r:number,n=8,tip=r)=>
    t.pipe(m,at(...a),at(...c),r,near?n:Math.min(6,n),tip)
  const point=(x:number,y:number,z:number,r:number,gain=1,reach=0)=>{
    lights.push({x,y,z,r:1/(r*r),reach,gain})
  }
  const tint=chilled?cool:b.cold?warm:milk
  // A recessed metallic channel shields the diffuser. Its two visible
  // planes are the underside and a short witness along the front lip.
  const light=(x:number,y:number,z:number,w:number,r:number,power=1)=>{
    const a=x-w*.5,c=x+w*.5,f=z-.051
    box(edge,x,y+.061,z,w+.108,.132,.167)
    if(near)box(chilled?alloy:bronze,x,y+.023,z-.079,w+.093,.037,.044)
    t.face([at(a,y-.009,f),at(c,y-.009,f),at(c,y-.009,z+.057),at(a,y-.009,z+.057)],tint,[0,-1,0])
    t.face([at(a,y-.01,f),at(a,y+.003,f),at(c,y+.003,f),at(c,y-.01,f)],tint,Z)
    point(x,y,z,r,power,w*.417)
  }
  function finish(){
    const {pos,norm,finish}=t.content()
    const response=fixtureLight(b.g,first)
    for(let j=first;j<pos.length/3;j++){
      if(finish[2*j+1]===70||finish[2*j+1]===71)continue
      const k=j*3,x=pos[k]-p.x,y=pos[k+1],z=b.face-pos[k+2]
      let total=0
      for(const f of lights){
        const dy=f.y-y
        if(dy<-.093)continue
        const u=f.x-x,dz=z-f.z
        const dx=u>f.reach?u-f.reach:u< -f.reach?u+f.reach:0
        const r2=dx*dx+dz*dz,spread=r2*f.r
        if(spread>6.8)continue
        const dot=dx*norm[k]+dy*norm[k+1]+dz*norm[k+2]
        const gain=Math.max(0,dot)/Math.sqrt(.026+r2+dy*dy)
        total+=f.gain*(gain+.081*(1-Math.abs(norm[k+1])))/((.61+.131*dy*dy)*(1+.71*spread+.29*spread*spread))
      }
      response[j-first]=(chilled?1:-1)*Math.min(115,Math.round(total*127/(.68+.271*total)))
    }
  }
  return {t,p,h,d,b,top,piece,near,tint,at,box,bar,pipe,point,light,finish}
}

export type Room=ReturnType<typeof studio>

// The back panels and floor are inside the old wall. A continuous
// perimeter return meets the real film and the load-bearing masonry.
export function lining(r:Room,wall:Coating,trim:Coating){
  const {box,p,top,near,h,d,light,b}=r
  const w=2*h,s=p.bottom
  box(slate,0,top*.5+.083,d+.039,w+.031,top+.093,.128)
  box(b.works?slate:walnut,0,.063,d*.5,w+.038,.079,d+.121)
  box(edge,0,top+.072,d*.5,w+.018,.164,d+.129)
  for(const sign of hands){
    box(slat,sign*(h-.013),top*.5+.078,d*.5,.074,top+.069,d+.064)
    if(near)box(trim,sign*(h-.027),(s+top)*.5,-.075,.061,top-s+.076,.124)
  }
  if(near){
    box(trim,0,s-.028,-.052,w-.068,.086,.177)
    box(edge,0,top-.027,-.067,w-.107,.089,.175)
  }
  if(p.lobby){
    // The fascia stops at the jamb. A deeper stone cill catches
    // the lower glazing gasket under the original sill flashing.
    box(slate,0,s-.097,-.128,w+.016,.216,.223)
    if(near)box(trim,0,s-.005,-.136,w-.023,.042,.193)
    box(edge,0,top+.014,-.125,w-.075,.113,.194)
    for(const sign of hands)box(edge,sign*(h-.007),top*.5+s*.5,-.123,.055,top-s+.062,.203)
  }
  const n=near?Math.max(2,Math.ceil(w/(p.lobby?1.11:1.934))):p.count
  const pitch=(w-.143)/n
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*pitch
    box(wall,x,top*.5+.115,d-.052,pitch-.017,top-.211,.069)
  }
  if(near){
    box(edge,0,.203,d-.082,w-.135,.206,.081)
    box(trim,0,top-.157,d-.069,w-.143,.199,.178)
  }
  if(p.lobby)light(-.098,top-.125,.498,w*.646,1.151,1.494)
  else for(let i=0;i<p.count;i++){
    const x=p.pitch*(i-(p.count-1)*.5)
    const back=(i+r.piece)%2===0
    const span=Math.min(2.327,p.pitch*(back?.576:.414))
    const y=top-(back?.121:.389),z=back?d-.594:.713
    if(!back)box(slat,x,y+.273,z,span+.071,.332,.107)
    light(x,y,z,span,back?1.42:1.23,back?1.427:1.843)
  }
}
