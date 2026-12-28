import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const entry=new URL('citykit/summits/glacierGates.ts',root)
const hooks=registerHooks({load(url,c,next){
 if(url!==entry.href)return next(url,c)
 const source=readFileSync(entry,'utf8')+'\nexport {girderPlate, register, coldTrap}\n'
 return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(source)}
}})
const {girderPlate,register,coldTrap}=await import(entry)
hooks.deregister()
const {yard}=await library('../urban/admiralty/works.ts')
const {drawing}=await library('../urban/precincts/drawing.ts')
const {marquee}=await library('../urban/precincts/marquees.ts')
const {survey}=await library('../urban/skylines/stock.ts')
const {letters}=await library('../urban/skylines/entry.ts')
const {setLine}=await library('letterpress/measure.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const pt=(v,i)=>v.slice(3*i,3*i+3)
const key=v=>v.map(n=>Math.round(n*1e5+1e-6)).join()
const faults=new Set(), report=(a,...notes)=>{if(!faults.has(a)&&faults.size<15)console.log('FAIL',a,...notes);faults.add(a)}
let cases=0,strokes=0
function matches(g,standard,word,width,h,z,bold,x=0,y=0){
 cases++
 const line=setLine(standard,word,width,h,bold),label=standard+' '+word
 const want=new Set()
 for(const {x:bearing,form:[,xy,,lid]} of line.sorts){
  const vert=i=>key([x+(xy[2*i]+bearing)*line.scale,y+xy[2*i+1]*line.scale+line.baseline,z])
  for(let i=0;i<lid.length;i+=3)want.add(lid.slice(i,i+3).map(vert).sort().join('/'))
 }
 const size=want.size
 assert.ok(size>6)
 for(let i=0;i<g.idx.length;i+=3){
   const ids=g.idx.slice(i,i+3),abc=ids.map(i=>pt(g.pos,i))
   const [a,b,c]=abc
   if(!abc.every(v=>Math.abs(v[2]-z)<1e-6))continue
   if(!want.delete(abc.map(key).sort().join('/')))continue
   const n=cross(sub(b,a),sub(c,a))
   if(n[2]>=0||ids.some(id=>dot(n,pt(g.norm,id))>=0))report(label+' winding',abc)
   if(abc.some(([u,v])=>Math.abs(u-x)>width/2||Math.abs(v-y)>h/2))report(label+' escaped')
   strokes++
 }
 if(want.size)report(label+' missed',want.size,size)
}
for(const lod of [0,1,2])for(const [word,draw,width,h,z] of [
 ['FREIGHT',girderPlate,159.6,30.1,50.07],['FLIGHT',register,139.84,31.4,51.95],['CRYO',coldTrap,98,27.4,56.41]]){
 const w=new Works(),parts=capture(w)
 draw(yard(w,'ice',lod),0,0,0,1)
 matches(w.g,'flight',word,width,h,z,true)
 const p=parts(),doubles=skins(w.g,p),loose=islands(w.g,p)
 const here=o=>o.method+' '+key(o.low)+' '+key(o.high)
 let separated=0
 for(const group of loose){
   if(group.some(o=>Math.abs(o.high[2]-z)<.0001))separated++
 }
 console.log(word,lod,w.g.idx.length/3,'overlaps',doubles.length,'loose',loose.length,'isolated type',separated)
 if(separated)report(word+' attachment',loose.slice(0,2).map(s=>s.slice(0,2).map(here)))
 if(doubles.length)console.log('check',JSON.stringify(doubles[0]).slice(0,132))
}
const names=['WILLOW HALL','NORTHLIGHT','MERIDIAN','CIVIC EXCHANGE','TIDAL BATHS','PORT TERRACE','LYRE OPERA','NIGHT AUCTION','FERN HOUSE','ASSEMBLY','COMPASS MUSEUM','ASTRA']
const params=readFileSync(new URL('urban/precincts/marquees.ts',root),'utf8').split('const signs: Sign[] = [')[1].split('\n]')[0].trim().split('\n')
for(const theme of ['alpine','ice','badlands'])for(const lod of [0,1,2]){
 for(const [id,name] of names.entries()){
  const w=new Works()
  marquee(drawing(w,theme,id,lod),name,0)
  const mode=params[id].split("'")[1], [span,depth,cap,x]=params[id].split(']')[0].split(', ').slice(-4).map(Number)
  const [top,rise]=({civic:[5.648,1.291],hotel:[5.022,1.063],transit:[5.182,1.176],museum:[5.031,1.318]})[mode]??[4.865,1.176]
  const margin=mode==='museum'||mode==='transit'?.57:1.09,width=span-2*(Math.abs(x)+margin),h=Math.min(rise-.294,cap*1.177)
  const size=setLine(theme,name,width,h,mode==='transit').width
  if(margin===1.09&&mode!=='hotel'&&x-size/2-1.447<-span/2)report(theme+' edge seal '+name)
  matches(w.g,theme,name,width,h,depth+.08,mode==='transit',x,top-rise/2)
 }
 for(const [id,name] of ['ORA','AXIS','EON','VENT','VEIL'].entries()){
  for(const h of [1.32,9.7]){
   const w=new Works(),d=survey(w,theme,id,70,60,300,false,lod)
   letters(d,0,0,0,h)
   matches(w.g,theme,name,h*(name.length-.16),h,Math.min(.29,h*.061),true)
  }
 }
}
console.log({cases,strokes,issues:faults.size})
assert.equal(faults.size,0)
