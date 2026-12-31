import {RADIUS,clock, type Flight, type Forecast, type State, type Triple} from '../simulation/schema'
import {add, clamp, dot, mag, scale, triad, unit} from '../simulation/frames'
import {groundArc, groundPoint, landmark, markAt, type SurfaceMark} from '../avionics/waypoint'
import {fitCanvas,gizmo,type Axis,type Point} from './gizmo'
import {legible} from './reader'
import {landmarks,latest,sameLap} from '../orbital/elements'
import {inFront,occulted,pick,projectArc,type Arc,type Project} from '../orbital/project'
import {place} from '../orbital/layout'
import type {Coast} from '../orbital/ascent'

export type OrbitalView='ship'|'overview'|'node'|'pole'
type Beacon={label:string,tag:string,p:Point,mark:SurfaceMark}
const coast='#95ddfa',gold='#ffcf82',violet='#e3acfa',warn='#ff8c76'
const distance=(a:Axis,b:Axis)=>Math.hypot(b.x-a.x,b.y-a.y)
const tau=2*Math.PI

// The facilities are body-fixed. The first port is also the physical origin
// of the landing range, which lies at +X at the start of a flight.
const ports=([
 ['Range 04','port',0,0],['Cairn','port',34,29],['Nacre','relay',51,-4],
 ['Arcadia','port',14,78],['Sundown','port',26,-84],['Longreach','site',-19,125],
 ['Atoll','relay',-36,26],['Vega','site',11,-62],['Orison','site',59,127],
 ['Helix','port',40,-123],['Isthmus','site',64,-44],['Adrift','relay',-6,158],
 ['Borealis','relay',73,76],['Drake','site',-59,-67],['Calliope','port',-37,-97]
] as const).map(([label,tag,lat,lon])=>({label,tag,mark:landmark(label,lat,lon)}))

