// Inspect the actual far-view mesh, its winding and the corresponding texels
// at each side of a test building. No browser, scene or terrain generation.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import commons from '../src/sandbox/urban/commons.json' with { type: 'json' }
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { adopt, look, seen, sharpen } from '../src/sandbox/view/detail.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const root=new URL('../src/sandbox/',import.meta.url)
const hooks=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.startsWith(root.href)&&name.startsWith('.')){
      if(name.endsWith('.json'))return {...next(name,context),importAttributes:{type:'json'}}
      if(!name.endsWith('.ts'))name+=existsSync(new URL(name+'.ts',context.parentURL))?'.ts':'/index.ts'
    }
    return next(name,context)
  },
})
const { Works, tile }=await import('../src/sandbox/port/kit.ts')
const { prepareWorks }=await import('../src/sandbox/port/prepared.ts')
const { skin }=await import('../src/sandbox/port/arcticSkin.ts')
const { metal }=await import('../src/sandbox/port/metalwork.ts')
const { survey, album, size, pages, roofSurface }=await import('../src/sandbox/urban/daylight/roofs.ts')
const { elevationFace }=await import('../src/sandbox/urban/daylight/elevations.ts')
const { profileError, streetLens }=await import('../src/sandbox/urban/profileError.ts')
const { distantChords, distantDecks, fall, routeRegions, trusses }=await import('../src/sandbox/urban/motorways/section.ts')
const { deck }=await import('../src/sandbox/urban/motorways/deck.ts')
const { mapRoofs, roofStudy, heightOffset }=await import('../src/sandbox/urban/daylight/relief.ts')
const { roofLight }=await import('../src/sandbox/urban/daylight/lamps.ts')
const { district, house }=await import('../src/sandbox/urban/commons/district.ts')
const { lot }=await import('../src/sandbox/urban/commons/roof.ts')
const { section }=await import('../src/sandbox/urban/roofline/sections.ts')
const { grand }=await import('../src/sandbox/urban/roofline/grand.ts')
const { commissionsForStreet, drawing }=await import('../src/sandbox/urban/commons/commission.ts')
const { commons: issue }=await import('../src/sandbox/urban/commons.ts')
const { familyLimit }=await import('../src/sandbox/urban/estates/ledger.ts')
const { dimensions }=await import('../src/sandbox/urban/chart.ts')
const { drawStreet }=await import('../src/sandbox/view/streetModels.ts')
hooks.deregister()

test('retained motorway spans keep bends, lamp approaches and orbital openings live without duplicating a route',()=>{
  const road=(...rows)=>({road:rows.map(([x,z])=>[x,0,z,0,0])})
  const crossing=road([-4200,-100],[4200,-100])
  const weaving=road([-3000,9000],[45,2200],[4450,8400])
  const ramp=road([-190,6400],[320,6940])
  const lamp=road([-120,2400],[120,2400])
  const host=road([14300,300],[14800,310])
  const all=[crossing,weaving,ramp,lamp,host]
  const {near,distant}=routeRegions(all,new Map([[host.road,true]]))
  assert.deepEqual(distant(0,0),[ramp])
  assert.deepEqual(near,[crossing,weaving,lamp,host])
  assert.deepEqual(distant(0,6000),[crossing,lamp])
  assert.deepEqual(near,[weaving,ramp,host])
  assert.deepEqual(distant(-32000,10000),[crossing,weaving,ramp,lamp])
  assert.deepEqual(near,[host])
})

test('ordinary street transitions account for measured roof displacement and preserve distinctive silhouettes', t => {
  const original=seen()
  t.after(()=>adopt(original))
  const paper=album(), model=new Works()
  const study={slot:255,width:28,depth:14,height:60}
  const exact=[{x:0,z:0,u:28,v:14,top:60}]
  assert.equal(profileError(paper,study,exact),Infinity)
  model.g.face([[-28,60,-14],[28,60,-14],[28,60,14],[-28,60,14]],metal.grit(),[0,1,0])
  survey(paper,model,study)
  assert.equal(profileError(paper,study,[]),Infinity)
  const good=profileError(paper,study,exact)
  assert.equal(good,2,'the facade texel sets the limit on a perfect fit')
  const low=profileError(paper,study,[{...exact[0],top:20}])
  const narrow=profileError(paper,study,[{...exact[0],u:8}])
  assert.ok(low>12&&narrow>12)
  look(.8,1080)
  sharpen(1)
  const lens=streetLens()
  const far=lens(60,good,100,true), near=lens(60,good,100,false)
  assert.ok(far>=1640&&far<near&&near<4000)
  assert.ok(lens(60,low,100,true)>near)
  assert.equal(lens(60,low,100,true),lens(60,Infinity,100,true))
  assert.equal(lens(60,good,100,false),near)
  assert.notEqual(lens(60,good,101,false),near)
  look(.4,1080)
  assert.ok(streetLens()(60,good,100,false)>1.8*near,'zoom restores detailed walls')
})

