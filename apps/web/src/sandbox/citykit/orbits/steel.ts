import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, add, mul, sub } from '../../vessel/geometry'
import { stock, surface } from '../../urban/terminal/profiles'
import { eccentricity as shift, type Span } from './survey'
import { offset, type Mark } from './alignment'
import { elevation, grade, halfWidth, side } from './grade'
import { warren } from './warren'
import { radialCut } from '../mobility/interlock.ts'
import { containment } from './containment'
import { deposits, paintedLanes } from './surfacing'

const tar=metal.asphalt(0x383d40)
const track=metal.wheelpath(0x34393c)
const stripe=metal.stripe(0xe2dcca)
const yellow=metal.stripe(0xcc9e35)
const black=metal.elastic(0x171a1e)
const zinc=metal.satin(0x757a7b)
const studs=metal.optic(0xffbf72)
const stone=metal.grit(0x47494a)
const dark=metal.carbon(0x292e32)
const copper=metal.enamel(0x7c4a37)
const sides=[-1,1]
const down:V=[0,-1,0]

// In metres, from the bottom chord to the top of the crash rail,
// and across the short side of the continuous concrete shaft.
export const deckDepth=9.5+1.276,pierWidth=5.58

/** The distant drawing shares the surveyed positions and the stock
 * buffer. Store the vector from the neutral axis in the unused sheet
 * height of raw stock. Three bytes fit exactly in a Float32. The
 * wider horizontal range includes the paint in an interchange throat.
 * A zero is reserved for the vertical, instanced pier profile. */
function sections(g:Works,spans:Span[],origin:V,starts:number[]){
  const byte=(n:number)=>Math.min(255,Math.max(0,128+Math.round(n)))
  const previous=g.chartStock
  starts.push(g.g.pos.length/3)
  g.chartStock=(p,stock)=>{
    previous?.(p,stock)
    for(let i=0;i<spans.length;i++){
      const {a,b}=spans[i]
      const ax=a.x-origin[0],ay=a.y-origin[1]-9.5+deckDepth*.5,az=a.z-origin[2]
      const bx=b.x-origin[0],bz=b.z-origin[2]
      const ac=Math.cos(a.tangent),as=Math.sin(a.tangent)
      const bc=Math.cos(b.tangent),bs=Math.sin(b.tangent)
      for(let v=starts[i];v<starts[i+1];v++){
        const x=p[3*v],y=p[3*v+1],z=p[3*v+2]
        // Distances from the two shared transverse planes give the
        // same centre on both sides of a joint, even on a graded turn.
        const left=Math.max(0,(x-ax)*ac+(z-az)*as)
        const right=Math.max(0,(bx-x)*bc+(bz-z)*bs)
        const t=left/Math.max(1e-6,left+right)
        const u=byte(8*(x-ax-(bx-ax)*t)),h=byte(16*(y-ay-(b.y-a.y)*t))
        const w=byte(8*(z-az-(bz-az)*t))
        stock[4*v+1]=u+256*h+65536*w
      }
    }
  }
}

/** Both adjoining chords use the same transverse cut, including the
 * first shoulder after a merge. Positions stay local to a short batch
 * so the deck retains millimetre detail tens of kilometres from port. */
