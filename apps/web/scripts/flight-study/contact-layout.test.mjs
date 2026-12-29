// Run before applying, optionally with CONTACT_LAYOUT_SOURCE=/path/to/apps/web.
import test from 'node:test'
import assert from 'node:assert/strict'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stripTypeScriptTypes} from 'node:module'
import {tmpdir} from 'node:os'
import {readFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {files,alternate,recipe} from './contact-layout.mjs'

const source=process.env.CONTACT_LAYOUT_SOURCE??fileURLToPath(new URL('../..',import.meta.url))
const path=(root,file)=>join(root,'src/sandbox',file)
const input=Object.fromEntries(files.map(file=>[file,readFileSync(path(source,file),'utf8')]))
const trial=alternate(input)
const [depth,landing,pipeline]=files
const virtual='ANGLE (Apple, ANGLE Metal Renderer: Apple Paravirtual device, Unspecified Version)'
const apple='ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)'

// Exercise the transformed functions and the actual clear/queue block on
// state-recording test doubles. This does not assert device-level parity.
const ts=trial[depth].slice(trial[depth].indexOf('type Queue')).replaceAll('export ','')
const {contactLayout,ContactDepth}=new Function(stripTypeScriptTypes(ts)+'\nreturn {contactLayout,ContactDepth}')()
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)}
const launch=new Function('contactLayout','engine','material',
  between(trial[landing],'  const depth = material.options','  let pendingDepth')+'return depth')
const draw=new Function('contactLayout','engine','scene','gl','t','all','one','launching',
  'let walls;const camera=()=>scene.activeCamera;\n'+
  between(trial[pipeline],'    const contactColors =','    let walls:')+
  between(trial[pipeline],'      gl.colorMask(true, true, true, true)\n      gl.depthMask(true)','      if (group && !group.onBeforeTransparentRendering)'))

function sample({renderer=virtual,version=2,capture=false,readonly=false,registered=true,disabled=false,
  launching=false,port=false,other=false,count=1,throws=false,invalid=false}={}){
  const colors=[],depths=[],called=[],all=[10,11,12,13],one=[10,0,0,0],t={main:{}}
  let mask=true,targets=all,uniform=0,clears=0
  const gl={COLOR:'color',DEPTH:'depth',depthMask:v=>assert.equal(v,true),
    drawBuffers:x=>{targets=x},colorMask:(...a)=>{assert.ok(a.every(Boolean));mask=true},
    clearBufferfv(kind,i,values){
      if(kind==='depth'){assert.deepEqual(values,[1]);depths.push(1);return}
      assert.ok(mask)
      assert.deepEqual(targets,all)
      colors[i]=values
      clears++
    }}
  const engine={version,getGlInfo:()=>({renderer}),currentRenderPassId:other?2:1,_currentRenderTarget:t.main,
    getColorWrite:()=>mask,setColorWrite:v=>{mask=v},applyStates(){},wipeCaches(){}}
  const mesh={onDisposeObservable:{addOnce(){}}}
  const material={options:{defines:invalid?[]:['#define PRIME_CONTACT','#define CONTACT_GROUND']},
    disableDepthWrite:disabled,setInt(k,v){assert.equal(k,'contactDepthOnly');uniform=v}}
  const part={getMesh:()=>mesh,indexCount:30,getMaterial:()=>material,render(alpha){
    assert.equal(alpha,false)
    assert.equal(uniform,1)
    called.push(mask)
    if(throws)throw Error('draw interrupted')
    depths.push(.3)
    if(mask){
      assert.deepEqual(targets,all)
      for(let i=0;i<4;i++)colors[i]=[0,0,0,0]
    }
  }}
  const scene={activeCamera:{renderPassId:1},clearColor:{r:.2,g:.4,b:.6},resetCachedMaterial(){},
    _viewHistoryIsReadOnly:readonly,metadata:{portCapture:capture},
    renderingManager:{getRenderingGroup:()=>({_queues:[{length:count,data:Array(count).fill(part)}]})}}
  const contactDepth=new ContactDepth()
  if(registered)contactDepth.track(mesh,[material])
  const p={contactDepth,wallDepth:{present:()=>port},frame:{site:{isEnabled:()=>port}},portShare:1,view:0}
  function run(){draw.call(p,contactLayout,engine,scene,gl,t,all,one,launching)}
  if(throws)assert.throws(run,/draw interrupted/)
  else run()
  assert.ok(mask)
  assert.equal(uniform,0)
  const background = [.2,.4,.6].map(v => clears === 8 ? Math.f16round(Math.fround(v)) : v)
  assert.deepEqual(colors,[[...background,1],...[1,2,3].map(()=>[0,0,0,0])])
  assert.equal(targets,one)
  assert.equal(p.wide,false)
  assert.deepEqual(depths,[1,...Array(contactDepth.draws).fill(.3)])
  return {called,clears,layout:contactDepth.layoutDraws,prime:launch(contactLayout,engine,material)}
}

test('real seeds use the four-output layout, clear once per batch and retain depth',()=>{
  assert.deepEqual(sample({count:2}),{called:[true,true],clears:8,layout:2,prime:false})
  assert.throws(()=>sample({invalid:true}),/Unexpected contact layout/)
  assert.equal(sample({throws:true}).layout,0)
})
test('preserve ordinary Metal launch and mask, exclude unrelated passes',()=>{
  assert.deepEqual(sample({renderer:apple}),{called:[false],clears:4,layout:0,prime:true})
  for(const opt of [{renderer:'SwiftShader'},{version:1},{other:true}])
    assert.deepEqual(sample(opt),{called:[false],clears:4,layout:0,prime:false})
  for(const opt of [{launching:true},{port:true},{registered:false},{capture:true},{readonly:true},{disabled:true},{count:0}])
    assert.deepEqual(sample(opt),{called:[],clears:4,layout:0,prime:false})
})
test('incompatible programs and modified source never accept the transform',()=>{
  for(const [file,token] of [[landing,'pendingDepth = depth'],[depth,'setColorWrite(false)'],
    [pipeline,'gl.clearBufferfv(gl.DEPTH'],['light/ground.ts','lumenMeta=vec4(0.)'],['land/index.ts','!data.port && !data.town']]){
    const corrupted=input[file].replaceAll(token,'missing')
    assert.throws(()=>alternate({...input,[file]:corrupted}),/Unexpected/)
  }
  assert.throws(()=>alternate(trial),/Unexpected/)
  assert.throws(()=>alternate({...input,[pipeline]:input[pipeline].repeat(2)}),/Unexpected/)
})
test('apply once, verify and restore exactly with unrelated changes protected',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'contact-layout-'))
  try{
    for(const file of files){
      mkdirSync(dirname(path(tmp,file)),{recursive:true})
      writeFileSync(path(tmp,file),input[file])
    }
    recipe('--apply',tmp)
    assert.throws(()=>recipe('--apply',tmp),/Already applied/)
    recipe('--verify',tmp)
    writeFileSync(path(tmp,pipeline),trial[pipeline]+'// other change')
    assert.throws(()=>recipe('--verify',tmp),/Source changed/)
    assert.throws(()=>recipe('--restore',tmp),/Source changed/)
    assert.equal(readFileSync(path(tmp,depth),'utf8'),trial[depth])
    writeFileSync(path(tmp,pipeline),trial[pipeline])
    recipe('--restore',tmp)
    for(const file of files)assert.equal(readFileSync(path(tmp,file),'utf8'),input[file])
  }finally{rmSync(tmp,{force:true,recursive:true})}
})