test('well-fitted walls hand over by projected error without losing the near building', t=>{
  const original=seen()
  t.after(()=>adopt(original))
  look(.8,720)
  sharpen(2/3)
  const lens=streetLens()
  for (const size of [24, 60, 100, 216]) {
    const near=Math.min(954,396+2.4*size)+1.25*size
    const range=lens(size,1.7,9,true)
    assert.ok(range>=near && range<1640)
    assert.ok(lens(size,1.7,9,false)>range)
    assert.ok(lens(size,Infinity,9,true)>=1640)
  }
  look(.24,720)
  assert.ok(streetLens()(60,1.7,9,true)>2*lens(60,1.7,9,true))
  const fast=lens(60,1.7,9,true,true)
  assert.ok(fast<lens(60,1.7,9,false,true))
  assert.notEqual(fast,lens(60,1.7,10,true,true))
  const fastZoom=streetLens()(60,1.7,9,true,true)
  assert.ok(fastZoom>fast&&fastZoom<=1.4*fast)
})

test('distant spans follow the actual parabola through bends and reverse without alternating levels',()=>{
  const choose=distantChords()
  const {panels}=trusses([[0,0,0,1,1],[690,0,0,0,0],[900,0,130,2,1]])
  const span=panels[1]
  assert.equal(choose(span,4.5),0)
  const first=choose(span,4.7)
  assert.ok(first>0 && first<Math.round(690/36)/4)
  assert.equal(choose(span,4.5),first)
  assert.equal(choose(span,3.9),0)
  assert.equal(fall(span,1),fall(panels[2],0))
  for (const panel of panels.slice(1)) {
    for (const px of [4.7, 5, 6, 9, 13, 20, 15, 10, 7, 5, 4.1]) {
      const n=choose(panel,px)
      assert.ok(n>0)
      for(let i=0;i<n;i++) {
        const average=(fall(panel,i/n)+fall(panel,(i+1)/n))/2
        assert.ok(Math.abs(fall(panel,(i+.5)/n)-average)<=.6*px+1e-9)
      }
    }
  }
})

test('a distant deck follows the lens and leaves room for the entire retained approach',()=>{
  const select=distantDecks(),{panels}=trusses([[0,0,0,1,1],[250,0,0,0,0],[600,0,0,2,1]])
  const span=panels[1],pixel=.001
  assert.equal(select(span,8100,pixel),false)
  assert.equal(select(span,8300,pixel),true)
  assert.equal(select(span,7500,pixel),true)
  assert.equal(select(panels[2],7500,pixel),false)
  assert.equal(select(span,7500,pixel*.5),false)
  assert.equal(select(span,7500,pixel),false)
  assert.equal(select(span,7500,pixel*2),true)
  assert.equal(select(span,1070,.02),false)
})

test('distant steel preserves the open cross section and every heated lane marking',()=>{
  for(const theme of ['alpine','ice','badlands']){
    function build(level){
      const g=new Works()
      deck(g,theme,level)
      const {data,panel}=finish(prepareWorks(g))
      const {position,indices}=data
      const heated=[],ends=[[],[]]
      for(let i=0;i<position.length/3;i++){
        const x=position[3*i],y=position[3*i+1],z=position[3*i+2]
        if(panel[4*i]===-1)heated.push([x,y,z,...panel.subarray(4*i,4*i+4)])
        if(Math.abs(x)===18)ends[Number(x>0)].push([y,z])
      }
      const limits=ends.map(rows=>[Math.min(...rows.map(r=>r[0])),Math.max(...rows.map(r=>r[0])),
        Math.min(...rows.map(r=>r[1])),Math.max(...rows.map(r=>r[1]))])
      return {limits,heated,indices,position}
    }
    const full=build(0),simple=build('outline')
    assert.ok(full.heated.length>32)
    assert.deepEqual(simple.heated,full.heated)
    assert.deepEqual(simple.limits,full.limits)
    assert.ok(simple.indices.length<full.indices.length*.45)
    for(let i=0;i<simple.indices.length;i+=3){
      const xs=Array.from(simple.indices.slice(i,i+3),v=>simple.position[3*v])
      assert.ok(Math.min(...xs)<Math.max(...xs),'capped transverse joint')
    }
  }
})