export function wearing(g:Works,theme:PortTheme,spans:Span[],origin:V,lod:number) {
  const b=g.g,t=stock[theme],fine=lod===2
  const starts:number[]|undefined=lod===0?[]:undefined
  const cut=(p:Mark,w:number,h:number):V=>[
    p.x-origin[0]-Math.sin(p.tangent)*w,p.y-origin[1]+h,p.z-origin[2]+Math.cos(p.tangent)*w,
  ]
  for(const span of spans) {
    starts?.push(b.pos.length/3)
    const {a,b:end}=span
    const width:V=[-a.dz,0,a.dx]
    const road=grade(a,end)
    const face=(ink:Coating,u:number,y:number,v:number,h:number,n:V=Y)=>
      surface(g,ink,cut(a,u,y),cut(end,u,y),cut(end,v,h),cut(a,v,h),n)
    const throat=()=>{
      // This chord is level, square and matches the parent road's
      // transverse cuts. Dress both open ends of the shared divider.
      const pt=(x:number,y:number,z:number):V=>add(cut(a,z-offset,y),[x*a.dx,0,x*a.dz])
      for(const side of sides){
        const x=side>0?0:a.length
        const normal:V=[side*a.dx,0,side*a.dz]
        b.face([pt(x,0,12.38),pt(x,1.34,12.65),pt(x,1.34,13.04),pt(x,0,13.04)],black,normal)
        const end=x+side*.019
        for(const h of [.127,.503,.879]){
          b.face([pt(end,h,12.69),pt(end,h+.182,12.69),pt(end,h+.328,12.977),pt(end,h+.146,12.977)],yellow,normal)
        }
      }
      // Directional paint straddles the host road and the inside lane
      // of the ring. The interrupted seam remains visible in between.
      const arrow=(x:number,z:number,sign:number)=>{
        const v=(u:number,w:number)=>pt(x+u-.226*sign*w,.026,z+.226*sign*u+w)
        b.face([v(0,-.194),v(5.8,-.194),v(5.8,.194),v(0,.194)],stripe,Y)
        b.face([v(5.8,-.814),v(8.64,0),v(5.8,.814)],stripe,Y)
      }
      arrow(13,9.94,1)
      arrow(a.length-35,15.04,-1)
    }
    const mark=(ink:Coating,x:number,y:number,z:number,dx:number,dz:number,drift=0)=>{
      const at=(s:number,w:number):V=>{
        const first=cut(a,w,y),last=cut(end,w,y)
        return add(first,mul(sub(last,first),s/a.length))
      }
      const rect=[at(x,z),at(x+dx,z+drift),at(x+dx,z+dz+drift),at(x,z+dz)]
      if(road.flat){b.face(rect,ink,Y);return}
      // A painted stripe must follow both triangles of the asphalt.
      // Otherwise a wheel track can disappear into a rising turn.
      const split=rect.map(p=>side(road,p[0]+origin[0],p[2]+origin[2]))
      for(const sign of sides){
        const poly:V[]=[]
        for(let i=0;i<4;i++){
          const j=(i+1)%4,d=sign*split[i],e=sign*split[j]
          if(d>=-1e-6)poly.push(rect[i])
          if((d>1e-6&&e< -1e-6)||(d< -1e-6&&e>1e-6))
            poly.push(add(rect[i],mul(sub(rect[j],rect[i]),d/(d-e))))
        }
        if(poly.length<3)continue
        for(const p of poly)
          p[1]=elevation(road,p[0]+origin[0],p[2]+origin[2])-origin[1]+y
        b.face(poly,ink,Y)
      }
    }
    const roadway=()=>{
      face(tar,-halfWidth,0,halfWidth,0)
      if(a.opening)throat()
      for(const sign of sides){
        const outward=mul(width,sign),inward=mul(width,-sign)
        const exit=sign<0&&a.opening
        const gap=radialCut(a,sign)
        if(gap){
          // A1 cuts a single shoulder. Keep the full surveyed tar face
          // and the opposite rail. The mitres follow each original end
          // section, including where the opening crosses several spans.
          const at=(f:number,z:number,h:number):V=>{
            const p=cut(a,sign*z,h),q=cut(end,sign*z,h)
            return add(p,mul(sub(q,p),f))
          }
          for(const [l,r] of [[0,gap.from],[gap.to,1]]){
            if(r-l<1e-8)continue
            const course=(m:Coating,u:number,h:number,v:number,k:number,n:V)=>
              surface(g,m,at(l,u,h),at(r,u,h),at(r,v,k),at(l,v,k),n)
            course(t.rib,5.96,0,6.084,1.276,inward)
            course(t.frame,6.084,1.276,6.4,1.276,Y)
            course(t.flank,6.4,1.276,6.4,-.64,outward)
            if(lod)course(black,5.983,.44,6.027,.9,inward)
            mark(sign<0?stripe:yellow,l*a.length,.012,sign<0?-5.786:5.665,(r-l)*a.length,.121)
          }
          const cap=(f:number,d:number)=>{
            const n:V=[a.dx*d,0,a.dz*d]
            b.face([at(f,5.96,0),at(f,6.084,1.276),at(f,6.4,1.276),at(f,6.4,0)],t.frame,n)
          }
          if(gap.first)cap(gap.from,1)
          if(gap.last)cap(gap.to,-1)
          surface(g,t.flank,at(gap.from,6.4,0),at(gap.to,6.4,0),
            at(gap.to,6.4,-.64),at(gap.from,6.4,-.64),outward)
        }else if(!exit){
          face(t.rib,sign*5.96,0,sign*6.084,1.276,inward)
          face(t.frame,sign*6.084,1.276,sign*6.4,1.276)
          face(t.flank,sign*6.4,1.276,sign*6.4,-.64,outward)
          mark(sign<0?stripe:yellow,0,.012,sign<0?-5.786:5.665,a.length,.121)
        }else{
          // No wall, rail, sign or kerb between the two travel lanes.
          face(t.flank,-6.4,0,-6.4,-.64,outward)
          for(let i=0;i<11;i++)mark(stripe,i*10+1,.018,-6.07,3,.159)
        }
        if(!lod)continue
        if(!exit){
          if(!gap)face(black,sign*5.983,.44,sign*6.027,.9,inward)
          if(fine){
            const every=Math.max(1,Math.round(a.length/7))
            for(let i=0;i<every;i++){
              const f=(i+.5)/every,p=cut(a,sign*6.01,.829),q=cut(end,sign*6.01,.829)
              if(gap&&f>=gap.from-.51/a.length&&f<=gap.to+.51/a.length)continue
              const c=add(p,mul(sub(q,p),f))
              b.box(zinc,c,[.61,.184,.16],0,[[a.dx,0,a.dz],Y,width])
              b.box(studs,add(c,mul(inward,.083)),[.28,.084,.05],0,[[a.dx,0,a.dz],Y,width])
            }
          }
        }
      }
      paintedLanes(a,mark,lod)
      if(fine)for(const lane of [-3.76,0,3.76])for(const k of sides)
        mark(track,0,.006,lane+k*.93-.14,a.length,.28)
      deposits(a,mark,lod)
    }
    g.heatedFloor(roadway)
    if(lod)for(const s of sides)containment(g,theme,lod,a,end,s,cut)
    if(span.web){
      warren(g,theme,span,origin,lod)
      continue
    }
    face(t.dark,-3.28,-9.5,3.28,-9.5,down)
    for(const s of sides) {
      const n=mul(width,s)
      face(t.frame,s*6.4,-.64,s*5.98,-1.06,n)
      face(t.rib,s*5.98,-1.06,s*4.22,-1.06,down)
      face(t.flank,s*4.22,-1.06,s*4.22,-8.56,n)
      face(t.frame,s*4.22,-8.56,s*3.28,-9.5,n)
      if(theme==='ice'){
        face(t.trim,s*4.225,-3.82,s*4.924,-3.82)
        face(t.rib,s*4.924,-3.82,s*4.924,-5.01,n)
        face(t.dark,s*4.924,-5.01,s*4.208,-5.01,down)
      }else if(theme==='badlands') {
        face(copper,s*4.21,-5.47,s*4.87,-6.13,n)
        face(t.frame,s*4.87,-6.13,s*4.87,-6.77,n)
        face(dark,s*4.87,-6.77,s*4.21,-6.77,down)
      }else{
        face(t.rib,s*5.88,-1.036,s*4.21,-2.706,n)
        face(t.dark,s*4.23,-6.91,s*4.23,-7.51,n)
      }
      if(!lod)continue
      face(t.frame,s*4.244,-2.88,s*4.244,-3.248,n)
      // Outboard tension flange. The diagonal web clears both the
      // insulated way and the copper duct, landing on the same rail.
      face(t.rib,s*4.187,-7.82,s*5.468,-7.82)
      face(t.frame,s*5.468,-7.82,s*5.468,-8.213,n)
      face(t.dark,s*5.468,-8.213,s*4.186,-8.213,down)
      const posts=Math.max(1,Math.round(a.length/17))
      for(let j=0;j<posts;j++){
        const point=(along:number,out:number,h:number)=>{
          const p=cut(a,s*out,h),q=cut(end,s*out,h)
          return add(p,mul(sub(q,p),(j+.5)/posts+along/a.length))
        }
        const centre=point(0,4.343,-4.78)
        b.box(t.frame,centre,[.59,7.721,.672],0,[[a.dx,0,a.dz],Y,width])
        const run=Math.min(6.35,a.length/posts*.394)
        if(run<1.8)continue
        const peak=-7.952+run
        b.box(t.flank,point(0,4.925,peak),[.892,.949,1.464],0,[[a.dx,0,a.dz],Y,width])
        for(const k of sides){
          const root=point(k*.282,5.24,peak-.282),foot=point(k*run,5.24,-7.952)
          b.beam(t.rib,root,foot,.476,.406)
        }
        if(fine){
          const rail=add(centre,mul(n,.353))
          b.box(zinc,rail,[.203,6.62,.128],0,[[a.dx,0,a.dz],Y,width])
          b.box(t.trim,point(0,5.675,peak),[.579,.273,.099],0,[[a.dx,0,a.dz],Y,width])
        }
      }
    }
  }
  if(starts)sections(g,spans,origin,starts)
}

