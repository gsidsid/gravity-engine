import {kestrelScan,type HullScan} from '../avionics/hullScan'
import {chartPalette,type TerrainPalette} from '../avionics/terrainPalette'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {maxRange,projector} from '../maneuver/lens'
import {strokeRoute} from '../maneuver/trace'
import {survey} from '../maneuver/scope'
import {contours} from './contours'
import {defaultPlate,fitTrack,flightFootprint,plateScale} from '../avionics/footprint'
import {landingRange,type Sounding} from '../simulation/relief'
import {scanner} from './scan'
import {compile,destination} from '../maneuver/path'
import {curve,trajectory} from '../maneuver/spline'
import {onChart,type Chart,type Plot} from '../maneuver/chart'
import { type Tick, type Triple, type Forecast, type Knot, rangeLabel } from '../simulation/schema'
import { add, body, clamp, mag, scale, sub, surfaceVelocity, zero } from '../simulation/frames'
import { relativeFrame } from '../simulation/neighborhood'
import { sameChart } from '../simulation/stations'
import { fitCanvas, type Point } from './gizmo'
import {legible} from './reader'

const tau=2*Math.PI
const ice='#88f6ff',warm='#ffcd7b',violet='#ffa1ce'

// World-space range rings with vertical tethers. No geographic or orbital
// projection is reused here. The two local trials live in one moving frame.
export function localPlot(canvas:HTMLCanvasElement,profile=defaultPlate,palette:TerrainPalette=chartPalette,
  hull:HullScan=kestrelScan){
 const scan=scanner(hull,palette),relief=contours(palette),full=survey(scan,palette)
 let onGlass=false,geometryTool:Chart|undefined
 let painted:unknown[]=[]
 let drawingPath=false
 let az=.32,el=.49,zoom=1
 let drag:{x:number,y:number,id:number,select:boolean}|undefined
 let coast:Knot[]=[],points:Point[]=[],now=0,expanded=false
 let origin:Triple=zero,span=1,lastKind='',start=true
 let center={x:0,y:0}
 function down(e:PointerEvent){
   if(!expanded||drag||e.button>2)return
   e.preventDefault();canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,id:e.pointerId,select:e.button===0&&!e.shiftKey}
   full.down(e)
 }
 function move(e:PointerEvent){
   if(!drag||drag.id!==e.pointerId)return
   full.move(e)
 }
 function up(e:PointerEvent){
   if(!drag||drag.id!==e.pointerId)return
   if(drag.select&&drawingPath&&e.type==='pointerup'&&!geometryTool?.scope?.status().pan&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
     document.getElementById('maneuver-path')?.dispatchEvent(new CustomEvent('aimpoint',{detail:[e.clientX,e.clientY]}))
   }
   drag=undefined;full.up()
 }
 function wheel(e:WheelEvent){
   // Keep ordinary wheel travel on the continuous cockpit / ship axis.
   // Alt-wheel and trackpad pinch change the chart scale independently.
   if(!expanded||e.metaKey||(!e.altKey&&!e.ctrlKey))return
   e.preventDefault();e.stopPropagation()
   full.zoom(e.deltaY*(e.ctrlKey?5:1)*(e.deltaMode===1?16:e.deltaMode===2?480:1))
 }
 let pinch=0
 function touch(e:TouchEvent){
   if(!expanded)return
   e.stopPropagation()
   if(e.touches.length!==2){pinch=0;return}
   if(e.cancelable)e.preventDefault()
   const [a,b]=Array.from(e.touches)
   const next=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
   drag=undefined;full.up()
   if(pinch>2&&next>2)full.zoom(-Math.log(next/pinch)/.0026)
   pinch=next
 }
 const gestures=['touchstart','touchmove','touchend','touchcancel'] as const
 for(const name of gestures)canvas.addEventListener(name,touch,{passive:false})
 const context=(e:MouseEvent)=>{if(expanded)e.preventDefault()}
 canvas.addEventListener('contextmenu',context)
 canvas.addEventListener('lostpointercapture',up)
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
 canvas.addEventListener('wheel',wheel,{passive:false})
 function recenter(){full.recenter();painted=[];start=true;az=.32;el=.49;zoom=1}
 function draw(t:Tick,f:Forecast|undefined,editing:boolean,large:boolean,shipRoot:TransformNode,stationRoot:TransformNode,surface?:Sounding,plot?:Plot,expansion=0){
   if(editing!==expanded){expanded=editing;if(!expanded){drag=undefined;full.up()}}
   if(large!==onGlass){onGlass=large;start=true}
   const panel=large?1:0
   // Flight samples are immutable. Leave a stationary plate on the GPU
   // until the simulation, pending trial, survey or optics actually change.
   const compact=large&&!editing
   const input=compact?[t,f,plot?.path,plot?.active,plot?.current,surface,surface?.detail,surface?.regional,
     canvas.clientWidth,canvas.clientHeight,devicePixelRatio,legible(13),expansion]:[]
   if(compact&&input.every((v,i)=>v===painted[i]))return false
   painted=input
   const source=fitCanvas(canvas,large?profile.maxPixelRatio:2)
   const {c}=source
   if(!source.w||!source.h)return false
   const unit=compact?plateScale(source.h,expansion,profile):1
   const w=source.w/unit,h=source.h/unit
   c.scale(unit,unit)
   c.globalAlpha=1;c.shadowBlur=0
   if(drawingPath!==!!plot){drawingPath=!!plot;start=true}
   const frame=relativeFrame(t,plot?.path.anchor),kind=frame.kind
   const course=plot&&(plot.active??compile(t,plot.path))
   const track=f?.track?.kind===kind&&!!plot===!!f.maneuver?.course?f.track:undefined
   if(kind!==lastKind){lastKind=kind;recenter()}
   const basis=frame.basis(t)
   const ship=frame.position(t)
   now=t.craft.state.time_s
   const current={time:now,p:ship,v:frame.velocity(t)}
   coast=[current,...(track?.coast.filter(row=>row.time>now+.0001)??[])]
   const target=kind==='station'?zero:kind==='surface'?destination(t):track?.target
   const extended=large&&!!track
   const ref=coast.at(-1)?.p??ship
   const chart=kind==='surface'?((surface&&sameChart(surface.place,frame.place)?surface:undefined)??(t.setup.mission==='landing'?landingRange():undefined)):undefined
   if(editing){
     const rect=canvas.getBoundingClientRect()
     center={x:rect.left,y:rect.top}
     const stage=full.draw(c,w,h,t,f,shipRoot,stationRoot,chart,plot,coast,center.x,center.y)
     points=stage.points
     geometryTool=stage.chart
     canvas.dataset.frame=kind
     canvas.dataset.samples=String(points.length)
     canvas.dataset.range=stage.chart.span.toFixed(2)
     canvas.dataset.level=stage.chart.scope?.status().level.toFixed(2)
     canvas.dataset.plane=stage.chart.plane
     canvas.dataset.motion=stage.chart.scope?.status().pan?'pan':'orbit'
     const clearance=ship[1]-(t.air?.ground_m??0)
     canvas.dataset.relief=chart&&Math.abs(clearance)<=maxRange?(stage.chart.span>22000&&chart.regional?'regional':'survey'):'none'
     return true
   }
   const velocity=basis.project(surfaceVelocity(t.craft.state))
   const floor=t.air?.ground_m??0
   const geometry=chart?flightFootprint(ship,floor,velocity,chart.port,profile):undefined
   const low=geometry&&geometry.strength>0?geometry:undefined
   // Fit every arc and flare in the programmed course, including the
   // intermediate knots of a circuit whose endpoints coincide.
   const path=course?trajectory(course.nodes).map(k=>k.p):undefined
   if(low){
     const view=path&&large?fitTrack([ship,...path],low.span*.62,1.05):low
     origin=view.center;span=view.span
     az=-.385;el=low.elevation;zoom=1
     start=true
   }else if(start||!large||path||kind==='station'){
     const minimum=kind==='station'?100:kind==='surface'?30:1000
     if(!large&&target&&!path){
       origin=scale(add(target,ship),.5);span=Math.max(minimum,mag(sub(ship,target))*.67)
     }else{
       const points=path??coast.map(k=>k.p)
       const view=fitTrack([ship,...(target&&!path?[target]:[]),...points],minimum*1.18,1.18)
       origin=view.center;span=view.span
     }
     az=.32;el=.49
     if(track||course)start=false
   }
   canvas.dataset.range=span.toFixed(2)
   const rect=canvas.getBoundingClientRect()
   center={x:rect.left,y:rect.top}
   const D=Math.min(w,h)
   const factor=low?Math.min(w*.39,h*(large?.345:.363)/Math.max(.57,Math.abs(Math.sin(el))))*zoom/span:
     large?Math.min(w*.415,h*(course?.386:.585))*zoom/span:Math.min(w*.43,h*.67)/span
   geometryTool=undefined
   const ca=Math.cos(az),sa=Math.sin(az),se=Math.sin(el)
   const x0=w*.5,y0=h*(low?.545-.043*Math.abs(se):.525-.046*panel)
   if(large){
     c.fillStyle='#081015';c.fillRect(0,0,w,h)
   }
   const metric={az,el,factor}
   const project=projector(metric,origin,{x:x0,y:y0,w:0,h:0})
   function line(a:Point,b:Point,color:string,l=1){
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=l;c.stroke()
   }
   function cursor(a:Point,r:number,col:string,fill=false){
     c.beginPath();c.arc(a.x,a.y,r,0,tau)
     c.strokeStyle=col;c.fillStyle=col;c.lineWidth=1.05
     if(fill)c.fill();else c.stroke()
   }
   const base=low?course&&large?floor:origin[1]:kind==='surface'&&target?target[1]:origin[1]
   const ground:Triple=[origin[0],base,origin[2]]
   const foot=project(ground)
   const sheet=large?span*.98:span
   const R=factor*sheet,rise=Math.max(.045,Math.abs(se))
   if(large&&!low){
     // Discrete returns fill the reference plane beyond the calibrated rings.
     c.save()
     c.translate(foot.x,foot.y)
     const pitch=clamp(R/25,12,60)
     const size=Math.ceil(Math.hypot(w,h)/pitch)
     for(let j=-size;j<=size;j++){
       const reach=Math.min(size,Math.floor(Math.sqrt(Math.max(0,4*R*R/pitch**2-j*j))))
       for(let i=-reach;i<=reach;i++){
         const u=(i*ca-j*sa)*pitch,v=rise*(sa*i+ca*j)*pitch
         const fade=1-(i*i+j*j)*pitch*pitch/(4*R*R)
         c.globalAlpha=Math.min(1,fade*fade)
         c.fillStyle=i%5||j%5?'#6beaff5e':'#9beffe99'
         const r=i%5||j%5?1:1.8
         c.fillRect(Math.round(u),Math.round(v),r,r)
       }
     }
     c.restore()
   }
   const wash=large?'#102d3836':'#0b242f90'
   c.beginPath();c.ellipse(foot.x,foot.y,R,R*rise,0,0,tau)
   c.fillStyle=wash;c.fill()
   c.save();c.clip()
   const segments=large?10:5
   if(low)c.globalAlpha=.34
   for(let j=1-segments;j<segments;j++){
     const u=j*sheet/segments
     for(const forward of [true,false]){
       const at=(d:number)=>project(add(ground,forward?[u,0,d]:[d,0,u]))
       line(at(-sheet),at(sheet),!j?'#8fdef260':large?'#6ac8eb18':'#62cce938',j?.6:.95)
     }
   }
   c.restore()
   const terrain=low&&chart?relief.draw(c,chart,project,origin,metric,sheet,large,low.strength):undefined
   for(const r of large?[.25,.5,.75,1]:[.59,1]){
     c.beginPath();c.ellipse(foot.x,foot.y,R*r,R*r*rise,0,0,tau)
     c.strokeStyle=r===1?large?'#5ac3e699':'#67edffbe':'#65d0e253';c.lineWidth=r===1?1.1:.75;c.stroke()
   }
   c.beginPath();c.ellipse(foot.x,foot.y,R+4,R*rise+3,0,.23,Math.PI-.23)
   c.lineWidth=1.6;c.strokeStyle='#69dafeaa';c.stroke()
   for(let i=0;i<72;i++){
     const a=i*tau/72
     const edge=(d:number)=>({x:foot.x+(R+d)*Math.sin(a),y:foot.y-(R+d)*Math.cos(a)*rise,z:0})
     line(edge(0),edge(i%6?3:large?11:7),i%6?'#76daed58':'#b9f3fcbe',i%6?.65:1.1)
   }
   if(low){
     c.save();c.textAlign='center';c.textBaseline='middle'
     c.font=(large?'500 ':'')+legible(large?15:9)+'px "IBM Plex Mono",monospace'
     const offset=legible(large?18:6)
     for(const [label,x,z] of [['N',0,-1],['E',1,0],['S',0,1],['W',-1,0]] as const){
       if(!large&&label!=='N')continue
       const edge=project(add(ground,[x*sheet,0,z*sheet]))
       const dx=edge.x-foot.x,dy=edge.y-foot.y,len=Math.max(1,Math.hypot(dx,dy))
       c.fillStyle=label==='N'?'#fae3a5':'#8bc7d6'
       c.fillText(label,edge.x+offset*dx/len,edge.y+offset*dy/len)
     }
     c.restore()
   }
   function tether(p:Triple,color:string){
     const deck=project([p[0],base,p[2]])
     line(project(p),deck,color,.8);cursor(deck,large?3:1.55,color)
   }
   if(large){
     const ring=project(add(ground,[0,sheet*.64,0]))
     if(!low)line(foot,ring,'#8eddf554')
     c.font=legible(13)+'px "IBM Plex Mono",monospace';c.textAlign='center';c.fillStyle='#98c9d9'
     if(low)c.fillText(rangeLabel(sheet),w*.145,h*.89)
     else c.fillText(rangeLabel(sheet),foot.x,foot.y+R*rise+10+legible(13))
     const rings=1.06*R
     c.beginPath();c.ellipse(foot.x,foot.y,rings,rings*rise,0,0,tau)
     c.setLineDash([1,7]);c.strokeStyle='#82cbec83';c.stroke();c.setLineDash([])
   }
   function route(path:Point[],color:string,planned=false){
     strokeRoute(c,path,span,terrain,palette.pathHalo,4)
     strokeRoute(c,path,span,terrain,color,large?1.7:1.35,planned?(large?[6,5]:[2.4,2.1]):[])
   }
   points=coast.map(k=>project(k.p))
   c.save()
   if(!large){c.beginPath();c.ellipse(x0,y0,w*.47,h*.49,0,0,tau);c.clip()}
   route(points,course?palette.drift:palette.coast)
   if(course){
     const trace=curve(course.nodes).filter(k=>k.time>=now-.05)
     route(trace.map(k=>project(k.p)),palette.path)
   }
   if(extended&&!course){
     for(let i=5;i<coast.length;i+=6){tether(coast[i].p,'#aeefff44');cursor(points[i],2,ice,true)}
     cursor(project(ref),3,'#96cfe4')
   }
   if(track?.planned&&track.planned.length>1&&(!plot||plot.current)){
     const risky=!!f?.maneuver&&!f.maneuver.enough
     if(risky||!course||(f?.maneuver?.evaluation?.worstError??0)*factor>2.4)
       route(track.planned.filter(k=>!plot||k.time>=now-.05).map(k=>project(k.p)),risky?palette.hazard:palette.trial,true)
     if(large&&!course)for(let i=9;i<track.planned.length;i+=6)tether(track.planned[i].p,'#ffd77a4d')
   }
   if(target&&track?.closest&&large){
     const p=project(track.closest.p),q=project(target)
     line(p,q,'#edcc7f91',1)
     cursor(p,4,warm);cursor(p,1.5,warm,true)
   }
   if(target&&(!low||mag(sub(target,ground))<sheet*1.12)){
     tether(target,'#eda6dbbe')
     const m=project(target)
     if(large&&kind==='station') {
       const radius=clamp(108*factor,D*.096,D*.15)
       scan.draw(c,stationRoot,target,project,radius,now,true)
       c.save();c.translate(m.x,m.y)
       c.strokeStyle='#6fdef380';c.lineWidth=.9
       for(let i=0;i<4;i++){
         c.rotate(tau/4);c.beginPath()
         c.moveTo(radius*.81,radius*.66);c.lineTo(radius*.81,radius*.81);c.lineTo(radius*.66,radius*.81)
         c.stroke()
       }
       c.fillStyle=ice;c.font=legible(13)+'px "IBM Plex Mono",monospace';c.textAlign='center'
       c.fillText('M E R I D I A N',0,radius*.81+6+legible(13))
       c.restore()
     }else{
     c.save();c.translate(m.x,m.y)
     if(kind==='station'){
       // Wheel, spoke and docking axis as a local wire model.
       const s=7.2
       const pt=(a:number,l=1)=>({x:s*l*Math.cos(a),y:s*l*.7*Math.sin(a),z:0})
       c.rotate(-.58)
       for(const r of [.84,1]){
         c.beginPath();c.ellipse(0,0,s*r,s*r*.7,0,0,tau)
         c.strokeStyle=violet;c.lineWidth=large?1.35:1;c.stroke()
       }
       for(let k=0;k<6;k++)line(pt(k*tau/6,.17),pt(k*tau/6,.9),violet,large?1.1:.6)
       cursor({x:0,y:0,z:0},s*.19, '#fff3e2',true)
     }else{
       if(!low)c.scale(1,rise);cursor({x:0,y:0,z:0},large?13:6,violet)
       c.fillStyle=violet;c.font='12px "IBM Plex Mono",monospace';c.textAlign='center';c.fillText('⌃',0,4)
     }
     c.restore()
     }
   }
   const p=project(ship),offset=basis.project(body(t.pose).nose)
   const tip=project(add(ship,scale(offset,span*.1)))
   if(!low)tether(ship,'#bbf4ffb2')
   if(low){
     // The plumb line always ends on the live contact height. Keep it
     // separate from the inertial nose and the ground-relative flight path.
     const nadir=project([ship[0],floor,ship[2]])
     const r=large?8:3.6
     c.save()
     c.lineWidth=large?1.6:1
     c.setLineDash(large?[4,4]:[2,2])
     line(p,nadir,'#e4c382cf',large?1.63:1)
     c.setLineDash([])
     c.beginPath();c.ellipse(nadir.x,nadir.y,r*1.55,r*rise*1.55,0,0,tau)
     c.strokeStyle='#eacc96';c.stroke()
     cursor(nadir,large?2.4:1.5,warm,true)
     if(large&&Math.hypot(nadir.x-p.x,nadir.y-p.y)>28){
        c.textAlign='right';c.textBaseline='middle';c.font=legible(14)+'px "IBM Plex Mono",monospace'
        c.fillStyle='#efce8f';c.shadowBlur=4;c.shadowColor='#040a0c'
        c.fillText(rangeLabel(low.clearance),nadir.x-19,editing?nadir.y+11:(p.y+nadir.y)/2)
     }
     c.restore()
   }
   const extent=clamp(scan.markerM*factor,D*.056,D*.092)
   if(large)scan.draw(c,shipRoot,ship,project,extent,now)
   if(low){
     const speed=mag(velocity)
     const length=Math.min(span*.34,Math.max(span*.14,speed*1.7))
     if(speed>.075){
       const path=project(add(ship,scale(velocity,length/speed)))
       const dx=path.x-p.x,dy=path.y-p.y,distance=Math.hypot(dx,dy)
       if(distance>(large?11:3)){
         c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx))
         const green='#98f6bc',r=large?5:2.7
         line({x:large?extent*.4:5,y:0,z:0},{x:distance-r,y:0,z:0},green,large?2:1.12)
         cursor({x:distance,y:0,z:0},r,green)
         for(const s of [-1,1])line({x:distance,y:s*r,z:0},{x:distance,y:s*r*2.2,z:0},green,1.18)
         c.restore()
       }
     }
     // Wing tips and dorsal pin move with bank. A nose pointing straight up
     // still has an unambiguous attitude, with no horizontal heading needed.
     const attitude=body(t.pose)
     for(const axis of [attitude.right,scale(attitude.right,-1),attitude.roof]){
       const pin=basis.project(axis)
       const q=project(add(ship,scale(pin,(large?extent*.93:7)/factor)))
       line(p,q,axis===attitude.roof?'#9bf9edb0':'#bcebf57f',large?1.4:1)
     }
   }
   c.translate(p.x,p.y);c.rotate(Math.atan2(tip.y-p.y,tip.x-p.x))
   if(large){
     const away=extent*Math.min(1,Math.hypot(tip.x-p.x,tip.y-p.y)/(.1*factor*span))
     line({x:.88*away,y:0,z:0},{x:away+12,y:0,z:0},ice,.8)
     c.translate(away+12,0)
   }
   const v=large?4.5:6
   c.beginPath();c.moveTo(1.14*v,0);c.lineTo(-v,.71*v);c.lineTo(-.57*v,0);c.lineTo(-v,-.71*v);c.closePath()
   c.fillStyle='#e5ffff';c.shadowColor='#73f3ff';c.shadowBlur=7;c.fill()
   c.restore()
   if(course)onChart(c,project,course,now,base,large,editing?plot:undefined,center.x,center.y,w,
     {ground:chart?{ground:floor,chart,support:t.air?.support_m}:undefined,relief:terrain,palette})
   canvas.dataset.frame=kind
   canvas.dataset.relief=low?(low.cruise>.5?'pass':'descent'):'none'
   if(low)canvas.dataset.clearance=low.clearance.toFixed(2)
   else delete canvas.dataset.clearance
   canvas.dataset.samples=String(points.length)
   return true
 }
 return {draw,zoom:full.zoom,chart:()=>geometryTool,recenter,dispose(){relief.dispose();full.dispose()
   canvas.removeEventListener('contextmenu',context)
   canvas.removeEventListener('lostpointercapture',up)
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move)
   canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up)
   for(const name of gestures)canvas.removeEventListener(name,touch)
   canvas.removeEventListener('wheel',wheel)
 }}
}
