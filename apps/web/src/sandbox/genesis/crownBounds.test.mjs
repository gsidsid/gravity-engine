import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {widest} from './far.ts'

const shader=readFileSync(new URL('./farview.ts',import.meta.url),'utf8').replace(/\s/g,'')

test('the rejection bound retains every active radius perturbation and the whole pixel filter',()=>{
  // Reject drift in the original predicates as well as the optimization.
  for(const part of [
    'floatwhorl=lumps(vec2(turn_*3.,h*5.),3,crownKey+9u)*.5;',
    'if(crownFoot<.07)whorl+=lumps(vec2(turn_*8.,h*17.),8,crownKey)*.95;',
    'max(.15,1.+min(1.,mean.y)*whorl)',
    'if(crownFine>0.&&abs(best)<.3*found.x+.06)',
    'if(crownMass>0.&&abs(best)<.3*found.x+.02)',
    'if(leafy&&crownFine>0.&&abs(best)<.6*found.x&&thin(found)>0.)',
    'smoothstep(-.6*crownFoot,.6*crownFoot,best)',
    'crownFoot<.07?1.45:.5',
    'if(crownFine>0.||crownMass>0.)edge_=max(edge_,.6*reach_+.06);',
    'if(least>reach_+edge_+.001&&bare_>1.02*crownTrunk+.5*crownFoot+.001)discard;',
  ])assert.ok(shader.includes(part),part)
  // The closest possible rejected point. Simulate independent float32
  // rounding in the bound and the two octaves, including the end values.
  const f=Math.fround
  for(const foot of [.000001,.012,.039999,.04,.049999,.05,.069999,.07,.13,.6,20])
    for(const amplitude of [0,.01,.25,.83,1])for(const size of [0,.001,.067,.3,.55,1])
      for(const full of [.665,1,1.356])for(const a of [-1,0,1])for(const b of [-1,0,1]){
        const radius=f(f(f(size*widest)*full)*f(1+amplitude*(foot<.07?1.45:.5)))
        const edge=Math.max(.6*foot,foot<.05?.6*radius+.06:0)
        const least=f(radius+edge+.001)
        const noise=f(f(.5*a)+(foot<.07?f(b*.95):0))
        const r=f(f(f(size*widest)*full)*Math.max(.15,f(1+f(amplitude*noise))))
        const gap=f(least-r)
        assert.ok(gap>.6*foot)
        if(foot<.05)assert.ok(gap>.3*r+.06&&gap>.3*r+.02&&gap>.6*r)
      }
})

test('both possible bare stems and the full half-pixel of anti-aliasing survive',()=>{
  assert.ok(shader.includes('bareAt>-.01&&bare_<trunk+.5*crownFoot'))
  assert.ok(shader.includes('bareAt<.97?1.-.3*bareAt:0.'))
  assert.ok(shader.includes('pow(max(0.,1.-bareAt),.85)'))
  for(const h of [-.01,0,.96,.97,1,2])for(const trunk of [0,.018,.15])
    for(const radius of [h<.97?1-.3*h:0,Math.max(0,1-h)**.85])
      assert.ok(trunk*radius<=1.02*trunk)
})

test('the entry shortcut leaves all measured, bare and detailed crowns on the full path',()=>{
  for(const part of [
    'if(crownFoot>=.05&&crownBare==0.&&crownOwn.x<.5){here=p;found.y=profile.z;break;}',
    'crownFine=1.-smoothstep(.012,.04,crownFoot);',
    '1.-smoothstep(.02,.05,crownFoot);',
    'if(g>=0.||crownFoot>.03)break;',
    'cover*=1.-crownBare*mix(.72,.5,',
    '+.8-.5*sparse)',
  ])assert.ok(shader.includes(part),part)
  // Noise, heaps and tufts vanished. The sparse multiplier must stay
  // at one, so no subsequent lookup needs the radius of the entry point.
  for(let i=0;i<=1000;i++)assert.ok(.8-.5*i/1000>.1)
})
