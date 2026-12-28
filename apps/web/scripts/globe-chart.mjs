// Offline playtest navigation chart. Run once with the release WASM after a
// geography change. Never make a player wait for this survey at launch.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { homeSeed } from '../src/sandbox/simulation/home.ts'
import { initSync, planet_rows } from '../src/pkg/gravity.js'

const width=1536, height=width/2
const key=JSON.stringify({theme:'meadow',seed:homeSeed,globe:true,port:false})
function bake(){
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const bands=[]
  for(let y=0;y<height;y+=32)bands.push(planet_rows(key,width,y,y+32))
  return Buffer.concat(bands)
}
const raw=bake()
const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
if(raw.length!==width*height*12)throw Error('Unexpected planet chart format')
const rgb=Buffer.alloc(width*height*3)
const clamp=x=>Math.max(0,Math.min(1,x))
const elevated=k=>Math.max(0,data.getFloat16(k+4,true))
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  // The orbital table begins at the south pole.
  const at=(y*width+x)*12, out=((height-y-1)*width+x)*3
  const land=clamp(data.getFloat16(at+10,true)),ice=raw[at+3]/255
  const h=data.getFloat16(at+4,true)
  const edge = (dx,dy) => elevated((Math.max(0,Math.min(height-1,y+dy))*width+(x+dx+width)%width)*12)
  const slope=(edge(-1,0)-edge(1,0)+edge(0,1)-edge(0,-1))*.95
  const shade=1.04+.56*Math.tanh(slope)
  const shelf=1/(1+Math.max(0,-h)*14)
  const sea=[6+9*shelf,23+36*shelf,42+34*shelf]
  for(let i=0;i<3;i++){
    const soil=raw[at+i]*shade*(1+Math.min(.2,Math.max(h,0)*.1))
    const tone=soil+(1-land)*sea[i]
    rgb[out+i]=Math.round(255*clamp((tone*(1-ice)+[196,214,219][i]*ice)/255))
  }
}
await sharp(rgb,{raw:{width,height,channels:3}}).webp({quality:90})
  .toFile(fileURLToPath(new URL('../public/sandbox/home.webp',import.meta.url)))