/** +Z faces into the curve. The foot wraps the outer crash rail. The
 * canted knee and service tray carry a standard expressway light head. */
export function shoulder(g:Works,theme:PortTheme,lod:number) {
  const t=stock[theme],b=g.g
  b.box(t.frame,[0,.396,.018],[.926,2.834,.82],lod?.069:0)
  b.box(t.flank,[0,5.738,0],[.52,11.771,.538])
  b.box(t.rib,[0,11.823,1.114],[4.56,.753,1.75],lod?.073:0)
  b.box(t.frame,[0,12.282,1.53],[4.612,.464,.934])
  if(!lod)return
  for(const s of sides){
    b.beam(t.frame,[s*.178,10.994,.015],[s*.178,11.97,.991],.226,.216)
    b.box(zinc,[s*.281,6.284,-.034],[.084,9.844,.29])
    b.box(black,[s*1.714,11.879,.313],[.381,.496,.158])
  }
  b.box(dark,[0,2.116,-.226],[.79,1.432,.351],.053)
  b.box(theme==='badlands'?copper:t.trim,[0,2.156,-.396],[.613,.781,.095])
  if(lod<2)return
  for(const x of [-.321,.321])for(const y of [-.663,.638,1.617])
    b.pipe(zinc,[x,y,-.446],[x,y,-.354],.059,6)
  for(let i=0;i<6;i++)b.box(t.rib,[0,1.883+i*.103,-.44],[.462,.042,.046])
  for(const x of [-1.54,0,1.54])b.box(black,[x,12.505,1.37],[.672,.117,.417])
}

