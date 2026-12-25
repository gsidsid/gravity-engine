import { RADIUS, type Flight, type Forecast, type Triple } from '../simulation/schema'
import { add, clamp, coastTime, dot, mag, scale, spin, triad } from '../simulation/frames'
import { fitCanvas, gizmo, nearestSegment, type Point } from './gizmo'
import {legible} from './reader'

type Projection=(v:Triple)=>Point
type Beacon={label:string,tag:string,p:Point}

// The facilities are body-fixed. The first port is also the physical origin
// of the landing range, which lies at +X at the start of a flight.
const ports=[
 ['Range 04','port',0,0],['Cairn','port',34,29],['Nacre','relay',51,-4],
 ['Arcadia','port',14,78],['Sundown','port',26,-84],['Longreach','site',-19,125],
 ['Atoll','relay',-36,26],['Vega','site',11,-62],['Orison','site',59,127],
 ['Helix','port',40,-123],['Isthmus','site',64,-44],['Adrift','relay',-6,158],
 ['Borealis','relay',73,76],['Drake','site',-59,-67],['Calliope','port',-37,-97]
] as const

export function orbitalPlot(canvas:HTMLCanvasElement,anchor:HTMLElement){
 const marker=gizmo(anchor),context=canvas.getContext('2d')!
 let projected:Point[]=[],path:Triple[]=[],source:Flight|undefined
 let beacons:Beacon[]=[],selected='',pointer=[-1e4,-1e4]
 function reset(){
   context.clearRect(0,0,canvas.width,canvas.height);marker.hide();selected=''
 }
 function delayAt(x:number,y:number,anywhere=false){
   if(!source?.period_s||!projected.length)return
   const hit=nearestSegment(projected,x,y,anywhere)
   if(!hit)return
   const {i,u}=hit
   const point=add(scale(path[i],1-u),scale(path[i+1],u))
   return clamp(coastTime(source.state,point,source.period_s),0,43200)
 }
 const closest=(x:number,y:number)=>beacons.find(b=>Math.hypot(b.p.x-x,b.p.y-y)<15)
 function select(x:number,y:number){
    const mark=closest(x,y)
    selected=mark&&selected!==mark.label?mark.label:''
    return !!mark
 }
 function draw(actual:Flight,port:Flight,forecast:Forecast|undefined,project:Projection,eye:Triple){
  const {c,w,h}=fitCanvas(canvas)
  function renderPath(points:Point[],color:string,dash=false){
    if(!points.length)return
    c.beginPath()
    let first=true
    for(const p of points){
      if(p.z>=1){first=true;continue}
      if(first)c.moveTo(p.x,p.y)
      else c.lineTo(p.x,p.y)
      first=false
    }
    c.strokeStyle='#05111b9d';c.lineWidth=3.35;c.stroke()
    c.strokeStyle=color;c.lineWidth=dash?1.8:1.45
    c.shadowColor=color;c.shadowBlur=4
    c.setLineDash(dash?[5,5]:[]);c.stroke();c.setLineDash([]);c.shadowBlur=0
  }
  if(actual.path_m.length){source=actual;path=actual.path_m}
  projected=path.map(project)
  const m=forecast?.maneuver
  function type(p:Point,name:string,col:string){
    c.font=legible(12)+'px "IBM Plex Mono",monospace';c.fillStyle=col;c.textAlign='left';c.shadowColor='#000';c.shadowBlur=5
    c.lineWidth=3;c.strokeStyle='#081721bd'
    const x=p.x>w-legible(130)?p.x-14-c.measureText(name).width:p.x+14
    c.strokeText(name,x,p.y-6);c.fillText(name,x,p.y-6);c.shadowBlur=0
  }
  function point(p:Point,r:number,shade:string,label?:string){
    c.strokeStyle=shade;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.lineWidth=1.4;c.fillStyle='#0c1822';c.fill();c.stroke()
    if(label)type(p,label,shade)
  }
  beacons=[]
  for(const [label,tag,lat,lon] of ports){
    const a=lat*Math.PI/180,b=lon*Math.PI/180+spin*actual.state.time_s
    const n:Triple=[Math.cos(b)*Math.cos(a),Math.sin(b)*Math.cos(a),Math.sin(a)]
    if(dot(eye,n)<=8.08)continue
    const base=project(scale(n,RADIUS))
    if(base.z>=1||base.x<0||base.x>w||base.y<0||base.y>h)continue
    beacons.push({label,tag,p:base})
  }
  canvas.dataset.visible=beacons.map(k=>k.label).join(',')
  const hot=closest(pointer[0],pointer[1])
  for(const b of beacons){
    const {p,label,tag}=b
    const lit=label===selected||b===hot
    const tint=lit?'#ffcd84':tag==='port'?'#dbf7fa':tag==='site'?'#b2debf':'#ffdaa0'
    c.save();c.translate(p.x,p.y)
    c.lineWidth=lit?1.7:1.1;c.strokeStyle=tint;c.fillStyle='#092030b9'
    c.shadowColor='#00101d';c.shadowBlur=5
    c.beginPath()
    const sides=tag==='port'?6:tag==='relay'?3:4,r=lit?9:tag==='port'?7:5
    for(let i=0;i<sides;i++)c.lineTo(Math.sin(i*2*Math.PI/sides)*r,-Math.cos(i*2*Math.PI/sides)*r)
    c.closePath();c.fill();c.stroke()
    c.fillStyle=tint
    if(tag==='port'){
     c.fillRect(-2.8,-.6,5.6,1.2);c.fillRect(-3,-3,1.1,6);c.fillRect(1.9,-3,1.1,6)
    }else{c.beginPath();c.arc(0,0,1.2,0,2*Math.PI);c.fill()}
    c.restore()
    if(lit)type(p,label.toUpperCase(),tint)
  }
  renderPath(projected,'#9cdeef')
  if(m&&mag(m.dv)>0)renderPath(forecast!.craft.path_m.map(project),m.enough?'#ffd484':'#ef8464',true)
  const ship=project(actual.state.position_m),target=project(port.state.position_m)
  if(Math.hypot(ship.x-target.x,ship.y-target.y)>32)point(target,4,'#ff91d4')
  if(!m){marker.hide();point(ship,4,'#b8edff');return}
  const node=m.point,p=project(node.position_m)
  if(Math.hypot(ship.x-p.x,ship.y-p.y)>10)point(ship,4,'#b8edff')
  const ellipse=mag(m.dv)&&m.enough?forecast!.craft:actual
  if(ellipse.apoapsis_m!==null&&Math.abs(ellipse.apoapsis_m-ellipse.periapsis_m)>1000&&ellipse.path_m.length){
   const lengths=ellipse.path_m.map(mag)
   for(const [value,label] of [[Math.min(...lengths),'Pe'],[Math.max(...lengths),'Ap']] as const){
    const a=project(ellipse.path_m[lengths.indexOf(value)])
    if(Math.hypot(a.x-p.x,a.y-p.y)>95&&Math.hypot(a.x-ship.x,a.y-ship.y)>28)
      point(a,3,ellipse===actual?'#d0f4ff':'#ffdc92',label+' '+Math.round((value-RADIUS)/1000)+' km')
   }
  }
  const {forward,radial,normal}=triad(node)
  marker.draw(p,[forward,radial,normal].map(v=>project(add(node.position_m,scale(v,180000)))),w,h)
 }
 return {draw,reset,delayAt,axis:marker.axis,select,hover:(x:number,y:number)=>{pointer=[x,y]}}
}
