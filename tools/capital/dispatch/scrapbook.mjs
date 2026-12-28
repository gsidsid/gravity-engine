// Read only the reviewed frames, ordered exactly as saved by field.mjs.
import {mkdirSync,symlinkSync,readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const folder=resolve('tools/capital/review'), title=process.argv[2]||'street'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const shots=new Map(), plates=new Map()
for(const n of readdirSync('plates'))for(const site of readdirSync('plates/'+n)){
  if(!site.endsWith('port'))continue
  const path=resolve('plates',n,site)
  mkdirSync(folder+'/flight'+n+'/'+site,{recursive:true})
  symlinkSync(path,folder+'/flight'+n+'/'+site+'/'+site,'dir')
  const list=json(path+'/itinerary.json').list
  for(const r of json(path+'/frames.json')){
    const frame='flight'+n+'/'+site+'/'+site+'/'+r.name+'.jpg'
    shots.set(frame,r)
    const v=list.findLast(a=>a.name===r.name)
    if(v)plates.set(frame,[...v.from,...v.at,v.fov])
  }
}
const browser=await chromium.launch({args:['--allow-file-access-from-files']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:956}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('requestfailed',e=>{if(e.failure()?.errorText!=='net::ERR_ABORTED')errors.push(e.url())})
  const url=pathToFileURL(folder+'/'+title+'.html').href
  await page.goto(url)
  const check=()=>page.evaluate(async()=>{
    await Promise.all(['end','start'].filter(k=>!$(k).hidden).map(k=>$(k).decode()))
    return {id:rows[row].id,compare,hash:location.hash,shot:$('end').getAttribute('src'),pair:compare?$('start').getAttribute('src'):null,
      width:$('end').naturalWidth,overflow:document.documentElement.scrollWidth-innerWidth,alt:$('end').alt,raw:$('raw').getAttribute('href')}
  })
  const pressed=async key=>{await page.keyboard.press(key);return await check()}
  const initial=await check()
  assert.ok(initial.width>500)
  const flip=await pressed('c')
  assert.equal(flip.compare,true)
  const second=await pressed('ArrowRight')
  assert.notEqual(second.id,flip.id)
  await page.locator('#region button').nth(2).click()
  const copper=await check()
  assert.equal(copper.id,second.id)
  await page.screenshot({path:'inspection.jpg',quality:91})
  await page.setViewportSize({width:390,height:825})
  await page.reload()
  assert.deepEqual((await check()).hash,copper.hash)
  await page.screenshot({path:'phone.jpg',quality:88})
  const drift=[]
  let count=0,pairs=0
  for(let i=0;i<3;i++){
    await page.locator('#region button').nth(i).click()
    const total=await page.locator('.choice').count()
    for(let j=0;j<total;j++){
      await page.evaluate(j=>{select(j);if(!compare&&rows[row].prev)$('split').click()},j)
      const d=await check()
      assert.equal(d.raw,d.shot)
      if(d.overflow>1)errors.push([d.id,d.overflow])
      for(const k of [d.shot,d.pair].filter(Boolean)){
        count++
        const r=shots.get(k)
        if(!r||r.taken[2]!=='whole'||!plates.has(k))errors.push(k)
      }
      if(d.pair&&plates.has(d.pair)&&plates.has(d.shot)){
        pairs++
        const a=plates.get(d.shot),b=plates.get(d.pair)
        if(a.some((x,j)=>Math.abs(x-b[j])>.001))drift.push([d.id,d.shot,d.pair])
      }
    }
  }
  console.log({count,pairs,drift,errors})
  assert.equal(errors.length+drift.length,0)
}finally{await browser.close()}
