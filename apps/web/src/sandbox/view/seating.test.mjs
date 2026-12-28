import assert from 'node:assert/strict'
import test from 'node:test'
import {emptySeat,grain,seating} from '../simulation/survey.ts'
import {putSeat,seatBands,seatGrid} from './seating.ts'

const {rows:n,step,half}=seating
// A distinct pattern at every world lattice address, including the last
// three water-depth bytes. Build the worker's rows from its actual arguments.
function read(job){
  const [stride,h,from,end,x,z]=seatGrid(job)
  assert.equal(stride*8,step)
  assert.ok(h>=1&&h<=320&&from>=0&&end<=2*h+1&&end>from)
  const {heights,cover}=emptySeat((end-from)*(2*h+1))
  let k=0
  for(let j=from;j<end;j++)for(let i=-h;i<=h;i++,k++){
    const a=x/8+i*stride,b=z/8+(j-h)*stride
    heights[k]=a+8192*b
    cover[grain*k]=a
    cover[grain*k+8]=b
    cover[grain*k+17]=a^b
    cover[grain*k+24]=a+b
    cover[grain*k+25]=a-b
    cover[grain*k+26]=3*b-a
  }
  return {from:job.from,strip:job.strip,heights,cover}
}
function all(at){return read({at,from:0,end:n})}
function same(a,b){
  for(const field of ['heights','cover']){
    assert.ok(Buffer.from(a[field].buffer).equals(Buffer.from(b[field].buffer)),field)
  }
}

test('a 535 m/s bank, 2140 m/s pass, reversals and aligned strips match every original sample',()=>{
  let before=[-640,-2432],previous=all(before)
  for(const at of [[-1024,-5376],[-3328,-7424],[-6784,-5632],[-6528,-1408],
                    [-6528,1536],[-6528,-1408],[-6400,-1408],[-6528,-1408],
                    [-6528,-1408],[-512,-1408],[0,-1520],[0,-1504]]){
    const jobs=[],next=emptySeat(n*n)
    let {missing,carry}=seatBands(next,at,false,j=>jobs.push(j),previous,before)
    assert.ok(missing<.72*n*n)
    assert.ok(jobs.length<=24)
    for(const job of jobs.reverse()){
      const packet=read(job)
      if(carry?.())carry=undefined
      assert.ok(packet.heights.length<=48*n)
      putSeat(next,packet)
      missing-=packet.heights.length
    }
    assert.equal(missing,0)
    assert.equal(carry,undefined)
    same(next,all(at))
    same(previous,all(before))
    before=at;previous=next
  }
})

test('another chart, half-stride, landing edge, distant crossing and detached seat use full bands',()=>{
  const first=[0,0],a=all(first)
  for(const [at,before,seat] of [[[128,128],first,undefined],[[8,128],first,a],
    [[20480,512],[20096,512],a],[[10240,0],first,a],[[256,0],first,emptySeat(0)]]){
    const jobs=[]
    const plan=seatBands(emptySeat(n*n),at,false,j=>jobs.push(j),seat,before)
    assert.equal(plan.missing,n*n)
    assert.equal(plan.carry,undefined)
    assert.ok(jobs.every(j=>j.strip===undefined))
  }
  const port=seatBands(emptySeat(n*n),[20480,512],true,()=>{},a,[20096,512])
  assert.ok(port.missing<n*n)
  assert.equal(2*half+1,n)
})