test('straight extrusions need no intermediate rings except at paint seams or changes in shape',()=>{
  const shape=[[-1,-1,1],[-1,1,2],[1,1,3],[1,-1,4]]
  function build(f, profile=shape) {
    const g=new Works()
    skin(g,f,profile,96,false)
    return g.g
  }
  const line=(t,x,y)=>[480*t,x,y], straight=build(line)
  assert.equal(straight.idx.length,12*4*6)
  assert.ok(straight.pos.includes(480))
  assert.equal(build((t,x,y)=>[480*t,x,y+t*t]).idx.length,96*4*6)
  assert.equal(build((t,x,y)=>[480*t,x*(1+t),y]).idx.length,96*4*6)
  assert.equal(build(line,shape.map(p=>[...p,tile.windows])).idx.length,96*4*6)
})

for(const height of [15,60])test(`${height} m elevations keep directional materials, glazing and reveals through the last atlas cell`,()=>{
  const plan=album()
  assert.equal(plan.length,size*size*pages*4)
  const model=new Works()
  const top=[[-20,height,-12],[20,height,-12],[20,height,12],[-20,height,12]]
  const walls=top.map((a,i)=>{
    const b=top[(i+1)%4]
    return [a,b,[b[0],0,b[2]],[a[0],0,a[2]]]
  })
  const normals=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]]
  const masonry=metal.grit(0x929967)
  model.g.face(walls[0],metal.satin(0xdb3b17),normals[0])
  model.g.face(walls[1],metal.enamel(0x5268af),normals[1])
  model.sheet(tile.windows,0xffffff,walls[2],normals[2])
  model.g.face(walls[3],metal.glass(),normals[3])
  model.g.face(top,masonry,[0,1,0])
  // A service core obscures the middle bays of the southern windows.
  model.g.box(metal.carbon(),[0,.4*height,12.5],[8,.8*height,1])
  for(const slot of [0,15,16,177,255]){
    const study={slot,width:20,depth:13,height}
    survey(plan,model,study)
    const distant=new Works()
    for(let i=0;i<4;i++)elevationFace(distant,walls[i],normals[i],i,masonry,study)
    roofSurface(distant,top,masonry,study)
    const {uv,pos,norm}=distant.g.content()
    const at=(face,s=.5,t=.5)=>{
      const offset=face*8
      // Short houses turn their texture a quarter turn. Follow the
      // actual vertex coordinates along both sides of the quad.
      const channel=i=>uv[i]+s*(uv[i+2]-uv[i])+t*(uv[i+6]-uv[i])
      const u=channel(offset),v=channel(offset+1)
      const x=Math.floor(size*(u+1.46)/.43),y=Math.floor(size*pages*(-v-(face===4?32:34)))
      assert.ok(x>=0&&x<size&&y>=0&&y<size*pages)
      const k=(y*size+x)*4
      return [...plan.slice(k,k+4)]
    }
    assert.deepEqual(at(0),[219,59,23,0])
    assert.deepEqual(at(1),[82,104,175,0])
    assert.deepEqual(at(2),[55,62,66,0])
    // The short drawing's exact midpoint lies between floors two and
    // three. Check both the measured headers and each bay's open middle.
    const floors=height===15?4:17
    if(height===15)assert.ok(at(2,.2)[3]<100)
    else assert.ok(at(2,.2)[3]>100)
    for(let k=0;k<floors;k++)for(const s of [.2,.8])
      assert.ok(at(2,s,(k+.5)/floors)[3]>100,`slot ${slot}, floor ${k}, bay ${s}`)
    assert.ok(at(3)[3]>180)
    assert.deepEqual(at(4),[146,153,103,0])
    for(let k=0;k<distant.g.idx.length;k+=3){
      const [a,b,c]=distant.g.idx.slice(k,k+3).map(i=>3*i)
      const [x,y,z]=[0,1,2].map(i=>pos[b+i]-pos[a+i])
      const [p,q,r]=[0,1,2].map(i=>pos[c+i]-pos[a+i])
      assert.ok((y*r-z*q)*norm[a]+(z*p-x*r)*norm[a+1]+(x*q-y*p)*norm[a+2]<0)
    }
  }
})

