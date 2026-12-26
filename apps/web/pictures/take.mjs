// node pictures/take.mjs PORT FLIGHT OUT SIZE jobs.json : one page, a list of views
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {readFileSync,mkdirSync} from 'node:fs'
const [port,flight,out,size,jobs,query='quality=high']=process.argv.slice(2),[w,h]=size.split('x').map(Number)
mkdirSync(out,{recursive:true})
const saves=JSON.parse(readFileSync(new URL('./saves.json',import.meta.url))),list=JSON.parse(readFileSync(jobs)).filter(j=>j.flight===flight)
const server=await createServer({server:{host:'127.0.0.1',port:+port,strictPort:true,hmr:false,watch:null},logLevel:'error',cacheDir:'node_modules/.vite-'+port});await server.listen()
const b=await chromium.launch({channel:'chromium',args:['--mute-audio']})
const t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',flight,...a)
for(const save of new Set(list.map(j=>j.save??'start'))){
 const p=await b.newPage({viewport:{width:160,height:90}})
 p.setDefaultTimeout(400000)
 const seen=new Set();p.on('pageerror',e=>say('PAGE',e.message.slice(0,300)));p.on('console',m=>{const t=m.text().slice(0,300);if(m.type()==='error'&&!seen.has(t)){seen.add(t);say('ERR',t)}})
 await p.addInitScript(s=>{if(s)localStorage.setItem('gravity.sandbox.kestrel.v1',s)
  // Weather is set in what the simulator reports, so all that reads it agrees.
  const Own=window.Worker
  window.Worker=class extends Own{
   constructor(u,o){super(u,o);this.addEventListener('message',e=>{const t=e.data?.tick,a=window.__view?.air
    if(!t?.air?.environment||!a)return
    Object.assign(t.air.environment,a);if(a.ground)t.ground=a.ground},true)}}
  const real=performance.now.bind(performance);let fake;const raf=requestAnimationFrame.bind(window);window.__frames=0
  performance.now=()=>fake??real()
  window.__slow=ms=>{window.__step=ms;fake=ms?(fake??real()):undefined}
  const tick=()=>{window.__frames++;if(fake!==undefined)fake+=window.__step;raf(tick)};raf(tick)
 },saves[save]?JSON.stringify(saves[save].save):null)
 await p.goto(`http://127.0.0.1:${port}/sandbox.html?flight=${flight}&${query}${list.find(j=>(j.save??'start')===save)?.query??''}`,{waitUntil:'commit'})
 await p.waitForSelector('#space[data-state=ready]')
 await p.waitForFunction(()=>document.querySelector('#space').dataset.scenery==='whole',null,{polling:500}).catch(()=>say('not whole'))
 say(save,'loaded')
 const click=l=>p.evaluate(l=>{const k=document.querySelector(`[aria-label="${l}"]`);k?.click();return !!k},l)
 await p.addStyleTag({content:'main>*:not(#space),main *:not(#space):not(:has(#space)){visibility:hidden!important}#space{visibility:visible!important}'})
 const wait=ms=>new Promise(d=>setTimeout(d,ms))
 const press=async()=>{if(!saves[save])return
  if(!await click('Restore checkpoint')){await click('Instruments');await wait(800);if(!await click('Restore checkpoint'))throw Error('no restore')}
  await wait(1500);await p.evaluate(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',bubbles:true})));await wait(300)}
 await press();await p.evaluate(()=>window.__slow(1))
 const frames=n=>p.evaluate(n=>new Promise(d=>{const e=window.__frames+n,i=setInterval(()=>{if(window.__frames>=e){clearInterval(i);d()}},30)}),n)
 const quiet=()=>p.waitForFunction(()=>{const t=window.__tiles?.();return !t||!(t.stale||t.waiting||t.wanted)},null,{timeout:120000,polling:500}).catch(async()=>say('ground not settled',JSON.stringify(await p.evaluate(()=>window.__tiles?.()))))
 for(const j of list.filter(j=>(j.save??'start')===save)){
  await p.setViewportSize({width:160,height:90})
  await press();await p.evaluate(j=>{window.__weather=j.weather
   const s=window.__scene,ship=s.getTransformNodeByName('Kestrel')??s.transformNodes.find(n=>/vessel|ship|craft/i.test(n.name))
   window.__view=j
   // Keep the camera beside the ship.
   Object.defineProperty(window,'__lens',{configurable:true,get(){const v=window.__view;const o=v.basin?(window.__basin??=s.transformNodes.find(n=>n.name.startsWith('Basin •'))).getAbsolutePosition().asArray():[0,0,0],f=a=>a.map((x,i)=>x+o[i]);return v.eye&&{eye:f(v.eye),at:f(v.at),fov:v.fov}}})
  },j)
  await frames(6);await quiet()
  if(j.from)await p.evaluate(e=>{window.__view.eye=e},[j.from[0],saves[save].around[j.from[0]+','+j.from[1]]-(/10$/.test(save)?14:34)+j.from[2],j.from[1]])
  await press();await p.evaluate(ms=>window.__slow(ms),j.ms??25);await frames(j.run??90)
  await p.setViewportSize({width:w,height:h});await p.evaluate(ms=>window.__slow(ms),j.fine??8);await frames(j.settle??40)
  if(j.toWhirl!==undefined){say('whirl',JSON.stringify(await p.evaluate((N0)=>{const d=window.__light.frame.dust,T=d.turns;if(!T.splice0){T.splice0=1;T.splice=function(i,n,a,b,s,t){return Array.prototype.splice.call(this,i,n,a,b,.9,t)}}
const w=d.whirls,N=N0,i=N*4,h=w[i+3],s=window.__light.frame.sunward,far=1.5*h+30;window.__view.eye=[w[i]-far*.75,w[i+1]+5,w[i+2]+far*.65];window.__view.at=[w[i],w[i+1]+.5*h,w[i+2]];return [N,w.slice(i,i+4),s.asArray(),T.slice(0)]},j.toWhirl)));await frames(40)}
  if(j.cost)say('cost ms per frame',JSON.stringify(await p.evaluate(async loads=>{
   const block=n=>new Promise(d=>{const t=Date.now(),e=window.__frames+n,go=()=>window.__frames>=e?d((Date.now()-t)/(window.__frames-e+n)):requestAnimationFrame(go);go()})
   const seen=loads.map(()=>[])
   for(let k=0;k<10;k++)for(const i of loads.keys()){window.__view.air.dust_kg_m3=loads[(i+k)%loads.length];await block(4);seen[(i+k)%loads.length].push(await block(25))}
   return seen.map((v,i)=>{v.sort((a,b)=>a-b);return [loads[i],+v[4].toFixed(2),+v[1].toFixed(2),+v[8].toFixed(2)]})
  },j.cost)))
  const st=await p.evaluate(async()=>{const c=document.querySelector('#space').dataset;const {airflowOf}=await import('/src/sandbox/particles/airflow.ts');const a=airflowOf(window.__scene);const f=window.__light?.frame;return {weather:f?.weather,air:f?.airborne,h:c.clearance,burn:a.burning.map(j=>[(j.thrust_n/1000|0),j.ground_m.toFixed(1),...j.at.map(x=>x.toFixed(1))].join(' ')),wind:[a.wind.x,a.wind.z],cam:window.__scene.activeCamera.globalPosition.asArray().map(x=>+x.toFixed(1)),status:document.querySelector('main').dataset.status}})
  await p.screenshot({path:`${out}/${j.name}.jpg`,type:'jpeg',quality:92});say(j.name,JSON.stringify(st))
 }
 await p.close()
}
await b.close();await server.close();process.exit(0)
