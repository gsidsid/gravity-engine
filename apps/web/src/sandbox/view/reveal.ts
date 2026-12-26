import type {Scene} from '@babylonjs/core/scene'
import {advance,type Slices} from './slices'

/** Seconds over which new scenery takes shape. */
const fade=.6
/** Milliseconds of building between two frames. Where a frame takes longer
 * than that to draw, building takes as long as drawing. */
const spare=32,most=250
/** Seconds to wait for the last shaders and textures. */
const patience=30

/** Add scenery to a view that is already on screen. While `veiled`, the loading
 * screen still covers it, and building may take as long as it needs. It is built out of
 * sight, a few pieces after each frame. Then `trial` does one piece in each frame.
 * When all of it can be drawn, `show` runs
 * and the picture before it fades away on top. */
export function reveal(scene:Scene,standing:()=>boolean,veiled:()=>boolean,work:Slices<void>,trial:()=>Slices<void>,show:()=>void,fail:(e:unknown)=>void){
 const canvas=scene.getEngine().getRenderingCanvas()
 let still:HTMLCanvasElement|undefined,stopped=false,built=false,trying:Slices<void>|undefined,rested=performance.now()
 let nextWarmup=0
 const after=scene.onAfterRenderObservable.add(()=>{
   try{
     // Otherwise let the loading screen lift first.
     const seen=canvas?.dataset.state==='ready'
     if(!standing()||!seen&&!veiled())return
     if(!built){
       // Start compiling new materials during assembly without rechecking
       // every already-complete mesh and shadow on every slice.
       const now=performance.now()
       if(now>=nextWarmup){scene.isReady();nextWarmup=now+135}
       const drawing=performance.now()-rested
       built=advance(work,seen?Math.min(most,Math.max(spare,drawing)):most,standing)
       rested=performance.now()
       return
     }
     // One that never comes must not hide the rest for good.
     if(!scene.isReady()&&performance.now()-rested<1000*patience)return
     trying??=trial()
     if(!trying.next().done)return
     scene.onAfterRenderObservable.remove(after)
     // A drawing buffer can only be read in the task that drew it.
     if(seen&&canvas.parentElement&&canvas.width){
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
 return ()=>{stopped=true;trying?.return();scene.onAfterRenderObservable.remove(after);still?.remove()}
}
