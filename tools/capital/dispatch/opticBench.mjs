// Single captured frame, no live game. Read back the exact six-level
// bloom chain, then feed variants through the captured exposure and film.
import {library} from '../terrace/load.mjs'
import {bench,readFrame,save} from './chromeShelf.mjs'
import assert from 'node:assert/strict'
const {shrinkShader,growShader,filmShader}=await library('../light/passes.ts')
const root=process.argv[2]
const candidates=process.argv.slice(3)
for(const name of candidates){
 const optical=readFrame(root,name,'optical')
 if(!optical)throw Error('no optics '+name)
 const {source,lamps,first,film,glow,meter}=optical
 console.log('optics',name,source.w,source.h,first,lamps?.w,glow.w,film,meter.w)
 const result=await bench(async page=>page.evaluate(({optical,shrinkShader,growShader,filmShader})=>{
  const {gl,program,draw,direct,pixels,picture,discard,colour}=globalThis.lab
  const src=direct(optical.source),m=direct(optical.meter),lamp=optical.lamps?direct(optical.lamps):src
  const {w,h}=src
  const grow=program(growShader),film=program(filmShader),shrink=program(shrinkShader)
  const directGlow=direct(optical.glow)
  const step=t=>[1/t.w,1/t.h]
  function lower(power,width){
    let p=src,stack=[],temps=[]
    for(let i=0;i<6;i++){
      const g=colour(Math.max(2,p.w>>1),Math.max(2,p.h>>1))
      draw(shrink,g,{source:p,lamps:lamp},{pitch:step(p),first:i?0:optical.first,streetScatter:i?0:power})
      stack.push(g);temps.push(g);p=g
    }
    for(let i=4;i>=0;i--){
      const a=stack[i],b=colour(a.w,a.h)
      draw(grow,b,{source:a,below:p},{pitch:step(p),spread:i<3?width:.62})
      temps.push(b);p=b
    }
    for(const q of temps)if(q!==p)discard(q)
    return p
  }
  function print(glow,power=0){
    const out=colour(w,h,{type:gl.UNSIGNED_BYTE})
    draw(film,out,{source:src,glow,meter:m},{pitch:step(src),...optical.film,streetScatter:power})
    const raw=pixels(out);discard(out);return raw
  }
  function error(a,b){
    let peak=0,total=0,n=0,count=0
    if(a.length!==b.length)throw Error('shape '+[a.length,b.length])
    for(let i=0;i<a.length;i++)if((i&3)!==3){
      let d=Math.abs(a[i]-b[i])
      if(!Number.isFinite(d))throw Error('bad pixel '+i)
      peak=Math.max(d,peak);total+=d;if(d>0)count++;n++
    }
    return {peak,mean:total/n,count,n}
  }
  const linear=pixels(src)
  const base=print(directGlow),control=lower(0,.62)
  const measured=error(pixels(directGlow),pixels(control)),rgb=error(base,print(control))
  const images={before:picture(w,h,base)}
  const luma=(p,i)=>p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722
  // Identify rings around true scene light by distance. The 7x7
  // neighbourhood and 41x41 neighbourhood use summed-area masks.
  const stride=w+1,mask=new Int32Array(stride*(h+1))
  const lit=new Float32Array(w*h),hist=Array(28).fill(0)
  for(let j=0;j<h;j++){
    let n=0
    for(let i=0;i<w;i++){
      const a=(j*w+i),k=a*4
      const y=Math.max(linear[k],linear[k+1],linear[k+2])**2.2
      lit[a]=y
      hist[Math.max(0,Math.min(27,Math.floor(2*Math.log2(y+.00001))+18))]++
      if(y>.68)n++
      mask[(j+1)*stride+i+1]=mask[j*stride+i+1]+n
    }
  }
  function near(x,y,r){
    const a=Math.max(0,x-r),b=Math.min(w,x+r+1),u=Math.max(0,y-r)*stride,v=Math.min(h,y+r+1)*stride
    return mask[v+b]-mask[v+a]-mask[u+b]+mask[u+a]>0
  }
  let data=[]
  for(const [label,power,width]of [['normal',1,.62],['strong',1.65,.62],['far',1,.72]]){
    const glow=lower(power,width)
    const film=print(glow,power);discard(glow)
    const groups=Object.fromEntries(['direct','near','mid','background','black','shadow','all'].map(k=>[k,{n:0,mean:0,change:0,reach:0,clip:0,min:0,max:0}]))
    for(let p=0;p<w*h;p++){
      const x=p%w,y=Math.floor(p/w),k=p*4,a=luma(base,k),b=luma(film,k),d=b-a
      const k0=lit[p]>.68?'direct':near(x,y,4)?'near':near(x,y,19)?'mid':'background'
      function add(r){const q=groups[r];q.n++;q.mean+=a;q.change+=d;q.min=Math.min(q.min,d);q.max=Math.max(q.max,d);if(d>=1)q.reach++
        if((film[k]===255||film[k+1]===255||film[k+2]===255)&&Math.max(base[k],base[k+1],base[k+2])<255)q.clip++}
      add(k0);add('all');if(k0==='background'&&a<24)add('black');if(k0==='near'&&a<64)add('shadow')
    }
    for(const q of Object.values(groups)){
      for(const k of ['mean','change'])q[k]=+(q[k]/Math.max(q.n,1)).toFixed(4)
      for(const k of ['min','max'])q[k]=+q[k].toFixed(4)
    }
    data.push({label,power,width,groups})
    images[label]=picture(w,h,film)
  }
  return {data,first:optical.first,film:optical.film,frame:optical.frame,measured,rgb,exposure:pixels(m)[0],hist,images}
 },{optical,shrinkShader,growShader,filmShader}))
 save('optic-'+name,result)
 console.log('replica',result.measured,result.rgb,result.exposure,result.hist)
 for(const {label,groups} of result.data)console.log(label,JSON.stringify(groups))
 assert.ok(result.rgb.mean<.003&&result.rgb.peak<=1)
 assert.ok(result.measured.mean<.00005)
}
