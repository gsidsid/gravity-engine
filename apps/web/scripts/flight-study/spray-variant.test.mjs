import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {sprayVariant,sprayRuns,sprayCompare} from './spray-variant.mjs'
import {sprayScript} from './spray-page.mjs'

const source=name=>readFileSync(new URL('../../src/sandbox/genesis/'+name+'.ts',import.meta.url),'utf8')
const spray=source('spray')
const fixture=kind=>{
  const part=kind==='Grove'?'':source(kind==='Leaves'?'leafview':'farview').match(/vec3 stood=cameraPosition-[^;]*;/)[0]
  const fn=kind==='Grove'?'':kind==='Leaves'?'void leafAt(){}':'void limb(){}'
  const foot=spray.slice(spray.indexOf('if(grow>.001){vec2 at_='),spray.indexOf('p+=q*origin.w;',spray.indexOf('if(grow>.001){vec2 at_=')))
  return (fn+'void main(){'+part+'vec3 p=landPoint(origin.xyz);float over=q.y*origin.w;'+foot+'p+=q*origin.w;}').replaceAll(';',';\n')
}

test('only the duplicate snapped root is shared, and only zero weight skips the offset root',()=>{
  for(const kind of ['Grove','Woods','Leaves']){
    const v=fixture(kind)
    assert.equal(sprayVariant(v,'stock').v,v)
    for(const name of ['share','foot','both']){
      const result=sprayVariant(v,name)
      assert.equal(result.category,kind)
      const share=name!=='foot'&&kind!=='Grove'
      assert.equal(result.v.includes('vec3 p=sharedFoot;'),share)
      assert.equal(result.v.split('landPoint(origin.xyz)').length-1,share||kind==='Grove'?1:2)
      assert.equal(result.v.includes('if(footWeight!=0.){'),name!=='share')
      assert.equal(result.v.includes('studyQueries'),false)
      assert.equal(result.v.split('landPoint(vec3(at_.x,p.y,at_.y))').length,2)
      assert.equal(result.v.split('smoothstep(0.,kindTree(species,origin.w)?1.3:max(1.6,2.*origin.w)').length,2)
      assert.equal(sprayVariant(v,name,true).v.includes('studyQueries.w='),true)
    }
  }
})

test('ignore unrelated shaders and reject ambiguous or changed expressions',()=>{
  const v=fixture('Woods')
  assert.equal(sprayVariant('void main(){}','both'),null)
  const meadow='uniform highp usampler2D stock;'+fixture('Grove')
  assert.deepEqual(sprayVariant(meadow,'share'),{category:'Meadow',changed:false,v:meadow})
  for(const bad of [v+v,v.replace('1.3:','1.2:'),v.replace('at_.y','at_.x'),v.replace('vec3 stood','vec3 other')])
    assert.throws(()=>sprayVariant(bad,'both'),/root queries/)
  assert.throws(()=>sprayScript('other',0))
})

test('disjoint Grove slots, crossing fronds, repetitions and malformed indices',()=>{
  assert.deepEqual(sprayRuns(new Uint32Array([80,81,82,80,82,83,84,85,87,85,86,87,0,1,2,0,2,3,0,1,2,0,2,3])),
    [[80,8],[0,4],[0,4]])
  assert.throws(()=>sprayRuns([]))
  assert.throws(()=>sprayRuns([0,1,2,0,2,2]))
})

test('raw bit parity catches signed zero, isolated shading changes and nonfinite output',()=>{
  const a=Float32Array.of(0,0,0,1,1,1,1,1,2, 2,2,2,1,0,1,0,0,0)
  const b=a.slice()
  const compare=()=>sprayCompare(a,b,9,'Woods','both')
  assert.deepEqual(compare(),{vertices:2,clip:0,fields:0,early:1,queries:4,shared:1,skipped:1,remaining:2})
  b[0]=-0
  b[8]=2.000001
  assert.equal(compare().clip,1)
  assert.equal(compare().fields,1)
  b[3]=NaN
  assert.throws(compare,/Nonfinite/)
})

test('the isolated page hook keeps original pixels in proof and omits replay in timing',()=>{
  for(const sample of [0,4]){
    class GL {
      shaderSource(s,v){s.v=v}
      attachShader(){}
      useProgram(){}
      drawElements(){}
    }
    const {content}=sprayScript('both',sample)
    assert.equal(content.includes('getBufferSubData'),!!sample)
    assert.equal(content.includes('for(const [start,n] of runs)'),!!sample)
    const window={}
    runInNewContext(content,{window,WebGL2RenderingContext:GL})
    const gl=new GL(),s={},p={},v=fixture('Woods')
    gl.shaderSource(s,v)
    assert.equal(s.v,sample?v:sprayVariant(v,'both').v)
    gl.attachShader(p,s)
    gl.useProgram(p)
    gl.drawElements(0,6,0,0)
    assert.equal(window.__spray.recognized.Woods,1)
    assert.equal(window.__spray.rows.length,0)
  }
})
