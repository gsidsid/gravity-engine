// Hosted Node 24. Trace lettering on the actual deferred production parts.
// Only these model builders run. No scene, passenger models or GPU needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
const from = name => library('../'+name+'.ts')
const read = name => readFileSync(new URL(name+'.ts',root),'utf8')
const sign='frontage/sign', van='metropolis/intercity/transfer'
const hooks=registerHooks({load(url,ctx,next){
  const target = [sign,van].find(name=>url===new URL(name+'.ts',root).href)
  if(!target)return next(url,ctx)
  let src=read(target)
  if(target===sign){
    src=src.replace('export function letters(', 'function drawLetters(')
       +'\nexport function letters(...args){return globalThis.docket(drawLetters,args)}\n'
  }else src+='\nexport {cabin as fixtureCab}\n'
  return {format:'module',source:stripTypeScriptTypes(src),shortCircuit:true}
}})
const {specify,standardOf}=await from('citykit/letterpress/measure')
const {outlines}=await from(sign)
const {cross,sub,dot,unit}=await from('vessel/geometry')
const {finish}=await from('frontage/stock')
const {area}=await from('frontage/inlay')
const {Yard}=await from('port/fabrication')
const {serial}=await from('headhouses/urban/deck')
const {mounts}=await from('metropolis/concourse/section')
const {ticketing}=await from('metropolis/concourse/booth')
const {station}=await from('metropolis/concourse/platform')
const {terminals}=await from('metropolis/intercity/stops')
const {viaduct}=await from('metropolis/intercity/piers')
const {fixtureCab}=await from(van)
const {scope}=await from('headhouses/overlook/scope')
const {atlas}=await from('headhouses/overlook/garden')
const {canopy}=await from('headhouses/overlook/shelter')
hooks.deregister()
assert.match(read('metropolis/index'),/platforms\(root,\s*region,\s*facilities,\s*data\.theme\)/)
assert.match(read('metropolis/intercity/platforms'),/specify\(new Terminals\(new Works\(\)\),\s*portTheme\(theme\)\)/)
assert.match(read('metropolis/intercity/index'),/specify\(new Yard\(work\),\s*portTheme\(region\)\)/)
const vector=(arr,i)=>arr.slice(3*i,3*i+3)
const near=(a,b,eps,tag)=>assert.ok(Math.abs(a-b)<=eps,tag+' '+a+' vs '+b)
let triangles=0, worst=0
for(const id of [0,1,4,9,12,23,45,67,78,89,90,123,9999]){
  // A deck serial uses the flight master even in a Frost civic drawing.
  const w=specify(new Works(),'ice')
  serial(w,id)
  const label=String(id).padStart(2,'0')
  const {width,paths}=outlines(label,'flight')
  const h=Math.min(5.2,13.6/width)
  const expected=paths.reduce((a,p)=>a+Math.abs(area(p))*h*h,0)
  const {idx,pos,norm}=w.g
  const [start,end]=w.uniforms.find(row=>row[2]===finish.paint)
  let total=0,ink=0
  for(let i=0;i<idx.length;i+=3){
    const tri=idx.slice(i,i+3)
    const surface=area(tri.map(v=>{
      const [x,y,z]=vector(pos,v)
      assert.ok(y===0&&Math.abs(x)<=8.000001&&Math.abs(z)<=3.780001&&Math.abs(x)+Math.abs(z)<=10.830001,label+' envelope')
      return [x,z]
    }))
    assert.ok(surface>=-1e-9,label+' downward face')
    if(surface>1e-9)assert.ok(norm[tri[0]*3+1]>.999,label+' winding')
    total+=surface
    if(tri[0]>=start&&tri[0]<end)ink+=surface
  }
  const deck=16*7.56-2*.95*.95
  near(total,deck,.003,label+' partition')
  near(ink,expected,.003,label+' ink or counters')
  worst=Math.max(worst,Math.abs(total-deck))
  triangles+=idx.length/3
}
console.log('13 aviation stamps, triangles',triangles,'largest area error m²',worst)
let theme,counts
globalThis.docket=(draw,args)=>{
  const [w,key,at,right,down,h,,lit,style]=args
  const tag=theme+' '+key+' '+h
  assert.equal(style,theme,tag+' authority')
  const {width,paths}=outlines(key,theme)
  const normal=unit(cross(down,right))
  const g=w.g,first=g.pos.length/3
  const advance=draw(...args)
  const stop=g.pos.length/3
  near(advance,width*h,1e-8,tag+' advance')
  assert.ok(paths.length>0,tag+' empty')
  assert.equal(stop-first,3*paths.length,tag+' dropped triangles')
  const [from,to,material]=w.uniforms.at(-1)
  assert.deepEqual([from,to,material],[first,stop,lit?finish.guide:finish.paint],tag+' finish')
  const allowance = key.startsWith('CL-')?.211:key==='RAIL CAB'?1.384:key==='CLIFF'?(h<.2?.854:2.342):
    key==='AC'?.712:key==='TR2'?.48:h===.144?.378:h===.369?.811:h===.436?1.06:3.4
  let v=first
  for(const path of paths)for(const [x,y] of path){
    const p=sub(vector(g.pos,v),at)
    near(dot(p,right),x*h,1e-7,tag+' baseline')
    near(dot(p,down),y*h,1e-7,tag+' height')
    near(dot(p,normal),0,1e-7,tag+' face')
    assert.ok(Math.abs(x*h)<=allowance*.5+1e-6,tag+' overrun')
    assert.ok(dot(normal,vector(g.norm,v))>.999,tag+' mirrored')
    v++
  }
  if(key==='RAIL CAB'||key==='CLIFF'&&h>.2)assert.ok((at[2]-(key==='CLIFF'?9:0))*normal[2]>0,tag+' inward')
  counts.set(key,(counts.get(key)||0)+1)
  return advance
}
for(theme of ['alpine','ice','badlands']){
  counts=new Map()
  const yard=specify(new Yard(new Works()),theme)
  const section=mounts(yard,{design:'arcade',seed:3,x:0,z:0,turn:0,base:0},'near')
  ticketing(section)
  station(section)
  viaduct(yard,[[{at:{c:1,s:0,x:0,y:30,z:0},feet:[{x:0,z:0,bottom:0,level:2,offset:0}]}]])
  terminals(yard,[{length:99,at:s=>({x:s,y:1,z:0,c:1,s:0})}],.72)
  let built=0
  for(const {name,g,detail} of yard.parts()){
    if(!/(ticket office|café|lift|anchor seats|oil buffers)$/.test(name))continue
    const closer=new Works()
    detail.create(closer)
    assert.equal(standardOf(closer),theme,name+' near master')
    if(name.startsWith('Concourse'))assert.equal(standardOf(g),theme,name+' master')
    built++
  }
  assert.equal(built,5)
  fixtureCab(new Works(),theme,true)
  scope(new Works(),theme,true)
  atlas(new Works(),theme,true)
  for(const detail of [false,true])canopy(new Works(),theme,detail)
  const id=theme==='alpine'?'01':theme==='ice'?'02':'03'
  for(const key of ['CL-'+id,'CLIFF','AC','TR2','01','02','LIFT','RAIL','BAR','A1','B2','C3','RAIL CAB'])
    assert.ok(counts.has(key),theme+' missing '+key)
  assert.equal(counts.get('RAIL CAB'),2)
  assert.equal(counts.get('RAIL'),2)
  assert.equal(counts.get('BAR'),2)
  assert.equal(counts.get('LIFT'),3)
  console.log(theme,Object.fromEntries(counts))
}
delete globalThis.docket
console.log('docket OK')
