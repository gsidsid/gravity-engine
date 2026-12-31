// Browser smoke and interaction checks. Run with Node 24 after tools/wasm.sh.
// Optional GRAVITY_URL points at an existing local Vite server.
import { webGPUArgs } from './gpu-observer.mjs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { checkWaypoints } from './waypoint-checks.mjs'

const out=resolve(process.argv[2]??'artifacts/kestrel')
const selection=process.argv.slice(3)
const cases=['cockpit','alarms','land','orbit','layout','map']
for (const name of selection) assert.ok(cases.includes(name),'Unknown check: '+name)
const enabled=name=>!selection.length||selection.includes(name)
await mkdir(out,{recursive:true})
let server,browser,cacheDir
try{
  if (!process.env.GRAVITY_URL) {
    cacheDir=await mkdtemp(resolve(out,'.vite-'))
    server=await createServer({
      root:resolve(import.meta.dirname,'..'), cacheDir,
      server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error',
    })
    await server.listen()
  }
  const url=process.env.GRAVITY_URL??server.resolvedUrls.local[0]
  const desktop={width:1440,height:900}
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio', ...webGPUArgs()]})
  const page=await browser.newPage({viewport:desktop, reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.GRAVITY_TIMEOUT??90000))
  const errors=[]
  page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
  // Observe actual Web Audio output scheduling. Keep the real mixer and
  // audio context in place and mute only at the browser device.
  await page.addInitScript(()=>{
    const start = OscillatorNode.prototype.start
    window.tones=[]
    OscillatorNode.prototype.start=function(...args){
      window.tones.push(this.frequency.value)
      return start.call(this,...args)
    }
  })
  const main=page.locator('main')
  const field=k=>main.getAttribute('data-'+k)
  const wait=(k,v)=>page.locator('main[data-'+k+'="'+v+'"]').waitFor()
  const button=name=>page.getByRole('button',{name,exact:true})
  const key=name=>page.keyboard.press(name)
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  const click=async name=>{await button(name).click();await settle()}
  const shot=async name=>{
    await settle()
    await page.screenshot({path:resolve(out,name+'.png')})
    console.log(name,await field('view'),await field('clock'),await field('fuel'),
      (await page.locator('.path-report,.flight-alerts').allTextContents()).join(' | '))
  }
  const open=async (mission='landing',view='cockpit',theme='daylight')=>{
    await page.setViewportSize(desktop)
    await page.goto(new URL('sandbox.html?flight='+mission+'&camera='+view+'&hud='+theme,url).href,{waitUntil:'domcontentloaded'})
    await page.locator('#space[data-state=ready]').waitFor()
    await wait('hud',theme)
    await wait('band',view)
    await settle()
  }
  const usable=async (name)=>{
    const el=button(name)
    await el.waitFor()
    const hit=await el.evaluate(n=>{
      const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return n.contains(document.elementFromPoint(x,y)) && r.left>=-1 && r.right<=innerWidth+1 &&
        r.top>=-1 && r.bottom<=innerHeight+1
    })
    assert.ok(hit,name+' outside viewport or obstructed at '+page.viewportSize().width)
  }
  const executable=async ()=>{
    await page.waitForSelector('.path-sequence[data-ready=true] .route-start')
    assert.ok(await button('Execute Maneuver').isEnabled(),await page.locator('.path-report').textContent())
  }
  const storage='gravity.sandbox.kestrel.v1'
  const save=async ()=>{
    await click('Instruments')
    await click('Save checkpoint')
    return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storage)
  }
  const restore=async fixture=>{
    await page.evaluate(([k,data])=>localStorage.setItem(k,JSON.stringify(data)),[storage,fixture])
    await page.reload({waitUntil:'domcontentloaded'})
    await page.locator('#space[data-state=ready]').waitFor()
    await click('Instruments')
    await click('Restore checkpoint')
    await wait('fuel',fixture.craft.fuel_kg.toFixed(6))
    await wait('gear',fixture.systems.gear.toFixed(4))
    await wait('status','Paused')
  }
  const levelFixture=(data,fuel,height,rate=0,down=true)=>{
    const next=structuredClone(data), r=6371000+height
    next.craft.position_m=[r,0,0]
    next.craft.velocity_m_s=[rate,r*7.292115e-5,0]
    next.craft.fuel_kg=fuel
    next.air.state=next.craft
    next.systems.gear=Number(down)
    next.systems.switches.down=down
    return next
  }
  try {
    if (enabled('cockpit')) {
      await open()
      await wait('status','Paused')
      assert.match(await page.locator('.fuel-main').textContent(),/1,350 kg.*27%/)
      for (const name of ['Toggle landing gear','Toggle velocity brake','Flight systems','Plan Maneuver']) await usable(name)
      await shot('cockpit')
      await click('Toggle landing gear')
      assert.equal(await button('Toggle landing gear').getAttribute('aria-pressed'),'false')
      assert.equal(await field('gear'),'1.0000','a paused command must not skip gear travel')
      await key('g')
      await wait('gear','1.0000')
      await click('Toggle velocity brake')
      await wait('brake','false')
      await key('b')
      await wait('brake','true')
      await click('Flight systems')
      for (const name of ['Landing gear','Altitude hold','Climb','Descend','Approach lights']) await usable(name)
      await click('Approach lights')
      await wait('lit','false')
      await click('Close flight systems')
      await key('l')
      await wait('lit','true')
      await click('Plan Maneuver')
      await wait('view','local')
      await executable()
      assert.equal(await page.locator('#node button').count(),0)
      assert.match(await page.locator('.flight-readout').innerText(),/RCS/)
      await shot('landing-plan')
      const radius=page.getByLabel('Scan radius')
      const r0=await radius.innerText()
      await page.mouse.move(630,380)
      await page.keyboard.down('Alt')
      await page.mouse.wheel(0,240)
      await page.keyboard.up('Alt')
      await page.waitForFunction(x=>document.querySelector('[aria-label="Scan radius"]').innerText!==x,r0)
      assert.equal(await field('view'),'local')
      for(let i=0;i<4;i++)await page.mouse.wheel(0,120)
      await wait('band','cockpit')
      await wait('view','flight')
      assert.equal(await field('clock'),'0.00000')
      console.log('Cockpit controls and seamless scroll passed')
    }
    if (enabled('alarms')) {
      await open()
      const snap=await save()
      await restore(levelFixture(snap,570,26))
      await page.locator('[data-warning=reserve]').waitFor()
      await page.locator('[data-warning=low]').waitFor()
      await click('Cockpit')
      await wait('band','cockpit')
      await shot('low-fuel')
      assert.equal(await page.evaluate(()=>window.tones.filter(v=>v===660).length),0)
      await click('Resume flight')
      await page.waitForFunction(()=>window.tones.includes(660)&&window.tones.includes(440))
      await click('Silence alarms')
      await page.locator('.flight-alerts[data-muted=true]').waitFor()
      await key('v')
      await wait('view','local')
      await page.locator('.flight-alerts[data-muted=true]').waitFor()
      await click('Pause flight')
      const flight=Number(await field('fuel'))
      assert.ok(flight<570 && flight>0,'lift must spend actual fuel')
      await shot('instruments-alert')
      await key('y')
      await page.locator('.flight-alerts[data-muted=false]').waitFor()
      await key('y')
      await page.locator('.flight-alerts[data-muted=true]').waitFor()
      await restore(levelFixture(snap,1100,21,-14,false))
      await page.locator('[data-warning=terrain]').waitFor()
      await click('Cockpit')
      await wait('band','cockpit')
      await shot('terrain-alert')
      await click('Resume flight')
      await page.waitForFunction(()=>window.tones.includes(1175)&&window.tones.includes(848))
      await key('p')
      await restore(levelFixture(snap,220,55))
      await page.locator('[data-warning=critical]').waitFor()
      await click('Instruments')
      await click('Mute sound')
      await key('Escape')
      await click('Resume flight')
      await page.waitForFunction(()=>Number(document.querySelector('main').dataset.clock)>.5)
      assert.ok(!await page.evaluate(()=>window.tones.includes(988)))
      await click('Pause flight')
      console.log('Altitude, terrain, propellant, pause, silence, resume and mute passed')
    }
    if (enabled('land')) {
      await open()
      const snap=await save()
      await restore(levelFixture(snap,1200,50,0,false))
      await key('v')
      await wait('view','local')
      await executable()
      assert.match(await page.locator('.path-report').textContent(),/Touchdown/)
      assert.equal(await field('gear'),'0.0000')
      await click('Execute Maneuver')
      await wait('program','auto')
      await wait('band','cockpit')
      await page.waitForFunction(()=>+document.querySelector('main').dataset.gear>0)
      await page.getByRole('status',{name:'Touchdown'}).waitFor()
      assert.equal(await field('gear'),'1.0000')
      assert.ok(+await field('fuel')>1050)
      await shot('touchdown')
    }
    if (enabled('orbit')) {
      await open('station','maneuver')
      if(await field('status')!=='Paused')await click('Pause flight')
      await click('Orbit target')
      await executable()
      await shot('orbit')
      await click('Reverse orbit direction')
      await click('Repeat')
      await executable()
      assert.equal(await button('Repeat').getAttribute('aria-pressed'),'false')
      assert.equal(await page.locator('#node button').count(),0)
      await click('Execute Maneuver')
      await wait('program','auto')
      await wait('band','cockpit')
      await page.keyboard.down('q')
      await wait('program','none')
      await page.keyboard.up('q')
      console.log('Powered orbit and pilot takeover passed')
    }
    if (enabled('layout')) {
      await open('landing','maneuver','amber')
      await executable()
      await shot('amber')
      const toTest=['Stop','Pass','Land','Orbit target','Expand route details','Reset route','Close plot']
      for(const width of [1440,1024,820,640,430,390,360,320]){
        await page.setViewportSize({width,height:width>640?800:780})
        await settle()
        for(const label of toTest)await usable(label)
        const visible=await page.locator('.fuel-main').evaluate(n=>{
          const r=n.getBoundingClientRect()
          return r.left>=0 && r.right<=innerWidth && r.top>=0
        })
        assert.ok(visible,'fuel at '+width)
        if(width===390||width===820)await shot('planner-'+width)
      }
      await page.setViewportSize(desktop)
      await click('Pass')
      await executable()
      await click('Stop')
      await executable()
      await click('Land')
      await executable()
      await click('Orbit target')
      await button('Repeat').waitFor()
      await page.setViewportSize({width:390,height:844})
      await settle()
      for(const name of ['Repeat','Reverse orbit direction','Close plot'])await usable(name)
      await shot('orbit-phone')
      console.log('Display themes, arrival changes and instrument sizes passed')
    }
    if (enabled('map')) await checkWaypoints(page,url,shot)
    assert.deepEqual(errors,[])
    console.log('Kestrel Chrome checks passed')
  } catch(error) {
    await shot('failure').catch(()=>{})
    console.error(await page.locator('.fault').allTextContents().catch(()=>[]))
    throw error
  }
} finally {
  try {
    await Promise.all([browser?.close(),server?.close()])
  } finally {
    if(cacheDir) await rm(cacheDir,{recursive:true,force:true})
  }
}
