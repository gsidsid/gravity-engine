// Node 24. --import this file before renderer-fixture.mjs. Everything here
// lives only in the diagnostic build. The reporting camera is unchanged.
import {registerHooks} from 'node:module'

export function replaceOnce(source,key,value){
  if(source.split(key).length!==2)throw Error('Ambiguous or missing grove hook '+key)
  return source.replace(key,()=>value)
}
const hooks={
  'land/stands.ts':[
    ['const here = { x: 0, y: 0, z: 0 }','let studyField\n  const here = { x: 0, y: 0, z: 0 }'],
    ['place(surface?: ReturnType<typeof refine>) {','place(surface?: ReturnType<typeof refine>) {\n      studyField=surface'],
    ['approaches(x, y, z)\n      ground(x, y, z)',`globalThis.__groveStudy?.eye(root,patches,[x,y,z],lens.getDirection(ahead),lens.fov,down,studyField,studyFall)
      approaches(x, y, z)
      ground(x, y, z)`],
    ['turf?.update(x, y, z, outputLens().pixel)',`globalThis.__groveStudy?.draw(root,wild?.studyLists())
      turf?.update(x, y, z, outputLens().pixel)`],
  ],
  'genesis/woods.ts':[
    ['const result = {','const result = {\n    studyLists:()=>({grown,branches,hidden}),'],
  ],
  'genesis/gardenQueue.ts':[
    ['const job = waiting.values().next().value!',`const experiment=globalThis.__groveStudy
      const job = experiment ? experiment.choose(waiting) : waiting.values().next().value!
      if (!job) break`],
    ['waiting.add(job)','globalThis.__groveStudy?.ask(job,pump)\n      waiting.add(job)'],
    ['cancelled++','globalThis.__groveStudy?.cancel(job)\n        cancelled++'],
    ['job.done(result)','globalThis.__groveStudy?.receive(job,result)\n      job.done(result)'],
    ['waiting.clear()', 'globalThis.__groveStudy?.dispose(pump)\n      waiting.clear()'],
  ],
}
export function grovePlugin(maps){
  const pending=new Set(Object.keys(hooks))
  return {name:'grove-admission',enforce:'pre',
    transform(source,file){
      const name=file.replaceAll('\\','/').split('/src/sandbox/')[1]
      if(!Object.hasOwn(hooks,name))return
      let code=source
      for(const [key,value] of hooks[name])code=replaceOnce(code,key,value)
      if(name==='land/stands.ts')code='import {fall as studyFall} from "./curve.ts"\n'+code
      pending.delete(name)
      return maps?{code,map:maps.fixtureMap(source,code,file)}:code
    },
    buildEnd(error){if(!error&&pending.size)throw Error('Missing grove modules '+[...pending])},
  }
}
const fixture=new URL('../renderer-fixture.mjs',import.meta.url).href
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==fixture)return result
  const source=replaceOnce(Buffer.from(result.source).toString('utf8'),'plugins:[fixture]','plugins:[fixture,grovePlugin(maps)]')
  return {...result,source:'import {grovePlugin} from "./flight-study/grove-admission-build.mjs"\n'+source}
}})
