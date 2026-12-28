// Node 24. Inspect replaced sign bodies and cast triangles in the nine affected hosts.
// THEMES=alpine node tools/capital/dispatch/printcase.mjs
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { Works,library,root } from '../terrace/load.mjs'
import { skins } from '../terrace/skins.mjs'
import { tri,contact } from '../infrastructure/contact.mjs'

// Hook only the four issuing modules. This is a hosted fixture around the
// exported castText, preserving its measured line and actual shell writes.
const files=new Set(['shops/signs','shops/bench','foundry/public/fabric','foundry/roof/hardware']
  .map(p=>new URL('citykit/'+p+'.ts',root).href))
let installed=0
const labels=[],carriers=[]
globalThis.pressCarrier=(issue,args)=>{
  const [{g},at,h,climate]=args
  const first=g.idx.length,start=g.pos.length/3
  const value=issue(...args)
  if(g.idx.length!==first)carriers.push({at,h,climate,first,start,last:g.idx.length,end:g.pos.length/3})
  return value
}
globalThis.printcase=(issue,args)=>{
  const [g,standard,text,width,height,ink,normal,at,depth]=args
  const first=g.idx.length,offset=g.pos.length/3
  const result=issue(...args)
  labels.push({first,end:g.idx.length,offset,standard,text,width,height,ink,normal,at,depth})
  return result
}
const probe=registerHooks({
  load(url,context,next){
    const file=next(url,context)
    if(!files.has(url))return file
    const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
    let out=src.replace(/import\s*\{\s*castText\s*\}/,'import { castText as issue }')
    if(out===src)throw Error('Untraced '+url)
    if(url.endsWith('/shops/signs.ts')){
      if(!out.includes('function signCarrier('))throw Error('carrier hook failed')
      out=out.replace('function signCarrier(','function pressBody(')+
        '\nfunction signCarrier(...args){return globalThis.pressCarrier(pressBody,args)}\n'
    }
    installed++
    return {...file,source:out+'\nfunction castText(...args){return globalThis.printcase(issue,args)}\n'}
  }
})
const {shops}=await library('shops.ts')
const {roof}=await library('foundry/roof.ts')
const {spaces}=await library('foundry/spaces.ts')
const {standardOf,setLine}=await library('letterpress/measure.ts')
const {workshop}=await library('shops/joinery.ts')
const {numerals}=await library('shops/bench.ts')
const {stencil}=await library('foundry/roof/hardware.ts')
const {plant}=await library('foundry/roof/stock.ts')
const {metal}=await library('../port/metalwork.ts')
probe.deregister()
assert.equal(installed,4)
const list=[...shops,...roof,...spaces]
assert.equal(list.length,9)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0)
const touches=(a,b)=>a.low.every((v,i)=>v<=b.high[i]+.00012&&b.low[i]<=a.high[i]+.00012)
const bounds=f=>({low:[0,1,2].map(k=>Math.min(...f.map(v=>v.low[k]))),high:[0,1,2].map(k=>Math.max(...f.map(v=>v.high[k])))})
let jobs=0,flags=0,chars=0,runs=0,frames=0,triangles=0,sightlines=0
function inspect(asset,theme,fine){
  const w=new Works(),g=w.g
  labels.length=carriers.length=0
  asset.draw(w,theme,fine)
  const issues=[],used=[],plates=[],ids=[]
  if(standardOf(w)!=='flight')issues.push('changed parent standard')
  const vertex=i=>g.pos.slice(i*3,i*3+3)
  const triangle=k=>tri(vertex(g.idx[k]),vertex(g.idx[k+1]),vertex(g.idx[k+2]))
  const size=[asset.width*.5,asset.height,asset.depth*.5]
  for(const l of labels){
    const {first,end,offset,standard,text,width,height,ink,depth,at}=l
    if(standard!==theme||!(end>first))issues.push('wrong master or no ink '+text)
    // Identify the exact lid and return topology by its measured glyph
    // runs. Neither cap colour nor a guessed per-letter advance is needed.
    const count=({form:[,xy,,lid]})=>lid.length+(depth?xy.length*3:0)
    const die=[false,true].map(weight=>setLine(theme,text,width,height,weight))
      .find(row=>row.sorts.reduce((n,a)=>n+count(a),0)===end-first)
    if(!die){issues.push('type topology '+text);continue}
    const o=at(0,0,0),u=sub(at(1,0,0),o),v=sub(at(0,1,0),o)
    let start=first
    for(const form of die.sorts){
      const finish=start+count(form),faces=[]
      for(let k=start;k<finish;k+=3){
        const t=triangle(k)
        if(!(dot(t.n,g.norm.slice(g.idx[k]*3,g.idx[k]*3+3))<0))issues.push('winding '+text)
        faces.push(t)
      }
      used.push({text,faces,...bounds(faces),fixed:false})
      start=finish
    }
    ids.push(text)
    const last=g.idx[end-1]
    let max=last
    for(let k=first;k<end;k++){
      const i=g.idx[k]
      max=Math.max(max,i)
      const p=vertex(i),point=sub(p,o)
      if(p.some((x,j)=>!Number.isFinite(x)||x>size[j]+1.e-5||x<(j===1?0:-size[j])-1.e-5)||
        Math.abs(dot(point,u))>width*.5+1.e-5||Math.abs(dot(point,v))>height*.5+1.e-5)
        issues.push('ticket frame '+text)
    }
    plates.push({method:text,start:offset,end:max+1,low:o,high:o})
    if(ink[2]===70&&!isFinite(depth))issues.push('lamp ink')
  }
  if(shops.includes(asset)){
    const expected=asset.id.endsWith('wheel-works')?1:
      asset.id.endsWith('nursery')?(theme==='alpine'?4:1):theme==='alpine'?0:4
    if(carriers.length!==expected)issues.push('expected '+expected+' frames, got '+carriers.length)
  } else if(carriers.length)issues.push('unexpected frame')
  for(const frame of carriers){
    if(frame.climate!==theme)issues.push('wrong hardware')
    const die=labels.find(l=>l.first===frame.last)
    if(!die||die.height!==frame.h)issues.push('no corresponding insert')
    else inspectFrame(g,frame,die,size,triangle,issues)
    frames++
    triangles+=(frame.last-frame.first)/3
  }
  if(plates.length){
    const indices=[]
    for(const {first,end} of labels)for(let k=first;k<end;k++)indices.push(g.idx[k])
    const pairs=skins({pos:g.pos,idx:indices},plates)
    if(pairs.length)issues.push('coincident '+pairs.length,...pairs.slice(0,5))
    const limits=bounds(used)
    let j=0,left=used.length
    for(let k=0;k<g.idx.length&&left;k+=3){
      while(j<labels.length&&k>=labels[j].end)j++
      if(labels[j]&&k>=labels[j].first){k=labels[j].end-3;continue}
      const a=g.idx[k]*3,b=g.idx[k+1]*3,c=g.idx[k+2]*3
      let reject=false
      for(let d=0;d<3;d++)if(Math.min(g.pos[a+d],g.pos[b+d],g.pos[c+d])>limits.high[d]+.00012||
        Math.max(g.pos[a+d],g.pos[b+d],g.pos[c+d])<limits.low[d]-.00012){reject=true;break}
      if(reject)continue
      const f=triangle(k)
      for(const ink of used)if(!ink.fixed&&touches(ink,f)&&ink.faces.some(t=>touches(t,f)&&contact(t,f))){
        ink.fixed=true
        left--
      }
    }
    for(const a of used)if(!a.fixed)issues.push('unseated '+a.text+' '+a.low.map(x=>x.toFixed(4)))
  }
  if(fine&&!labels.length)issues.push('no plate')
  console.log(asset.id,theme,+fine,used.length+' characters',Array.from(new Set(ids)).slice(0,12).join(' '))
  jobs++;runs+=labels.length;chars+=used.length
  if(issues.length){console.log([...new Set(issues)].slice(0,19));flags++}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const led=metal.optic(0xb8cebf),a=new Works(),b=new Works()
  labels.length=0
  numerals(workshop(a,theme,true),'8',[0,1,0],.051,led)
  stencil(plant(b,theme,true),[0,1,0],'8',.051,led)
  assert.equal(labels.length,0,'seven-segment instrument routed through lettering')
  assert.equal(a.g.idx.length,7*12*3)
  assert.equal(b.g.idx.length,7*4*3)
  for(const asset of list)for(const fine of [false,true])inspect(asset,theme,fine)
}
console.log({jobs,flags,runs,chars,frames,triangles,sightlines})
if(flags)process.exitCode=1

