// Attach only to identified call sites in the two real release chunks.
// Instruments the response in a disposable lab page. No build is modified.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {regionBundle} from './regions-source.mjs'

function instrument(source,specs){
  const hooks=[]
  for(const [anchor,labels] of specs){
    const found=[...source.matchAll(anchor)]
    if(found.length!==1)throw Error('Expected one '+labels.join('/')+' anchor, found '+found.length)
    source=source.replace(anchor,fragment=>{
      let i=0
      const changed=fragment.replace(/([\w$]+)(?=\??\.(?:update|begin)\()/g,id=>{
        const label=labels[i++]
        if(!label)return id
        hooks.push(label)
        return 'globalThis.__regions.owner("'+label+'",'+id+')'
      })
      if(i!==labels.length)throw Error('Unexpected '+labels.join('/')+' receiver count '+i)
      return changed
    })
  }
  return {source,hooks}
}

export function chartHooks(source){
  return instrument(source,[
    [/[\w$]+\?\.update\([\w$]+,[\w$]+\),[\w$]+\?\.update\([\w$]+,[\w$]+,[\w$]+,[\w$]+\.wind_m_s\)\}[\w$]+\?\.update\([\w$]+,Math\.max\(0,[\w$]+\.altitude_m-180\),[\w$]+\),[\w$]+\?\.update\([\w$]+,[\w$]+,[\w$]+\.colours/g,
      ['transit','boroughs','port','flights']],
    [/[\w$]+\?\.update\([\w$]+,[\w$]+\),[\w$]+\?\.update\([\w$]+,[\w$]+,[\w$]+,[\w$]+\.wind_m_s\)\}if\(/g,
      ['districts','streetscape']],
    [/[\w$]+\.update\(\{tick:[\w$]+,time:[\w$]+,offset:\[[\w$]+,[\w$]+\],clearance:Math\.max/g,
      ['ocean']],
  ])
}

export function capitalHooks(source){
  return instrument(source,[
    [/[\w$]+\?\.update\([\w$]+,[\w$]+,[\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,!0\),[\w$]+\.update\([\w$]+\)\},dispose\(\)\{[\w$]+\?\.dispose/g,
      ['capital','standing','streetLights']],
    [/[\w$]+\.update\([\w$]+\),[\w$]+\?\.update\([\w$]+\);let [\w$]+=[\w$]+\.getScene\(\),[\w$]+=[\w$]+&&![\w$]+\.isDisposed\(\)&&[\w$]+\.isEnabled\(\)&&![\w$]+\.activeCameras\?\.length&&![\w$]+\.activeCamera\?\.cameraRigMode;[\w$]+\.begin\([\w$]+,[\w$]+\)&&\([\w$]+\.begin\([\w$]+\),/g,
      ['column','sky','street',null]],
    [/\.publish\(\),[\w$]+\.end\(\)\),[\w$]+\.update\([\w$]+,[\w$]+,[\w$]+\),[\w$]+\.stream\(\),[\w$]+\.light\([\w$]+\),[\w$]+\?\.update\([\w$]+,[\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,[\w$]+,[\w$]+\.update\([\w$]+,[\w$]+\)\),[\w$]+\.update\([\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,[\w$]+,[\w$]+\),[\w$]+\.update\([\w$]+,[\w$]+,[\w$]+\)\},dispose/g,
      ['heat','arrivals','freight','traffic','express','aerial','walkers','media','signs']],
  ])
}

export function urbanBundles(root){
  const scene=regionBundle(root),a=chartHooks(scene.source)
  const dir=join(root,'assets')
  const city=readdirSync(dir).filter(file=>/^city-[\w-]+\.js$/.test(file))
    .map(file=>({file,text:readFileSync(join(dir,file),'utf8')}))
    .filter(x=>x.text.includes('Urban • assembly'))
  if(city.length!==1)throw Error('Expected one city chunk, found '+city.length)
  return [{file:scene.file,...a},{file:city[0].file,...capitalHooks(city[0].text)}]
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const {file,hooks} of urbanBundles(process.argv[2]))console.log(file,hooks)
}