// The vertical post is scaled between the real pile seat and the
// unscaled bearing box. Both ducts terminate inside those castings.
export function upright(g:Works,theme:PortTheme,lod:number) {
  const t=stock[theme],b=g.g
  b.box(stone,[0,50,0],[pierWidth,100,5.97],.52)
  for(const s of sides) {
    b.box(t.frame,[0,49.94,s*2.985],[3.41,99.66,.76])
    b.box(t.dark,[s*2.799,49.95,0],[.417,99.27,3.79])
    if(!lod)continue
    b.box(theme==='badlands'?copper:t.rib,[s*3.018,49.98,-.37],[.174,99.47,1.291])
    for(let j=0;j<8;j++)b.box(t.frame,[s*2.918,5.76+12.4*j,0],[.329,.862,4.92])
    if(lod>1)for(const u of sides)
      b.box(zinc,[u*.849,50,s*3.381],[.318,99.41,.104])
  }
}
export function bearing(g:Works,theme:PortTheme,lod:number) {
  const t=stock[theme],b=g.g
  b.box(dark,[0,-12.872,0],[6.932,3.22,7.64],.29)
  b.box(stone,[0,-10.894,0],[7.09,1.944,12.29],.34)
  b.box(t.frame,[0,-9.53,0],[6.874,1.21,8.09],.24)
  for(const s of sides){
    b.beam(t.flank,[0,-13.11,2.65*s],[0,-10.59,5.17*s],1.29,5.417)
    b.box(t.rib,[0,-11.178,s*5.71],[6.32,.798,.92])
    if(!lod)continue
    b.box(black,[0,-10.577,s*6.102],[4.631,.711,.215])
    b.box(t.trim,[0,-10.588,s*6.224],[3.791,.287,.116])
    for(const j of sides)b.box(zinc,[s*3.364,-12.93,j*2.29],[.328,2.36,.642])
  }
}

/** A half-shift puts the plumb stem inside the transverse bearing.
 * A sliding steel shoe spreads the reaction across the outer flange. */
export function shoe(g:Works,theme:PortTheme,lod:number){
  const t=stock[theme],b=g.g
  b.box(t.rib,[0,-12.751,3.011],[6.87,1.886,6.078],.146)
  b.box(dark,[0,-13.687,2.49],[6.94,.487,6.277],.071)
  if(!lod)return
  for(const s of sides){
    b.box(zinc,[s*2.149,-12.692,6.037],[1.478,.764,.238],.059)
    if(lod>1)for(const x of [-.465,0,.465])
      b.pipe(t.dark,[s*2.149+x,-12.692,6.113],[s*2.149+x,-12.692,6.239],.095,6)
  }
}

/** A complete 45 degree transfer knee. The cast shoe attaches to the
 * stem on +Z. The top terminates on the centreline of the main girder. */
export function crank(g:Works,theme:PortTheme,lod:number) {
  const t=stock[theme],b=g.g
  const y=-12.655
  b.box(stone,[0,-16.778,shift],[6.15,1.882,6.263],.276)
  b.beam(t.flank,[0,y,0],[0,y-shift,shift],2.377,5.65,.172)
  b.box(t.frame,[0,-12.421,3.762],[6.332,1.84,3.686],.219)
  for(const s of sides){
    b.beam(t.frame,[s*2.808,y+.151,0],[s*2.808,y+.151-shift,shift],2.639,.398)
    if(!lod)continue
    b.beam(theme==='badlands'?copper:t.rib,
      [s*3.018,y+.095,.256],[s*3.018,y+.351-shift,shift],.475,.181)
    if(lod>1)for(const h of [.64,1.79,2.94])
      b.pipe(zinc,[s*3.041,y+.06-h,.291+h],[s*3.156,y+.06-h,.291+h],.117,6)
  }
}
