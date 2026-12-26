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

/** One part of the scenery. Parts are built and shown one after another. */
export type Part={
 /** Whether what this part stands on is here. */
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
/** Add scenery to a view that is already on screen, out of sight and a few
 * pieces after each frame. Building starts at once, while the ground is still
 * on its way, and pauses for the loading screen to lift. While `veiled`, that
 * screen stays, and building may take as long as it needs. When all of a part
 * can be drawn it is shown, and the picture before it fades away on top. */
export function reveal(scene:Scene,standing:()=>boolean,veiled:()=>boolean,parts:Part[],fail:(e:unknown)=>void){
 const canvas=scene.getEngine().getRenderingCanvas(),coming=[...parts]
 let still:HTMLCanvasElement|undefined,stopped=false,built=false,
   work:Slices<void>|undefined,trying:Slices<void>|undefined,rested=performance.now(),warmed=0,stood=false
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
 const log=((window as unknown as {__parts?:unknown[][]}).__parts??=[]),born=Math.round(performance.now())
 let looked=0,frames=0
 const note=(...what:unknown[])=>log.push([born,parts.length-coming.length,Math.round(performance.now()),...what])
 const after=scene.onAfterRenderObservable.add(()=>{
   frames++
   try{
     const seen=canvas?.dataset.state==='ready',stands=standing()
     // Let the loading screen lift first.
     if(stands&&!seen&&!veiled())return
     // Shaders and textures get their time once the ground is there.
     if(stands&&!stood){stood=true;rested=performance.now()}
     const part=coming[0]
     if(!part){note('end',frames);scene.onAfterRenderObservable.remove(after);return}
     if(!work){
       if(part.when&&!part.when())return
       work=part.work()
       note('work',frames)
     }
     // Asking what is ready also starts the shaders of the newest pieces. Those
     // of the ground come first.
     // Going through all meshes takes a while, so not with every piece.
     const now=performance.now(),look=built||now>=warmed
     if(look)warmed=now+135
     const ready=!part.show||look&&stands&&scene.isReady()&&substancesReady(scene)
     if(!built){
       const drawing=performance.now()-rested
       built=advance(work,seen?Math.min(most,Math.max(spare,drawing)):stands?most:early)
       rested=performance.now()
       if(built)note('built',frames)
       if(!built||part.show)return
     }
     if(part.show){
       // One that never comes must not hide the rest for good.
       if(!ready&&performance.now()-looked>1500){
         looked=performance.now()
         note('waits',frames,stands,scene.isReady(),substancesReady(scene),scene.getWaitingItemsCount(),scene.meshes.filter(m=>m.isEnabled()&&m.subMeshes?.length&&!m.isReady(true)).slice(0,6).map(m=>m.name+' / '+m.material?.name),scene.meshes.length)
       }
       if(!stands||!ready&&performance.now()-rested<1000*patience)return
       // Nobody sees a long frame behind the loading screen.
       if(seen&&part.trial){
         trying??=part.trial()
         if(!trying.next().done)return
       }
       note('show',frames,ready)
       unveil(part.show,seen&&part.fades!==false)
     }
     coming.shift()
     work=trying=undefined
     built=false
     rested=performance.now()
   }catch(e){scene.onAfterRenderObservable.remove(after);fail(e)}
 })
 return ()=>{stopped=true;trying?.return();scene.onAfterRenderObservable.remove(after);still?.remove()}
}
