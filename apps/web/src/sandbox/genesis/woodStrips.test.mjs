import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,sides,most} from './far.ts'
import {tile} from './farview.ts'
import {woodStrips} from './woodStrips.ts'

function packet(seed,n) {
  const table = Uint32Array.from({length:4*n},(_,i)=>(seed*0x95ad0b + i * 9713)>>>0)
  table[3]=n
  return {table,body:Uint8Array.from({length:2*sides*levels+8},(_,i)=>i*97+seed*23)}
}

test('grouped terrain-side and limb rows match each tree, including wraps and first and last metadata bytes',()=>{
  const seenBody=new Map(),seenLimb=new Map()
  let calls=0
  const strips=woodStrips(24,tile,(data,x,y,w,h)=>{
    calls++
    assert.equal(data.length,w*h*2)
    assert.equal(h,tile.high)
    assert.ok(w%tile.wide===0&&x+w<=tile.wide*tile.across)
    for(let k=0;k<w;k+=tile.wide){
      const slot=(x+k)/tile.wide+y/tile.high*tile.across
      assert.ok(!seenBody.has(slot))
      const bytes=new Uint8Array(2*tile.high*tile.wide)
      for(let j=0;j<h;j++)bytes.set(data.subarray(2*(j*w+k),2*(j*w+k+tile.wide)),j*tile.wide*2)
      seenBody.set(slot,bytes)
    }
  },(data,x,y,w,h)=>{
    calls++
    assert.equal(x,0)
    assert.equal(data.length,w*h*4)
    assert.ok(w<=most)
    let total=0
    for(let j=0;j<h;j++){
      assert.ok(!seenLimb.has(y+j))
      const row=data.slice(j*w*4,(j+1)*w*4)
      total+=row[3]&65535
      seenLimb.set(y+j,row)
    }
    assert.ok(w*h<=1.25*total)
  })
  for(let pass=0;pass<48;pass++){
    // Alternating sparse and full batches reuse the buffers with different
    // strides. Cross body row breaks, rejected replies and branch promotions.
    calls=0
    seenBody.clear()
    seenLimb.clear()
    strips.begin()
    const packets=[]
    const b=[],l=[]
    for(let i=0;i<(pass?1+pass%24:24);i++){
      const v=i+pass
      const missing=pass&&v%7===2
      packets.push(missing?null:packet(v,pass?1+(v*53)%most:96))
      if(missing)continue
      if(!pass||v%3!==0)b.push(strips.body[i]=pass?50+Math.floor(i/5)+i:0+i)
      if(!pass||v%4!==1)l.push(strips.limb[i]=100+i)
    }
    strips.write(packets)
    if(!pass)assert.equal(calls,2)
    assert.deepEqual([...seenBody.keys()],b)
    assert.deepEqual([...seenLimb.keys()],l)
    for(const [i,p] of packets.entries()){
      const at=strips.body[i],row=strips.limb[i]
      if(at>=0){
        const expected=new Uint8Array(tile.wide*tile.high*2)
        for(let y=0;y<levels;y++)for(let x=0;x<tile.wide;x++){
          const source=(y*sides+(x+sides-1)%sides)*2
          expected.set(p.body.subarray(source,source+2),(y*tile.wide+x)*2)
        }
        expected.set(p.body.subarray(levels*sides*2),levels*tile.wide*2)
        assert.deepEqual(seenBody.get(at),expected)
      }
      if(row>=0){
        const actual=seenLimb.get(row)
        assert.deepEqual(actual.slice(0,p.table.length),p.table)
        assert.ok(!actual.subarray(p.table.length).some(Boolean))
      }
    }
  }
})
