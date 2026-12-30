// Hosted Node 24. THEMES=ice node tools/capital/dispatch/traceCoil.mjs
// Build through the real street worker and retain the previous placement,
// assembly order and EV-only heat span as a paired control.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const h=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url!==new URL('citykit/garages/ramp.ts',root).href)return f
 const text=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 const src=text.replace('const grate=(', 'const makeGrate=(')
   .replace('const crossings=()=>{', 'const grate=(...q)=>globalThis.noteGrate(g,makeGrate,q); const crossings=()=>{')
   .replace('if(b.ice)g.heatedFloor(crossings)', `if(globalThis.oldTrace){
      grate(rampX,bayFloor,v-1.656,rampHalf*2-.53)
      const crossing=()=>grate(-6.87,bayFloor,v-1.439,5.73)
      if(b.ice)g.heatedFloor(crossing)
      else crossing()
      grate(rampX,landing,end-.455,rampHalf*2-.17)
    }else if(b.ice)g.heatedFloor(crossings)`)
 assert(src.includes('globalThis.oldTrace')&&src.includes('globalThis.noteGrate'))
 return {...f,source:src}
}})
const {drawStreet}=await library('../view/streetModels.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {property,landing}=await library('garages/parcel.ts')
const {bayFloor,rampX,rampHalf}=await library('garages/plan.ts')
h.deregister()
assert.match(readFileSync(new URL('light/port.ts',root),'utf8'),/deiced=fitted.x<-.5/)
assert.match(readFileSync(new URL('light/rain.ts',root),'utf8'),/settled=fall.z>0.&&kind!=3&&!deiced/)
const finish=f=>{let v=f.next();while(!v.done)v=f.next();return v.value}
const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)
function draw(plan,control){
 const g=new Works(),grates=[]
 globalThis.oldTrace=control
 globalThis.noteGrate=(works,make,q)=>{
   const start=works.g.pos.length/3
   make(...q)
   grates.push([q,start,works.g.pos.length/3])
 }
 drawStreet(g,plan)
 return {...finish(prepareWorks(g,false,true)),grates}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 let pairs=0,pieces=0,guides=0,complete=0,dry=0,cold=0,heated=0,checked=0,revised=0
 for(const family of [99,100,101])for(const variant of [1,2,3])for(const level of [0,1,2]){
   const id=[theme,family,variant,level].join('/'),plan={theme,family,variant,level}
   const old=draw(plan,true),active=draw(plan,false),ice=theme==='ice'
   for(const [key,value] of Object.entries(active.data)){
     if(ArrayBuffer.isView(value))assert(bytes(value).equals(bytes(old.data[key])),id+' mesh '+key)
   }
   pairs++
   assert.deepEqual(active.grates,old.grates,id+' assembly')
   assert.equal(active.grates.length,level?3:0,id+' active seats')
   const {v,end}=property(family)
   const expected=[[rampX,bayFloor,v-1.656,rampHalf*2-.53],[-6.87,bayFloor,v-1.439,5.73],
       [rampX,landing,end-.455,rampHalf*2-.17]]
   const {data:{normal,position:P},panel}=active
   assert(panel&&old.panel&&panel.length===old.panel.length)
   const target=new Uint8Array(P.length/3)
   for(const [seat,[args,l,r]]of active.grates.entries()){
     assert.deepEqual(args,expected[seat],id+' fitted')
     const [x,y,z,w]=args
     const n=level===2?Math.ceil(w/.188):0
     let top=0,teeth=0
     for(let i=l;i<r;i++){
        const base=3*i
        if(normal[base+1]<.7)continue
        const u=P[base],h=P[base+1],d=P[base+2],stock=panel[4*i+2]
        assert(Math.abs(u-x)<w*.5+.00001&&Math.abs(d-z)<.12301,id+' footprint')
        assert.equal(h,Math.fround(y+(stock===68?.01:.016)),id+' height')
        if(stock===68)top++
        else{assert.equal(stock,65);teeth++}
        const a=old.panel[i*4],b=panel[i*4]
        assert.equal(a,ice&&seat===1?-1:0,id+' control')
        assert.equal(b,ice?-1:0,id+' actual')
        target[i]=ice&&seat!==1
        if(ice){if(a===0)cold++;heated++}else dry++
     }
     assert.equal(top,4,id+' iron cover')
     assert.equal(teeth,n*4,id+' steel crowns')
     pieces++
     guides+=n
     if(level===2)complete++
   }
   for(let i=0;i<panel.length;i++)if(panel[i]!==old.panel[i]){
     assert.equal(i%4,0,id+' unchanged coating')
     assert.equal(target[i/4],1,id+' heat outside the two grates')
     revised++
   }
   checked+=panel.length/4
 }
 console.log({theme,pairs,pieces,guides,complete,checked,cold,heated,dry,revised})
 assert.equal(cold,revised)
 assert.equal(pieces,54)
 assert.equal(complete,27)
 if(theme==='ice')assert(heated>cold&&revised>2500&&dry===0)
 else assert(dry>3500&&revised===0)
}