test('short house approaches keep the wall chart off optics, glazing and clear draws',()=>{
  const study=roofStudy(0,0,20,12,15)
  const wall=[[-20,15,-12],[20,15,-12],[20,0,-12],[-20,0,-12]]
  for(const paint of [metal.grit(),metal.optic(),metal.glass(),metal.clear()]){
    const model=new Works()
    model.g.face(wall,paint,[0,0,-1])
    const original=model.g.content().uv.slice()
    mapRoofs(model,study,0)
    const {data,panel,optical}=finish(prepareWorks(model))
    const [_,rough,stock]=paint
    assert.equal(optical,stock===75?4:0)
    for(let i=0;i<4;i++){
      assert.equal(panel[4*i+2],stock)
      assert.equal(panel[4*i+3],Math.fround(rough))
      assert.equal(data.color[4*i+3],stock===75?Math.fround(.32):1)
      if(stock===74)assert.equal(Math.floor(-data.uv[2*i+1]),34)
      else assert.equal(data.uv[2*i+1],original[2*i+1])
    }
  }
})

test('the four profile elevations address the same measured cells as the skyline, retaining room UVs',()=>{
  for(const [width,depth,height,slot] of [[20,12,15,1],[23,28,130,255]]){
    const study={width,depth,height,slot}
    const full=new Works(),far=new Works()
    for(const [i,n] of [[0,[0,0,-1]],[1,[1,0,0]],[2,[0,0,1]],[3,[-1,0,0]]]){
      const wall=[[-.82,.91],[.73,.91],[.73,.07],[-.82,.07]].map(([x,y])=>
        [(n[0]||x)*width,y*height,(n[2]||x)*depth])
      if(i%2)full.g.face(wall,metal.grit(),n)
      else full.sheet(tile.offices,0xffffff,wall,n)
      elevationFace(far,wall,n,i,metal.grit(),study)
    }
    const original=Float32Array.from(full.g.content().uv)
    mapRoofs(full,study,1)
    const {data,panel}=finish(prepareWorks(full))
    const uv=far.g.content().uv
    assert.deepEqual(data.uv,original)
    for(let i=0;i<16;i++){
      const tag=-data.color[4*i+3]
      assert.ok(Number.isInteger(tag)&&tag>0&&tag<2**24)
      const u=tag/4096%1,v=.25+Math.floor(tag/4096)/8192
      assert.ok(Math.abs(u-(uv[2*i]+1.46)/.43)*size<=.125001)
      assert.ok(Math.abs(v+uv[2*i+1]+34)*size*pages<=.250001)
      assert.equal(panel[4*i+2],i%8<4?tile.offices:74)
    }
  }
})

test('real houses, towers and shared estate walls carry measured coverage without additional triangles',()=>{
  for(const family of [0,7,16,52,64,83])for(const level of [0,1]){
    const roof=roofStudy(family,0,...dimensions(family,0))
    const model=new Works()
    drawStreet(model,{theme:'ice',family,variant:0,level,roof})
    const count=model.g.idx.length
    const {data}=finish(prepareWorks(model))
    const {indices,position:p,normal,uv,color}=data
    assert.equal(indices.length,count)
    let visible=0,charted=0
    for(let j=0;j<count;j+=3){
      const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
      const i=Math.abs(normal[a])>Math.abs(normal[a+2])?0:2,t=2-i
      if(Math.abs(normal[a+i])<.65||p[a+i]*normal[a+i]<(i?roof.depth:roof.width)*.32)continue
      const area=Math.abs((p[b+t]-p[a+t])*(p[c+1]-p[a+1])-(p[c+t]-p[a+t])*(p[b+1]-p[a+1]))
      visible+=area
      const v=uv[2*indices[j]+1]
      if(color[4*indices[j]+3]<0 || v< -33.99&&v> -35.01)charted+=area
    }
    assert.ok(visible>100&&charted/visible>(level ? .30 : .55),family+'/'+level+' projected wall share '+charted/visible)
  }
})

