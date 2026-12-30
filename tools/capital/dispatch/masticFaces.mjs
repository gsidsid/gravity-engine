// Hosted. Test the actual road assemblies through prepareWorks.
// THEMES=ice node tools/capital/dispatch/masticFaces.mjs
import assert from 'node:assert/strict'
import { Works,library } from '../terrace/load.mjs'
const { bend }=await library('mobility/ordinary/curvature.ts')
const { spanLight }=await library('roadlights/mast.ts')
const { deck }=await library('../urban/motorways/deck.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { metal }=await library('../port/metalwork.ts')
const { finishStock }=await library('../port/stockShader.ts')
const { zincFinish }=await library('roadlights/zincFinish.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {EMBER}=await library('../light/embers.ts')
const names=['cabinet','foot','inward','outward','median','hex','round','stud']
const materials=[64,65,66,68,72,74]
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const totals={opticalWindows:0,crossSections:0,trackEdges:0,roadCorners:0,maxError:0,draws:0,triangles:0,tagged:0,protected:0,sorts:0}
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
    const box=Array(4).fill(0)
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
    const extra=v=>f[4*v]>215.54&&f[4*v]<227.46&&f[4*v+1]>-124&&f[4*v+1]<-100
    const channel=v=>Math.round(f[4*v])-216-(datum-192)/2
    const panes=[0,0]
    const prisms=(v)=>f[4*v]>231.55&&f[4*v]<237.45&&f[4*v+1]<-138.99&&f[4*v+1]>-141.01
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
      if(prisms(v)){
        const id=Math.round(f[i]),pos=id-232-(datum-192)/4
        const outer=pos===1,a=f[i+1]+140,b=(f[i]-id)/.32
        const side=Math.sign(x)||1
        const cx=outer?9*side:12*Math.round(x/12)
        const w=theme==='ice'?.59:theme==='alpine'?.516:.444
        const dy=outer?(theme==='badlands'?.113:.089):.066
        const dx=outer?(a>0?w-.114:.051):a*.1555
        const h=outer?.68:.637,d=outer?(a<0?12.355:12.413):.3665
        if(!lod||model==='mast'||f[i+2]!==77||Math.abs(f[i+3]-.487)>.00001||
           baseline[i]||baseline[i+1]||pos<0||pos>1||Math.abs(Math.abs(a)-1)>.00001||
           Math.abs(Math.abs(b)-1)>.0001)fail('passive marker scope',v,pos,a,b,f.slice(i,i+4))
        if((outer?Math.abs(Math.abs(x-cx)-dx):Math.abs(x-cx-dx))>.00002||
           Math.abs(y-h-b*dy/2)>.00002||Math.abs(nominal-d)>.00002)
          fail('lens aperture',v,pos,x,y,nominal,dx,h,dy,d)
        panes[pos]++
        continue
      }
      if(extra(v)){
        const id=channel(v),u=112+f[i+1],d=(f[i]-Math.round(f[i]))/.32
        if((model!=='mast'&&!mixed)||v>=stop||baseline[i]||baseline[i+1])fail('head escaped',v)
        const h=model==='mast'&&profile?8.91:18.93
        if(y<h-3.341||y>h||Math.abs(z)>11.741||Math.abs(x)>2.081)fail('head bounds',x,y,z)
        if(id<0||id>3||Math.abs(d)>1.001)fail('head range',v,id,u,d)
        if(id===3){
          const tier=Math.abs(z)<4?0:Math.abs(z)<8?1:2,side=Math.sign(z)
          const width=(theme==='ice'?2.322:theme==='badlands'?2.568:2.484)+(tier===2?.619:0)
          const cx=side*(tier===1?-1:1)*(theme==='ice'?.133:theme==='badlands'?.235:.181)
          const cz=side*[2.48,6.135,9.987][tier],depth=[1.393,1.69,2.02][tier]
          const t=u+3*tier
          if(f[i+2]!==70||Math.abs(Math.abs(d)-1)>.0001||Math.abs(Math.abs(t)-1)>.0001||
             Math.abs(x-cx-width*.381*d)>.0001||Math.abs(z-cz-depth*.362*t)>.0001)
            fail('aperture signature',v,x,z,d,t)
        }else {
          if(!lod||!materials.includes(f[i+2]))fail('nonmetal',id,v)
          if(Math.abs(u-z)>.00002)fail('arm station',v,u,z)
          if(id===1&&Math.abs(z)>1.341)fail('hub outside',v,z)
        }
        box[id]++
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
      if(prisms(a)||prisms(b)||prisms(c)){
        if(!prisms(a)||!prisms(b)||!prisms(c)||Math.round(f[4*a])!==Math.round(f[4*b])||
           Math.round(f[4*a])!==Math.round(f[4*c]))fail('mixed optic',i/3)
        const u=v=>f[4*v],d=v=>f[4*v+1]
        const full=Math.abs((u(b)-u(a))*(d(c)-d(a))-(u(c)-u(a))*(d(b)-d(a)))
        if(Math.abs(full-1.28)>.00004)fail('degenerate mould',i,full)
      }
      if(extra(a)||extra(b)||extra(c)){
        if(!extra(a)||!extra(b)||!extra(c)||channel(a)!==channel(b)||channel(a)!==channel(c))
          fail('mixed upper triangle',i/3,a,b,c)
      }
      if(!tagged(a)&&!tagged(b)&&!tagged(c))continue
      if(!tagged(a)||!tagged(b)||!tagged(c)||partAt(a)!==partAt(b)||partAt(a)!==partAt(c))fail('mixed triangle',i/3,a,b,c)
    }
    if(model!=='mast'&&lod){
      if(panes[0]!==24||panes[1]!== (model==='throat'?16:32))fail('cassette count',panes)
      totals.opticalWindows+=(panes[0]+panes[1])/4
      if(model==='road'&&!profile){
        // kerbflange0751 curbs.txt, after the bearing and trestle work.
        // Two dash channels per hand, four additional cuts, two triangles per cut.
        const baselineTris={ice:[538,6210,20966],alpine:[494,6154,21798],badlands:[502,5954,22182]}
        if(ix.length/3-baselineTris[theme][lod]!== (lod===2?2*2*4*2:0))fail('unexpected insert cost',ix.length/3)
      }
    }else if(panes[0]||panes[1])fail('unexpected lights',panes)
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
    if(mixed||model==='mast'){
      if(box[3]!==24||lod&&Math.min(...box.slice(0,3))<48)fail('head coverage',box)
      // Mount a real prepared switch. Verify the two measured fields
      // even while both material affinity and source set are changing.
      const service=roadSwitch()
      const {normal}=result.value.data
      let face,dispose
      const mesh={getVerticesData:k=>k==='normal'?normal:f,
        setVerticesData:(k,x)=>{face=x},updateVerticesData:(k,x)=>{face=x},
        onDisposeObservable:{addOnce:f=>dispose=f}}
      const burst=new Float32Array(6*EMBER).fill(1)
      const modelAt={key:'Expressway street lantern '+(model==='mast'&&profile?'underpass':'span')+'/'+lod,
        mesh,sources:burst}
      service.install(modelAt)
      for(const [sun,on] of [[.9,false],[-.22,true],[-.001,true],[.54,false],[-.17,true]]){
        service.update(sun)
        if((modelAt.sources?.length??0)!==(on?burst.length:0))fail('source state',sun,on)
        for(let j=0;j<f.length;j+=4){
          const active=!on&&extra(j/4)&&channel(j/4)===3
          if(face[j]!==f[j]||face[j+1]!==f[j+1]||face[j+2]!== (active?71:f[j+2])||
             Math.abs(face[j+3]-(active?.096:f[j+3]))>.000002)fail('switch crossed planes',sun,on,j)
        }
      }
      dispose()
      if(service.update(.7))fail('switch held after disposal')
      console.log(label,'upper beam / hub / suspension / optics',box)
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
