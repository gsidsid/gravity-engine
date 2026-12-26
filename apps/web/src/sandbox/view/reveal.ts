import type {Scene} from '@babylonjs/core/scene'
import {advance,type Slices} from './slices'

/** Seconds over which new scenery takes shape. */
const fade=.6
/** Milliseconds of building between two frames. Where a frame takes longer
 * than that to draw, building takes as long as drawing. */
const spare=32,most=250

/** Add scenery to a view that is already on screen. It is built out of
 * sight, a few pieces after each frame. When all of it can be drawn, `show` runs
 * and the picture before it fades away on top. */
export function reveal(scene:Scene,standing:()=>boolean,work:Slices<void>,show:()=>void,fail:(e:unknown)=>void){
 const canvas=scene.getEngine().getRenderingCanvas()
 let still:HTMLCanvasElement|undefined,stopped=false,built=false,rested=performance.now()
 const after=scene.onAfterRenderObservable.add(()=>{
   try{
     // Let the loading screen lift first.
     if(!standing()||canvas?.dataset.state!=='ready')return
     // Asking what is ready also starts the shaders of the newest pieces.
     const ready=scene.isReady()
     if(!built){
       const drawing=performance.now()-rested
       built=advance(work,Math.min(most,Math.max(spare,drawing)))
       rested=performance.now()
       return
     }
     if(!ready)return
     scene.onAfterRenderObservable.remove(after)
     // A drawing buffer can only be read in the task that drew it.
     if(canvas.parentElement&&canvas.width){
       still=document.createElement('canvas')
       still.width=canvas.width;still.height=canvas.height
       still.getContext('2d')!.drawImage(canvas,0,0)
       still.setAttribute('aria-hidden','true')
       Object.assign(still.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'})
       canvas.after(still)
     }
     show()
     scene.onAfterRenderObservable.addOnce(()=>{
       if(stopped||!still)return
       const ease=still.animate([{opacity:1},{opacity:0}],{duration:1000*fade,easing:'ease-in-out',fill:'forwards'})
       ease.onfinish=()=>still?.remove()
     })
   }catch(e){scene.onAfterRenderObservable.remove(after);fail(e)}
 })
 return ()=>{stopped=true;scene.onAfterRenderObservable.remove(after);still?.remove()}
}
