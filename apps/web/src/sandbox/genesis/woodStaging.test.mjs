import assert from 'node:assert/strict'
import test from 'node:test'
import {woodStaging} from './woodStaging.ts'

function fixture(allocate=true){
  const body={},branch={},writes=[],buffers=[],reports=[]
  let bound,texture,pixels,lost,freed=0
  const gl={
    TEXTURE_2D:1,PIXEL_UNPACK_BUFFER:2,STREAM_DRAW:3,RG:4,RGBA_INTEGER:5,UNSIGNED_BYTE:6,UNSIGNED_INT:7,
    createBuffer(){return allocate?{}:null},
    deleteBuffer(b){assert.ok(b);freed++},
    bindBuffer(target,b){assert.equal(target,2);bound=b},
    bufferData(target,src,hint){
      assert.ok(bound)
      assert.deepEqual([target,hint],[2,3])
      pixels=src.slice()
      buffers.push(pixels.byteLength)
    },
    texSubImage2D(target,level,x,y,w,h,format,type,offset){
      assert.ok(bound)
      assert.deepEqual([target,level],[1,0])
      assert.ok(texture===body||texture===branch)
      assert.equal(offset%4,0)
      assert.deepEqual([format,type],texture===body?[4,6]:[5,7])
      const count=w*h*(texture===body?2:16)
      writes.push([texture===body?'body':'branch',x,y,w,h,...pixels.slice(offset,offset+count)])
    },
  }
  const engine={_gl:gl,webGLVersion:2,
    onContextLostObservable:{add(cb){lost=cb;return {remove(){lost=null}}}},
    _unpackFlipY(v){assert.equal(v,false)},
    _bindTextureDirectly(t,tex){assert.equal(t,1);texture=tex},
    updateTextureData(t,data,x,y,w,h){
      writes.push([t===body?'body':'branch',x,y,w,h,...new Uint8Array(data.buffer,data.byteOffset,data.byteLength)])
    },
  }
  const stage=woodStaging(engine,[body,branch],(...a)=>reports.push(a))
  return {stage,writes,buffers,reports,gl,lose(){lost()},freed:()=>freed,clean:()=>!bound&&!texture}
}

test('worker views can be reused before upload, preserving destination order and byte offsets',()=>{
  for(const allocate of [true,false]){
    const f=fixture(allocate),body=new Uint8Array(12).fill(3),limb=new Uint32Array(8).fill(0x12121212)
    f.stage.write(0,body.subarray(4),2,7,2,2)
    f.stage.write(1,limb.subarray(4),0,6,1,1)
    body.fill(7);limb.fill(0)
    f.stage.write(0,body.subarray(8),2,7,2,1)
    body.fill(0)
    assert.equal(f.writes.length,0)
    f.stage.flush()
    f.stage.flush()
    assert.deepEqual(f.reports,[[3,28,allocate]])
    assert.deepEqual(f.buffers,allocate?[28]:[])
    assert.deepEqual(f.writes,[
      ['body',2,7,2,2,...Array(8).fill(3)],['body',2,7,2,1,7,7,7,7],
      ['branch',0,6,1,1,...Array(16).fill(18)],
    ])
    assert.ok(f.clean())
    f.stage.dispose()
    f.stage.dispose()
    assert.equal(f.freed(),Number(allocate))
  }
})

test('capacity flush is lossless and GL loss invalidates pending views',()=>{
  const f=fixture(),data=new Uint8Array(900)
  for(let i=0;i<1166;i++)f.stage.write(0,data,0,i%60,18,25)
  assert.deepEqual(f.buffers,[1165*900])
  f.stage.flush()
  assert.deepEqual(f.buffers,[1165*900,900])
  f.stage.write(0,data,0,7,18,25)
  f.lose()
  f.stage.write(0,data,0,8,18,25)
  f.stage.flush()
  assert.deepEqual(f.buffers,[1165*900,900,900])
  assert.equal(f.writes.at(-1)[2],8)
  assert.ok(f.clean())
  f.stage.dispose()
  assert.equal(f.freed(),1)
})

test('a full-width branch at the final dense row survives staging and fallback',()=>{
  const data=new Uint32Array(4*192)
  data[3]=192
  data[data.length-1]=0xfedcba98
  for(const allocate of [true,false]){
    const f=fixture(allocate)
    f.stage.write(1,data,0,2047,192,1)
    f.stage.flush()
    assert.deepEqual(f.writes,[['branch',0,2047,192,1,...new Uint8Array(data.buffer)]])
    assert.ok(f.clean())
    f.stage.dispose()
  }
})

test('an exception still releases the texture and pixel unpack buffer',()=>{
  const f=fixture()
  f.gl.texSubImage2D=()=>{throw Error('interrupted')}
  f.stage.write(0,new Uint8Array(4),0,0,2,1)
  assert.throws(()=>f.stage.flush(),/interrupted/)
  assert.ok(f.clean())
  f.stage.dispose()
  assert.equal(woodStaging({webGLVersion:1,_gl:f.gl},[]),undefined)
})
