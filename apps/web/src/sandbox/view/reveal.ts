import type {Scene} from '@babylonjs/core/scene'
import {substancesReady} from '../light/substance'
import {advance,type Slices} from './slices'

/** Seconds over which new scenery takes shape. */
const fade=.6
/** Milliseconds of building between two frames. Where a frame takes longer
 * than that to draw, building takes as long as drawing. */
const spare=32,most=250
/** The same while the ground is on its way, which must not wait for long. */
const early=60
/** Seconds to wait for the last shaders and textures. */
const patience=30

/** One part of the scenery. Parts are built and shown one after another. While
 * one waits for its shaders or tries itself out, the next ones are built. */
export type Part={
 /** Whether what this part stands on is here. Must also ask for an earlier part
  * to be on screen, if building this one needs that. */
 when?:()=>boolean
 work:()=>Slices<void>
 /** Does one piece in each frame, when all of the part can be drawn. */
 trial?:()=>Slices<void>
 /** Without this, the part appears with a later one. */
 show?:()=>void
 /** Without the fade, for a change too small to be seen as one. */
 fades?:false
}
/** Whether all that is enabled can be drawn. What is still built out of sight
 * doesn't count, unlike in `scene.isReady`. */
export function drawable(scene:Scene){
 let all=!scene.getWaitingItemsCount()
 for(const mesh of scene.meshes)if(mesh.isEnabled()&&mesh.isVisible&&mesh.subMeshes?.length&&!mesh.isReady(true))all=false
 return all
}
/** Whether all meshes made before a moment can be drawn. Asking also starts
 * their shaders. */
function readyBefore(scene:Scene,mark:number){
 const all=scene.meshes
 scene.meshes=all.filter(mesh=>mesh.uniqueId<mark)
 try{return scene.isReady()}finally{scene.meshes=all}
}
/** Add scenery to a view that is already on screen, out of sight and a few
 * pieces after each frame. Building starts at once, while the ground is still
 * on its way, and pauses for the loading screen to lift. While `veiled`, that
 * screen stays, and building may take as long as it needs. When all of a part
 * can be drawn it is shown, and the picture before it fades away on top. */
export function reveal(scene:Scene,standing:()=>boolean,veiled:()=>boolean,parts:Part[],fail:(e:unknown)=>void){
 const canvas=scene.getEngine().getRenderingCanvas()
 const tell=(what:string,n:number)=>((globalThis as any).__parts??=[]).push([Math.round(performance.now()),parts.length-n,scene.getFrameId(),what])
 /** With `mark`, all of the part is built, from meshes numbered below that. */
 const coming=parts.map(part=>({part,work:undefined as Slices<void>|undefined,mark:0}))
 let still:HTMLCanvasElement|undefined,stopped=false,trying:Slices<void>|undefined,
   rested=performance.now(),waited=rested,warmed=0,stood=false,ready=false
 function unveil(show:()=>void,fades:boolean){
   // A drawing buffer can only be read in the task that drew it.
   if(fades&&canvas!.parentElement&&canvas!.width){
     still?.remove()
     const before=still=document.createElement('canvas')
     before.width=canvas!.width;before.height=canvas!.height
     before.getContext('2d')!.drawImage(canvas!,0,0)
     before.setAttribute('aria-hidden','true')
     Object.assign(before.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'})
     canvas!.after(before)
     scene.onAfterRenderObservable.addOnce(()=>{
       if(stopped)return
       const ease=before.animate([{opacity:1},{opacity:0}],{duration:1000*fade,easing:'ease-in-out',fill:'forwards'})
       ease.onfinish=()=>before.remove()
     })
   }
   show()
 }
 const after=scene.onAfterRenderObservable.add(()=>{
   try{
     const seen=canvas?.dataset.state==='ready',stands=standing()
     // Let the loading screen lift first.
     if(stands&&!seen&&!veiled())return
     // Shaders and textures get their time once the ground is there.
     if(stands&&!stood){stood=true;waited=performance.now()}
     if(!coming.length){scene.onAfterRenderObservable.remove(after);return}
     // The first that isn't built. One without `show` counts as done when it has
     // run, so it must not run ahead of those that still wait.
     const next=coming.find(c=>!c.mark)
     if(next&&(next===coming[0]||next.part.show)&&(next.work||!next.part.when||next.part.when())){
       if(!next.work)tell('begin',coming.length-coming.indexOf(next));next.work??=next.part.work()
       const drawing=performance.now()-rested
       if(advance(next.work,seen?Math.min(most,Math.max(spare,drawing)):stands?most:early)){
         next.mark=scene.getUniqueId();tell('built',coming.length-coming.indexOf(next))
         if(next===coming[0])waited=performance.now()
       }
     }
     rested=performance.now()
     const {part,mark}=coming[0]
     if(part.show){
       if(!stands)return
       // Asking what is ready also starts the shaders of the newest pieces. Those
       // of the ground come first, and those of later parts last.
       // Going through all meshes takes a while, so not with every piece.
       if(!trying&&performance.now()>=warmed){
         ready=readyBefore(scene,mark||Infinity)&&substancesReady(scene)
         if(ready&&coming.length>1)scene.isReady()
         warmed=performance.now()+135
       }
       // One that never comes must not hide the rest for good.
       if(!mark||!ready&&performance.now()-waited<1000*patience)return
       // Nobody sees a long frame behind the loading screen.
       if(seen&&part.trial){
         if(!trying)tell('ready',coming.length);trying??=part.trial()
         if(!trying.next().done)return
       }
       unveil(part.show,seen&&part.fades!==false)
     }else if(!mark)return
     tell('show',coming.length);coming.shift()
     trying=undefined
     ready=false
     warmed=0
     waited=performance.now()
   }catch(e){scene.onAfterRenderObservable.remove(after);fail(e)}
 })
 return ()=>{stopped=true;trying?.return();scene.onAfterRenderObservable.remove(after);still?.remove()}
}
