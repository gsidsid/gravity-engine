// Check controls in a browser on the remote worker. The pictures live in
// the local archive, so use an inventory and original lens logs to validate
// the file URLs. Avoid publishing the photographs as repository sources.
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const local=file=>new URL(file,import.meta.url)
const ledger=new Set(readFileSync(local('available.txt'),'utf8').trim().split('\n'))
const records=readFileSync(local('lenses.txt'),'utf8').trim().split('==>').slice(1)
const cameras=new Map()
for(const raw of records){
 const path=raw.slice(0,raw.indexOf('\n')).trim()
 const {list}=JSON.parse(raw.slice(raw.indexOf('\n')))
 for(const cam of list)cameras.set(path.replace('itinerary.json',cam.name+'.jpg'),cam)
}
const browser=await chromium.launch({headless:true})
const page=await browser.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const gaps=[]
try{
 await page.route('**/*.jpg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="68"/>'}))
 await page.goto(local('harbours.html#alpine/grand').href)
 assert.equal(await page.locator('#title').textContent(),'Valley skyline')
 const selected=await page.evaluate(()=>{
  const result=[]
  const $=id=>document.getElementById(id)
  for(const theme of $('themes').children){
   theme.click()
   for(const group of $('chapters').children){
    group.click()
    const buttons=$('thumbs').children
    for(let i=0;i<buttons.length;i++){
     buttons[i].click()
     const key=location.hash
     const a=$('photo').getAttribute('src')
     if(a!==$('original').getAttribute('href')||!a.includes(key.split('/')[1]+'.jpg'))throw Error('Incorrect photo '+key)
     if($('compare').textContent==='Compare this view')$('compare').click()
     const b=$('slide').hidden?'':$('old').getAttribute('src')
     if(b)$('compare').click()
     if(!$('slide').hidden||!$('old').hidden)throw Error('Stuck comparison '+key)
     result.push({key,a,b})
    }
   }
  }
  return result
 })
 const camerasUsed=new Set()
 for(const {key,a,b} of selected){
  const ids=[a,b].filter(Boolean)
  for(const id of ids){
    if(!ledger.has(id)||!cameras.has(id))gaps.push(['missing',id])
    camerasUsed.add(id)
  }
  if(b){
   const lens=id=>{const c=cameras.get(id); return c?[...c.from,...c.at,c.fov]:[]}
   const q=lens(a),p=lens(b)
   if(!q.length||!p.length||p.some((v,j)=>Math.abs(q[j]-v)>.0001))gaps.push(['pose',key,a,b,q,p])
  }
 }
 const distinct=new Set(selected.map(x=>x.key))
 if(distinct.size!==selected.length)gaps.push('duplicate keys')
 for(const width of [340,390,768,1280,1680]){
   await page.setViewportSize({width,height:width<850?745:930})
   await page.getByRole('button',{name:'Alpine',exact:true}).click()
   await page.getByRole('button',{name:'Landings',exact:true}).click()
   await page.locator('#next').click()
   await page.keyboard.press('ArrowLeft')
   assert.ok(page.url().endsWith('/district'),page.url())
   await page.getByRole('button',{name:'Ice',exact:true}).click()
   assert.ok(page.url().endsWith('ice/district'),page.url())
   await page.locator('#compare').click()
   assert.ok(await page.locator('#slide').isVisible())
   await page.locator('#slide').press('ArrowRight')
   await page.locator('#compare').click()
   await page.locator('#triptych').click()
   assert.ok(await page.locator('#sets').isVisible())
   const rows=await page.evaluate(()=>[...document.querySelectorAll('#sets .group')].map(g=>[...g.querySelectorAll('a')].map(el=>[el.getAttribute('href'),el.querySelector('img').getAttribute('src')])))
   assert.ok(rows.length>=13)
   for(const row of rows){
    assert.equal(row.length,3)
    for(const [k,shot] of row)assert.ok(selected.some(({key,a})=>a===shot&&key===k),k)
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
   const lens=page.locator('#sets .group a').nth(4)
   await lens.click()
   await page.waitForFunction(()=>location.hash.startsWith('#ice/'))
   await page.locator('#frame').waitFor({state:'visible',timeout:2000})
   assert.equal(await page.locator('#photo').getAttribute('src'),rows[1][1][1])
   const spill=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert.ok(spill===0,String([width,spill]))
 }
 console.log('Individual frames',selected.length,'matched pairs',selected.filter(({b})=>b).length,'source images',camerasUsed.size)
 console.log('Exceptions',errors,...gaps)
 writeFileSync('paths.txt',Array.from(camerasUsed).sort().join('\n')+'\n')
 assert.deepEqual(errors,[])
 assert.deepEqual(gaps,[])
}finally{await browser.close()}