test('all occupied floors use an independent roof cell and preserve real stock and measurements',()=>{
  const all=new Set()
  for(let f=0;f<familyLimit;f++)for(let k=0;k<(f<9||f>=82&&f<90?4:1);k++){
    const item=roofStudy(f,k,30,20,50)
    assert.ok(item.slot<256&&!all.has(item.slot))
    all.add(item.slot)
  }
  // A two-level stepped roof with one raised plant room. The glass
  // retains its own stock even where it covers the lower roof.
  const drawing=()=>{
    const model=new Works()
    const sheet=(u,h,d,m)=>model.g.face([[-u,h,-d],[u,h,-d],[u,h,d],[-u,h,d]],m,[0,1,0])
    sheet(16,20,16,metal.grit())
    sheet(6,24,6,metal.enamel())
    sheet(1,25,1,metal.glass())
    return model
  }
  const field=album()
  const study=roofStudy(82,3,16,16,25)
  survey(field,drawing(),study)
  for(const tier of [0,1,2]){
    // drawStreet installs one composed stock writer per drawing. Feeding
    // an earlier tier's roof chart into the next would preclaim the deck.
    const model=drawing()
    const {finish,uv,pos}=model.g.content(), old=uv.slice()
    const stock=new Float32Array(pos.length/3*4)
    for(let j=0;j<finish.length;j+=2){
      stock[2*j+2]=finish[j+1]
      stock[2*j+3]=finish[j]
    }
    const out=stock.slice()
    mapRoofs(model,study,tier)
    model.chartStock(pos,out)
    for(let i=0;i<8;i++){
      assert.equal(out[i*4+2],stock[i*4+2])
      assert.equal(out[i*4+3],stock[i*4+3])
      assert.equal(Math.floor(-out[i*4+1]),2+tier)
    }
    assert.deepEqual(out.slice(32),stock.slice(32))
    assert.deepEqual(uv,old)
    const read=(u,v)=>{
      const s=out[0]+(out[4]-out[0])*u
      const t=-out[1]-2-tier+(out[1]-out[9])*v
      const p=(Math.floor(t*size*pages)*size+Math.floor(s*size))*4+heightOffset
      return [(field[p]*256+field[p+1])*.1,field[p+2],field[p+3]]
    }
    assert.deepEqual(read(.5,.5),[25,0,255])
    assert.equal(read(.4,.4)[0],24)
    assert.equal(read(.30,.5)[0],20)
    assert.ok(read(.30,.5)[1]>read(.02,.5)[1],'plant room must shelter the edge of the lower roof')
    const heated=stock.slice()
    heated[0]=-1
    model.chartStock(pos,heated)
    assert.deepEqual(heated.slice(0,16),stock.slice(0,16).map((n,i)=>i===0?-1:n))
  }
})

test('a lamp reaches its deck and stops at a higher storey, only occupied glazing lights up',()=>{
  const study={slot:255,width:14,depth:14,height:22}
  const light=album(), g=new Works()
  const face=(m,x,y,z,w,d,normal=1)=>g.g.face(
    [[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]],m,[0,normal,0])
  const read=(x,z)=>light[4*((size-32+2*z)*size+size-32+2*x)+3]
  face(metal.grit(),0,15,0,14,14)
  face(metal.optic(),0,18,0,.55,.26,-1)
  face(metal.grit(),2,19,0,.49,4)
  // The light in a closed ground floor shop cannot light the membrane.
  face(metal.optic(),0,4,-12,4,.25,-1)
  face(metal.glass(),-8,16,9,2,2)
  face(metal.glass(),8,16,9,2,2)
  roofLight(g.g,g.g.pos.length/3-4)
  survey(light,g,study)
  assert.ok(read(1,0)>100&&read(-4,0)>0&&read(1,0)>read(-4,0))
  assert.equal(read(4,0),0)
  assert.equal(read(2,0),0)
  assert.equal(read(-8,9),0)
  assert.ok(read(8,9)>100)
  assert.equal(read(0,-12),0)
})

