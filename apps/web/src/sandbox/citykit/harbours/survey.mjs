// Regenerate with Node 24. No scene or worker is required for this step.
// The same six-tuple is the contact, shadow and worker planning envelope.
import {registerHooks} from 'node:module'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
registerHooks({resolve(spec,ctx,next){
  if(spec.endsWith('.json'))return {...next(spec,ctx),importAttributes:{type:'json'}}
  if(spec.startsWith('.')&&ctx.parentURL?.startsWith('file:')){
    for(const suffix of ['.ts','/index.ts','.js']){
      const path=new URL(spec+suffix,ctx.parentURL)
      if(existsSync(path))return {url:path.href,shortCircuit:true}
    }
  }
  if(spec.startsWith('@babylonjs/')&&!spec.endsWith('.js'))return next(spec+'.js',ctx)
  return next(spec,ctx)
}})
const {harbours}=await import('./index.ts')
const path=new URL('../../urban/admiralty/anchorages.json',import.meta.url)
const atlas={}
for(const name of ['alpine','badlands','ice']){
  const ids=new Set()
  const boxes=atlas[name]=[]
  for(const entry of harbours(name)){
    assert(!ids.has(entry.name),entry.name)
    ids.add(entry.name)
    for(const row of entry.solid){
      assert(row.length===6&&row.every(Number.isFinite),entry.name)
      const [x,z,u,v,a,b]=row
      assert(u>0&&v>0&&b>a&&b<=930,entry.name)
      assert(Math.abs(x)+u<=4600&&Math.abs(z)+v<=4600,entry.name)
      for(const which of [-196,196])assert(Math.abs(x-which)>=112+u||Math.abs(z-356)>=112+v,entry.name)
      boxes.push(row)
    }
  }
  console.log(name,ids.size,'subassemblies',boxes.length,'solid volumes')
}
const content='{\n'+Object.entries(atlas).map(([k,a])=>'  "'+k+'": [\n'+a.map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n  ]').join(',\n')+'\n}\n'
if(process.argv.includes('--write'))writeFileSync(path,content)
else assert.equal(readFileSync(path,'utf8'),content,'Stale anchorage dimensions. Re-run with --write.')
