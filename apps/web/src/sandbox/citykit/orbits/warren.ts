import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, add, mul, sub } from '../../vessel/geometry'
import { stock, surface } from '../../urban/terminal/profiles'
import type { Mark } from './alignment'
import type { Span } from './survey'
import { strut, type Fairing } from './fairing'

const sides=[-1,1],down:V=[0,-1,0]
const zinc=metal.satin(0x797b77),copper=metal.enamel(0x814f36)
const pad=metal.elastic(0x1f2528)

/** Two load-bearing webs flank a recessed closed utility cell. All
 * members follow the same transverse cuts and grades as the pavement.
 * The lower chord still meets the normal saddle at deck minus 9.50. */
export function warren(g:Works,theme:PortTheme,span:Span,origin:V,lod:number,work?:Fairing) {
  const {a,b,web}=span,t=stock[theme],shell=g.g
  const across:V=[-a.dz,0,a.dx]
  const cut=(p:Mark,w:number,h:number):V=>[
    p.x-origin[0]-Math.sin(p.tangent)*w,p.y-origin[1]+h,p.z-origin[2]+Math.cos(p.tangent)*w,
  ]
  const point=(x:number,w:number,h:number)=>{
    if(work)return work.position(x/a.length,w,h)
    const p=cut(a,w,h)
    return add(p,mul(sub(cut(b,w,h),p),x/a.length))
  }
  const face=work?.face??((m:Coating,u:number,y:number,v:number,h:number,n:V=Y)=>
    surface(g,m,cut(a,u,y),cut(b,u,y),cut(b,v,h),cut(a,v,h),n))
  const bays=Math.max(1,Math.round(a.length/14.25)),pitch=a.length/bays
  face(t.dark,-3.28,-9.5,3.28,-9.5,down)
  for(const side of sides){
    const n=mul(across,side)
    const rim=(m:Coating,x:number,y:number,z:number,h:number,normal:V=n)=>
      face(m,x*side,y,z*side,h,normal)
    rim(t.frame,6.4,-.64,5.98,-1.06)
    rim(t.rib,5.98,-1.06,5.685,-1.06,down)
    rim(t.frame,5.685,-1.06,5.685,-1.873)
    rim(t.flank,5.685,-1.873,2.634,-1.873,down)
    rim(t.dark,2.634,-1.873,2.634,-7.767)
    rim(t.flank,2.634,-7.767,5.563,-7.767,Y)
    rim(t.frame,5.563,-7.767,5.563,-8.56)
    rim(t.rib,5.563,-8.56,4.22,-8.56,down)
    rim(t.frame,4.22,-8.56,3.28,-9.5)
    // A protected central rack, behind the web. Snow galleries have
    // an insulated feed. The dry port uses a low copper service bus.
    if(theme==='ice'){
      rim(t.rib,2.61,-2.207,3.381,-2.207,Y)
      rim(t.flank,3.381,-2.207,3.381,-3.851)
      rim(t.frame,3.381,-3.851,2.614,-3.851,down)
    }else if(theme==='badlands'){
      rim(copper,2.612,-5.672,3.251,-6.311)
      rim(t.frame,3.251,-6.311,3.251,-6.922)
      rim(t.rib,3.251,-6.922,2.611,-6.922,down)
    }else{
      rim(t.rib,3.653,-1.861,3.653,-2.683)
      rim(t.frame,3.653,-2.683,2.611,-3.725,down)
    }
    for(let k=0;k<bays;k++){
      const centre=pitch*(k+.5)
      if(pitch>=3.04)for(const d of sides){
        const top=point(centre+d*(pitch*.5-.377),side*4.934,-1.504)
        const toe=point(centre+d*.377,side*4.934,-8.156)
        strut(g,t.rib,top,toe,.748,.825,lod===2?.063:0)
      }
      if(!lod||pitch<3.04)continue
      const forward:V=work?work.basis(centre/a.length):[a.dx,0,a.dz]
      const cross:V=[-forward[2],0,forward[0]],out=mul(cross,side)
      const end=point(centre,side*5.196,-7.882)
      shell.box(t.frame,end,[1.831,1.137,1.064],.127,[forward,Y,cross])
      shell.box(theme==='badlands'?copper:t.trim,add(end,mul(out,.566)),[1.352,.342,.119],0,[forward,Y,cross])
      if(lod<2)continue
      for(const k of sides){
        const p=add(add(end,mul(forward,.457*k)),mul(out,.599))
        shell.pipe(zinc,p,add(p,mul(out,.129)),.093,6)
      }
    }
  }
  // Full transverse closures where the recessed box necks down to the
  // ordinary girder. No open bulkhead or unsupported utility termination.
  for(const [p,close] of [[a,web?.start],[b,web?.end]] as const)if(close){
    const c=Math.cos(p.tangent),s=Math.sin(p.tangent)
    shell.box(t.frame,cut(p,0,-4.821),[.374,7.739,11.453],0,[[c,0,s],Y,[-s,0,c]])
  }
}

/** A cross-girder and two positive seats carry both webs directly into
 * the existing central saddle. This casting never changes the head datum.
 * Its narrow waist leaves the longitudinal rack inside the girder. */
export function diaphragm(g:Works,theme:PortTheme,lod:number){
  const b=g.g,t=stock[theme]
  b.box(t.flank,[0,-8.651,0],[2.874,1.034,11.807],.119)
  for(const side of sides){
    b.box(pad,[0,-9.091,side*3.531],[2.578,.488,.833])
    b.box(t.rib,[0,-4.861,side*4.918],[1.642,7.96,1.799],.086)
    b.box(t.frame,[0,-1.765,side*4.815],[2.843,1.318,2.177],.18)
    if(!lod)continue
    b.box(t.frame,[0,-4.688,side*5.836],[.914,5.657,.344])
    b.box(theme==='badlands'?copper:t.trim,[0,-5.212,side*6.002],[.432,3.264,.117])
    if(lod>1)for(const k of sides)for(const y of [-7.146,-2.37])
      b.pipe(zinc,[k*.265,y,side*5.983],[k*.265,y,side*6.112],.097,6)
  }
}
