import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {contactPrograms,contactError} from './terrain-resolve-page.mjs'
import {packedContact} from './terrain-resolve-packed.mjs'
import {resolveSource,resolveResults} from './terrain-resolve.mjs'

test('full-rate contact preserves original derivatives and geometry before the resolve',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const load=path=>server.ssrLoadModule('/src/sandbox/'+path+'.ts')
    const input=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    for(const climate of ['DUNE_TILE','ALPINE_TILE']){
      const stamp='#define CONTACT_GROUND\n#define PRIME_CONTACT\n#define '+climate+'\n'
      for(const text of [input,input.replaceAll(';',';\n').replaceAll('varying ','in ').replaceAll('gl_FragColor','glFragColor')]){
        const fs=stamp+text,{store,load:read,mark}=contactPrograms(fs)
        assert.equal(store.length,2)
        assert.equal(read.match(/texelFetch\(record_/g)?.length,8)
        assert.equal(read.match(/void main\(/g)?.length,1)
        assert.ok(read.includes('vec3 ddx=footX_,ddy=footY_;'))
        assert.ok(read.includes('if(rec0_.w==0.)discard;'))
        assert.ok(read.includes('contactDepth(p.xz)'))
        assert.ok(read.includes('void evaluateContact_()'))
        assert.ok(store[0].includes('vec4(dFdx(landPoint),biome.w)'))
        assert.ok(store[0].includes('vec4(dFdy(landPoint),dry.y)'))
        assert.ok(store[1].includes('max(fired.x,lasting.x)'))
        assert.ok(mark.includes('lumenMeta=vec4(0.,1.,1.,1.);'))
        const reduced=packedContact({load:read,mark})
        assert.equal(reduced.store.length,1)
        assert.ok(reduced.store[0].includes('floatBitsToUint(landPoint)'))
        assert.ok(reduced.load.includes('uintBitsToFloat(pos_.xyz)'))
        assert.ok(reduced.load.includes('usampler2DArray record_;'))
        assert.equal(reduced.load.match(/texelFetch\(record_/g)?.length,4)
        assert.equal(reduced.load.match(/void main\(/g)?.length,1)
        assert.throws(()=>contactPrograms('#define CUT\n'+fs),/Unproven/)
        assert.throws(()=>contactPrograms(fs.replace('dFdx(p),ddy=dFdy(p)','dFdx(pos),ddy=dFdy(pos)')),/anchor/)
        assert.throws(()=>contactPrograms(fs.replace('landPoint,eye;','landPoint,head;')),/contact inputs/)
      }
    }
    assert.throws(()=>contactPrograms(input),/Unproven/)
    assert.throws(()=>contactPrograms('#define CONTACT_GROUND\n'+input),/Unproven/)
  }finally{await server.close()}
})

test('held diagnostic intercepts the release stream only after saving its production depth seed',()=>{
  const code=resolveSource({site:'dune',query:'dune'},60,3)
  assert.doesNotThrow(()=>new Function(code))
  const first=code.indexOf('const restore=(function saveSeed')
  assert.ok(first>0&&first<code.indexOf('read(original)'))
  assert.equal(code.match(/return \(function resolveContact/g)?.length,1)
  assert.ok(code.includes('gl.framebufferTextureLayer(drawTarget,a,record,0,4*i+j)'))
  assert.ok(code.includes('raw.drawArrays.call(gl,gl.TRIANGLES,0,3)'))
  assert.ok(code.includes('if(tracking&&resolveHook?.(name,original,args,program))return;'))
  const packed=resolveSource({site:'forest',query:'forest&day=7',packed:true},60,2)
  assert.doesNotThrow(()=>new Function(packed))
  assert.ok(packed.includes('function packedContact('))
  assert.ok(!code.includes('function packedContact('))
})

function complete(){
  const sample=key=>({key,wall:key==='stock'||key==='clone'?30:23,gpu:key==='stock'||key==='clone'?27:21,submit:1,error:{changed:key==='mark'?340:0}})
  const arms=['clone','mark','frozen','live'].map((key,pos)=>({key,pairs:[0,1].map(i=>
    ((pos+i)%2?[key,'stock','stock',key]:['stock',key,key,'stock']).map(sample))}))
  const resolve={restored:true,winners:340,pending:0,timer:true,programs:Array(5),arms,
    warmup:['stock','clone','mark','live','frozen','stock'].map(sample)}
  return {report:{done:true,covered:400,size:[512,288],errors:[],resolve},viewport:{width:512,height:288},
    options:{site:'dune',query:'dune'},gpu:'hardware',routeErrors:[],rounds:2,at:4,
    frame:{active:true,whole:true,low:true,index:4,tiles:{covered:true},mission:'dune',theme:'dune',
      level:1,requested:1,projection:[1],view:[1],output:[512,288],render:[512,288]}}
}

test('a low-byte normal carry and an opposite normal have different angular errors',()=>{
  const a=[null,new Uint8Array([127,128,255,0,128,128,0,0]),new Uint8Array(8),new Uint8Array(8)]
  const b=structuredClone(a)
  b[1].set([128,128,0,0,255,255,255,255])
  b[2][4]=255
  const carry=contactError(a,b,[1,0])
  assert.ok(carry.peakDeg>0&&carry.peakDeg<.01)
  assert.equal(carry.overTenth,0)
  assert.equal(carry.peakAlbedo,0)
  const flipped=contactError(a,b,[0,1])
  assert.ok(flipped.peakDeg>179.9)
  assert.equal(flipped.overFive,1)
  assert.equal(flipped.peakAlbedo,1)
  assert.throws(()=>contactError(a,b,[0,0]),/Empty/)
})

test('both bracket orders preserve sign and reject missed, disjoint or reordered trials',()=>{
  const result=resolveResults(complete())
  assert.deepEqual(result.live.pairs.map(p=>p.gpuSaved),[6,6])
  assert.deepEqual(result.frozen.pairs.map(p=>p.wallSaved),[7,7])
  assert.ok(result.clone.pairs.every(p=>p.gpuSaved===0))
  for(const mutate of [
    r=>r.pending++,r=>r.disjoint=true,r=>r.winners=0,r=>r.restored=false,
    r=>r.arms[0].pairs[1][0].key='stock',r=>r.arms[2].pairs.pop(),
    r=>r.arms[3].pairs[0][1].gpu=NaN,r=>r.warmup[1].error.changed=1,
    r=>r.warmup[2].error.changed=0,
  ]){
    const log=complete()
    mutate(log.report.resolve)
    assert.throws(()=>resolveResults(log))
  }
})
