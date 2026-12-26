import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type {Scene} from '@babylonjs/core/scene'
import {width,height,noise,type Drop} from './water'

function material(name:string,scene:Scene,w:number,h:number){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d',{alpha:false})!
  const texture=new DynamicTexture(name,c,scene,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  return {texture,ctx}
}

// Independent channels in a full-width map. Unlike a tiled screen overlay,
// a scratch, a wipe and the long arms of one crystal never repeat in a pane.
export function laminate(scene:Scene){
  const w=1920,h=1080
  const {texture,ctx:c}=material('Rime · servicing marks · hairlines',scene,w,h)
  const r=noise(248015)
  const tau=2*Math.PI
  c.fillStyle='#000';c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  c.lineCap='round'
  function dendrite(x:number,y:number,dir:number,d:number,order:number){
    const n=order?5:2
    const dx=Math.cos(dir)*d/n,dy=Math.sin(dir)*d/n
    const ex=x+n*dx,ey=y+n*dy
    c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey)
    c.strokeStyle='rgba(255,0,0,'+(.17+.1*order)+')'
    c.lineWidth=.64+order*.56
    c.stroke()
    if(!order)return
    for(let i=1;i<n;i++){
      const side=i%2?-1:1
      const scale=.24+.25*r()
      for(const s of [side,-side])if(r()>.16){
        dendrite(x+dx*i,y+dy*i,dir+s*(.88+r()*.29),d*scale*(1-.48*i/n),order-1)
      }
    }
  }
  for(let i=0;i<395;i++){
    const x=r()*w,y=r()*h,a=r()*tau,scale=7+r()**2*85
    for(let j=0;j<6;j++)dendrite(x,y,a+tau*j/6,scale*(.4+.7*r()),scale>34?2:1)
  }
  for(let i=0;i<38;i++){
    const x=r()*w,y=r()*h,l=r()**2*266+55,a=r()*tau
    const start=a+r()*.22
    for(let j=0;j<64;j++){
      const radius=l+r()*61
      c.lineWidth=.29+r()**3*5
      c.strokeStyle='rgba(0,255,0,'+(.011+.068*r())+')'
      c.beginPath();c.arc(x,y,radius,start+r()*.27,a+.28+.94*r());c.stroke()
    }
  }
  for(let i=0;i<360;i++){
    const x=r()*w,y=r()*h,a=r()*tau,l=1+r()**7*119
    c.lineWidth=.39+r()*.6
    c.strokeStyle='rgba(0,0,255,'+(.16+.84*r())+')'
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+Math.cos(a+.044)*l*.4,y+Math.sin(a+.044)*l*.4,x+Math.cos(a)*l,y+Math.sin(a)*l)
    c.stroke()
  }
  texture.update(false)
  return texture
}

export function waterMap(scene:Scene){
  const {texture,ctx:c}=material('Canopy · water thickness',scene,width,height)
  const cap=document.createElement('canvas')
  cap.width=cap.height=48
  const p=cap.getContext('2d')!
  const grad=p.createRadialGradient(24,24,0,24,24,24)
  for(const [s,col] of [[0,255],[.33,230],[.65,163],[.84,89],[.965,36],[1,0]]){
    grad.addColorStop(s,'rgba(255,255,255,'+(col/255)+')')
  }
  p.fillStyle=grad;p.fillRect(0,0,48,48)
  let dirty=true,painted=-1
  function draw(drops:Drop[],stamp:number){
    if(!dirty&&(!drops.length||stamp===painted))return
    c.fillStyle='black';c.fillRect(0,0,width,height)
    for(const b of drops){
      const r=b.r
      const speed=Math.hypot(b.vx,b.vy)
      if(speed>10){
        const tail=Math.min(36,speed*.06)
        c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx))
        c.globalAlpha=.3
        c.drawImage(cap,-tail-r,-.38*r,r*2+tail,.76*r)
        c.globalAlpha=1
        c.drawImage(cap,-r-.22*tail,-r,r*2+.22*tail,2*r)
        c.restore()
      }else c.drawImage(cap,b.x-r,b.y-r,2*r,r*(2+.15*Math.sin(b.phase)))
    }
    texture.update(false)
    dirty=drops.length>0
    painted=stamp
  }
  return {texture,draw}
}
