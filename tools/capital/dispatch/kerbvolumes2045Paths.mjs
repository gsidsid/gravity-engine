import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({args:['--no-sandbox']})
try{
const page=await browser.newPage()
const errors=[]
const sources=['scale','streets'].map(n=>[n+'.html',fs.readFileSync(new URL('./'+n+'.html',import.meta.url),'utf-8')])
const docs=new Map(sources)
await page.route('**/*',async r=>{
 let f=new URL(r.request().url()).pathname.split('/').pop()
 return docs.has(f)? r.fulfill({contentType:'text/html',body:docs.get(f)}):
 r.fulfill({contentType:'image/svg+xml',body:'<svg width="16" height="9" xmlns="http://www.w3.org/2000/svg"></svg>'})
})
page.on('pageerror',e=>errors.push(e.message))
for(let width of [1440,390,320]){
 await page.setViewportSize({width,height:879})
 await page.goto('https://review.invalid/streets.html#copper-fleet-nami-cowl')
 const status=await page.evaluate(()=>{
  const checks=[],need=(k,v)=>{if(!v)checks.push(k)},act=id=>document.getElementById(id),flip=id=>act(id).click()
  const first=typeof data!=='undefined'&&data.find(x=>x.key===location.hash.slice(1))
  need('deep link',first?.key==='copper-fleet-nami-cowl'&&act('title').textContent===first.title)
  let shown=0,old=0
  // Exercise real history above and in the first ten views, then keep the
  // bulk walkthrough from triggering browser navigation throttling.
  const write=history.replaceState.bind(history)
  history.replaceState=(...args)=>{if(shown<12)write(...args)}
  for(const button of act('filters').children){
    button.click()
    const cat=button.textContent
    const rail=act('rail')
    for(let x of rail.children){
      x.click()
      const row=data[+x.dataset.index]
      need('category',cat==='All'||cat===row.category)
      need('switch',act('open').href===act('newer').src&&act('open').href.endsWith(source(row)))
      if(shown<10&&cat==='All')need('hash',location.hash.slice(1)===row.key)
      need('controls',!!row.old!==act('before').disabled)
      if(cat==='All')shown++
      if(row.old){
        if(cat==='All')old++
        flip('both')
        need('old',act('older').src.endsWith(source(row,true))&&!act('shot').classList.contains('solo'))
        act('slider').value='73'
        act('slider').dispatchEvent(new Event('input'))
        need('split',act('shot').style.getPropertyValue('--at')==='73%')
        flip('before')
        need('earlier',act('open').href.endsWith(source(row,true)))
        flip('after')
      }
      if(checks.length>15)break
    }
    flip('next');flip('prev')
  }
  const overflow=document.documentElement.scrollWidth-innerWidth
  return {width:innerWidth,shown,old,overflow,issues:checks.slice(0,7),subjects:act('filters').children.length}
 })
 console.log(status)
 await page.goto('https://review.invalid/scale.html#all')
 const plans=await page.evaluate(()=>{
   let good=true,paths=[]
   for(let i of [0,1,2,3]){
     document.querySelectorAll('#cities button')[i].click()
     good&&=document.querySelectorAll('section').length===(i===3?3:1)
     for(let j of [0,1,2]){
      document.querySelectorAll('#zoom button')[j].click()
      good&&=document.querySelector('.chart .scale span').textContent===(j===2?'5 km':'20 km')
      document.querySelector('.chart').click()
     }
   }
   paths=Array.from(document.querySelectorAll('#atlas img'),x=>x.getAttribute('src'))
   return {good,charts:document.querySelectorAll('.chart').length,overflow:document.documentElement.scrollWidth-innerWidth,paths}
 })
 console.log(width,plans.good,plans.charts,plans.overflow)
 console.log('map paths',JSON.stringify(plans.paths))
 if(!plans.good||plans.charts!==6||plans.paths.length!==15||plans.overflow>1)errors.push('layout '+width)
 if(status.issues.length||status.shown<220||status.old<150||status.overflow>1)errors.push('interaction '+width)
}
console.log(errors)
assert.equal(errors.length,0)
}finally{await browser.close()}
