import {Vector3 as V} from '@babylonjs/core/Maths/math.vector'
import {add,body,clamp,local,mag,scale,sub,unit} from '../simulation/frames'
import type {Forecast,Knot,Tick,Triple} from '../simulation/schema'
import {relativeFrame} from '../simulation/neighborhood'
import {fitCanvas,type Point} from './gizmo'
import type {dolly} from './dolly'
import {smooth} from './navigation'
import {legible} from './reader'

export type Cue={
  trial?:Forecast
  aim:Triple
  started:boolean
  local:boolean
  draft:boolean
  at:number
}
type Lens=ReturnType<typeof dolly>
const tau=Math.PI*2
const aqua='#88f8f1',amber='#ffcc82'

// Local tracks use the same moving reference as the console. Recenter at the
// *present* vehicle without extrapolating a moving target in screen pixels.
// Station and surface paths are projected into the current flight horizon.
export function trajectory(canvas:HTMLCanvasElement){
 let drawn=false
 function draw(t:Tick,cue:Cue|undefined,project:(v:V)=>Point,world:(v:Triple)=>Point,lens:Lens,flight:boolean){
  const wide=smooth(780,4100,lens.range)*(1-lens.orbit)
  const seat=lens.seat*(1-smooth(0,.49,lens.panel))
  const visible=flight&&!!(cue||seat||wide)
  if(!visible&&!drawn)return
  const {c,w,h}=fitCanvas(canvas)
  drawn=visible
  canvas.dataset.indication=cue?cue.local?'maneuver':'burn':'none'
  if(!visible||!w||!h)return
  const mx=w/2,my=h/2
  const here=project(V.Zero())
  const sky=local(t.craft.state.position_m)
  const normal=(v:Triple)=>new V(...sky.project(v))
  function line(a:number,b:number,x:number,y:number){
   c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()
  }
  function diamond(x:number,y:number,r:number){
   c.beginPath();c.moveTo(x-r,y);c.lineTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.closePath();c.stroke()
  }
  function safe(p:Point){return p.z>0&&p.z<1&&Number.isFinite(p.x+p.y)}
  function arc(x:number,y:number,r:number,a=0,b=tau){
    c.beginPath();c.arc(x,y,r,a,b);c.stroke()
  }
  c.lineWidth=1.2;c.lineJoin='round'
  c.shadowColor='#041f26';c.shadowBlur=4
  if(wide&&safe(here)){
    c.globalAlpha=wide*.88;c.strokeStyle='#ddfeff'
    c.save();c.translate(here.x,here.y)
    for(let i=0;i<4;i++){arc(0,0,9,.15,.86);c.rotate(Math.PI/2)}
    c.fillStyle=aqua;c.fillRect(-1.3,-1.3,2.6,2.6)
    c.restore()
  }
  if(seat>0){
    // Collimated boresight and the actual attitude relative to the local
    // horizontal. These stay registered to the eye through the dolly.
    c.save();c.shadowColor='#031319';c.shadowBlur=2.6
    c.strokeStyle=aqua;c.globalAlpha=.84*seat
    for(const d of [-1,1]){
       line(mx+d*5,my,mx+d*12,my)
       line(mx,my+d*3,mx,my+d*6)
    }
    const vehicle=body(t.pose)
    const pitch=Math.asin(clamp(sky.project(vehicle.nose)[1],-1,1))
    const bank=Math.atan2(sky.project(vehicle.right)[1],sky.project(vehicle.roof)[1])
    c.save();c.translate(mx,my);c.rotate(bank)
    const a=Math.round(pitch*18/Math.PI)
    c.font=legible(11)+'px "IBM Plex Mono",monospace'
    c.textAlign='center';c.textBaseline='middle'
    for(let i=a-1;i<=a+1;i++){
       if(i< -9||i>9)continue
       const y=Math.tan(pitch-i*Math.PI/18)*h/(2*Math.tan(lens.fov/2))
       c.globalAlpha=.76*seat*(1-smooth(.09,.205,Math.abs(y/h)))
       c.fillStyle=aqua
       for(const sign of [-1,1]){
         const x=sign*h*.125
         if(i<0)c.setLineDash([4,3])
         line(x,y,x+sign*26,y);c.setLineDash([])
         line(x+sign*26,y,x+sign*26,y+(i<0?4:-4))
         if(sign<0)c.fillText(String(i*10),x+sign*(26+legible(16)),y)
       }
    }
    c.restore();c.restore()
  }
  if(!cue)return
  const f=cue.trial,m=f?.maneuver
  const tint=cue.local?aqua:amber
  c.strokeStyle=tint;c.fillStyle=tint
  const mode=cue.draft?.75:1
  const fog=(1-smooth(.04,.66,lens.panel))*(1-lens.orbit)
  c.globalAlpha=mode*fog
  const route=(path:Point[],dashed:boolean,brightness:number)=>{
    c.globalAlpha=mode*fog*brightness
    c.lineWidth=dashed?1.27:1.05
    c.beginPath();c.setLineDash(dashed?[7,6]:[])
    let drawing=false
    for(const p of path){
      if(!safe(p)){drawing=false;continue}
      if(drawing)c.lineTo(p.x,p.y)
      else c.moveTo(p.x,p.y)
      drawing=true
    }
    c.stroke();c.setLineDash([])
  }
  let pivot:Point|undefined
  if(cue.local&&f?.track){
    const frame=relativeFrame(t,m?.course?.anchor)
    const track=f.track,ship=frame.position(t)
    const basis=frame.basis(t)
    const transform=(p:Triple)=>{
      const [x,y,z]=sub(p,ship)
      const eci=add(scale(basis.east,x),add(scale(basis.up,y),scale(basis.north,-z)))
      return project(normal(eci).scaleInPlace(lens.factor))
    }
    const current=t.craft.state.time_s
    const future=(a:Knot[])=>a.filter(k=>k.time>current-.01).map(k=>transform(k.p))
    const coast=future(track.coast.filter(k=>k.time<=cue.at+.02))
    if(!cue.started&&cue.at>current){
      route([here,...coast],false,.41+seat*.08)
      pivot=transform(track.node)
    }
    if(track.desired)route(future(track.desired),false,.27+seat*.19)
    const next=future(track.planned)
    route(cue.started?[here,...next]:next,true,.61+seat*.12)
    const meet=track.closest
    if(meet&&meet.time>current&&meet.time>=cue.at){
      const p=transform(meet.p)
      if(safe(p)){c.globalAlpha*=.8;arc(p.x,p.y,3)}
    }
  }else if(m){
    pivot=world(m.point.position_m)
  }
  if(pivot&&safe(pivot)){
    c.globalAlpha=mode*fog*.85;diamond(pivot.x,pivot.y,5)
  }
  // A direction indicator remains useful even with ignition or a target
  // behind the canopy. The chase view only gets the projected path.
  if(seat>.01&&mag(cue.aim)>1e-8){
    const aim=normal(unit(cue.aim))
    const p=project(lens.view.eye.add(aim.scale(60)))
    const rear=!safe(p)
    const a=Math.atan2((p.y-my)*(rear?-1:1),(p.x-mx)*(rear?-1:1))
    const r=rear?h*.22:Math.min(h*.22,Math.hypot(p.x-mx,p.y-my))
    c.globalAlpha=mode*fog*seat
    c.lineWidth=1.4
    const x=mx+r*Math.cos(a),y=my+r*Math.sin(a)
    c.save();c.translate(x,y);c.rotate(a)
    if(r>=h*.219){
       line(-5,-6,2,0);line(-5,6,2,0)
    }else{
       diamond(0,0,9)
       arc(0,0,13,-.61,.61);arc(0,0,13,Math.PI-.61,Math.PI+.61)
    }
    c.restore()
  }
 }
 return {draw}
}