export function orbitalPlot(canvas:HTMLCanvasElement,anchor:HTMLElement,orient?:(a?:number,b?:number)=>void){
 const marker=gizmo(anchor),context=canvas.getContext('2d')!
 let arcs:Arc=[],source:Flight|undefined,ignition:State|undefined
 let beacons:Beacon[]=[],pointer={x:-1e4,y:-1e4}
 let eye:Triple=[0,0,0]
 let nodePoint:Point|undefined,far=false
 let last:unknown[]=[]
 function reset(){
   context.clearRect(0,0,canvas.width,canvas.height)
   last=[];marker.hide();source=ignition=nodePoint=undefined;arcs=[];beacons=[]
   pointer={x:-1e4,y:-1e4}
 }
 function look(which:OrbitalView){
   if(which==='ship')return orient?.()
   if(which==='overview')return orient?.(1.025,.59)
   const at=ignition??source?.state
   if(!at)return
   // dolly() maps the inertial z-axis to camera up. The node preset looks
   // down the ignition radial so even small inclination changes read clearly.
   center(which==='pole'?triad(at).normal:at.position_m)
 }
 function center(world:Triple){
   const [x,y,z]=unit(world)
   orient?.(Math.atan2(x,y),Math.acos(clamp(z,-.99968,.99968)))
 }
 function delayAt(x:number,y:number,anywhere=false){
   const hit=source&&pick(arcs,source,x,y,anywhere)
   return hit&&hit.delay<=latest?hit.delay:undefined
 }
 function beginTime(x:number,y:number){
   const initial=source,path=arcs,point=nodePoint,hidden=far
   let lead=ignition&&initial?Math.max(0,ignition.time_s-initial.state.time_s):0
   // Keep both the picked ephemeris and the projection fixed during a drag.
   // In particular, the crosshair may be offset to clear the panel. Its
   // centre is not in general the screen coordinate of the burn.
   return (u:number,v:number)=>{
     if(!initial||!point)return
     if(hidden)return clamp(lead+(u-x+y-v)*2,0,latest)
     const hit=pick(path,initial,point.x+u-x,point.y+v-y,true)
     if(!hit)return
     lead=sameLap(hit.delay,lead,initial.period_s)
     return lead
   }
 }
 function closest(x:number,y:number){
    let nearest:Beacon|undefined,range=10
    for(const beacon of beacons){
      const d=distance(beacon.p,{x,y})
      if(d<range){nearest=beacon;range=d}
    }
    return nearest
 }
 function select(x:number,y:number,ray:Triple){
    return closest(x,y)?.mark??(source&&markAt(source.state,eye,ray))
 }
 function draw(actual:Flight,port:Flight,forecast:Forecast|undefined,project:Project,scaledEye:Triple,surface:boolean,pin?:SurfaceMark,back?:Triple,coasting?:Coast){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const panels=Array.from(anchor.parentElement?.querySelectorAll<HTMLElement>('.orbital-editor,.coast-guide,.orbital-effects,.map-view-controls,.dock,.instruments,.flight-readout,.flight-alerts,.waypoint')??[],
    el=>el.getBoundingClientRect()).filter(b=>b.width>0)
  // Paused planning often leaves the exact same inertial camera and
  // ephemerides on screen. Keep the finished plot across those frames.
  const stamp=[actual.state,actual.path_m,port.state,forecast,...scaledEye,w,h,devicePixelRatio,legible(12),
    surface,pin,coasting,...(back??[]),pointer,anchor.dataset.pulling,...panels.flatMap(r=>[r.left,r.top,r.width,r.height])]
  if(stamp.length===last.length&&stamp.every((value,i)=>value===last[i]))return
  last=stamp
  const {c}=fitCanvas(canvas)
  eye=scale(scaledEye,RADIUS/8)
  const m=surface?undefined:forecast?.maneuver
  const after=m&&mag(m.dv)>0?forecast?.craft:undefined
  const predicted=m?.enough?gold:warn
  source=actual;ignition=m?.point
  // Keep the surface coast visible but out of orbital node picking. The
  // pilot can still select a port or waypoint beneath the flight path.
  const track=projectArc(coasting?.path??actual.path_m,project,eye,back)
  arcs=surface?[]:track
  const ship=project(actual.state.position_m),target=project(port.state.position_m)
  const visible=(p:Point,world:Triple)=>inFront(p)&&p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h&&!occulted(eye,world)
  const avoid=panels.map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom}))
  function reserve(p:Axis,r:number){
    avoid.push({left:p.x-r,right:p.x+r,top:p.y-r,bottom:p.y+r})
  }
  function type(p:Axis,name:string,color:string){
    c.font='500 '+legible(12)+'px "IBM Plex Mono",monospace'
    c.fillStyle=color;c.textAlign='left';c.textBaseline='middle'
    c.lineWidth=3;c.strokeStyle='#02121fec';c.lineJoin='round'
    const width=c.measureText(name).width+9,height=legible(18)
    for(const [x,y] of [[p.x+9,p.y-height],[p.x-9-width,p.y-height],[p.x+9,p.y],[p.x-9-width,p.y]]){
      if(x<5||x+width>w-5||y<5||y+height>h-5)continue
      if(avoid.some(r=>x<r.right&&x+width>r.left&&y<r.bottom&&y+height>r.top))continue
      c.strokeText(name,x+4,y+height*.5);c.fillText(name,x+4,y+height*.5)
      avoid.push({left:x,right:x+width,top:y,bottom:y+height})
      return
    }
  }
  function ring(p:Axis,r:number,shade:string){
    c.strokeStyle=shade;c.beginPath();c.arc(p.x,p.y,r,0,tau)
    c.lineWidth=1.5;c.fillStyle='#0a1926';c.fill();c.stroke()
  }
  function line(points:Axis[][],color:string,width:number,dash:number[]=[]){
    c.beginPath()
    for(const run of points){
      if(run.length<2)continue
      c.moveTo(run[0].x,run[0].y)
      for(let j=1;j<run.length;j++)c.lineTo(run[j].x,run[j].y)
    }
    c.lineCap='round';c.lineJoin='round';c.setLineDash(dash)
    c.strokeStyle='#05111baf';c.lineWidth=width+2.3;c.stroke()
    c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
  }
  const destination=pin&&groundPoint(pin,actual.state.time_s)
  if(destination){
    const route=groundArc(actual.state.position_m,destination)
    line(projectArc(route,project,eye,back),gold,1.5,[3,5])
  }
  beacons=[]
  for(const site of ports){
    const world=groundPoint(site.mark,actual.state.time_s)
    if(dot(eye,world)<=RADIUS*RADIUS)continue
    const base=project(world)
    if(!inFront(base)||base.x<0||base.x>w||base.y<0||base.y>h)continue
    beacons.push({...site,p:base})
  }
  const sites=beacons.map(k=>k.label).join(',')
  if(canvas.dataset.visible!==sites)canvas.dataset.visible=sites
  const hot=closest(pointer.x,pointer.y)
  for(const b of beacons){
    const {p,label,tag}=b
    const lit=label===pin?.name||b===hot
    c.save();c.translate(p.x,p.y)
    c.lineWidth=lit?1.7:1.1;c.strokeStyle=lit?gold:tag==='port'?'#dbf7fa':tag==='site'?'#b2debf':'#ffdaa0'
    c.fillStyle='#092030b9';c.globalAlpha=lit?1:.72
    c.beginPath()
    const sides=tag==='port'?6:tag==='relay'?3:4,r=lit?9:tag==='port'?7:5
    for(let i=0;i<sides;i++)c.lineTo(Math.sin(i*tau/sides)*r,-Math.cos(i*tau/sides)*r)
    c.closePath();c.fill();c.stroke()
    c.fillStyle=c.strokeStyle
    // A three-point ascent mark for spaceports, with distinct relay/site dots.
    if(tag==='port'){
      c.beginPath();c.moveTo(0,-4);c.lineTo(3,3);c.lineTo(0,1.5);c.lineTo(-3,3);c.closePath();c.fill()
    }else{c.beginPath();c.arc(0,0,1.2,0,tau);c.fill()}
    c.restore()
  }
  line(track,coast,1.75)
  if(after)line(projectArc(after.path_m,project,eye,back),predicted,2,[7,5])
  const shown=visible(ship,actual.state.position_m)
  if(!surface&&visible(target,port.state.position_m)&&distance(ship,target)>32)ring(target,4,'#ff91d4')

  nodePoint=m?project(m.point.position_m):undefined
  if(m&&nodePoint){
    const node=m.point,p=nodePoint
    far=!visible(p,node.position_m)
    const direction=inFront(p)?p:{x:w/2,y:h/2}
    const keep=shown?{left:ship.x-8,right:ship.x+8,top:ship.y-8,bottom:ship.y+8}:undefined
    const grip=(keep&&place(direction,w,h,[...panels,keep]))??place(direction,w,h,panels)
    if(grip){
      const {forward,radial,normal}=triad(node)
      const rays=[forward,radial,normal].map(v=>{
        const tip=project(add(node.position_m,scale(v,80000)))
        return {x:tip.x-p.x,y:tip.y-p.y}
      })
      const handle=marker.orbital(grip,rays,grip.radius)
      reserve(handle,grip.radius+13)
      if(far){
        const state=inFront(p)&&p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h?'hidden':'outside'
        if(anchor.dataset.detached!==state)anchor.dataset.detached=state
      }else{
        if(anchor.dataset.detached)delete anchor.dataset.detached
        if(distance(p,handle)>6){
          line([[handle,p]],'#d1f3fd',1,[3,4])
          ring(p,4,'#fff')
        }
      }
    }else marker.hide()
  }else marker.hide()
  if(shown){
    ring(ship,5,coast)
    c.fillStyle=coast;c.beginPath();c.arc(ship.x,ship.y,2,0,tau);c.fill()
    reserve(ship,6)
    type(ship,'KESTREL',coast)
  }
  if(destination){
    const p=project(destination)
    if(visible(p,destination)){
      c.save()
      c.translate(p.x,p.y)
      c.strokeStyle=gold;c.lineWidth=1.8;c.shadowColor='#091522';c.shadowBlur=3
      c.beginPath()
      c.moveTo(0,-14);c.lineTo(12,0);c.lineTo(0,14);c.lineTo(-12,0)
      c.closePath();c.stroke()
      c.restore()
      if(!pin?.name&&(!shown||distance(p,ship)>9))ring(p,2.5,gold)
      reserve(p,10)
      type({x:p.x,y:p.y-14},pin?.name?.toUpperCase()??'WAYPOINT',gold)
    }
  }
  const hint=pick(arcs,actual,pointer.x,pointer.y)
  if(hint&&!anchor.dataset.pulling){
    ring(hint,4,coast)
    type(hint,hint.delay<=latest?'T− '+clock(hint.delay):'Over 12 h',coast)
  }else if(hot&&hot.label!==pin?.name)type(hot.p,hot.label.toUpperCase(),gold)

  if(coasting&&!after){
    for(const point of [coasting.apex,coasting.impact]){
      if(!point)continue
      const p=project(point.point)
      if(!visible(p,point.point)||shown&&distance(p,ship)<13)continue
      const impact=point===coasting.impact
      const color=impact?warn:gold
      ring(p,3,color)
      const name=impact?'IMPACT':'Ap '+(point.altitude/1000).toFixed(1)+' km'
      type(p,name+' · +'+clock(point.seconds),color)
    }
  }
  if(surface)return
  const ellipse=after??actual
  for(const {code,point} of landmarks(ellipse)){
    if(coasting&&!after&&code==='Ap')continue
    const p=project(point)
    if(!visible(p,point)||shown&&distance(p,ship)<14||nodePoint&&distance(p,nodePoint)<16)continue
    const axis=code==='AN'||code==='DN'
    const color=axis?violet:after?predicted:coast
    if(axis){
      c.save();c.translate(p.x,p.y);if(code==='DN')c.rotate(Math.PI)
      c.beginPath();c.moveTo(0,-5);c.lineTo(-4,3);c.lineTo(4,3);c.closePath()
      c.strokeStyle='#081723';c.lineWidth=2;c.stroke();c.fillStyle=color;c.fill();c.restore()
    }else ring(p,3,color)
    type(p,axis?code:code+' '+Math.round((mag(point)-RADIUS)/1000)+' km',color)
  }
 }
 return {draw,reset,look,center,delayAt,beginTime,axis:marker.axis,select,hover:(x:number,y:number)=>{pointer={x,y}}}
}
