import type {Scene} from '@babylonjs/core/scene'

/** Seconds over which new scenery takes shape. */
const fade=.6

/** Add scenery to a view that is already on screen. Each step builds one part
 * out of sight, in a frame of its own. When all of it can be drawn, `show` runs
 * and the picture before it fades away on top. */
export function reveal(scene:Scene,standing:()=>boolean,steps:(()=>void)[],show:()=>void,fail:(e:unknown)=>void){
 const canvas=scene.getEngine().getRenderingCanvas()
 let still:HTMLCanvasElement|undefined,stopped=false,rest=0
 const after=scene.onAfterRenderObservable.add(()=>{
   try{
     // Let the loading screen lift first, and a frame pass between two steps.
     if(!standing()||rest-->0||canvas?.dataset.state!=='ready'||!scene.isReady())return
     const step=steps.shift()
     if(step){step();rest=1;return}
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
