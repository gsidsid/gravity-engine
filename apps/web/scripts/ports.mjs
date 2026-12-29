// Exercise the visible flight controls and normal WASM worker in Chrome.
// node scripts/ports.mjs ../.../proof snowport:F1 spaceport:R3-C dustport:C2
import { webGPUArgs } from './gpu-observer.mjs'
import { chromium } from 'playwright'
import {createServer} from 'vite'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'../../.local/harbor/flight')
const cases=process.argv.length>3?process.argv.slice(3):['spaceport:R1-A','snowport:F1','dustport:C2']
mkdirSync(out,{recursive:true})
const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),cacheDir:out+'/vite',
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error'
})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chrome',args:['--mute-audio', ...webGPUArgs()]})
  for(const spec of cases){
    const [flight,stand]=spec.split(':')
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',s=>{if(s.type()==='error')errors.push(s.text().slice(0,900))})
    page.setDefaultTimeout(180000)
    const button=name=>page.getByRole('button',{name,exact:true})
    const record=async name=>{
      await page.mouse.move(1,1)
      await page.screenshot({path:out+'/'+flight+'-'+stand+'-'+name+'.jpg',quality:95,type:'jpeg'})
      const data=await page.locator('main').evaluate(n=>n.dataset)
      console.log(flight,stand,name,data.status,data.clock,data.clearance,data.fuel,data.approach)
    }
    try{
      await page.goto(server.resolvedUrls.local[0]+'sandbox.html?flight='+flight)
      await page.waitForSelector('#space[data-state=ready]')
      await button('Port arrivals').click()
      await button('Select '+stand).click()
      await record('directory')
      await button('Restart above '+stand).click()
      await page.waitForSelector('main[data-stand="'+stand+'"][data-status="Paused"]')
      await page.waitForTimeout(950)
      await record('selected')
      assert.equal(new URL(page.url()).searchParams.get('stand'),stand)
      await button('Auto-land').click()
      await page.waitForFunction(()=>Number(document.querySelector('main').dataset.clock)>.42)
      await page.keyboard.press('KeyP')
      await page.waitForSelector('main[data-status=Paused][data-approach=coupled]')
      await page.keyboard.press('KeyP')
      await page.waitForFunction(()=>Number(document.querySelector('main').dataset.clock)>.92)
      await page.keyboard.press('KeyX')
      await page.waitForSelector('main[data-approach=free]')
      await page.keyboard.press('KeyP')
      assert.equal(await page.locator('main').getAttribute('data-approach'),'free')
      await button('Auto-land').click()
      for(const altitude of (/^[FC]4$/.test(stand)?[1460,1100,850,570,445,322,190,80,19]:/^[FC]/.test(stand)?[190,107,53,19]:[98,23])){
        await page.waitForFunction(h=>Number(document.querySelector('main').dataset.clearance)<h,altitude)
        await record(altitude)
      }
      await page.waitForSelector('[aria-label=Touchdown]')
      await record('down')
      if(/^[FC]/.test(stand)){
        await page.waitForSelector('[data-phase="Servicing"]')
        await page.waitForSelector('[data-phase="Secured"]')
        await record('secured')
      }
      assert.deepEqual(errors,[])
      await page.setViewportSize({width:393,height:852})
      await button('Port arrivals').click()
      await record('small')
      await page.keyboard.press('Escape')
      await page.waitForSelector('dialog',{state:'hidden',timeout:3000})
      assert.equal(await page.locator('main').getAttribute('data-status'),'Ended')
    }catch(e){
      await record('error')
      console.error(errors.slice(0,5))
      throw e
    }finally{await page.close()}
  }
}finally{await browser?.close();await server.close()}
