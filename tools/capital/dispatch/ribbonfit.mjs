
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const file=new URL('citykit/letterpress/cast.ts',new URL('../../../apps/web/src/sandbox/',import.meta.url))
const tapped=[]
const hook=registerHooks({load(url,c,n){
 if(url!==file.href)return n(url,c)
 let src=readFileSync(file,'utf8').replace('const top = z +','globalThis.taps.push([standard,words,width,height]);const top = z +')
 return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(src)}
}})
globalThis.taps=tapped
const {Works,library}=await import('../terrace/load.mjs')
const {dot,sub,cross}=await library('../vessel/geometry.ts')
const {Inlay,octagon,area}=await library('../frontage/inlay.ts')
const {finish}=await library('../frontage/stock.ts')
const {outlines,write,letters}=await library('../frontage/sign.ts')
const {standardOf,setLine}=await library('letterpress/measure.ts')
const {survey}=await library('../frontage/index.ts')
const {markings}=await library('../frontage/landing.ts')
const {footprint,socket,table}=await library('../frontage/transfer.ts')
const {survey:basin}=await library('../urban/lock/survey.ts')
const {floor}=await library('../urban/lock/floor.ts')
const {gate}=await library('../urban/motorways/gates.ts')
const {section}=await library('../urban/viaducts/sections.ts')
const {landing}=await library('../urban/viaducts/lifts.ts')
const {platformFit}=await library('../urban/viaducts/railshop.ts')
let err=0
const check=(v,msg,...args)=>{if(!v&&err++<16)console.log('FAIL',msg,...args)}
let cuts=0,counters=0,art=0,triangles=0,signs=0,worst=0,maxCells=0
const q=(arr,i)=>arr.slice(i*3,3*i+3)
function partition(deck,removed=0){
 const target=area(deck.perimeter)-removed
 const sum=deck.cells.reduce((s,c)=>s+area(c.points),0)
 worst=Math.max(worst,Math.abs(target-sum))
 check(Math.abs(sum-target)<.0015,'partition error',sum,target)
 maxCells=Math.max(maxCells,deck.cells.length)
 const w=new Works()
 deck.render(w)
 const {idx,pos,norm}=w.g
 for(let i=0;i<idx.length;i+=3){
  const ids=idx.slice(i,i+3),t=ids.map(a=>q(pos,a))
  const n=cross(sub(t[1],t[0]),sub(t[2],t[0]))
  check(n[1]<1e-8&&Number.isFinite(n[1]),'deck winding',n)
  if(n[1]<-1e-7)check(ids.every(k=>q(norm,k)[1]>.999),'deck normal',n)
 }
 cuts++
}
function carrier(g){
 signs++
 const {idx,pos,norm,tint}=g.g
 check(idx.length&&[pos,norm,tint].every(a=>a.every(Number.isFinite)),'disconnected material stream')
 triangles+=idx.length/3
}
for(const standard of ['alpine','ice','badlands','flight']){
 for(const text of ['A','B','C','R1','R2','R3','A1','B2','AC','LIFT','CL-01','RAIL CAB','RETURN','07']){
   const {width,paths,contours}=outlines(text,standard),h=1.237
   const target=paths.reduce((n,p)=>n+Math.abs(area(p)),0)*h*h
   const cut=new Inlay(octagon(0,0,width+2,1.61,.355),0x1e1b19)
   write(cut,text,0,0,h,0xffcd88,finish.signal,standard)
   const ink=cut.cells.filter(c=>c.treatment===finish.signal).reduce((s,c)=>s+area(c.points),0)
   check(Math.abs(ink-target)<.00025,'ink area',standard,text,ink,target)
   partition(cut)
   const masks=contours.map(c=>area(c))
   check(Math.abs(Math.abs(masks.reduce((a,b)=>a+b,0))*h*h-target)<1e-5,'overlap or hole',standard,text)
   check(setLine(standard,text,width,1,true).sorts.every(s=>!!s.form[1].length),'outline missing')
   counters+=masks.length
   for(const sign of [-1,1]){
    const w=new Works()
    letters(w,text,[.42,3.1,0],[0,0,-sign],[0,-1,0],h,0xfefefe,true,standard)
    const {idx,pos,norm}=w.g
    check(idx.length===paths.length*3&&w.uniforms.some(a=>a[2]===finish.guide),'dead backlight',text)
    for(let i=0;i<idx.length;i+=3){
     const p=idx.slice(i,i+3).map(a=>q(pos,a))
     const n=cross(sub(p[1],p[0]),sub(p[2],p[0]))
     check(sign*n[0]<0&&norm[idx[i]*3]*sign>.99,'folded letter',standard,text)
    }
    art++
   }
 }
}
for(const shape of survey()){
 const {deck,sockets,lifts,outlets}=markings(shape,2709)
 const a=sockets.length*.76*.45*4+lifts.reduce((a,l)=>a+Math.abs(area(footprint(table,l))),0)+outlets.reduce((a,l)=>a+Math.abs(area(footprint(socket,l))),0)
 partition(deck,a)
 console.log('stand',shape.id,'cells',deck.cells.length,'loss',worst)
}
const {marquee}=await library('../urban/marquees.ts')
hook.deregister()
for(const theme of ['alpine','ice','badlands']){
 for(const lod of [0,1,2]){
  for(let id=0;id<4;id++){
   const w=new Works()
   tapped.length=0
   marquee(w,theme,id,lod)
   carrier(w)
   const title=['TRAM','STRATA','ARC',lod?'TEA ROOM':'NACRE'][id]
   check(tapped.filter(([,name])=>name===title).length===2&&tapped.every(([t])=>t===theme),'unregistered sign',theme,lod,title,tapped)
  }
  for(const pass of [false,true]){
   const w=new Works()
   gate(w,theme,lod,pass)
   carrier(w)
   const c=new Works()
   landing(c,section(32,1,theme),pass,lod)
   carrier(c)
  }
 }
 for(let i=0;i<6;i++){
   const w=new Works(),b=basin(w,theme,i,false)
   check(standardOf(b.g)===theme,'station name')
   floor(b)
   carrier(w)
 }
}
console.log({cuts,counters,art,triangles,signs,worst,maxCells,err})
assert.equal(err,0)
