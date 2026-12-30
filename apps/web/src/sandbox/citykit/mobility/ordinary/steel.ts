import type { Trace } from '../abrasion/places'
import type { Works } from '../../../port/kit'
import type { PortTheme } from '../../../berths/reserve'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, X, Y, along } from '../../../vessel/geometry'
import { stock } from '../../../urban/terminal/profiles'
import { ribbon, type Bend } from './curvature'

export const zinc=metal.satin(0x858d91), edge=metal.turned(0xacb4b1), boot=metal.elastic(0x21252a)
export const mill=metal.carbon(0x424849), soot=metal.grit(0x494746), tape=metal.stripe(0xd9d5c7)
export const amber=metal.stripe(0xd19a37), red=metal.enamel(0xa2462c), white=metal.ceramic(0xbac4c6)

export function shop(g:Works,theme:PortTheme,lod:number,s:number,curve?:Bend,event?:Trace){
  const t=g.g
  const out:V=[0,0,s],inside:V=[0,0,-s]
  const side=(x:number,y:number,z:number):V=>[x,y,s*z]
  // The deck's instances can shear along X. End stations are always
  // transverse to the original roadway frame. Never cap a continuous
  // pressing at a joint between two instances.
  function line(m:Coating,z:number,y:number,v:number,h:number) {
    ribbon(g,curve,m,-18,18,s*z,y,s*v,h,[0,v-z,(y-h)*s])
  }
  const inlay=(m:Coating,l:number,r:number,z:number,v:number)=>
    ribbon(g,curve,m,l,r,s*z,0,s*v,0,Y)
  type Row=[z:number,y:number,m:Coating]
  const press=(start:[number,number],rows:Row[])=>{
    let [z,y]=start
    for(const [v,h,m] of rows) {
      line(m,z,y,v,h)
      z=v
      y=h
    }
  }
  // The receiving face of every die is measured from the road centre.
  // A clipped outline persists at medium distance and the outer zinc
  // edge gets a separate machined break on the close drawing.
  function die(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,k:number,exposed=false){
    const a=w*.5,b=h*.5,n:V=exposed?out:inside
    const r=Math.min(k*.54,d*.33,.012)
    t.loft(m,lod>1?
      [[-d,a,b,k],[-r,a,b,k],[0,a-r,b-r,k-.586*r]]:
      [[-d,a,b,k],[0,a,b,k]],side(x,y,z),[n,X,Y])
  }
  // A headed stud is installed from the face of a solid shoe, so
  // only the land and crown can be seen. The shank starts inside
  // its backing. Leave out the buried six triangles, retaining the
  // original circular indexing, axis and full exposed length.
  function captive(m:Coating,x:number,y:number,inset:number,end:number,r:number){
    const a=side(x,y,inset),b=side(x,y,end),h=Math.abs(end-inset)
    t.turn(m,a,[[0,r],[h,r],[h,0]],6,along(a,b))
  }
  function bolt(x:number,y:number,z:number,r:number,exposed=false){
    const d=exposed?1:-1
    captive(edge,x,y,z-d*.008,z+d*.014,r)
  }
  // A replaceable prism cartridge sits just inside a moulded return.
  // The clear aperture is the original four points. Its top shoulder
  // breaks the highlight and keys into the shield. The buried back of
  // the wedge stays open in its receiver, including on a curved rail.
  type Pane=[base:number,code:number]
  let panes:Pane[]|undefined
  function cassette(face:Coating,land:Coating,crown:Coating,outer:boolean,
      l:V,r:V,lt:V,rt:V,back:number,normal:V){
    if(!panes){
      const batch:Pane[]=[]
      panes=batch
      const prior=g.chartStock
      g.chartStock=(p,f)=>{
        prior?.(p,f)
        for(const [base,id] of batch){
          for(let j=0;j<4;j++){
            const v=4*(base+j)
            if(f[v]||f[v+1]||f[v+2]!==77)continue
            f[v]=id+(j<2?-.32:.32)
            f[v+1]=-140+(j===0||j===3?-1:1)
          }
        }
      }
    }
    const family=theme==='ice'?234:theme==='badlands'?236:232
    panes.push([t.pos.length/3,family+(outer?1:0)])
    t.face([l,r,rt,lt],face,normal)
    const rim=(p:V):V=>[p[0],p[1]+.0043,p[2]+s*(outer?.0046:-.0046)]
    const a=rim(lt),b=rim(rt),u=side(a[0],a[1],back),v=side(b[0],b[1],back)
    const c=side(l[0],l[1],back),d=side(r[0],r[1],back)
    t.face([l,r,d,c],mill,[0,-1,0])
    t.face([lt,rt,b,a],land,[0,1,0])
    t.face([a,b,v,u],crown,[0,1,0])
    const right=Math.sign(r[0]-l[0])
    t.face([l,lt,a,u,c],mill,[-right,0,0])
    t.face([r,rt,b,v,d],mill,[ right,0,0])
  }
  return {t,cassette,theme,lod,s,curve,event,mid:lod!==0,fine:lod===2,ice:theme==='ice',dry:theme==='badlands',
    p:stock[theme],out,inside,side,line,inlay,press,die,bolt,captive}
}
export type Shop=ReturnType<typeof shop>

// The two cable ducts are spliced by the adjacent instance. Use
// smooth normals around a real bore, with no hidden circumferential caps.
export function serviceTube(g:Works,y:number,z:number,m:Coating,curve?:Bend){
  const n=14
  const rim=(j:number):V=>[0,Math.cos(2*Math.PI*j/n),Math.sin(2*Math.PI*j/n)]
  for(let j=0;j<n;j++){
    const a=rim(j),b=rim((j+1)%n)
    ribbon(g,curve,m,-18,18,z+.257*a[2],y+.257*a[1],z+.257*b[2],y+.257*b[1],a,a,b)
  }
}
