import {structures} from '../simulation/sites'
import {maxRange} from '../maneuver/lens'
import type {Triple} from '../simulation/schema'
import {clamp} from '../simulation/frames'
import {elevation,soundingAt,type Sounding} from '../simulation/relief'
import type {Point} from './gizmo'

type Screen=(p:Triple)=>Point
const tau=2*Math.PI

// Each return is located on a triangle from the live survey. The plot is
// north-referenced, with equal horizontal and vertical units. Only trace
// intensity varies with slope, never the elevation of the measured surface.
export function contours(){
 const plate=document.createElement('canvas')
 const ctx=plate.getContext('2d')!
 let previous:Sounding|undefined,detail:Sounding['detail']
 let last='',regional:Sounding['regional']
 function draw(c:CanvasRenderingContext2D,map:Sounding,project:Screen,center:Triple,
  span:number,large:boolean,strength:number,now:number,observer?:Triple){
   const width=c.canvas.width,height=c.canvas.height,d=c.getTransform().a
   const foot=project(center),e=project([center[0]+span,center[1],center[2]])
   const step=large?1.65:1
   // Reuse the terrain layer when time is paused or only the attitude has
   // changed. Keep the depth gauge, waves under the ship and markers live.
   const phase=map.sea===undefined?0:Math.floor(now*5)
   // Expanded navigation covers the complete rectangular display. Only
   // physical scan range, not an arbitrary aperture in the display, clips it.
   const nearby=observer && Math.hypot(center[0]-observer[0],center[2]-observer[2])+1.42*span>maxRange
   const key=[width,height,d,phase,observer?1:0,nearby&&observer?.[0],nearby&&observer?.[2],...center,span,foot.x,foot.y,e.x,e.y,project([center[0],center[1]+span,center[2]]).y].join('/')
   if(last!==key||map!==previous||detail!==map.detail||regional!==map.regional){
    previous=map;detail=map.detail;regional=map.regional;last=key
    if(width!==plate.width||height!==plate.height){plate.width=width;plate.height=height}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width/d,height/d)
    ctx.lineJoin='round'
    const half=observer?94:large?76:28,spacing=span/half,major=Math.max(.25,2**Math.round(Math.log2(span/30)))
    const [cx,datum,cz]=center
    const [sx,,sz]=observer??center
    const radius=observer?maxRange:span
    const inReach=(x:number,z:number)=>(x-sx)**2+(z-sz)**2<=radius**2
    // The lattice is attached to the planet. Rows do not slide as the
    // pilot crosses a bank. Refine the area nearest the landing point.
    const ax=Math.round(cx/spacing),az=Math.round(cz/spacing)
    const size=2*half+1,values=new Float32Array(size*size)
    const water=map.sea??-Infinity
    for(let j=-half;j<=half;j++){
     const z=(az+j)*spacing
     for(let i=-half;i<=half;i++){
        const x=(ax+i)*spacing
        const k=(j+half)*size+i+half
        if(!inReach(x,z)){values[k]=NaN;continue}
        const local=soundingAt(map,x,z)
        values[k]=!Number.isFinite(local)&&observer&&regional?elevation(regional,x,z):local
     }
    }
    function polygon(points:Point[],color:string,thickness:number,fill?:string){
      if(!points.length)return
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y)
      for(const p of points.slice(1))ctx.lineTo(p.x,p.y)
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.stroke()
    }
    const lines=new Path2D(),shore=new Path2D(),sections=new Path2D()
    // Trace isoheights where neighbouring samples straddle the same level.
    // The two halves of a facet always share their diagonal crossing.
    function contour(path:Path2D,x:number,z:number,a:number,b:number,q:number,level:number,sign:number){
       const h0=a>=level,h1=b>=level,h2=q>=level
       if(h0===h1&&h0===h2)return
       const dx=sign*spacing
       let started=false
       const join=(u:number,v:number)=>{
         const p=project([x+u*dx,level,z+v*dx])
         if(started)path.lineTo(p.x,p.y)
         else {path.moveTo(p.x,p.y);started=true}
       }
       if(h0!==h1)join((level-a)/(b-a),0)
       if(h1!==h2){const t=(level-b)/(q-b);join(1-t,t)}
       if(h2!==h0)join(0,(level-a)/(q-a))
    }
    for(let j=0;j<size;j++){
      const z=(az+j-half)*spacing
      for(let i=0;i<size;i++){
        const k=i+j*size,a=values[k]
        if(!Number.isFinite(a))continue
        const x=(ax+i-half)*spacing
        const b=values[k+1],q=values[k+size],r=values[k+size+1]
        const slope=Number.isFinite(b+q)?clamp(Math.hypot(b-a,q-a)/spacing):0
        const wet=a<=water
        const depth=wet?water:a
        const p=project([x,depth,z])
        const edge=clamp(5*(1-((x-sx)**2+(z-sz)**2)/radius**2))
        const highlight=wet?.14*Math.sin(.12*x+.26*z-phase*.55)*Math.cos(.158*z+.06*x+.21*phase):0
        const gain=wet?.35+highlight:.34+.43*slope+.22*clamp((a-datum)/span*3)
        ctx.globalAlpha=edge*gain
        ctx.fillStyle=wet?'#4fb6ef':a>datum+span*.47?'#f7b460':'#7aceb5'
        ctx.fillRect(Math.round(p.x),Math.round(p.y),step,step)
        if(i===size-1||j===size-1||!Number.isFinite(b+q+r))continue
        if((az+j-half)%6===0&&!wet){
           const next=project([x+spacing,Math.max(water,b),z])
           sections.moveTo(p.x,p.y);sections.lineTo(next.x,next.y)
        }
        const lo=Math.min(a,b,q,r),hi=Math.max(a,b,q,r)
        const pair=(path:Path2D,h:number)=>{
           contour(path,x,z,a,b,q,h,1)
           contour(path,x+spacing,z+spacing,r,q,b,h,-1)
        }
        if(lo<water&&hi>=water)pair(shore,water)
        if(hi<=water||lo===hi)continue
        const first=(Math.floor(Math.max(lo,water)/major)+1)*major
        for(let h=first;h<=Math.min(hi,first+major*4);h+=major)pair(lines,h)
      }
    }
    ctx.globalAlpha=1
    ctx.lineWidth=large?.86:.6
    ctx.strokeStyle='#75cfb75b';ctx.stroke(sections)
    ctx.strokeStyle='#8fdfc5bc';ctx.stroke(lines)
    ctx.strokeStyle='#a1dfefce';ctx.lineWidth=large?1.75:.9;ctx.stroke(shore)
    // The survey measures horizontal range. Intersect each horizontal
    // slice with the vertical scan cylinder. Clipping the final image
    // to the base ellipse would hide high roofs near the horizon.
    function scanSlice(y:number){
      const o=project([sx,y,sz])
      const a=project([sx+radius,y,sz]),b=project([sx,y,sz+radius])
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(o.x,o.y,Math.hypot(a.x-o.x,b.x-o.x),Math.hypot(a.y-o.y,b.y-o.y),0,0,tau)
      ctx.clip()
    }
    if(map.range){
      // Existing deck radius, paved apron and two approach light rows.
      const circle=(r:number,y:number)=>Array.from({length:65},(_,i)=>project([Math.cos(i*tau/64)*r,y,Math.sin(i*tau/64)*r]))
      scanSlice(1.14)
      polygon(circle(44.3,1.14),'#9bdec5ad',1.12,'#1639469d')
      polygon(circle(40,0),'#e6c886d4',1.26)
      ctx.restore()
      ctx.fillStyle='#e2d687'
      for(const dir of [1,-1])for(const s of [1,-1])for(let i=0;i<19;i++){
        const z=s*(78+i*30)
        if(!inReach(dir*17.36,z))continue
        const pt=project([dir*17.36,1.7,z])
        ctx.fillRect(pt.x-step,pt.y-step,2*step,step)
      }
    }
    if(map.site){
      // Keep the sloping ground visible beneath occupied terraces. The
      // footprint follows the same bevel and height used by contact.
      for(const [x,z,u,v,cut,rise] of map.site.terraces??[]){
        if(Math.abs(x-cx)>span+u||Math.abs(z-cz)>span+v)continue
        const corners=[[-u+cut,-v],[u-cut,-v],[u,-v+cut],[u,v-cut],[u-cut,v],[-u+cut,v],[-u,v-cut],[-u,-v+cut]]
        const y=map.site.base+rise
        scanSlice(y)
        polygon(corners.map(([a,b])=>project([x+a,y,z+b])),'#92d7c8cf',1.15,'#3a878959')
        ctx.restore()
      }
      for(const {base,block:[x,z,hx,hz,y]} of structures(map.site)){
        if(Math.abs(x-cx)>span+hx||Math.abs(z-cz)>span+hz)continue
        const dx=Math.abs(x-sx),dz=Math.abs(z-sz)
        if(Math.hypot(Math.max(0,dx-hx),Math.max(0,dz-hz))>=radius)continue
        const footprint=[[x-hx,z-hz],[x+hx,z-hz],[x+hx,z+hz],[x-hx,z+hz]]
        const height=base+y
        const roof=footprint.map(([u,v])=>project([u,height,v]))
        const clipped=Math.hypot(dx+hx,dz+hz)>radius
        for(let i=0;i<4;i++){
          const [u,v]=footprint[i]
          if(clipped&&!inReach(u,v))continue
          polygon([project([u,base,v]),roof[i]],'#71bfce78',.82)
        }
        if(clipped)scanSlice(height)
        polygon(roof,'#78cbe69a',.93,'#17384666')
        if(clipped)ctx.restore()
      }
    }
   }
   c.save()
   c.setTransform(1,0,0,1,0,0);c.globalAlpha=strength*(large?.93:.84)
   c.drawImage(plate,0,0);c.restore()
 }
 return {draw,dispose(){plate.width=0;plate.height=0;previous=undefined;detail=undefined}}
}

