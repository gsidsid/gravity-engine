// Node 24. Host calibration runs outside the game page's lifetime.
// The only periodic observation during flight reads process times.
import {cpus,availableParallelism,loadavg} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {watchBrowser} from './suite-pressure.mjs'
import {browserReference} from './suite-reference.mjs'

export const version='cpu-v4'
const elapsed=()=>performance.now()
const median=a=>{const s=a.toSorted((x,y)=>x-y),i=s.length>>1;return s.length%2?s[i]:(s[i-1]+s[i])/2}
const usage=()=>{const t=process.threadCpuUsage();return (t.user+t.system)/1000}
const cpu=()=>{const t=process.cpuUsage();return (t.user+t.system)/1000}
export function ticks(){
  const c=cpus().map(({times:t})=>[t.user+t.nice+t.sys+t.irq,t.idle])
  return {n:c.length,busy:c.reduce((s,r)=>s+r[0],0),idle:c.reduce((s,r)=>s+r[1],0)}
}
export function availability(a,b,self,ms){
  const busy=b.busy-a.busy,idle=b.idle-a.idle,total=busy+idle
  if(!Number.isFinite(total)||!Number.isFinite(self)||self<0||a.n!==b.n||!(a.n>0&&busy>=0&&idle>=0&&
      total>.72*ms*a.n&&total<1.28*ms*a.n&&ms>0&&self<=busy+50))return null
  const used=Math.max(0,busy-self)
  return {busyMs:busy,idleMs:idle,otherCores:a.n*used/total,busyFraction:used/total,coverage:total/(ms*a.n)}
}

// Data-dependent work and a recorded return value. No GC-heavy allocations,
// WebGL work or compiler warm-up inside the measured browser session.
function sweep(data){
  let sum=0
  for(let r=0;r<96;r++){
    let k=(r*16381)&65535
    for(let i=0;i<data.length;i++){
      const q=data[i]
      k=(k+q+1)&65535
      if((q&7)<3)sum=(sum+data[k])|0
    }
  }
  return sum
}

export async function calibrate(){
  const data=new Int32Array(65536)
  for(let i=0;i<data.length;i++)data[i]=Math.imul(i+1,7919)^(i>>2)
  const checksum=sweep(data)
  sweep(data)
  const t=elapsed(),start=Date.now(),a=ticks(),base=cpu(),points=[]
  for(let i=0;i<7;i++){
    const at=elapsed(),u=usage()
    if(sweep(data)!==checksum)throw Error('Inconsistent CPU reference result')
    const threadMs=usage()-u,wallMs=elapsed()-at
    if(!(threadMs>0&&wallMs>0&&threadMs<wallMs*1.3+.25))throw Error('Invalid reference clock')
    points.push({threadMs,wallMs})
    await pause(Math.max(14,125-wallMs))
  }
  const b=ticks(),self=cpu()-base,ms=elapsed()-t
  const inner=points.map(p=>p.wallMs).toSorted((x,y)=>x-y).slice(1,-1)
  return {start,end:Date.now(),ms,self,cores:a.n,parallel:availableParallelism(),checksum,
    available:availability(a,b,self,ms),load1m:loadavg()[0],points,
    // Trim one sample on either side. Keep all readings, including outliers.
    rate:1000*inner.length/inner.reduce((a,x)=>a+x,0),
    scheduledRate:1000/median(points.map(p=>p.threadMs)),
    schedulingRatio:points.reduce((n,p)=>n+p.threadMs,0)/points.reduce((n,p)=>n+p.wallMs,0)}
}

// Chromium frames and Node counter deltas both have monotonic timestamps.
// They do not have a shared zero. Surround each page read with two Node
// times. Even if an IPC reply is late, the read is inside that interval.
// No page clock queries run during scored flight.
export async function clockMark(page,now=elapsed){
  const samples=[]
  for(let i=0;i<3;i++){
    const sent=now()
    const [origin,at]=await page.evaluate(()=>[performance.timeOrigin,performance.now()])
    samples.push({sent,received:now(),origin,at})
  }
  return samples
}

