import {createRequire} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const sharp=createRequire(new URL('../../../apps/web/src/sandbox/station.ts', import.meta.url))('sharp')
const dir='plates/396/snowport/',stem='frost-avenue-terrace-map-'
const root=dir+(existsSync(dir+stem+'geometry.png')?'':'snowport/')+stem
const {data,info:{width:w,height:h,channels:c}}=await sharp(root+'geometry.png').removeAlpha().raw().toBuffer({resolveWithObject:true})
const [p,t,b]=['packed','layers','ward'].map(s=>readFileSync(root+s+'.bin'))
assert.equal(t.length,1024*1024*4)
assert.equal(p.length,w*h*4)
assert.equal(b.length,p.length)
let good=0,bad=0,visible=0,open=0,shade=0,mask={}
for(let i=0;i<b.length;i+=4){
 const n=i/4,q=((h-(n/w|0)-1)*w+n%w)*c
 if(data[q+1]!==64||b[i+2]>15)continue
 const x=4*b[i]+(b[i+2]&3),y=4*b[i+1]+(b[i+2]>>2)
 if(x===0||y===0||x===1023||y===1023)continue
 const k=(y*1024+x)*4
 mask[data[q]]=(mask[data[q]]??0)+1
 if(p.readUInt32LE(i)!==t.readUInt32LE(k))bad++
 else good++
 if(p.readUInt32LE(i))visible++
 if(b[i+3]>42)shade++
 if(b[i+3]<16)open++
}
console.log({w,h,c,good,bad,mask,visible,open,shade})
assert.ok(good>240000&&visible>210000&&bad===0&&shade>10)
