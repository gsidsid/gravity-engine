import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {arcticGLSL} from './arctic.ts'

const past=arcticGLSL.slice(arcticGLSL.indexOf('float past('))

test('the sun shortcut is local to the snowless, crack-free alpine specialization',()=>{
  const ground=readFileSync(new URL('./ground.ts',import.meta.url),'utf8')
  assert.match(ground,/#if defined\(WARM_TILE\) \|\| defined\(ALPINE_TILE\)\s+const float packedSnow=0\.;/)
  assert.match(arcticGLSL,/float frozen\(float grade\)\{\s+#ifdef ALPINE_TILE\s+return 0\.;/)
  assert.match(arcticGLSL,/return \.3\*\(1\.-smoothstep\(-\.28,\.22,s\)\);/)
  assert.match(arcticGLSL,/h-=r\.mound\*\(1\.-smoothstep\(\.4,1\.5,px\)\)\*hummocks\(/)
  assert.match(past,/^#ifdef ALPINE_TILE[^#]+\.309\*climb\+\.011>\.301\*r\.mound\*r\.full[^#]+#else/m)
  assert.match(past,/^#ifdef ALPINE_TILE\s+if\(h\+climb\*t\+\.011>0\.\)break;\s+#endif/m)
  assert.match(past,/i=1;i<=4;i\+\+\)\{\s+float t=\.26\*float\(i\*i\)\+\.05;/)
  assert.ok(past.includes('-h-climb*t-.012)/(.02+.05*t)'))
})

// Match the existing shader in binary32, retaining the original order of
// the taps. Each sample can independently be anywhere in the moss interval.
const f=Math.fround
function visibility(early,mound,full,climb,here,levels){
  const height=k=>f(-f(mound*f(.3*k))*full)
  let dark=0,taps=0
  if(climb<f(.02)||early&&f(f(f(.309)*climb)+f(.011))>f(f(f(.301)*mound)*full))return [1,taps]
  const h=height(here)
  taps++
  for(let i=1;i<=4;i++){
    const t=f(f(f(.26)*(i*i))+f(.05)),rise=f(climb*t)
    if(early&&f(f(h+rise)+f(.011))>0)break
    const block=f(f(f(height(levels[i-1])-h)-rise)-f(.012))
    dark=Math.max(dark,f(block/f(f(.02)+f(f(.05)*t))))
    taps++
  }
  return [f(1-Math.min(1,dark)),taps]
}

test('clear, grazing and shadowed ground agree through slope and LOD transitions',()=>{
  let fullSkip=0,partial=0,shadow=0
  for(const raw of [.010001,.05,.15,.25,.7,1])for(const weight of [1e-9,.01,.25,.75,1]){
    const mound=f(raw),full=f(weight)
    const limit=(.301*mound*full-.011)/.309
    for(const slope of [-1,.019999,.02,.020001,.065,.27,.52,1,limit-1e-6,limit,limit+1e-6]){
      for(const here of [0,.1,.4,.8,1])for(let mask=0;mask<16;mask++){
        const levels=[0,1,2,3].map(i=>(mask>>i)&1)
        const reference=visibility(false,mound,full,f(slope),here,levels)
        const [light,taps]=visibility(true,mound,full,f(slope),here,levels)
        assert.equal(light,reference[0])
        if(taps===0&&reference[1])fullSkip++
        if(taps>0&&taps<5)partial++
        if(light<1)shadow++
      }
    }
  }
  assert.ok(fullSkip&&partial&&shadow)
})
