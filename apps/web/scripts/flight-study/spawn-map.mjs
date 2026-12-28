// Only imported by renderer-fixture --maps. The lab inserts probes before
// TS compilation. Keep unchanged lines anchored to the untouched checkout.
// Give new or edited lines their own synthetic name, never a guessed offset.
import {createRequire} from 'node:module'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function lineOrigins(input,output){
  const a=input.split('\n'),b=output.split('\n')
  const matches=Array.from({length:a.length+1},()=>new Uint32Array(b.length+1))
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
    matches[i][j]=a[i]===b[j]?1+matches[i+1][j+1]:Math.max(matches[i+1][j],matches[i][j+1])
  let i=0
  return b.map((line,j)=>{
    while(i<a.length&&line!==a[i]&&matches[i+1][j]>matches[i][j+1])i++
    return a[i]===line?++i:null
  })
}

export function fixtureMap(input,output,file){
  // source-map-js is already pinned in the web lockfile via PostCSS.
  const {SourceMapGenerator}=createRequire(import.meta.url)('source-map-js')
  const map=new SourceMapGenerator()
  map.setSourceContent(file,input)
  map.setSourceContent(file+'.fixture',output)
  const origins=lineOrigins(input,output)
  for(const [i,s] of output.split('\n').entries()){
    const n=origins[i],source=n?file:file+'.fixture'
    for(let column=0;column<s.length;column++){
      if(s[column]===' '||s[column]==='\t')continue
      map.addMapping({generated:{line:i+1,column},source,original:{line:n??i+1,column}})
    }
  }
  return map.toJSON()
}

// Also strip maps generated for workers. No JS asset references these.
export function stripMapSources(root){
  for(const name of readdirSync(root,{recursive:true})){
    if(!/\.(js|css)\.map$/.test(name))continue
    const path=join(root,name),map=JSON.parse(readFileSync(path,'utf8'))
    delete map.sourcesContent
    writeFileSync(path,JSON.stringify(map))
  }
}
