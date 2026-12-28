import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {surfaceSource,choice} from './surface-page.mjs'

test('surface study keeps the original cutout and packed surfaces in primary and cube',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const load=file=>server.ssrLoadModule('/src/sandbox/'+file+'.ts')
    const input=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    for(const name of ['gl_FragColor','glFragColor','outputColor']){
      const src=input.replaceAll('gl_FragColor',name)
      const patch=surfaceSource(src)
      assert.ok(patch.includes('grow();'+name+'=glimpse'))
      assert.ok(patch.indexOf('discard;')>0&&patch.lastIndexOf('discard;')<patch.indexOf('if(studyTerrain==1|'))
      assert.equal(patch.match(/uniform highp int studyTerrain;/g).length,1)
      assert.ok(patch.includes('if(studyTerrain!=8'))
    }
    assert.equal(surfaceSource('void main(){}'),undefined)
    assert.throws(()=>surfaceSource(input.replaceAll('seenAround()','unrecognized()')),/output/)
  }finally{await server.close()}
})
test('refuse unspecified treatments and capacity changes beyond the experiment',()=>{
  for(const key of ['flat-120','full-0','stop','hash-50-a','full-NaN'])assert.throws(()=>choice(key))
  assert.deepEqual(choice('primary-50'),{key:'primary-50',knob:2,scale:.5})
})
