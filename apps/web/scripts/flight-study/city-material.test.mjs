import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {installWallStudy,estimateWall} from './city-material.mjs'
import {compareSurfaces} from './hidden-page.mjs'

const groups='all,stock,panes,skin,grain,fabric,lighting,finish'
const shader='#version 300 es\n'+['CITY_OPAQUE','CITY_COVER','THIN_INSTANCES','WALL_PANES','LUMEN','PORT_FACE','SHADER_NAME fragment:default']
  .map(k=>'#define '+k+'\n').join('')+`void main(void) {
if(stock>=64){}
else if(code>=0.){}
else if(vDiffuseUV.y< -3.5&&vDiffuseUV.y> -23.08){}
else if(vDiffuseUV.y<0.){}
else {if(portPane(vDiffuseUV)){}
else if(id==12||id>=30){}
else {vec3 T,B;}}
if(kindOut<1.5){
Skin skin=lumenSkin(layer,lumenP,n,dpx,dpy,scale);
if(stockRough>=0.){
if(stock>=76 && stock<=79 && n.y>.76){}
}
if (px<2.4) {
if (roof && (poured || stock==68)) {}
}
}
#undef lumenSkin
{
vec3 nCity=normalize(vNormalW);
}
#define CUSTOM_FRAGMENT_MAIN_END
}`