// Focus the expensive phase on the insert, never the rest of the block.
// Each triangle must connect through real metal to the backing, including
// lenses, the walls of punch holes and the reverse of a hanging sign.
function inspectFrame(g,frame,die,size,triangle,issues){
  const {at:[x,y,z],first,last,start,end}=frame
  const stock=[],pins=[],indices=[]
  const bad=message=>issues.push(die.text+' '+message)
  const key=p=>p.map(v=>Math.round(1e6*v)).join(',')
  function root(t){
    while(t.parent!==t){t.parent=t.parent.parent;t=t.parent}
    return t
  }
  const shared=new Map()
  for(let k=first;k<last;k+=3){
    const t=triangle(k),n=g.idx[k]*3
    if(!(dot(t.n,g.norm.slice(n,n+3))<0))bad('winding at '+key(t.a))
    if(t.low.some((a,j)=>!Number.isFinite(a)||a<(j===1?0:-size[j])-1e-5||t.high[j]>size[j]+1e-5))
      bad('carrier envelope')
    if(t.high[2]>z&&t.high[0]>x-die.width*.5&&t.low[0]<x+die.width*.5&&
      t.high[1]>y-die.height*.5&&t.low[1]<y+die.height*.5)
      bad('obscures insert at '+key(t.a))
    t.parent=t
    for(const p of [t.a,t.b,t.c]){
      const id=key(p)
      if(shared.has(id))root(shared.get(id)).parent=root(t)
      else shared.set(id,t)
    }
    stock.push(t)
  }
  const screen=die.at(0,0,0)
  for(const eye of [[x,1.65,z+4],[x+.95,1.65,z+2.2],[x-.95,1.65,z+2.2]]){
    const hit=inSightline(stock,eye,screen,die.width,die.height)
    sightlines++
    if(hit)bad('readability from '+key(eye)+' blocked by '+key(hit.a))
  }
  const limits=bounds(stock)
  const rear=z-.068
  for(let k=0;k<g.idx.length;k+=3){
    const a=g.idx[k]*3,b=g.idx[k+1]*3,c=g.idx[k+2]*3
    let reject=false
    for(let d=0;d<3;d++)if(Math.min(g.pos[a+d],g.pos[b+d],g.pos[c+d])>limits.high[d]+.00012||
      Math.max(g.pos[a+d],g.pos[b+d],g.pos[c+d])<limits.low[d]-.00012){reject=true;break}
    if(reject)continue
    indices.push(g.idx[k],g.idx[k+1],g.idx[k+2])
    if(k>=first&&k<last)continue
    const bearing=(level)=>Math.abs(g.pos[a+2]-level)<.00001&&Math.abs(g.pos[b+2]-level)<.00001&&
      Math.abs(g.pos[c+2]-level)<.00001
    if(bearing(z)||(frame.h===.368&&bearing(rear)))pins.push(triangle(k))
  }
  const parts=[{method:'before',end:start,...limits},{method:'rail',end,...limits},
    {method:'after',end:g.pos.length/3,...limits}]
  const overlaps=skins({pos:g.pos,idx:indices},parts).filter(reason=>reason.includes('rail('))
  if(overlaps.length)bad('overlap '+overlaps.slice(0,5).join('; '))
  stock.sort((a,b)=>a.low[0]-b.low[0])
  for(let i=0;i<stock.length;i++){
    const a=stock[i]
    for(let j=i+1;j<stock.length;j++){
      const b=stock[j]
      if(b.low[0]>a.high[0]+.00012)break
      if(root(a)!==root(b)&&contact(a,b))root(b).parent=root(a)
    }
  }
  const loose=new Set(stock.map(root))
  for(const t of stock)if(loose.has(root(t))&&pins.some(q=>contact(q,t)))loose.delete(root(t))
  for(const t of loose)bad('unattached component near '+key(t.a))
  console.log('  carrier',die.text,key([x,y,z]),stock.length+' triangles',pins.length+' bearing facets')
}

// Clip every carrier triangle to the pyramid from the actual cast surface
// to a public approach, even between letters. Do not sample isolated rays.
function inSightline(stock,eye,screen,w,h){
  const planes=[v=>v[2]-screen[2]-.00001]
  for(const axis of [0,1])for(const sign of [-1,1])planes.push(v=>{
    const t=(v[2]-screen[2])/(eye[2]-screen[2])
    return (axis?h:w)*.5*(1-t)+sign*(v[axis]-screen[axis]-(eye[axis]-screen[axis])*t)
  })
  for(const face of stock){
    if(face.high[2]<=screen[2])continue
    let poly=[face.a,face.b,face.c]
    for(const f of planes){
      const cut=[]
      let a=poly.at(-1),da=f(a)
      for(const b of poly){
        const db=f(b)
        if((da<0)!==(db<0))cut.push(a.map((x,i)=>x+(b[i]-x)*da/(da-db)))
        if(db>=0)cut.push(b)
        a=b;da=db
      }
      poly=cut
      if(!poly.length)break
    }
    if(poly.length>=3)return face
  }
}
