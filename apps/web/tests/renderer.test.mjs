import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contactWater, header } from '../src/sandbox/renderer/contactWater.ts'
import { below, height, insetColumn, insetWidth, insetStride, slots } from '../src/sandbox/land/footing.ts'
import { quads, spacing } from '../src/sandbox/land/tile.ts'

const side = quads + 1
const tile = (x, z, level, shift=11) => {
  const shape = new Uint8Array(side*side*4)
  for(let i=0;i<side*side;i++) shape[i*4+3] = (i*71+shift)&255
  return {x,z,level,shape}
}

function atlas() {
  const out = new Float32Array(insetWidth*(height-header))
  const writes = []
  const bank = contactWater((values,x,z,w,h)=>{
    assert.ok(x>=insetColumn && x+w<=insetColumn+insetWidth && z>=header && z+h<=height)
    for (let j=0;j<h;j++)
      out.set(values.subarray(j*w,(j+1)*w), x-insetColumn+(z-header+j)*insetWidth)
    writes.push([x,z,w,h])
  })
  return {bank, writes, out}
}

test('the entire landing footprint reads still water from the same nine visible tiles',()=>{
  assert.ok(header>=below+Math.ceil(slots/insetStride))
  const {bank, writes, out}=atlas()
  const tiles=Array.from({length:9},(_,i)=>tile(i%3-5,Math.floor(i/3)+1,-2,19*i))
  bank.show(tiles)
  assert.equal(writes.length,0)
  // Negative world coordinate. The moving window overlaps 3x3 tiles.
  bank.place(-636,132)
  assert.equal(writes.length,10)
  for(let i=0;i<9;i++){
    assert.equal(out[i],spacing(-2))
    for(let j=0;j<side;j++)for(let k=0;k<side;k++){
      const expected=Math.fround(tiles[i].shape[4*(j*side+k)+3]*2/255-.5)
      assert.equal(out[(j+1)*insetWidth+i*side+k],expected)
    }
  }
  bank.place(-604,156)
  bank.show(tiles.slice().reverse())
  assert.equal(writes.length,10,'no reupload for overlapping moves')
  const changed=tiles.slice()
  changed[5]=tile(-3,2,-2,241)
  bank.show(changed)
  assert.equal(writes.length,11)
  assert.equal(out[insetWidth+5*side],Math.fround(241*2/255-.5))
  out.fill(0)
  bank.restore()
  assert.equal(writes.length,21)
  assert.equal(out[insetWidth+5*side],Math.fround(241*2/255-.5))
})

test('coarser parents, different charts, dry ground and retired patches leave no stale water',()=>{
  const {bank, writes, out}=atlas()
  bank.place(-4,-4)
  bank.show([tile(-1,-1,0),tile(0,-1,-1),tile(-1,0,0),tile(0,0,-1)])
  assert.deepEqual(Array.from(out.subarray(0,9)),[8,4,4,8,4,4,8,4,4])
  bank.show([{...tile(-1,-1,0),shape:new Uint8Array(side*side*4)}])
  assert.ok(out.subarray(0,9).every(x=>!x))
  const last=writes.length
  bank.place()
  bank.show([tile(0,0,-1)])
  assert.equal(writes.length,last)
  bank.place(0,0)
  assert.deepEqual(Array.from(out.subarray(0,9)),[4,4,0,4,4,0,0,0,0])
  bank.place(-6400,400)
  assert.ok(out.subarray(0,9).every(x=>!x))
})

test('spray and scour read liquid depth on the exact displayed diagonal and retire old shores',()=>{
  const {bank}=atlas()
  const shape=new Uint8Array(4*side*side), climate=new Uint8Array(shape.length)
  const point=(x,z,depth,temp=170)=>{
    shape[(z*side+x)*4+3]=depth
    climate[(z*side+x)*4+2]=temp
  }
  point(0,0,255)
  point(1,0,191)
  point(0,1,127)
  point(1,1,95)
  point(2,0,255,146)
  point(3,0,255,144)
  point(4,0,68)
  point(5,0,69)
  const close=(x,z,value)=>assert.ok(Math.abs(bank.liquidAt(x,z)-(value*2/255-.5))<1e-6)
  const patch={x:-1,z:0,level:-2,shape,climate}
  bank.show([patch])
  assert.equal(bank.hasPool(),false)
  bank.place(-128,0)
  assert.equal(bank.hasPool(),true)
  close(-127.5,.5,255*.5+191*.25+127*.25)
  close(-126.5,1.5,95*.5+191*.25+127*.25)
  for(const x of [-124,-122,-120,-256,128]) assert.equal(bank.liquidAt(x,0),0)
  close(-118,0,69)
  bank.show([{...patch,level:0}])
  // The coarser parent in the same slot has an eight metre step.
  bank.place(-512,0)
  close(-510,2,255*.5+191*.25+127*.25)
  bank.restore()
  close(-510,2,255*.5+191*.25+127*.25)
  bank.show([])
  assert.equal(bank.liquidAt(-510,2),0)
  bank.show([{...patch,level:0,shape:new Uint8Array(shape.length).fill(68)}])
  assert.equal(bank.hasPool(),false,'damp bank should not run the spray pass')
  bank.show([{...patch,level:0}])
  assert.equal(bank.hasPool(),true)
  bank.place()
  assert.equal(bank.liquidAt(-510,2),0)
  assert.equal(bank.hasPool(),false)
})
