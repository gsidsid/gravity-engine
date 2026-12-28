// Preload this module when building scripts/renderer-fixture.mjs. No cuts.
import {registerHooks} from 'node:module'

function once(code,anchor,text){
  if(!code.includes(anchor)||code.indexOf(anchor)!==code.lastIndexOf(anchor))
    throw Error('Missing or ambiguous street cost anchor '+anchor)
  return code.replace(anchor,()=>text)
}
export const targets=['capital.ts','batches.ts','illuminance.ts','placements.ts']
export function streetSource(name,source){
  if(!targets.includes(name))return
  const after=(a,s)=>source=once(source,a,a+'\n'+s)
  const before=(a,s)=>source=once(source,a,s+'\n'+a)
  if(name==='capital.ts'){
    const begin='if(streets.begin(eye,installed)){'
    before(begin,'const meter=globalThis.__streetAccount,stamp=meter&&performance.now()')
    after(begin,'meter?.begin(stamp)')
    after('streets.end()','meter?.finish()')
    before('const vicinity=sectors.visible(eye,streets)',"const meter=globalThis.__streetAccount;meter?.phase('sectors')")
    after('const vicinity=sectors.visible(eye,streets)',"meter?.phase('wards');meter?.detail?.sectors(vicinity,eye)")
    after('seen[i]=1','if(meter?.detail)meter.detail.wards++')
    after('far.set(j,distant)','if(meter?.detail)meter.detail[distant?"distant":"near"]++')
    before('finish((i,level)=>{',"meter?.phase('residency')")
    before('streetLife.draw()', "meter?.phase('furniture')")
    before('lower.draw(sector.galleries,eye,sector.whole)',"if(meter?.detail)meter.detail.group='gallery'")
    before('if(sector.nearest<=20000)roads(eye,sector.bridges)',"if(meter?.detail)meter.detail.group='bridges'")
    after('signs.draw()', "meter?.phase('links')")
    after('lower.finish()', "meter?.phase('express')")
    after('express.draw(eye)',"meter?.phase('terminal')")
  }
  if(name==='batches.ts'){
    before('const empty=new Float32Array(0)','let census')
    after('this.tick++','census=globalThis.__streetAccount?.detail')
    before('if(!part.placements)part.count=0','census?.prior(part)')
    after('add(part:Prototype,source:Float32Array,offset=0){',"census?.start(source===this.placeOne?'stand':'fixed')")
    after('house(part:Prototype,stakes:Source,offset:number){',"census?.start('house')")
    before('const j=p.count','census?.row(p,rows,i)')
    after('private inFrame(box:Bounds,m:Float32Array,i:number){','if(census){census.item.checked++;census.inside=true}')
    after('const distance=n.x*a+n.y*b+n.z*c+plane.d','if(census&&!(distance>=0))census.inside=false')
    after('visible(x:number,y:number,z:number,radius:number){','if(census)census.visible++')
    after('end(){\n    this.lights?.survey(this.models.values(),this.last)',"globalThis.__streetAccount?.phase('models')")
    before('    this.lights?.survey(this.models.values(),this.last)\nglobalThis.__streetAccount', "globalThis.__streetAccount?.phase('lamps')")
    after('const {mesh,data,count}=part','if(census)census.models++')
    after('mesh.setEnabled(mesh.isVisible)','if(census)census.toggles++')
    after('if(!count)continue','if(census)census.active++')
    before("mesh.thinInstanceSetBuffer('matrix',data,16,false)",'const mark=census&&performance.now()')
    after('part.placements?.install(mesh)',"census?.upload('newMatrix',mark,data.byteLength)")
    before("mesh.thinInstanceBufferUpdated('matrix')",'const mark=census&&performance.now()')
    after("mesh.thinInstanceBufferUpdated('matrix')","census?.upload('prefix',mark,count*4)")
    after('part.dirty=false\n      }\n    }','census=undefined')
  }
  if(name==='illuminance.ts'){
    before('for(let i=0;i<members.length;i+=EMBER){',`
      const meter=globalThis.__streetAccount
      if(meter?.active)meter.phase('rank')
    `)
    before(source.includes('strongest(order,ranks)')?'strongest(order,ranks)':'order.sort((a,b)=>ranks[b/EMBER]-ranks[a/EMBER])',`
      if(meter?.active){meter.lights(members.length/EMBER,order.length);meter.phase('sort')}
    `)
  }
  if(name==='placements.ts'){
    after('if (!this.changed) return',`const book=globalThis.__streetAccount?.detail
      const category=this.forms?'skyline':this.model.key==='distant street'?'base':'slabs'`)
    before("mesh.thinInstancePartialBufferUpdate('matrix', end - start, start)",'const mark=book&&performance.now()')
    after("if (this.forms) mesh.thinInstancePartialBufferUpdate('cityDrawing', end - start, start)",
      'book?.upload(category,mark,(end-start)*(this.forms?68:64),this.forms?2:1)')
  }
  return source
}
export function streetPlugin(maps){
  const required=new Set(targets)
  return {name:'street-cost',enforce:'pre',
    transform(source,file){
      const name=file.replaceAll('\\','/').split('/src/sandbox/urban/')[1]
      const code=streetSource(name,source)
      if(!code)return
      required.delete(name)
      return maps?{code,map:maps.fixtureMap(source,code,file)}:code
    },
    buildEnd(error){if(!error&&required.size)throw Error('Missing '+[...required])}}
}
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==new URL('../renderer-fixture.mjs',import.meta.url).href)return result
  return {...result,source:'import {streetPlugin} from "./flight-study/street-cost-build.mjs"\n'+
    once(Buffer.from(result.source).toString(),'plugins:[fixture]','plugins:[fixture,streetPlugin(maps)]')}
}})
