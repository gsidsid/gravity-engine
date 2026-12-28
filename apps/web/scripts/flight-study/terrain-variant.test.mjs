import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {installVariant,selectVariant,variantSource} from './terrain-variant.mjs'
import {terrainNoise} from './terrain-noise.mjs'

test('whole mesh guards reject missing depths, contact water, transition and mixed climates',()=>{
  for(const k of ['dry','near','far','mild'])assert.equal(!!selectVariant({},k),false)
  assert.ok(selectVariant({pool:5},'dry'))
  for(const pool of [null,-1,6,Infinity])assert.equal(selectVariant({pool},'dry'),false)
  assert.equal(selectVariant({pool:0,contact:true},'dry'),false)
  assert.ok(selectVariant({farthest:318},'near'))
  assert.equal(selectVariant({farthest:319},'near'),false)
  assert.ok(selectVariant({charted:true,nearest:422},'far'))
  assert.equal(selectVariant({charted:true,nearest:421},'far'),false)
  assert.ok(selectVariant({lowK:277.5},'mild'))
  assert.equal(selectVariant({lowK:277},'mild'),false)
})

test('diagnostic cuts have unique anchors in authored sources',()=>{
  const source=file=>readFileSync(new URL('../../src/sandbox/'+file+'.ts',import.meta.url),'utf8')
  const text=source('land/ground')+source('land/arctic')+source('light/ground').replace("before('  sown=uint(landed);',",'')
  for(const kind of ['dry','near','far','mild','frost-bounds','clump-bounds','noise-packed','control','no-material','no-clumps','no-frost','no-chart','no-noise','no-hash','no-rock','no-roof']){
    assert.notEqual(variantSource(text,kind),text)
    assert.throws(()=>variantSource(text+text,kind),/Unknown shader/)
  }
  const flags=[]
  const measured=variantSource(text.slice(text.indexOf('export const fragmentSource')),'census',flags)
  assert.equal(flags.length,31)
  assert.equal(new Set(flags).size,31)
  assert.match(measured,/void main\(\)\{observeTerrain_\(\)/)
})

test('all terrain families use the same exact packed gradients as the isolated shader',()=>{
  const raw=readFileSync(new URL('../../src/sandbox/land/ground.ts',import.meta.url),'utf8')
    .replaceAll(';',';\n')
  class GL{shaderSource(shader,text){shader.text=text}}
  const window={},source=runInNewContext(`(${terrainNoise})();(${variantSource})`,{WebGL2RenderingContext:GL,window})
  const gl=new GL()
  for(const variant of ['general','ALPINE_TILE','NO_DESERT_TILE','WARM_TILE','DUNE_TILE']){
    for(const contact of [true,false]){
      const rawProgram='#define '+(contact?'CONTACT_GROUND':'TILED')+'\n#define '+variant+'\n'+raw
      const expected={}
      gl.shaderSource(expected,rawProgram)
      for(const mode of ['noise-packed','no-hash','no-noise'])assert.equal(selectVariant({variant,contact},mode),true)
      const packed=source(rawProgram,'noise-packed')
      assert.notEqual(packed,rawProgram)
      assert.equal(packed,expected.text)
      const cut=source(rawProgram,'no-hash')
      assert.match(cut,/vec2 lots\(ivec2 c\)\{return vec2\(0\.\);\}/)
      assert.ok(cut.includes('float lot(ivec2 c){')&&cut.includes('vec2 a=lots(c),b=lots('))
      assert.ok(cut.includes('float seen=1.-smoothstep(.3,.75,tread/cell);'))
    }
  }
  assert.equal(window.__terrainNoise.replaced,10)
  assert.throws(()=>source(raw.replace('2246822519u','2246822521u'),'noise-packed'),/Unknown shader near lots/)
})

test('four packed gradient lanes preserve order, signed cells, wraparound and changing seeds',()=>{
  const A=1597334673,B=3812015801
  const finish=value=>{
    let h=Math.imul(value,A)
    h=Math.imul(h^(h>>>15),2246822519)
    return (h^(h>>>13))>>>0
  }
  const axis=[-2147483648,-100001,-1,0,1,175237,2147483646]
  for(const x of axis)for(const y of axis)for(const seed of [0,1,2026,0x89abcdef,0xffffffff]){
    const loX=Math.imul(x,A),loY=Math.imul(y,B),hiX=(loX+A)>>>0,hiY=(loY+B)>>>0
    const xx=[loX^seed,hiX^seed],yy=[loY,hiY]
    const packed=[0,1,2,3].map(i=>finish(xx[i&1]^yy[i>>1]))
    const lots=(a,b)=>finish(Math.imul(a,A)^Math.imul(b,B)^seed)
    assert.deepEqual(packed,[lots(x,y),lots(x+1,y),lots(x,y+1),lots(x+1,y+1)])
  }
})

test('clump rectangle retains every possible positive component, including pushed cells in row four',()=>{
  const f=Math.fround
  let positive=0,removed=0,outer=0
  for(const raw of [0,.00001,.25,.34,.49,.5,.66,.75,.99999]){
    const x=f(raw)
    for(let j=-512;j<=512;j++){
      const warp=j/64
      const center=f(f(x-.5)+f(f(.7)*warp))
      const reach=f(f(1.16)+.5*Math.max(0,Math.abs(warp)-1))
      const lo=Math.min(2,Math.max(-1,Math.ceil(f(center-reach))))
      const hi=Math.min(2,Math.max(-1,Math.floor(f(center+reach))))
      for(let cell=-1;cell<=2;cell++){
        if(cell<lo||cell>hi)removed++
        for(const width of [.2,.21,.35,.49,.69,.7])for(const hash of [-.5,-.49,-.15,0,.15,.49,.5]){
          const d=f(f(f(f(f(x-cell)-.5)-f(hash*f(.9)))/f(width))+warp)
          if(f(1-f(d*d))<=0)continue
          positive++
          if(cell===2)outer++
          assert.ok(cell>=lo&&cell<=hi)
        }
      }
    }
  }
  assert.ok(removed&&positive&&outer)
  const raw=readFileSync(new URL('../../src/sandbox/land/ground.ts',import.meta.url),'utf8')
  const trial=variantSource(raw.replaceAll(';',';\n'),'clump-bounds')
  assert.ok(trial.includes('for(int oy=lo_.y;oy<=hi_.y;oy++)for(int ox=lo_.x;ox<=hi_.x;ox++)'))
  assert.ok(trial.includes('if(rise>top.x)top='))
  assert.throws(()=>variantSource(raw.replace('r=.2+.5*r*r;','r=.2+.7*r*r;'),'clump-bounds'),/Unexpected clump/)
})

test('yearly diagnostic accepts split statements and leaves the seasonal mean intact',()=>{
  const season='float mean=200.+127.5*lasting.w;'
  const input='float yearly(){return 200.+127.5*lasting.w;\n}\n'+season
  assert.equal(variantSource(input,'no-frost'),'float yearly(){return 277.5;}\n'+season)
  assert.throws(()=>variantSource(input.replace('200.','201.'),'no-frost'),/Unknown shader/)
})

test('cold cuts isolate the intersection, later gradients, heath and bare patches across both mesh kinds',()=>{
  const authored=readFileSync(new URL('../../src/sandbox/land/ground.ts',import.meta.url),'utf8')
  const raw=authored.slice(authored.indexOf('export const fragmentSource')).replaceAll(';',';\n')
  const treatments=['no-meet','no-mounds','no-heath','no-silt']
  const branches=['p.xz=meet(p.xz,v,n,form,footing);','if(form.mound>.01&&footing<1.5){',
    'if(grown>.02){','if(bare>.02){']
  const rewrite=runInNewContext(`(${variantSource})`)
  for(const [i,mode] of treatments.entries()){
    const probe=rewrite(raw,mode)
    for(const [j,s] of branches.entries())assert.equal(probe.includes(s),i!==j)
    assert.equal(probe.includes('float bare=smoothstep(-.03,.05,boils(home.p)+'),mode!=='no-silt')
    for(const kept of ['shaded=past(p.xz,n,form,footing);','vec3 low_=tundra(','mere.mound*=still;'])
      assert.ok(probe.includes(kept))
    assert.throws(()=>rewrite(raw+raw,mode),/Unknown shader/)
  }
  for(const contact of [true,false])for(const variant of ['ALPINE_TILE','NO_DESERT_TILE','general','WARM_TILE','DUNE_TILE']){
    for(const mode of [...treatments,'no-frost'])
      assert.equal(selectVariant({variant,contact},mode),!['WARM_TILE','DUNE_TILE'].includes(variant))
    for(const mode of ['footing-3cm','frost-census'])assert.equal(selectVariant({variant,contact},mode),true)
  }
  const flags=[]
  const counts=rewrite(raw,'frost-census',flags)
  assert.equal(flags.length,15)
  assert.equal(new Set(flags).size,15)
  assert.ok(flags.includes('footing under 3cm')&&flags.includes('cold soil')&&flags.includes('heath'))
  assert.ok(counts.includes('if(footing<.03)observed_|=')&&counts.includes('if(bare>.02)observed_|='))
  const floor=rewrite(raw,'footing-3cm')
  assert.equal(floor.replace('float footing=max(.03,max(min(length(px),length(py)),.4*max(length(px),length(py))));',
    'float footing=max(min(length(px),length(py)),.4*max(length(px),length(py)));'),raw)
  assert.notEqual(floor,raw)
  class GL{shaderSource(){}attachShader(){}}
  const window={}
  runInNewContext(`(${installVariant})('no-meet,no-mounds,no-heath,no-silt,footing-3cm,frost-census','all',${selectVariant},${variantSource})`,
    {window,WebGL2RenderingContext:GL})
  assert.deepEqual(Array.from(window.__terrainSwap(new GL(),{}).trials,t=>t.strict),[false,false,false,false,true,false])
})

test('moss-sun applies only the production sun shortcut to the original launch shader',()=>{
  const src=readFileSync(new URL('../../src/sandbox/land/arctic.ts',import.meta.url),'utf8')
  const sun=src.slice(src.indexOf('float past('))
  const choose=active=>sun.replace(/#ifdef ALPINE_TILE([^#]*?)(?:#else([^#]*?))?#endif/g,
    (_,yes,no)=>active?yes:no??'')
  const compact=text=>text.replace(/\/\/[^\n]*/g,'').replace(/\s+/g,'')
  const prior=choose(false)
  const trial=variantSource(prior,'moss-sun')
  assert.equal(compact(trial),compact(choose(true)))
  assert.notEqual(compact(trial),compact(prior))
  assert.ok(selectVariant({variant:'ALPINE_TILE'},'moss-sun'))
  assert.equal(selectVariant({variant:'general'},'moss-sun'),false)
})

test('moss sun bound leaves every reachable occluder in the original order',()=>{
  assert.equal(selectVariant({variant:'general'},'frost-bounds'),false)
  assert.ok(selectVariant({variant:'ALPINE_TILE'},'frost-bounds'))
  // For a fixed starting height the highest possible sample is zero.
  // Exercise both sides of the grazing and first-sample limits.
  let shadow=0,cleared=0
  for(const mound of [.011,.12,.24,.8,1])for(const share of [1e-10,.05,.25,.75,1]){
    for(const climb of [-.5,.0199,.02,.021,.065,.14,.45,.77,1]){
      for(const here of [0,.2,.5,.8,1])for(const other of [-1,-.6,0]){
        let old=0,next=0
        const bound=.3*mound*share,h=-bound*here
        let done=.309*climb+.011>.301*mound*share
        for(let i=1;i<=4&&climb>=.02;i++){
          const t=.26*i*i+.05,dark=(other*bound-h-climb*t-.012)/(.02+.05*t)
          old=Math.max(old,dark)
          if(h+climb*t+.011>0)done=true
          if(!done)next=Math.max(next,dark)
          else cleared++
        }
        assert.equal(next,old)
        if(next>0)shadow++
      }
    }
  }
  assert.ok(shadow&&cleared)
})

test('serialized stock and trial carry active uniforms per draw and restore original program even after errors',()=>{
  const live={name:'stock'},seq=[],values={},deleted=[]
  let current=live,v=17
  const fields=[['landed',1,1],['world',2,1],['maps[0]',3,2]]
  class GL{
    CURRENT_PROGRAM='active';ACTIVE_ATTRIBUTES='attributes';ACTIVE_UNIFORMS='uniforms'
    ACTIVE_UNIFORM_BLOCKS='blocks';INT=1;FLOAT_MAT4=2;SAMPLER_2D=3
    shaderSource(shader,text){shader.text=text}
    attachShader(program,shader){program.text=(program.text??'')+shader.text}
    getParameter(k){assert.equal(k,'active');return current}
    createShader(){return {}}
    createProgram(){return {}}
    deleteProgram(p){deleted.push(p)}
    getProgramParameter(p,k){return {attributes:1,uniforms:fields.length,blocks:0}[k]??true}
    getActiveAttrib(){return {name:'position'}}
    getAttribLocation(){return 6}
    bindAttribLocation(_,i,name){assert.equal(i,6);assert.equal(name,'position')}
    compileShader(){}linkProgram(){}deleteShader(){}getShaderParameter(){return true}
    getShaderInfoLog(){}getProgramInfoLog(){}
    getActiveUniform(_,j){const [name,type,size]=fields[j];return {name,type,size}}
    getUniformLocation(owner,name){return {owner,name}}
    getUniform(owner,b){assert.equal(owner,live);return b.name+v}
    uniform1i({owner,name},value){assert.equal(owner,current);values[name]=value}
    uniformMatrix4fv({owner,name},transpose,value){assert.equal(transpose,false);assert.equal(owner,current);values[name]=value}
    useProgram(p){current=p}
  }
  const window={}
  runInNewContext(`(${installVariant})('dry,near,control','ALPINE_TILE',${selectVariant},${variantSource})`,
    {window,WebGL2RenderingContext:GL,performance})
  const gl=new GL()
  for(const text of ['landPoint=vertex;','vec3 p=landPoint;sown=uint(landed);if(pooled>-.45){}']){
    const shader={}
    gl.shaderSource(shader,text)
    gl.attachShader(live,shader)
  }
  const swap=window.__terrainSwap(gl,{})
  for(let i=0;i<3;i++){
    v=17+i
    swap.scan(i,{id:i,variant:'ALPINE_TILE',pool:i===1?6:5,farthest:200})
  }
  const [dry,near,control]=swap.trials
  swap.begin(dry)
  assert.equal(dry.calls,2)
  assert.equal(dry.programs.length,1)
  const draw=function(...args){
    assert.equal(this,gl)
    seq.push([current===live?'stock':current.text.includes('if(false)')?'trial':'clone',args[0],{...values}])
  }
  swap.draw(0,0,draw,[11])
  swap.draw(1,1,draw,[12])
  swap.draw(2,1,draw,[13])
  assert.deepEqual(seq.map(([arm,n])=>[arm,n]),[['clone',11],['stock',12],['trial',13]])
  assert.equal(seq[0][2].world,'world17')
  assert.deepEqual(seq[2][2],{world:'world19',landed:'landed19','maps[0]':'maps[0]19','maps[1]':'maps[1]19'})
  assert.throws(()=>swap.draw(2,0,()=>{throw Error('broken')},[]),/broken/)
  assert.equal(current,live)
  swap.end()
  assert.throws(()=>swap.begin(near),/Unknown shader/)
  swap.end()
  swap.begin(control)
  swap.draw(1,1,draw,[14])
  assert.equal(control.calls,3)
  assert.equal(seq[3][2].landed,'landed18')
  swap.end()
  assert.equal(deleted.length,2)
  assert.equal(current,live)
})