// The intersection allows for a 0.1 ms browser clock quantum. A reset,
// changed page or inconsistent clock cannot be fixed by interpolating.
export function clockRange(item,origin,from,to){
  const {before,after}=item.bridge??{}
  const fail=()=>{throw Error('Unverified browser and host clocks')}
  if(![origin,from,to,item.beginMono,item.endMono].every(Number.isFinite)||
     !(origin>0&&to>from&&from>origin&&item.beginMono>=0&&item.endMono>item.beginMono)||
     ![before,after].every(v=>Array.isArray(v)&&v.length===3))fail()
  let low=-Infinity,high=Infinity,end=item.beginMono,last=0
  for(const group of [before,after])for(const p of group){
    if(!p||p.origin!==origin||![p.sent,p.received,p.at].every(Number.isFinite)||
       !(p.sent>=end&&p.received>=p.sent&&p.received<=item.endMono&&p.at>=last)||
       (group===before?origin+p.at>from+.25:origin+p.at<to-.25))fail()
    low=Math.max(low,p.sent-p.at-.25)
    high=Math.min(high,p.received-p.at+.25)
    end=p.received;last=p.at
  }
  if(!(low<=high&&high-low<=8&&from-origin+low>=item.beginMono&&to-origin+high<=item.endMono))fail()
  const offset=(low+high)/2
  return {from:from-origin+offset,to:to-origin+offset,radius:(high-low)/2}
}

export async function startCapacity(folder,stamp,{maxRetry=0,align=false}={}){
  if(!Number.isInteger(maxRetry)||maxRetry<0||maxRetry>8)throw Error('Bad capacity retry limit')
  const item={version:align?version:'cpu-v3',node:process.version,runId:stamp?.runId,buildId:stamp?.buildId,scorerId:stamp?.scorerId,
    entry:stamp?.startedAt??stamp?.started,attempts:[],maxRetry}
  const record=()=>writeFileSync(join(folder,'capacity.json'),JSON.stringify(item))
  let watch
  try{
    for(let i=0;i<=maxRetry;i++){
      const v=await calibrate()
      item.attempts.push(v)
      // Optional bounded wait outside the browser. A busy final attempt
      // still runs. No decision here uses a game result or a build label.
      if(!v.available||v.available.busyFraction<.12&&v.schedulingRatio>.93)break
      if(i<maxRetry)await pause(Math.min(8000,1000*2**i))
    }
    item.before=item.attempts.at(-1)
  }catch{item.issue='Missing preflight calibration or host observer'}
  item.begin=Date.now()
  if(align)item.beginMono=elapsed()
  record()
  const finish=async()=>{
    try{
      if(!item.watch||!item.after)item.issue??='Missing final CPU observation'
    }catch{item.issue='Missing final CPU observation'}
    record()
    return item
  }
  // Sample the game counters while the browser still owns the game page.
  // Teardown removes whole processes from the last delta. A calibration
  // page can run after all measured pages have closed and never before.
  finish.attach=async browser=>{
    try{watch=await watchBrowser(browser)}catch{item.issue='Browser CPU counters unavailable'}
  }
  finish.boundary=()=>watch?.boundary()
  let bound
  finish.align=async page=>{
    if(!align)return
    if(bound){item.issue='Multiple measured pages';return}
    bound=page
    try{item.bridge={before:await clockMark(page)}}catch{item.issue='Missing page clock before flight'}
  }
  finish.freeze=async browser=>{
    if(align){
      try{
        if(item.bridge&&bound)item.bridge.after=await clockMark(bound)
        else item.issue??='No measured page clock'
      }catch{item.issue='Missing page clock after flight'}
      item.endMono=elapsed()
      bound=undefined
    }
    item.end=Date.now()
    try{
      item.watch=await watch?.stop()
      record()
      if(browser?.isConnected()){
        for(const ctx of browser.contexts())await ctx.close()
        // Take exactly one postflight sample. Other users of a shared
        // workstation can start as soon as Chrome exits. Keep this closer
        // to the timed route, ahead of the separate GPU calibration.
        item.closed=Date.now()
        item.after=await calibrate()
        if(!browser.isConnected()||browser.contexts().length)
          item.issue='No isolated postflight period'
        record()
        item.reference=await browserReference(browser)
      }
    }catch{item.witnessIssue='Incomplete final process sample or browser reference'}
  }
  return finish
}
