// Render the actual flight mixer offline, with the browser's MP3 decoder
// and automation clock. No oscillator replacements or playback speakers.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const dir=resolve(process.argv[2]??'artifacts/cabin-check')
await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve(import.meta.dirname,'..'),cacheDir:resolve(dir,'vite'),logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let chrome
try{
 await server.listen()
 chrome=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio']})
 const page=await chrome.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/soundroom.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Cabin check</title>'}))
 await page.goto(server.resolvedUrls.local[0]+'soundroom.html')
 for(const test of ['throttle','rcs']){
 const {starts,rms,peak,wave}=await page.evaluate(async test=>{
   const {mixer}=await import('/src/sandbox/view/sound.ts')
   const {preset}=await import('/src/sandbox/simulation/schema.ts')
   const {airframe}=await import('/src/sandbox/transmission/index.ts')
   const mounting=airframe()
   const rate=44100,seconds=test==='throttle'?9:6
   const ctx=new OfflineAudioContext(2,rate*seconds,rate)
   const starts=[]
   const make=ctx.createBufferSource.bind(ctx)
   ctx.createBufferSource=()=>{
     const src=make(),start=src.start.bind(src)
     src.start=(...args)=>{
       const [t,offset,duration]=args
       if(!src.loop&&duration)starts.push([t,offset,duration])
       return start(...args)
     }
     return src
   }
   const engine=mixer(ctx)
   await engine.ready
   engine.play(true)
   const setup=preset('station')
   let prior=0
   function drive(i){
     const t=ctx.currentTime
     const throttle=test==='throttle'&&(i>=2&&i<9||i>=10&&i<11||i>=13&&i<20||i>=23&&i<28||i>=31&&i<34)?.67:0
     const jets=[0,0,0]
     if(test==='rcs'&&i>3&&i<48)jets[Math.floor(i/16)]=i%3===0?0:i%2?-.84:.84
     const tick={setup,craft:{state:{time_s:t,position_m:[6791000,0,0],velocity_m_s:[0,7650,0],fuel_kg:setup.fuel},altitude_m:420000,thrust_n:throttle*200000},pose:{attitude_xyzw:[0,0,0,1],omega_rad_s:[0,0,0],jets,rcs_kg:100}}
     engine.update({power:throttle,jets,heat:0})
     engine.frame(tick,true,true,undefined,mounting.sample(tick,true,true,t-prior))
     prior=t
   }
   drive(0)
   const tasks=[]
   for(let i=1;i<seconds*10;i++)tasks.push(ctx.suspend(i*.1).then(()=>{drive(i);return ctx.resume()}))
   const buffer=await ctx.startRendering()
   await Promise.all(tasks)
   const wav=new Uint8Array(44+buffer.length*4),out=new DataView(wav.buffer)
   function tag(at,str){wav.set(new TextEncoder().encode(str),at)}
   function put(at,n){out.setUint32(at,n,true)}
   tag(0,'RIFF');put(4,wav.length-8);tag(8,'WAVEfmt ');put(16,16);put(20,0x20001)
   put(24,rate);put(28,4*rate);put(32,0x100004);tag(36,'data');put(40,wav.length-44)
   let peak=0,energy=0
   for(let ch=0;ch<2;ch++){
      const x=buffer.getChannelData(ch)
      for(let i=0;i<x.length;i++){
        peak=Math.max(peak,Math.abs(x[i]));energy+=x[i]*x[i]
        out.setInt16(44+4*i+2*ch,Math.round(Math.max(-1,Math.min(1,x[i]))*32767),true)
      }
   }
   let data=''
   for(let i=0;i<wav.length;i+=16384)data+=String.fromCharCode(...wav.subarray(i,i+16384))
   return {wave:btoa(data),peak,rms:Math.sqrt(energy/(2*buffer.length)),starts}
 },test)
 await writeFile(resolve(dir,test+'.wav'),Buffer.from(wave,'base64'))
 const release=starts.filter(([,offset,len])=>offset===1.72&&len===2.31)
 console.log({test,release,rms,peak})
 assert.ok(peak<1&&rms>.001)
 if(test==='throttle'){
   assert.equal(starts.filter(([,offset,len])=>offset===.12&&len===1.46).length,1)
   assert.equal(release.length,1)
   assert.ok(release[0][0]>=6.397&&release[0][0]<6.51)
 }else{
   assert.equal(release.length,0)
   assert.equal(starts.filter(([,offset])=>[.87,1.19,1.75].includes(offset)).length,0)
 }
 }
 assert.deepEqual(errors,[])
}finally{await chrome?.close();await server.close()}
