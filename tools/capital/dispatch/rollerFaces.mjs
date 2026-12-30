// Hosted. Test the actual road assemblies through prepareWorks.
// THEMES=ice node tools/capital/dispatch/rollerFaces.mjs
import assert from 'node:assert/strict'
import { Works,library } from '../terrace/load.mjs'
const { bend }=await library('mobility/ordinary/curvature.ts')
const { spanLight }=await library('roadlights/mast.ts')
const { deck }=await library('../urban/motorways/deck.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { metal }=await library('../port/metalwork.ts')
const { finishStock }=await library('../port/stockShader.ts')
const { zincFinish }=await library('roadlights/zincFinish.ts')
const names=['cabinet','foot','inward','outward','median','hex','round','stud']
const materials=[64,65,66,68,72,74]
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const totals={crossSections:0,trackEdges:0,roadCorners:0,maxError:0,draws:0,triangles:0,tagged:0,protected:0,sorts:0}
const failures=new Set()
assert.equal(finishStock.split(zincFinish).length,2)
assert.doesNotMatch(zincFinish,/texture\w*\s*\(|sampler|while\s*\(|for\s*\(|discard|dFd[xy]/)
for(const theme of themes){
  const datum={alpine:192,ice:200,badlands:208}[theme]
  assert(datum)
  for(const [model,lod,profile] of [
    ['road',0,0],['road',1,0],['road',2,0],['road',2,7],['road',1,-7],
    ['road',2,-7],['road',1,3],['road',0,-2],['repair',2,1],['events',2,-5],['events',1,4],['throat',2,-1],['throat',2,1],
    ['mast',0,0],['mast',1,0],['mast',2,0],['mast',2,1],
    ['joined',2,0]
  ]){
    const label=[theme,model,lod,profile].join('/')
    const seen=Array(8).fill(0),hits=new Set(),caps=new Set()
    const fail=(why,...values)=>{
      const key=label+' '+why
      if(failures.has(key))return
      if(failures.size<48)console.log('FAIL',key,...values)
      failures.add(key)
    }
    const w=new Works()
    const mixed=model==='joined'
    let prior=0
    if(mixed){
      w.g.box(metal.turned(),[0,2,.27],[.104,.051,.036])
      w.chartStock=(_,f)=>{
        prior++
        for(let j=0;j<24;j++){f[4*j]=107;f[4*j+1]=-7.25}
      }
    }
    if(model==='road'||mixed)deck(w,theme,lod,0,0,profile)
    if(model==='repair')deck(w,theme,lod,0,profile,0)
    if(model==='events')deck(w,theme,lod,0,0,profile,{seed:39131,freight:true,scar:profile>0?'scrub':'patch',damage:'dent',hand:Math.sign(profile)})
    if(model==='throat')deck(w,theme,lod,profile,0,0)
    if(model==='mast'||mixed)spanLight(w,theme,lod,!!profile)
    const stop=w.g.pos.length/3
    if(mixed)w.g.box(metal.satin(),[1,1.96,.192],[.106,.029,.04])
    const callback=w.chartStock
    let baseline
    w.chartStock=(p,f)=>{
      baseline=f.slice()
      const xyz=p.slice()
      callback?.(p,f)
      assert.deepEqual(p,xyz,label+' positions changed in chart')
    }
    const process=prepareWorks(w,false,true)
    let result
    do{result=process.next()}while(!result.done)
    const {data:{position:p,indices:ix},panel:f}=result.value
    assert.equal(prior,mixed?1:0,label+' original chart chain')
    assert(baseline&&f)
    const partAt=v=>Math.round(f[v*4])-datum
    const tagged=v=>f[v*4]>191.55&&f[v*4]<215.45&&f[v*4+1]<-44&&f[v*4+1]>-84
    const rows=(model==='road'||model==='events')?bend(profile)?.rows:undefined
    const shift=x=>{
      if(!rows)return 0
      let j=1
      while(j+1<rows.length&&x>rows[j].x)j++
      const a=rows[j-1],b=rows[j],t=(x-a.x)/(b.x-a.x)
      return a.offset*(1-t)+b.offset*t
    }
    const roadway=v=>f[4*v]===-1&&f[4*v+1]<-224.438&&f[4*v+1]>-236.402
    const halves=[new Set(),new Set()],cut=[0,0],extent=[0,0]
    for(let i=0;i<f.length;i+=4){
      const v=i/4,x=p[3*v],y=p[3*v+1],z=p[3*v+2]
      if(f[i+2]!==baseline[i+2]||f[i+3]!==baseline[i+3])fail('stock modified',v)
      if(mixed&&v<24){
        if(f[i]!==107||f[i+1]!==-7.25)fail('previous chart lost',v)
        continue
      }
      const pre=z-shift(x),nominal=Math.abs(pre),hand=+(pre>0)
      const intended=baseline[i]===-1&&baseline[i+1]===0&&Math.abs(y)<1e-5&&
        (baseline[i+2]===76||baseline[i+2]===77)&&nominal>=.439&&nominal<=12.401
      if(roadway(v)!==intended)fail('secondary chart scope',v,x,y,z,nominal,f.slice(i,i+4))
      if(intended){
        totals.roadCorners++
        const distance=-224-f[i+1],error=Math.abs(nominal-distance)
        totals.maxError=Math.max(error,totals.maxError)
        if(error>.000025||f[i]!==baseline[i])fail('lane warp',v,nominal,distance,error)
        if(f[i+2]===77)halves[hand].add(distance.toFixed(3))
        if(f[i+2]===76&&Math.abs(f[i+3]-.593)<.0001){
          cut[hand]++
          if(model!=='events'){
            const lane=2.42+3.76*Math.round((distance-2.42)/3.76)
            if(Math.abs(Math.abs(Math.abs(distance-lane)-.84)-.235)>.000025)fail('wheel cut',distance,lane)
          }
          totals.trackEdges++
        }
        continue
      }
      if(!tagged(v)){
        if(f[i]!==baseline[i]||f[i+1]!==baseline[i+1])fail('changed off-chart surface',v,f[i],f[i+1])
        if(!materials.includes(f[i+2])||baseline[i]||baseline[i+1])totals.protected++
        continue
      }
      if(!lod||v>=stop||baseline[i]||baseline[i+1]||!materials.includes(f[i+2]))fail('outside scope',v,x,y,z,f.slice(i,i+4))
      const id=partAt(v),u=64+f[i+1],d=(f[i]-datum-id)/.32
      if(id<0||id>7||!(Math.abs(d)<1.001))fail('climate or fold',v,id,d)
      if(id<5&&Math.abs(u-x)>.00002)fail('station',id,x,u)
      if(id<2&&Math.abs(z)>.38)fail('mast geometry',id,x,y,z)
      if(id===4&&Math.abs(z)>1)fail('median',id,x,y,z)
      if((id===2||id===3)&&Math.abs(z)<12.09)fail('inside driving lane',x,y,z)
      if(id>=5){
        const r=Math.hypot(u,d)
        if(r>.003&&Math.abs(r-1)>.006)fail('screw registration',id,x,y,z,u,d,r)
        if(r<.003){
          const xyz=[x,y,z].map(v=>v.toFixed(4)).join(',')
          caps.add(xyz)
          if(id===5&&Math.abs(y-2.235)<.0001&&Math.abs(z)>.21)hits.add('cheek')
          if(id===5&&Math.abs(y-.578)<.0001&&Math.abs(z)>12.15)hits.add('rail')
          if(id===7&&Math.abs(y-1.306)<.0001)hits.add('top')
        }
      }
      seen[id]++
      totals.tagged++
    }
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],c=ix[i+2]
      if(roadway(a)||roadway(b)||roadway(c)){
        const u=[a,b,c].map(v=>p[3*v+2]-shift(p[3*v]))
        if(!roadway(a)||!roadway(b)||!roadway(c)||u.some(x=>x*u[0]<=0))fail('mixed lane',i/3,u)
        const x=a=>p[3*a]
        extent[+(u[0]>0)]+=.5*Math.abs((x(b)-x(a))*(u[2]-u[0])-(x(c)-x(a))*(u[1]-u[0]))
      }
      if(!tagged(a)&&!tagged(b)&&!tagged(c))continue
      if(!tagged(a)||!tagged(b)||!tagged(c)||partAt(a)!==partAt(b)||partAt(a)!==partAt(c))fail('mixed triangle',i/3,a,b,c)
    }
    if(model!=='mast'){
      for(const hand of [0,1]){
        for(const value of [.597,.763,4.226,4.374,7.986,8.134,11.749,11.931]){
          if(value>11&&model==='throat'&&hand===+(profile>0))continue
          if(!halves[hand].has(value.toFixed(3)))fail('paint datum',hand,value,Array.from(halves[hand]))
        }
        if(!(extent[hand]>400&&extent[hand]<436))fail('lane coverage',hand,extent)
      }
      if(model==='road'||mixed){
        if(Math.abs(extent[0]-extent[1])>.002||cut[0]!==cut[1]||lod===2&&!cut[0])fail('lateral asymmetry',extent,cut)
        totals.crossSections++
      }
    }
    if(lod){
      if(model==='mast'||mixed){
        if(!seen[0]||!seen[1]||!seen[7])fail('missing mast coverage',seen)
        if(lod===2&&(!hits.has('cheek')||!hits.has('top')||!seen[6]))fail('missing mast screws',[...hits])
      }
      if(model!=='mast'&&(!seen[2]||!seen[3]||!seen[4]))fail('missing barrier coverage',seen)
      if(lod===2&&model==='road'&&!hits.has('rail'))fail('missing guard bolt',seen,[...hits])
    }
    totals.triangles+=ix.length/3
    totals.draws++
    totals.sorts+=seen.filter(x=>x).length
    console.log(label,ix.length/3,'tris',Object.fromEntries(names.map((k,i)=>[k,seen[i]])),'caps',caps.size,[...hits])
  }
}
assert(totals.crossSections>=8*themes.length&&totals.trackEdges&&totals.roadCorners)
console.log(totals,'issues',failures.size)
if(failures.size)process.exitCode=1