test('patch only the matching fragment and the requested omission groups',()=>{
  const {inject}=installWallStudy(groups)
  const full=inject(shader)
  assert.equal(full.match(/uniform highp int flightLabWallMode29;/g).length,1)
  assert.equal(full.match(/flightLabWallId29=ivec2\(\d,/g).length,7)
  assert.match(full,/flightLabWallMode29!=9/)
  assert.match(full,/flightLabWallMode29==7/)
  assert.match(full,/flightLabWallBits29\|=8;/)
  assert.match(full,/flightLabWallMode29==1\?43\.:211\./)
  assert.doesNotMatch(installWallStudy('tags').inject(shader),/flightLabWallMode29[!=]=[3-9]/)
  assert.doesNotMatch(installWallStudy('stock').inject(shader),/flightLabWallMode29==5/)
  assert.throws(()=>inject(full),/collision/)
  assert.throws(()=>inject(shader.replace('vec3 T,B;','')),/single/)
  assert.throws(()=>inject(shader+'\nvec3 T,B;'),/single/)
  assert.throws(()=>inject(shader+' discard;'),/unsafe/)
  assert.throws(()=>installWallStudy('stock,stock'))
  assert.throws(()=>installWallStudy('constructor'))
  for(const wrong of ['CITY_COVER','CITY_OPAQUE','LUMEN','WALL_PANES','PORT_FACE','THIN_INSTANCES','fragment:'])
    assert.equal(inject(shader.replace(wrong,'other')),undefined)
})

const planes=()=>[new Float32Array(12),new Uint8Array(12),new Uint8Array(12),new Uint8Array(12),
  new Uint8Array(new Float32Array([.5,.25,.125]).buffer)]
function sample(){
  // First stock pixel has layered finishes. The middle non-wall pixel
  // deliberately has the exact same bytes as a positive stock tag.
  const stock=planes()
  stock[3].set([0,0,0,1,1,72,7,43,0,0,0,2])
  const tags=value=>new Uint8Array([1,72,7,value,1,72,7,43,5,4,0,value])
  return {stock,a:tags(43),b:tags(211)}
}
test('two independent tags reject background collisions and count overlapping treatments once per pixel',()=>{
  const {stock,a,b}=sample(),{census,changes}=installWallStudy(groups)
  const depth=new Float32Array(stock[4].buffer)
  const tally=census(a,b,stock[3],depth)
  assert.equal(tally.winning,2)
  assert.deepEqual(tally.branches,{stock:1,panes:1})
  assert.deepEqual(tally.sheets,{'stock/72':1,'panes/4':1})
  assert.deepEqual(tally.features,{skin:1,finish:1,fabric:1})
  assert.equal(tally.eligible.grain,1)
  assert.equal(tally.eligible.lighting,2)
  const changed=stock.map(x=>x.slice())
  changed[0][0]=1;changed[0][2]=2;changed[1][3]=3
  assert.deepEqual(changes('fabric',stock,changed,a,b),{pixels:1,changed:[1,1,0,0]})
  const spill=changes('panes',stock,changed,a,b)
  assert.equal(spill.pixels,0)
  assert.equal(spill.spill.pixels,1)
  assert.deepEqual(spill.spill.branches,{'stock/72':1})
  assert.deepEqual(spill.spill.changed,[1,1,0,0])
  changed[2][4]=1
  assert.throws(()=>changes('all',stock,changed,a,b),/escaped/)
  changed[4][0]^=1
  assert.throws(()=>changes('all',stock,changed,a,b),/depth/)
  const flip=b.slice()
  flip[1]++
  assert.throws(()=>census(a,flip,stock[3],depth),/invalid/)
  depth[2]=1
  assert.throws(()=>census(a,b,stock[3],depth),/invalid/)
})

function replay(fail=false){
  const {stock:original,a,b}=sample(),next=planes()
  const program={},prior={},wall={},window={}
  let current=prior,mode=0
  class GL{
    shaderSource(s,text){s.code=text}
    attachShader(){}
    getParameter(){return current}
    useProgram(p){current=p}
    getUniformLocation(){return {}}
    getUniform(){return 0}
    uniform1i(_,v){assert.equal(current,program);mode=v}
  }
  const gl=new GL(),report={done:true,calls:3,errors:[],rounds:1,covered:3,size:[3,1],families:{WALL_PANES:1}}
  runInNewContext('('+installWallStudy.toString()+')("all,stock")',{window,WebGL2RenderingContext:GL})
  gl.shaderSource(wall,shader)
  assert.match(wall.code,/flightLabWallMode29/)
  gl.attachShader(program,wall)
  const part={effect:{getPipelineContext:()=>({program})},getMesh:()=>({
    metadata:{streetWall:true,streetInstances:true},hasThinInstances:true,
  })}
  const group={_opaqueSubMeshes:{data:[part],length:1}}
  const capture=()=>{
    assert.equal(current,prior)
    original.forEach((p,i)=>next[i].set(p))
    if(mode===1||mode===2)next[3].set(mode===1?a:b)
    if(mode===3||mode===4)next[3][3]=0
    if(mode===3)next[3][11]=0
    if(mode===4&&fail==='spill')next[3][11]++
    if(mode===4&&fail===true)next[4][0]++
    return {calls:3,elapsedMs:mode?6:10,submitMs:1}
  }
  try{window.__cityMaterialStudy({gl,group,report,rounds:1,original,next,capture,compare:compareSurfaces})}
  finally{assert.equal(current,prior);assert.equal(mode,0)}
  return structuredClone(report)
}

test('serialized wall controls restore their uniforms and require stable matched sequences',()=>{
  const r=replay(),estimate=estimateWall(r,'all,stock')
  assert.equal(estimate.result.stock.pixels,1)
  assert.equal(estimate.result.all.pixels,2)
  assert.equal(estimate.result.stock.meanSavedMs,4)
  assert.throws(()=>replay(true),/depth/)
  const partial=estimateWall(replay('spill'),'all,stock')
  assert.match(partial.result.stock.rejected,/other wall branches/)
  assert.equal(partial.result.stock.meanSavedMs,undefined)
  assert.equal(partial.result.all.meanSavedMs,4)
  for(const change of [x=>x.complete=false,x=>x.rows.pop(),x=>x.rows[0].calls--,
    x=>x.rows[0].omit=true,x=>x.census.winning++,x=>x.arms.stock.pixels++,x=>x.arms.stock.changed[0]+=2]){
    const edit=structuredClone(r)
    change(edit.wall)
    assert.throws(()=>estimateWall(edit,'all,stock'))
  }
})
