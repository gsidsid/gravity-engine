import { type V, type Coating, cross, sub, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast.ts'
import type { Patch } from './vergeKit.ts'

export const wheat=metal.grit(0xd3c397),linen=metal.grit(0xe3dcc3)
export const tannin=metal.grit(0xb6906a),ash=metal.grit(0x716d5e),spruce=metal.grit(0x234844)
export const midnight=metal.grit(0x213039),rasp=metal.grit(0x8b3d30),clay=metal.grit(0xb65f36)
export const stencil=metal.grit(0x302820),slate=metal.grit(0x596771),moss=metal.grit(0x505834)
export const wine=metal.grit(0x682f37),saffron=metal.grit(0xd89b44),pool=metal.grit(0x8ba39a)
type Point=[number,number]

// Keep the print in the coordinate system of its sheet as it is
// rotated on the wall. Ink and marker lines have a return into the
// stock below them. Letter spacing and stroke weights use civic type.
export function print(p:Patch,x:number,y:number,z:number,w:number,h:number,angle=0){
  const {t,theme}=p
  const c=Math.cos(angle),s=Math.sin(angle)
  const u:V=[c,s,0],v:V=[-s,c,0]
  const at=(i:number,j:number,k=0):V=>[x+c*w*i-s*h*j,y+s*w*i+c*h*j,z+k]
  function type(text:string,i:number,j:number,width:number,height:number,ink:Coating,bold=true,d=.0023){
    castText(t,theme,text,width*w,height*h,ink,Z,
      (a,b,k)=>at(i+a/w,j+b/h,d+k),d+.0008,ink,bold)
  }
  // A clockwise convex path. Keep the peeled and glued edges distinct.
  function die(points:Point[],color:Coating,d=.0019,back=-.0006,edge=color){
    const front=points.map(([a,b])=>at(a,b,d))
    t.face(front,color,Z)
    for(let a=0;a<points.length;a++){
      const b=(a+1)%points.length
      const [i,j]=points[a],[m,n]=points[b]
      const vector=sub(front[b],front[a])
      t.face([front[a],front[b],at(m,n,back),at(i,j,back)],edge,cross(Z,vector))
    }
  }
  function bar(i:number,j:number,a:number,b:number,m:Coating,d=.0021){
    const l=i-a*.5,r=i+a*.5,f=j-b*.5,g=j+b*.5
    die([[l,g],[r,g],[r,f],[l,f]],m,d)
  }
  function disc(i:number,j:number,r:number,inner:number,m:Coating,d=.0021){
    const a=Math.min(w,h)
    t.turn(m,at(i,j),inner?[[-.0007,a*r],[d,a*r],[d,a*inner],[-.0007,a*inner]]:
      [[-.0007,a*r],[d,a*r],[d,0]],p.fine?21:10,[Z,u,v])
  }
  return {p,x,y,z,w,h,u,v,at,type,die,bar,disc}
}
export type Page=ReturnType<typeof print>

// The corner leaves the glue line and curls back. Keep a narrow,
// differently aged reverse side visible across the shared crease.
function curl(page:Page,a:number,b:number,color:Coating,depth:number,hand:number){
  const {p,at,w,h}=page
  const diagonal=Math.hypot(a*w,b*h)*.5
  const steps=p.fine?5:2
  const corner=(j:number,side:number):V=>{
    const f=j/steps
    const phi=f*(p.fine?2.329:1.802)
    const arc=Math.sin(phi)/2.329
    return at(hand*(.5-.5*a*(1-arc-side*(1-f))),-.5+.5*b*(1-arc+side*(1-f)),
      depth+diagonal*(1-Math.cos(phi))/2.329)
  }
  const web=(A:V,B:V,C:V)=>{
    const n=cross(sub(B,A),sub(C,A))
    p.t.face([A,B,C],color,n)
    p.t.face([A,B,C],p.dry?wheat:tannin,[-n[0],-n[1],-n[2]])
  }
  for(let i=0;i<steps;i++){
    const l=corner(i,hand),r=corner(i,-hand),u=corner(i+1,hand),v=corner(i+1,-hand)
    web(l,r,v)
    if(i+1!==steps)web(v,u,l)
  }
}

// Smaller clockwise pieces have survived behind the next bill. The
// surviving lower portions are deliberately irregular, rather than
// rectangular backing plates visible around all four sides.
export function bill(p:Patch,x:number,y:number,base:number,w:number,h:number,
  angle:number,paper:Coating,lift:number,tear=0,hand=1){
  const back=print(p,x,y,base,w,h,angle)
  const a=Math.min(.41,tear*h/w),b=tear
  const outline:Point[]=tear?
    [[-.5,.5],[.5,.5],[.5,-.5+b],[.5-a,-.5],[-.5,-.5]]:
    [[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]]
  if(hand<0){
    outline.reverse()
    for(const pt of outline)pt[0]*=-1
  }
  back.die(outline,paper,lift,-.0007,p.dry?tannin:ash)
  if(tear)curl(back,a,b,paper,lift,hand)
  return print(p,x,y,base+lift,w,h,angle)
}

// Dry brush on bare lower panels. Join each pass of the brush with a
// mitre to leave an unbroken film, then trail off from the wet strokes.
export function mark(page:Page){
  const {p,die,bar}=page
  if(p.edition!==2)return
  const paint=p.dry?linen:stencil
  let coat=0
  function stroke(path:Point[],radius:number,color=paint){
    const depth=.0015+.00054*coat++
    const tangent=(k:number)=>{
      const a=path[k],b=path[k+1],x=(b[0]-a[0])*page.w,y=(b[1]-a[1])*page.h
      const n=Math.hypot(x,y)
      return [-y/n,x/n]
    }
    const edge=(i:number,side:number):Point=>{
      const q=tangent(Math.min(i,path.length-2)),r=tangent(Math.max(0,i-1))
      const width=radius*(.68+.42*p.random(i+201*coat))*side/Math.max(.148,1+q[0]*r[0]+q[1]*r[1])
      return [path[i][0]+(q[0]+r[0])*width/page.w,path[i][1]+(q[1]+r[1])*width/page.h]
    }
    for(let i=0;i<path.length-1;i++)die([edge(i,1),edge(i+1,1),edge(i+1,-1),edge(i,-1)],color,depth)
  }
  // A local maker's mark. No sprayed lettering over the notices.
  if(p.dry){
    stroke([[-.436,-.231],[-.302,.217],[-.194,.085],[-.269,-.192],[-.068,.301],[.036,.13],[-.081,-.212]],.013)
    stroke([[.081,.194],[.325,.418],[.31,.174],[.124,-.159],[.453,.105]],.012)
    stroke([[-.404,-.344],[-.055,-.208],[.285,-.244]],.008,rasp)
  }else{
    stroke([[-.426,-.084],[-.302,.225],[-.25,.275],[-.222,.121],[-.284,-.193],[-.086,.267],[-.047,.265],[-.078,-.19]],.01)
    stroke([[.157,.241],[.019,-.132],[.353,.225],[.402,.191],[.224,-.199]],.012)
    stroke([[-.37,-.283],[-.016,-.202],[.386,-.243]],.008)
  }
  if(p.fine){
    bar(-.267,-.294,.009,.286,paint,.0037)
    bar(.222,-.262,.006,.24,paint,.0039)
    page.disc(.459,.234,.041,0,paint,.0029)
    page.disc(.403,.32,.026,0,paint,.0033)
  }
}