test('street commissions are deterministic, avoid immediate repeats and reserve civic addresses',()=>{
  function district(seed,use){
    const order=commissionsForStreet(), w=[7000,-4000,168,102,34,51,1,0,0,5,use,seed]
    return [-112,0,112].map(x=>order(w,[x,0,44,32,56,82,0,0]))
  }
  let institutions=0
  for(let seed=0;seed<250;seed++){
    const street=district(seed,4)
    assert.deepEqual(street,district(seed,4))
    assert.equal(new Set(street).size,3)
    assert.ok(street.filter(x=>x===3).length<=1)
    if(street.includes(3))institutions++
    for(const use of [7,11]) assert.deepEqual(new Set(district(seed,use)),new Set([0,1,2]))
  }
  assert.ok(institutions>20 && institutions<200)
})

test('each commission keeps its architectural outline, lease and roof across drawing levels',t=>{
  const full=process.env.ROOF_SURVEY==='1'
  const families=new Set(), names=new Set()
  let tested=0, houses=0, roofs=0
  const peaks=[0,0,0]
  for(let role=0;role<8;role++){
    const [u,v,h]=commons[role]
    for(let edition=0;edition<4;edition++){
      const plan=drawing(role,edition)
      assert.ok(!names.has(plan.name))
      names.add(plan.name)
      const footprint=JSON.stringify(plan.houses.map(row=>row[3]))
      assert.ok(!families.has(footprint))
      families.add(footprint)
      if(edition)assert.equal(plan.houses.length,plan.roofs.length)
      houses+=plan.houses.length
      roofs+=plan.roofs?.filter(Boolean).length??0
      const versions=full?[0,1,2]:[0]
      const climates=full?['alpine','badlands','ice']:['alpine']
      for(const lod of versions)for(const theme of climates){
        const works=new Works()
        issue(works,theme,role,lod,edition)
        const {pos,norm,finish}=works.g.content(),indices=works.g.idx
        const label=[plan.name,theme,lod].join(' / ')
        assert.ok(indices.length&&indices.length%3===0&&norm.every(Number.isFinite),label)
        peaks[lod]=Math.max(peaks[lod],indices.length/3)
        let high=-Infinity
        for(let k=0;k<pos.length;k+=3){
          const x=pos[k],y=pos[k+1],z=pos[k+2]
          if(!(Math.abs(x)<=u+.001 && Math.abs(z)<=v+.001 && y>=-.18 && y<=h+.001))
            assert.fail(label+' outside lease '+[x,y,z])
          if(finish[k/3*2+1]===75)assert.fail(label+' needs a separate transparent pass')
          high=Math.max(high,y)
        }
        assert.ok(high>h*.84,label+' missing principal roof, reached '+high)
        for(let j=0;j<indices.length;j+=3){
          const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
          const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
          const p=pos[c]-pos[a],q=pos[c+1]-pos[a+1],r=pos[c+2]-pos[a+2]
          if(!(Math.hypot(y*r-z*q,z*p-x*r,x*q-y*p)>1e-8))
            assert.fail(label+' collapsed triangle '+j/3)
        }
        tested++
      }
    }
  }
  t.diagnostic(tested+' drawings, '+houses+' wings and '+roofs+' commissioned roofs plus original stock, peak triangles '+peaks.join('/'))
})

test('large roof uses keep a walkable setback from parapets and the inner lift house',()=>{
  const full=process.env.ROOF_SURVEY==='1'
  for(const theme of full?['ice','badlands','alpine']:['alpine'])for(const lod of full?[0,1,2]:[1]){
    for(const edition of [1,2,3])for(const role of [6,7]){
      const d=district(new Works(),theme,role,lod,edition)
      const {pos}=d.t
      for(const [i,row] of d.plan.houses.entries()){
        const b=house(d,row,i)
        if(!b.open)continue
        const {x,z,w,r,s,c}=lot(b),start=pos.length
        grand(section(b,w,r))
        for(let j=start;j<pos.length;j+=3){
          const u=pos[j],h=pos[j+1],v=pos[j+2]
          const a=x+u*c+v*s,l=z+v*c-u*s
          const gap=Math.max(Math.abs(u)-w,Math.abs(v)-r)
          if(h>b.hi+.001||h<b.top-.055||gap<1.12)assert.fail(d.plan.name+' lift house '+i)
          for(let k=0;k<b.outline.length;k++){
            const [p,q]=b.outline[k],[f,g]=b.outline[(k+1)%b.outline.length]
            const edge=((a-p)*(g-q)-(l-q)*(f-p))/Math.hypot(g-q,f-p)
            if(edge<1.21)assert.fail(d.plan.name+' parapet '+i+' only '+edge+'m')
          }
        }
      }
    }
  }
})
