import assert from 'node:assert/strict'
import test from 'node:test'
import { diameter, horizon } from '../src/sandbox/view/horizon.ts'

// Direct sphere projection in the original instrument coordinates.
function reference([ux,uy,uz],glass){
  const image=new Uint8ClampedArray(272*272*4)
  for(let i=0;i<272*272;i++){
    const col=i%272,row=Math.floor(i/272),x=(col-135.5)/136,y=(row-135.5)/136
    const z=Math.fround(Math.sqrt(Math.max(0,1-x*x-y*y)))
    if(!z)continue
    const alt=ux*x+uy*y+uz*z
    const lum=.42+.56*z-.16*y-.055*x
    if(glass)image.set(alt>=0?[7,16,21,255]:(col+row)%24<3?[53,87,91,255]:[16,31,34,255],4*i)
    else if(alt>=0) image.set([lum*(23+18*alt),lum*(94+6*alt),lum*(134+14*alt),255],4*i)
    else image.set([lum*(131+33*alt),lum*(68+17*alt),lum*39,255],4*i)
  }
  return image
}

test('the two gyros retain every material, transparent rim and hatch through a roll',()=>{
  const globes=[true,false].map(glass=>{
    const pixels=new Uint8ClampedArray(diameter*diameter*4)
    return {glass,pixels,paint:horizon(pixels,glass)}
  })
  for(const up of [[0,0,-1],[0,0,1],[1,0,0],[0,-1,0],[.6,-.6,Math.sqrt(.28)],[-.8,.6,0],[0,0,-1]]){
    for(const {paint} of globes)paint(...up)
    for(const {pixels,glass} of globes){
      const expected=reference(up,glass)
      assert.equal(pixels.length,expected.length)
      const diff=pixels.findIndex((b,i)=>b!==expected[i])
      assert.equal(diff,-1,'mismatched '+(glass?'cockpit':'exterior')+' byte at '+diff+' for '+up)
    }
  }
})
