// Node 24, disposable source tree only. Keep the ordinary game as control.
// node scripts/flight-study/contact-layout.mjs --apply /tmp/trial/apps/web
// Use --verify before building and --restore after building. No build flags.
import {existsSync,lstatSync,readFileSync,realpathSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const depth='renderer/contactDepth.ts',landing='renderer/landing.ts',pipeline='light/pipeline.ts'
const changed=[depth,landing,pipeline]
export const files=[...changed,'land/index.ts','light/ground.ts','light/glsl.ts']
const clears=`      gl.clearBufferfv(gl.COLOR, 0, [c.r, c.g, c.b, 1])
      for (let i = 1; i < 4; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0])`
const seed='        else this.contactDepth.seed(scene, engine, opaque)'

// Require the existing material, shader branch and cache ownership in both
// 7025925d and the branch with the small-patch filter. No shader changes.
export function alternate(input){
  const files={...input}
  const once=(file,from,to=from)=>{
    if(files[file]?.split(from).length!==2)throw Error('Unexpected '+file+' near '+from.slice(0,55))
    files[file]=files[file].replace(from,()=>to)
  }
  once('land/index.ts',`const depth = rays && ledger && data.globe && !data.port && !data.town &&
    !dug?.length && data.theme === 'alpine' && charted && duff ? pipeline.contactDepth : undefined`)
  once('land/index.ts','const prime = depth && !tiled')
  once('land/index.ts',"...(prime ? ['#define PRIME_CONTACT'] : []),")
  once('land/index.ts','depth?.track(patch, contacts)')
  once('light/ground.ts',`if(contactDepthOnly!=0){
    lumenNormal=vec4(0.);lumenBase=vec4(0.);lumenMeta=vec4(0.);
    gl_FragColor=vec4(0.);return;
  }`)
  once('light/glsl.ts',`layout(location=1) out vec4 lumenNormal;
layout(location=2) out vec4 lumenBase;
layout(location=3) out vec4 lumenMeta;`)
  once(depth,'scene.metadata?.portCapture || scene._viewHistoryIsReadOnly) return')
  once(depth,`/** The launch triangle and the actual patch must exercise the same mask,
 * uniforms and render state. Both callers require colour writes on entry. */
export function drawContactDepth(scene: Scene, engine: Engine, part: SubMesh, material: ShaderMaterial) {`,
    `export function contactLayout(engine: Engine) {
  return engine.version === 2 && typeof Reflect.get(Math, 'f16round') === 'function' &&
    /ANGLE Metal Renderer: Apple Paravirtual device/i.test(engine.getGlInfo().renderer)
}

export function drawContactDepth(scene: Scene, engine: Engine, part: SubMesh, material: ShaderMaterial, colors?: () => void) {`)
  once(depth,`    material.setInt('contactDepthOnly', 1)
    engine.setColorWrite(false)`,`    material.setInt('contactDepthOnly', 1)
    if (colors) colors()
    else engine.setColorWrite(false)`)
  once(depth,`    material.setInt('contactDepthOnly', 0)
    engine.setColorWrite(true)`)
  once(depth,'  draws = 0','  draws = 0\n  layoutDraws = 0')
  once(depth,'opaque: Queue | undefined) {','opaque: Queue | undefined, colors?: () => void) {')
  once(depth,`      drawContactDepth(scene, engine, part, material)
      this.draws++`,`      if (colors && (!material.options.defines.includes('#define PRIME_CONTACT') ||
          !material.options.defines.includes('#define CONTACT_GROUND'))) throw Error('Unexpected contact layout')
      drawContactDepth(scene, engine, part, material, colors)
      if (colors) this.layoutDraws++
      this.draws++`)

  once(landing,"import { drawContactDepth } from './contactDepth.ts'","import { contactLayout, drawContactDepth } from './contactDepth.ts'")
  const mask=`    engine.version === 2 && /ANGLE Metal Renderer/i.test(engine.getGlInfo().renderer)`
  once(landing,mask,mask+' && !contactLayout(engine)')
  once(landing,'  let pendingDepth = depth')
  once(landing,'const prime = depth && scene.onBeforeRenderingGroupObservable.add(info => {')
  once(landing,'if (trial.main && !pendingDepth) mesh.metadata.skipRadiance = false')

  once(pipeline,"import { ContactDepth } from '../renderer/contactDepth'","import { ContactDepth, contactLayout } from '../renderer/contactDepth'")
  once(pipeline,'gl.drawBuffers(writes ? all : one)')
  once(pipeline,clears+'\n      gl.clearBufferfv(gl.DEPTH, 0, [1])\n      gl.drawBuffers(one)')
  once(pipeline,'if (!this.wallDepth.seed(scene, engine, opaque)) this.contactDepth.seed(scene, engine, opaque)')
  const anchor='    const open = portOpening(scene, engine)'
  once(pipeline,anchor,anchor+`
    const contactColors = contactLayout(engine) ? () => {
      gl.drawBuffers(all)
      this.wide = true
    } : undefined`)
  // Repeating only the colour clears on an eligible draw keeps every target
  // initialized and leaves the depth clear, port fallback and all other
  // passes in their original order. The second clear is part of the cost.
  once(pipeline,seed,`        else if (contactColors && !this.view && !this.frame.site?.isEnabled() &&
            engine._currentRenderTarget === t.main && engine.currentRenderPassId === scene.activeCamera?.renderPassId) {
          const prior = this.contactDepth.layoutDraws
          try {
            this.contactDepth.seed(scene, engine, opaque, contactColors)
          } finally {
            if (this.wide || prior !== this.contactDepth.layoutDraws) {
              if (!this.wide || engine._currentRenderTarget !== t.main) throw Error('Lost main contact targets')
              gl.drawBuffers(all)
              gl.colorMask(true, true, true, true)
              const round = Reflect.get(Math, 'f16round')
`+clears.replace('c.r, c.g, c.b','round(Math.fround(c.r)), round(Math.fround(c.g)), round(Math.fround(c.b))').split('\n').map(line=>'        '+line).join('\n')+`
              gl.drawBuffers(one)
              this.wide = false
            }
          }
        } else this.contactDepth.seed(scene, engine, opaque)`)
  return files
}

// A partial write remains recoverable. Never overwrite unrelated changes,
// follow source links, mutate a hard-linked reference, or reuse a backup.
export function recipe(action,root){
  if(!root||!['--apply','--verify','--restore'].includes(action))
    throw Error('Use --apply|--verify|--restore DISPOSABLE_APPS_WEB')
  const dir=realpathSync(root),backup=join(dir,'.contact-layout-original.json')
  const path=file=>join(dir,'src/sandbox',file)
  const current=Object.fromEntries(files.map(file=>{
    const p=path(file),s=lstatSync(p)
    if(!s.isFile()||s.nlink!==1||realpathSync(p)!==p)throw Error('Not an independent source file '+p)
    return [file,readFileSync(p,'utf8')]
  }))
  const apply=action==='--apply'
  if(apply&&existsSync(backup))throw Error('Already applied. Verify or restore the existing copy.')
  const original=apply?current:JSON.parse(readFileSync(backup,'utf8'))
  const trial=alternate(original)
  for(const file of files){
    if(current[file]!==trial[file]&&(action==='--verify'||current[file]!==original[file]))
      throw Error('Source changed outside the recipe '+file)
  }
  if(apply)writeFileSync(backup,JSON.stringify(original),{flag:'wx'})
  if(action!=='--verify'){
    for(const file of changed)writeFileSync(path(file),apply?trial[file]:original[file])
    if(!apply)unlinkSync(backup)
  }
  return {action,dir,changed}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  console.log(recipe(...process.argv.slice(2)))
