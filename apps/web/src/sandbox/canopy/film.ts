import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type {Scene} from '@babylonjs/core/scene'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {width,height,noise,type Drop} from './water'
import {columns,hairlines,moment,rows} from './rime'

function material(name:string,scene:Scene,w:number,h:number){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d',{alpha:false})!
  const texture=new DynamicTexture(name,c,scene,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  return {texture,ctx}
}

// Independent channels in a full-width map. Unlike a tiled screen overlay,
// a scratch or a wipe never repeats in a pane.
export function laminate(scene:Scene){
  const w=1920,h=1080
  const {texture,ctx:c}=material('Servicing marks · hairlines',scene,w,h)
  const r=noise(248015)
  const tau=2*Math.PI
  c.fillStyle='#000';c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  c.lineCap='round'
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
  for(const {x:u,y:v,angle:a,length} of hairlines()){
    const x=u*w,y=v*h,l=length*w
    c.lineWidth=.39+r()*.6
    c.strokeStyle='rgba(0,0,255,'+(.16+.84*r())+')'
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+Math.cos(a+.044)*l*.4,y+Math.sin(a+.044)*l*.4,x+Math.cos(a)*l,y+Math.sin(a)*l)
    c.stroke()
  }
  texture.update(false)
  return texture
}

/** The frost map comes from a worker. Until it is there the pane counts as
 * heated everywhere. If ice was already due by then, it still creeps in. */
export function rimeMap(scene:Scene){
  const texture=RawTexture.CreateRGBATexture(new Uint8Array(columns*rows*4).fill(255),columns,rows,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.name='Canopy · moment of freezing'
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  let since=Infinity
  const worker=new Worker(new URL('./rime.worker.ts',import.meta.url),{type:'module'})
  const map={texture,at:undefined as ((x:number,y:number)=>number)|undefined,
    /** How much of the frost may show, from 0 to 1. */
    grown:()=>Math.min(1,Math.max(0,(performance.now()-since)/900)),
    dispose(){worker.terminate();texture.dispose()}}
  worker.onmessage=({data}:MessageEvent<Uint8Array>)=>{
    worker.terminate()
    // The answer can come after lost graphics have taken the scene down.
    if(scene.isDisposed)return
    texture.update(data);since=performance.now()
    map.at=(x,y)=>moment(data,x,y)
  }
  return map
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
