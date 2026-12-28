// Provenance belongs to the recorded run, not to mutable folder names.
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,relative,sep} from 'node:path'
const files=['suite.mjs','suite-page.mjs','suite-visible.mjs','suite-capacity.mjs','suite-pressure.mjs','suite-reference.mjs','suite-plan.mjs','suite-score.mjs','suite-report.mjs',
  'suite-film.mjs','suite-identity.mjs','suite-qualify.mjs','suite-grid.mjs','route-plan.mjs','route-street.mjs','../flight-paths.mjs',
  'vista-page.mjs','screen-page.mjs','geometry-budget.mjs']

function contentId(root,paths){
  const h=createHash('sha256')
  for(const p of paths.toSorted()){
    const data=readFileSync(join(root,p))
    h.update(JSON.stringify([p,data.byteLength])+'\n')
    h.update(data)
  }
  return h.digest('hex')
}
export function scorerIdentity(){
  return contentId(fileURLToPath(new URL('.',import.meta.url)),files)
}

export function buildIdentity(root){
  const paths=[]
  function walk(d){
    for(const f of readdirSync(d,{withFileTypes:true})){
      const p=join(d,f.name)
      if(f.isDirectory())walk(p)
      else if(f.isFile()&&!f.name.endsWith('.map'))paths.push(relative(root,p).split(sep).join('/'))
    }
  }
  walk(root)
  if(!paths.includes('sandbox.html')||!paths.some(k=>k.endsWith('.js')))throw Error('Expected a built flight fixture')
  return contentId(root,paths)
}
