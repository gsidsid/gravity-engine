import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {packSource,panelPairs,panelRuns,tilePanel} from './canopy-pack.mjs'
import {canopyScript,scoreCards} from './canopy-page.mjs'

const source='in float pick; void main(){crownTree=crownBare=0.;int pick_=int(pick+.5);}'
const indices=[0,1,2,0,2,3]
const vertices=new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0])

test('packed topology and address order for complete groups and odd tails',()=>{
  const p=tilePanel(vertices,indices)
  for(const n of [0,1,2,3,4,5,7,8,12,15,16,17,31,32,33,257,16383,16384,16385]){
    let calls=0,at=0
    panelRuns(n,true,(offset,width,copies)=>{
      calls++
      for(let i=0;i<copies;i++)for(let k=0;k<6*width;k++){
        const vertex=p.indices[k],slot=vertex>>2
        const id=offset+width*i+4*(slot>>2)+(slot&3)
        assert.equal(id,Math.floor(at/6))
        assert.equal(vertex&3,indices[at%6])
        for(let j=0;j<3;j++)assert.equal(p.corners[vertex*3+j],vertices[(vertex&3)*3+j])
        at++
      }
    })
    assert.equal(at,n*6)
    assert.equal(calls,Number(n>=16)+Number(n%16!==0))
  }
  assert.throws(()=>tilePanel(vertices,indices.slice().reverse()))
  assert.match(packSource(source),/gl_VertexID>>2/)
  assert.throws(()=>packSource(source+'// gl_InstanceID'))
})

test('packed comparison validates record IDs and outputs even offscreen',()=>{
  const a=new Float32Array(64*4)
  for(let i=0;i<4;i++)a.set([4,i,0,1,0,128],i*64)
  const b=a.slice()
  scoreCards({},a,b,[0,0,320,180],64,true)
  b[5]=127
  assert.throws(()=>scoreCards({},a,b,[0,0,320,180],64,true),/record/)
  b[5]=128;b[63]=1
  assert.throws(()=>scoreCards({},a,b,[0,0,320,180],64,true),/output/)
  const page={}
  runInNewContext(canopyScript('pack',4).content,{window:page,WebGL2RenderingContext:class{}})
  assert.equal(typeof page.__forestReview,'function')
})

test('stock timers preserve release source and draw arguments without rebinding',()=>{
  const window={__routeLog:{mode:'timed',sequence:1,frames:[{}],startup:{warm:{}}}}
  const calls=[]
  class MockGL{
    TRIANGLES=4
    QUERY_RESULT_AVAILABLE=1
    shaderSource(_s,v){assert.equal(v,source)}
    attachShader(){}
    useProgram(){}
    getExtension(){return {}}
    getParameter(){return false}
    createQuery(){return {}}
    beginQuery(){calls.push('begin')}
    endQuery(){calls.push('end')}
    getQueryParameter(_q,key){return key===1?true:2500000}
    deleteQuery(){calls.push('delete')}
    drawElementsInstanced(...args){calls.push(args)}
  }
  runInNewContext(canopyScript('stock',0,true).content,{window,WebGL2RenderingContext:MockGL,performance})
  const gl=new MockGL(),shader={},program={}
  gl.shaderSource(shader,source)
  gl.attachShader(program,shader)
  gl.useProgram(program)
  gl.drawElementsInstanced(4,6,5125,0,191)
  window.__panelPoll()
  assert.deepEqual(calls,['begin',[4,6,5125,0,191],'end','delete'])
  const trace=window.__canopyTreatment
  assert.equal(trace.pending,0)
  assert.equal(trace.layouts,0)
  assert.equal(trace.frames[0].gpu,2.5)
  assert.equal(trace.frames[0].raw,true)
})

