import {useEffect,useRef, type CSSProperties, type PointerEvent} from 'react'
import type {NodeSpec} from '../simulation/schema'
import {axisColors,type Handles} from '../view/gizmo'
import {changeComponent,labels,limits,negative,positive,precision,pull} from './controls'
import {retime} from './elements'

export function VectorMark({index,sign=1}:{index:number,sign?:number}){
 return <svg viewBox="-16 -16 32 32" aria-hidden="true" fill="none" stroke="currentColor">
  {index===0?<circle r="11"/>:index===1?<path d="M0 -13 L13 0 0 13 -13 0Z"/>:<path d="M0 -13 L12 9 -12 9Z"/>}
  <path d={sign>0?'M-4 0H4M0 -4V4':'M-4 0H4'}/>
 </svg>
}

type Drag={
  id:number,index:number,x:number,y:number,dx:number,dy:number,node:NodeSpec,now:number,
  input:(distance:number,factor:number)=>number,when?:(x:number,y:number)=>number|undefined,
  moved:boolean,anchor:HTMLElement,lastX?:number,lastY?:number
}
type Props={value:NodeSpec,change:(s:NodeSpec)=>void,epoch:()=>number,screen:()=>Handles|undefined}
export function OrbitGrips({value,change,epoch,screen}:Props) {
 const drag=useRef<Drag|undefined>(undefined)
 useEffect(()=>()=>{if(drag.current)delete drag.current.anchor.dataset.pulling},[])
 function grab(e:PointerEvent<HTMLButtonElement>,axis:number){
   if(!e.isPrimary||e.button!==0||drag.current)return
   e.preventDefault();e.stopPropagation()
   e.currentTarget.setPointerCapture(e.pointerId)
   const node=e.currentTarget.closest<HTMLElement>('#node')!
   node.dataset.pulling=String(axis)
   const handle=screen(),i=Math.abs(axis)-1
   const {x,y}=axis?handle?.axis(i)??{x:1,y:0}:{x:0,y:0}
   drag.current={id:e.pointerId,index:i,x:e.clientX,y:e.clientY,dx:x,dy:y,now:epoch(),
     node:value,moved:false,anchor:node,input:pull(value.dv[i]??0,limits[i]??0),
     when:axis===0?handle?.beginTime?.(e.clientX,e.clientY):undefined}
 }
 function move(e:PointerEvent<HTMLButtonElement>){
   const d=drag.current
   if(!d||e.pointerId!==d.id)return
   const x=e.clientX-d.x,y=e.clientY-d.y
   if(!d.moved&&Math.hypot(x,y)<(e.pointerType==='touch'?5:2))return
   if(e.clientX===d.lastX&&e.clientY===d.lastY)return
   d.moved=true;d.lastX=e.clientX;d.lastY=e.clientY
   if(d.index<0){
     const delay=d.when?.(e.clientX,e.clientY)
     if(delay!==undefined)change(retime(d.node,d.now,delay))
   }else{
     const input=d.input(x*d.dx+y*d.dy,precision(e))
     change(changeComponent(d.node,d.index,input))
   }
 }
 function nudge(k:number,gain:number){
   const i=Math.abs(k)-1
   change(changeComponent(value,i,value.dv[i]+10*Math.sign(k)*gain))
 }
 function end(e:PointerEvent<HTMLButtonElement>,axis:number,cancel=false){
   const d=drag.current
   if(!d||d.id!==e.pointerId)return
   if(!cancel)move(e)
   delete d.anchor.dataset.pulling
   drag.current=undefined
   if(cancel&&d.moved)change(d.node)
   if(!cancel&&!d.moved&&axis)nudge(axis,precision(e))
 }
 const events=(k:number)=>({
   onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>grab(e,k),
   onPointerMove:move,
   onPointerUp:(e:PointerEvent<HTMLButtonElement>)=>end(e,k),
   onPointerCancel:(e:PointerEvent<HTMLButtonElement>)=>end(e,k,true),
   onLostPointerCapture:(e:PointerEvent<HTMLButtonElement>)=>end(e,k,true)
 })
 return <>
   {[-1,1,-2,2,-3,3].map(k=>{
     const i=Math.abs(k)-1
     const action=k>0?positive[i]:negative[i]
     return <div className="arm" key={k} data-arm={k} style={{'--axis':axisColors[i]} as CSSProperties}>
      <button aria-label={labels[i]+(k<0?' negative':' positive')} title={action+' · Drag to set Δv or tap for 10 m/s. Hold Shift for fine adjustments.'}
        {...events(k)} onClick={e=>{if(e.detail===0)nudge(k,precision(e))}}>
        <VectorMark index={i} sign={k}/>
        <b aria-hidden="true">{labels[i]} {value.dv[i]>0?'+':''}{value.dv[i].toFixed(2)}</b>
      </button>
     </div>
   })}
   <button className="origin" aria-label="Move burn along orbit" title="Drag along the coast. Arrow keys adjust ignition by 5 seconds." {...events(0)}
     onKeyDown={e=>{
       const step=({ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1} as Record<string,number>)[e.key]
       if(!step)return
       e.stopPropagation();e.preventDefault()
       const now=epoch()
       change(retime(value,now,(value.at??now)-now+5*step*precision(e)))
     }}>
     <svg viewBox="-16 -16 32 32" stroke="currentColor" fill="none" aria-hidden="true">
       <circle r="11.5"/><circle r="2" fill="currentColor"/><path d="M-16 0H-6M6 0H16M0 -16V-6M0 6V16"/>
     </svg>
   </button>
 </>
}
