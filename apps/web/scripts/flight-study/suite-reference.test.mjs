import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {browserReference,cpuReferencePage,graphicsReferencePage} from './suite-reference.mjs'

// Evaluate the exact serialized page functions with an independent clock.
function evaluate(fn,gl,budget=1000){
  let tick=0
  const document={visibilityState:'visible',createElement:()=>({getContext:()=>gl})}
  return runInNewContext('('+fn.toString()+')(budget)',{document,budget,performance:{now:()=>++tick}})
}

test('fixed CPU workload exposes seven sweeps after two warm-ups',()=>{
  const cpu=evaluate(cpuReferencePage)
  assert.equal(cpu.status,'ok')
  assert.equal(cpu.warmMs.length,2)
  assert.equal(cpu.points.length,7)
  assert.ok(Number.isInteger(cpu.checksum))
  assert.ok(cpu.points.every(p=>p.wallMs===1))
})

// Simulate just the four checked pixels and the GL state needed to verify
// the workload. Real shader compilation is tested separately, on hardware.
function device(fault){
  const calls=[],uniforms={}
  let texture,target,lost=false
  const gl={
    NO_ERROR:0,FRAMEBUFFER_COMPLETE:1,getError:()=>0,
    getExtension:()=>fault==='masked'?null:{},
    getParameter:()=>fault==='software'?'ANGLE SwiftShader':'ANGLE test device',
    isContextLost:()=>lost,getProgramParameter:()=>fault!=='link',
    createProgram:()=>({}),createShader:()=>({}),shaderSource(){},compileShader(){},
    attachShader(){},linkProgram(){},useProgram(){},getUniformLocation:(_,name)=>name,
    uniform1i:(k,v)=>uniforms[k]=v,uniform1f(){},disable(){},viewport(){},
    createTexture:()=>new Uint8Array(16),createFramebuffer:()=>({}),
    bindTexture:(_,t)=>texture=t,bindFramebuffer:(_,f)=>target=f,
    texStorage2D(){},texParameteri(){},checkFramebufferStatus:()=>1,
    framebufferTexture2D:(_a,_b,_c,t)=>target.image=t,
    clear:()=>target.image.fill(0),
    drawArrays(_mode,_first,count){
      if(texture===target.image)throw Error('feedback loop')
      calls.push({count,...uniforms})
      for(let i=0;i<4;i++){
        const dx=i%2,dy=i>>1,k=i*4
        target.image[k]=texture[k]+288+dx
        target.image[k+1]=texture[k+1]+142+dy
        target.image[k+2]=texture[k+2]+621+dx+3*dy
        target.image[k+3]=255
      }
    },
    readPixels(x,y,w,h,_a,_b,out){
      if(x!==271||y!==113||w!==2||h!==2)throw Error('unexpected probe')
      out.set(target.image)
      if(fault==='pixel')out[0]++
      if(fault==='lost')lost=true
    },
  }
  return {gl,calls}
}

test('equal-resolution workloads alternate targets, warm every path twice and balance orders',()=>{
  const {gl,calls}=device()
  const gpu=evaluate(graphicsReferencePage,gl)
  assert.equal(gpu.status,'ok')
  assert.equal(gpu.warm.length,6)
  assert.equal(gpu.points.length,18)
  assert.equal(calls.length,24*8)
  const orders=new Set()
  for(let i=0;i<18;i+=3)orders.add(gpu.points.slice(i,i+3).map(p=>p.kind).join('/'))
  assert.equal(orders.size,6)
  for(const kind of ['light','fragment','vertex']){
    assert.equal(gpu.warm.filter(p=>p.kind===kind).length,2)
    assert.equal(gpu.points.filter(p=>p.kind===kind).length,6)
  }
  ;[...gpu.warm,...gpu.points].forEach(({kind,wallMs,submitMs},i)=>{
    assert.ok(wallMs>submitMs)
    const side=kind==='vertex'?128:1
    for(const draw of calls.slice(i*8,i*8+8))
      assert.deepEqual(draw,{side,previous:0,work:kind==='fragment'?48:0,count:side*side*6})
  })
})

test('missing or invalid graphics evidence never produces a usable sample',()=>{
  assert.equal(evaluate(graphicsReferencePage,null).status,'missing-webgl2')
  for(const [fault,status] of Object.entries({software:'software',masked:'unverified-renderer',
    link:'link-failed',lost:'lost',pixel:'wrong-pixels'})){
    const report=evaluate(graphicsReferencePage,device(fault).gl)
    assert.equal(report.status,status)
    assert.equal(report.points.length,0)
  }
  const {gl,calls}=device()
  assert.equal(evaluate(graphicsReferencePage,gl,0).status,'budget')
  assert.equal(calls.length,0)
})

test('the wrapper closes only the diagnostic tab and keeps CPU evidence after GPU failure',async()=>{
  let closed=0
  const result=await browserReference({newPage:async()=>({
    evaluate:async fn=>{if(fn===cpuReferencePage)return {status:'ok'};throw Error('page lost')},
    close:async()=>{closed++},
  })})
  assert.equal(closed,1)
  assert.equal(result.cpu.status,'ok')
  assert.equal(result.status,'page-error')
  assert.ok(result.end>=result.start)
  assert.deepEqual(JSON.parse(JSON.stringify(result)),result)
})

test('optional native Chromium calibration', {skip:process.env.SUITE_REFERENCE_HARDWARE!=='1'},async()=>{
  const {chromium}=await import('playwright')
  const args=['--enable-gpu']
  if(process.platform==='darwin')args.push('--use-angle=metal')
  const browser=await chromium.launch({channel:'chromium',headless:false,args})
  try{
    const result=await browserReference(browser)
    console.log(JSON.stringify(result))
    assert.equal(result.status,'ok')
    assert.ok(!result.closeIssue)
    assert.equal(browser.contexts().length,0)
  }finally{await browser.close()}
})
