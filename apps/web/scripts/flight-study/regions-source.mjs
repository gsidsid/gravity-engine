// Read an existing renderer fixture. Only the in-memory response in this
// diagnostic tab is changed. Never write to the production or built trees.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

export function expose(source){
  function hook(label,re,fn){
    const found=[...source.matchAll(re)]
    if(found.length!==1)throw Error('Expected one '+label+' in scene fixture, found '+found.length)
    source=source.replace(re,fn)
  }
  hook('land',/\bauditPlants:\s*([\w$]+)\?\.plants\b/g,
    (s,id)=>s+',auditRegionLand:'+id)
  hook('growth',/\bget plants\(\)\s*\{\s*return\s+([\w$]+)\?\.patches\b/g,
    (s,id)=>'get auditRegionPlants(){return '+id+'},'+s)
  // The cut fallback is synchronous. Capture its owner right before the
  // original call, in the same lexical scope as its minified reference.
  const woods=/([\w$]+)\?\.update\([\w$]+,[\w$]+,[\w$]+,[\w$]+\.getDirection\([\w$]+\),[\w$]+,[\w$]+,[\w$]+\)/g
  const clumps=/([\w$]+)\.advance\([\w$]+,[\w$]+,Math\.min\(6,1\+\1\.waiting\/60\)\)/g
  const extra={}
  for(const [label,re] of Object.entries({woods,clumps})){
    extra[label]=[...source.matchAll(re)].length===1
    if(extra[label])hook(label,re,(s,id)=>'globalThis.__regions.owner("'+label+'",'+id+')'+s.slice(id.length))
  }
  return {source,extra}
}

export function regionBundle(root){
  const dir=join(root,'assets')
  const scenes=readdirSync(dir).filter(f=>/^scene-[\w-]+\.js$/.test(f))
    .map(file=>({file,text:readFileSync(join(dir,file),'utf8')}))
    .filter(x=>x.text.includes('auditPlants:'))
  if(scenes.length!==1)throw Error('Expected one built scene fixture, found '+scenes.length)
  const [{file,text}]=scenes
  return {file,...expose(text)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {file,extra}=regionBundle(process.argv[2])
  console.log('Ready',file,extra)
}
