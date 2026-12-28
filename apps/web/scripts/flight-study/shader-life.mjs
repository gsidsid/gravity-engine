// From apps/web with Playwright's chromium installed.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { chromium } from 'playwright'
const entry=fileURLToPath(new URL('./shader-life-page.mjs',import.meta.url))
const out=await build({configFile:false,logLevel:'error',build:{write:false,minify:false,target:'es2022',
  lib:{entry,name:'Trial',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}}}})
const {code}=[out].flat().flatMap(group=>group.output).find(chunk=>chunk.isEntry)
const browser=await chromium.launch({args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  await page.addScriptTag({content:code})
  for(const policy of ['unowned','claim','current']){
    const result=await page.evaluate(policy=>window.testShaderLife({policy}),policy)
    console.log(JSON.stringify(result))
    const {initial,final,deletedEarly,released}=result
    assert(released,'material teardown must release the GPU program')
    if(policy==='unowned'){
      assert(deletedEarly,'must observe the negative control')
      assert.notEqual(final,initial)
    }else if(policy==='claim'||!process.argv.includes('--probe')){
      assert(!deletedEarly,'warm program was destroyed')
      assert.equal(final,initial)
    }
  }
}finally{await browser.close()}