test('hot layout switch shares the original pick buffer and always restores renderer bindings',()=>{
  const window={__routeLog:{mode:'zoom',sequence:0,steps:4,frames:[{render:[320,180]}],startup:{warm:{}}}}
  const sourceVAO={},oldBuffer={},pick={},position={}
  const captures=[]
  class MockGL{
    constructor(){
      for(const key of ['ARRAY_BUFFER','ARRAY_BUFFER_BINDING','VERTEX_ARRAY_BINDING',
        'CURRENT_PROGRAM','VERTEX_ATTRIB_ARRAY_BUFFER_BINDING','VERTEX_ATTRIB_ARRAY_DIVISOR',
        'VERTEX_ATTRIB_ARRAY_SIZE','VERTEX_ATTRIB_ARRAY_TYPE','VERTEX_ATTRIB_ARRAY_ENABLED',
        'UNSIGNED_SHORT','UNSIGNED_INT','TRIANGLES','FLOAT'])this[key]=key
      this.pointers=new Map()
    }
    useProgram(p){this.program=p}
    bindVertexArray(v){this.vao=v}
    bindBuffer(target,value){if(target===this.ARRAY_BUFFER)this.buffer=value}
    getParameter(key){return key===this.CURRENT_PROGRAM?this.program:key===this.VERTEX_ARRAY_BINDING?this.vao:this.buffer}
    getAttribLocation(_,key){return ['position','pick','packB','packC','packD'].indexOf(key)}
    getVertexAttrib(i,key){
      assert.equal(this.vao,sourceVAO)
      if(key===this.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)return i?pick:position
      if(key===this.VERTEX_ATTRIB_ARRAY_DIVISOR)return i?1:0
      if(key===this.VERTEX_ATTRIB_ARRAY_SIZE)return i?1:3
      if(key===this.VERTEX_ATTRIB_ARRAY_TYPE)return this.FLOAT
      if(key===this.VERTEX_ATTRIB_ARRAY_ENABLED)return true
      return 0
    }
    getVertexAttribOffset(){return 0}
    getBufferSubData(_,offset,dst){dst.set(dst.length===6?indices:vertices)}
    createVertexArray(){return {}}
    createBuffer(){return {}}
    bufferData(){}
    enableVertexAttribArray(){}
    vertexAttribDivisor(){}
    disableVertexAttribArray(key){this.pointers.delete(key)}
    vertexAttribPointer(key,size,_type,_norm,stride,offset){
      assert.notEqual(this.vao,sourceVAO)
      if(!key)return
      assert.equal(this.buffer,pick)
      this.pointers.set(key,{size,stride,offset})
    }
    shaderSource(){}
    attachShader(){}
    drawElementsInstanced(_mode,count,_type,_offset,copies){
      const span=count/6
      assert.equal(this.pointers.size,span===16?4:1)
      const start=this.pointers.get(1).offset
      for(const [i,ptr] of this.pointers){
        assert.equal(ptr.size,span===16?4:1)
        assert.equal(ptr.stride,span*4)
        assert.equal(ptr.offset,start+16*(i-1))
      }
      captures.push({vao:this.vao,span,start,copies})
    }
  }
  runInNewContext(canopyScript('toggle',0,false,1).content,{window,WebGL2RenderingContext:MockGL,performance})
  const gl=new MockGL(),shader={},program={}
  gl.shaderSource(shader,source)
  gl.attachShader(program,shader)
  gl.useProgram(program)
  gl.bindVertexArray(sourceVAO)
  gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer)
  const turn=n=>{
    gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,n)
    assert.equal(gl.vao,sourceVAO)
    assert.equal(gl.buffer,oldBuffer)
    window.__routeLog.frames.push({render:[320,180]})
  }
  for(const n of [33,33,48,48])turn(n)
  assert.equal(new Set(captures.map(c=>c.vao)).size,1)
  assert.deepEqual(captures.map(({span,start,copies})=>[span,start,copies]),
    [[1,0,33],[16,0,2],[1,128,1],[16,0,3],[1,0,48]])
  const control=window.__routeLog
  const flipped=window.__routeLog={...control,sequence:1,frames:[control.frames[0]]}
  for(const n of [33,34,48,48])turn(n)
  const trace=window.__canopyTreatment.frames
  const paired=panelPairs(control,flipped,trace)
  assert.equal(paired[1].sameCount,false)
  assert.equal(paired[1].single.cards,34)
  assert.equal(paired[1].pack.cards,33)
  assert.equal(paired[3].pack.sequence,1)
  assert.throws(()=>panelPairs(control,flipped,trace.slice(1)),/Incomplete/)
  trace[4].packed=trace[0].packed
  assert.throws(()=>panelPairs(control,flipped,trace),/Unmatched/)
})
