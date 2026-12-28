import {chartSun} from '../simulation/sun.ts'
import type { Place } from '../simulation/worlds.ts'

const rad=Math.PI/180e6
export const longitude=(x:number)=>((x+540e6)%360e6)-180e6
export const latitude=(x:number)=>Math.min(90e6, Math.max(-90e6,x))

/** Orthographic projection with north up. x and y are fractions of the disc
 * radius. Use the same inverse for pointer selection and for the visible map. */
export function projection([lat,lon]: Place) {
  const c=Math.cos(lat*rad),s=Math.sin(lat*rad)
  function project([a,b]:Place) {
    const r=Math.cos(a*rad),z=Math.sin(a*rad),w=r*Math.cos((b-lon)*rad)
    return {x:r*Math.sin((b-lon)*rad),y:s*w-c*z,front:c*w+s*z}
  }
  function point(x:number,y:number):Place|undefined {
    const d=1-x*x-y*y
    if(d<0)return
    const f=Math.sqrt(d)
    return [Math.round(Math.asin(Math.max(-1,Math.min(1,s*f-c*y)))/rad),
      longitude(lon+Math.round(Math.atan2(x,c*f+s*y)/rad))]
  }
  return {project,point}
}

let chart:Promise<ImageData>|undefined
export function loadChart(){
  if(!chart){
    const photo=new Image()
    photo.src='/sandbox/home.webp'
    chart=photo.decode().then(()=>{
      const buffer=document.createElement('canvas')
      buffer.width=photo.naturalWidth
      buffer.height=photo.naturalHeight
      const ctx=buffer.getContext('2d')!
      ctx.drawImage(photo,0,0)
      return ctx.getImageData(0,0,buffer.width,buffer.height)
    }).catch(reason=>{chart=undefined;throw reason})
  }
  return chart
}

// This is a static navigation chart. Repaint only after a change in the view.
// Keep the full game renderer, its workers and its animation loop out of it.
export function paintChart(canvas:HTMLCanvasElement,center:Place,chart:ImageData,drag:boolean,noon:number,day:number) {
  const context=canvas.getContext('2d')
  if(!context)return
  const n=drag?300:Math.min(1120,Math.ceil(canvas.clientWidth*Math.min(2,window.devicePixelRatio)))
  if(n<2)return
  canvas.width=canvas.height=n
  const [east,up,south]=chartSun(center,noon,day)
  const frame=context.createImageData(n,n), dest=frame.data
  const {width:w,height:h,data:src}=chart
  const c=Math.cos(center[0]*rad),s=Math.sin(center[0]*rad)
  const origin=(center[1]/360e6+1.5)*w,k=w/(2*Math.PI)
  for(let j=0;j<n;j++){
    const y=(2*j+1)/n-1
    for(let i=0;i<n;i++){
      const x=(2*i+1)/n-1,d=1-x*x-y*y
      if(d<0)continue
      const f=Math.sqrt(d)
      const u=(origin+Math.atan2(x,c*f+s*y)*k)%w
      const v=Math.max(0,Math.min(h-1,h*.5-Math.asin(Math.min(1,Math.max(-1,s*f-c*y)))*k))
      const offset=((v|0)*w+(u|0))*4,p=(j*n+i)*4
      const sunlight=east*x+up*f+south*y
      const light=Math.sqrt(Math.max(0,Math.min(1,sunlight+.065)))
      const sky=Math.pow(1-f,3)*(.42+.58*light)
      const gain=.24+1.1*light
      dest[p]=src[offset]*gain+sky*87
      dest[p+1]=src[offset+1]*gain+sky*176
      dest[p+2]=src[offset+2]*(gain+.14*(1-light))+sky*229+5
      dest[p+3]=255
    }
  }
  context.putImageData(frame,0,0)
  const {project}=projection(center)
  context.strokeStyle='rgba(180,225,249,.16)'
  context.lineWidth=n/1120
  context.beginPath()
  const path=(lat:number,lon:number,across:boolean)=>{
    let inFront=false
    for(let a=0;a<=(across?360:180);a+=2){
      const p=project([(lat+(across?0:a))*1e6,(lon+(across?a:0))*1e6])
      const x=(p.x+1)*n/2,y=(p.y+1)*n/2
      if(p.front>0){if(inFront)context.lineTo(x,y);else context.moveTo(x,y)}
      inFront=p.front>0
    }
  }
  for(let a=-60;a<=60;a+=30)path(a,-180,true)
  for(let b=-180;b<180;b+=30)path(-90,b,false)
  context.stroke()
}
