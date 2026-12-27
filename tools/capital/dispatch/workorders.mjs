import { Works, library } from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const { tile }=await library('../port/kit.ts')
const { addressModel }=await library('../urban/models.ts')
const { plinth }=await library('../urban/plinths.ts')
const { foundation, farFoundation }=await library('../urban/podium.ts')
const { silhouette }=await library('../urban/horizon.ts')
const { dimensions }=await library('../urban/chart.ts')
const { familyLimit }=await library('../urban/estates/ledger.ts')
const size=(p,q)=>Math.hypot(...p.map((v,i)=>q[i]-v))
let walls=0,multiple=0,signs=0,lit=0,models=0
const usages = new Map()
function inspect(key,draw) {
  const w=new Works()
  const actual=w.sheet
  w.sheet=function(id,c,p,n,row) {
    if(id===tile.workshop){
      const length=size(p[0],p[1]),rise=size(p[0],p[3])
      if(row===undefined){
        multiple++
        const [family,variant,lod]=key.split('/')
        const k=family+'-'+variant
        const rec=usages.get(k)??{key:k,n:0,levels:new Set(),max:0}
        rec.n++;rec.levels.add(lod)
        if(rec.max<length*rise){
          rec.max=length*rise;rec.wall=[+length.toFixed(2),+rise.toFixed(2)]
          rec.center=p[0].map((v,i)=>+((v+p[2][i])*.5).toFixed(2))
        }
        usages.set(k,rec)
      } else {
        assert(Number.isInteger(row)&&row>=0&&row<4&&rise>0&&length>0,key+' bad sign')
        signs++
      }
    }
    walls++
    if(id===tile.windows||id===tile.offices||id===tile.glazing||id===tile.ribbon)lit++
    return actual.call(this,id,c,p,n,row)
  }
  draw(w)
  models++
  assert(w.g.pos.length>0&&w.g.idx.length>0&&w.g.pos.every(Number.isFinite),key)
}
const city=process.argv[2]??'ice'
for(const lod of [0,1,2]){
  for(let f=0;f<familyLimit;f++){
    const service=f===77||(f>=102&&f<124)||f>=124||f>=16&&f<=45
    if(!service&&lod===2)continue
    for(const k of f===111?[0,2]:f===107?[0,3]:[0]){
      if(!dimensions(f,k)&&!k)continue
      inspect([f,k,lod].join('/'),w=>addressModel(w,city,f,k,lod))
      if(lod||k||!(f>=40&&f<=45||f>=76&&f<=81))continue
      inspect(['far'+f,k,lod].join('/'),w=>silhouette(w,city,f,k,...dimensions(f,k),undefined,undefined,[{x:0,z:0,end:18,front:18,base:0,top:dimensions(f,k)[2]}]))
    }
  }
  for(const style of [0,1,2,3]){
    inspect('arcade/'+style+'/'+lod,w=>plinth(w,city,style,lod))
    inspect('support/'+style+'/'+lod,w=>lod===0?farFoundation(w,style,city):foundation(w,style,city,lod===2))
  }
}
console.log('counts',city,JSON.stringify({models,walls,lit,multiple,signs}))
console.log('workshop walls',JSON.stringify([...usages.values()].sort((a,b)=>b.max-a.max).map(r=>[r.key,r.n,[...r.levels].join(''),r.wall,r.center])))
if(process.argv[3]!=='survey')assert.equal(multiple,0,'assemblies with unsliced signage')
