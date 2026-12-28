import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {canopyScript,scoreCards} from './canopy-page.mjs'
import {canopyVariant} from './canopy-variant.mjs'

const point='landPoint(origin.xyz)'
const fixture='void main(){crownTree=crownBare=0.; vec3 p='+point+';'+('p+='+point+';').repeat(5)+'}'

test('shader selection fails closed if the count or origin of terrain queries changes',()=>{
  assert.equal(canopyVariant(fixture,'stock'),fixture)
  assert.equal(canopyVariant(fixture,'root').split(point).length,2)
  assert.doesNotMatch(canopyVariant(fixture,'root'),/plane_/)
  assert.match(canopyVariant(fixture,'clip',true),/canopySkipped=1\./)
  assert.doesNotMatch(canopyVariant(fixture,'clip'),/canopySkipped/)
  assert.throws(()=>canopyVariant(fixture+point,'root'))
  assert.throws(()=>canopyVariant(fixture.replace('vec3 p=','vec3 q='),'root'))
})

test('both the replay harness and the separate live substitution install in an isolated page',async()=>{
  for(const sample of [0,2]){
    const window={}
    class WebGL2RenderingContext{shaderSource(_shader,text){this.source=text}}
    runInNewContext(canopyScript('clip',sample).content,{window,WebGL2RenderingContext})
    const gl=new WebGL2RenderingContext()
    gl.shaderSource({},fixture)
    if(sample){
      assert.equal(gl.source,fixture)
      assert.equal((await window.__forestReview()).errors.length,0)
    }else{
      assert.match(gl.source,/plane_/)
      assert.equal(window.__canopyTreatment.recognized,1)
    }
  }
})

function panel(x=0,y=0,width=.25){
  const array=new Float32Array(4*64)
  for(const [i,[a,b]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries())
    array.set([x+a*width,y+b*width,0,1],i*64)
  return array
}
function reject(a,n=4){
  const b=a.slice()
  for(let i=0;i<n;i++)b.set([2,2,2,1,0,1],64*i)
  return b
}
function score(a,b){
  const result={cards:0,outside:0,collapsed:0,rejected:0,retained:0,projected:0,
    noCentres:0,thin:0,boxSamples:0}
  scoreCards(result,a,b,[0,0,320,180])
  return result
}

test('only common-plane clipping certifies a skip, and every retained output bit is checked',()=>{
  const a=panel(),outside=panel(-1.75),edge=panel(-1.2),tiny=panel(0,0,.0001)
  assert.equal(score(outside,reject(outside)).rejected,1)
  assert.equal(score(tiny,tiny).noCentres,1)
  assert.throws(()=>score(edge,reject(edge)),/potentially visible/)
  assert.throws(()=>score(tiny,reject(tiny)),/potentially visible/)
  assert.throws(()=>score(outside,reject(outside,3)),/Mixed/)
  const b=a.slice()
  b[3*64+63]=-0
  assert.throws(()=>score(a,b),/vertex output/)
  const c=a.slice()
  c[64]+=1e-5
  assert.throws(()=>score(a,c),/clip corner/)
})
