import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { incoming, outgoing } from './opening.ts'

function connection(t) {
  const {port1,port2} = new MessageChannel()
  t.after(()=>{port1.close();port2.close()})
  const producer = outgoing('terrain-build/wasm-build', {keep:assert.fail})
  producer.connect(port1)
  return {producer,port1,port2}
}

test('a cache copy can persist after the original transfers and the crew leaves', async t=>{
  const {producer,port2} = connection(t)
  const pending = Promise.withResolvers(), received = Promise.withResolvers(), queued = Promise.withResolvers()
  let closed = 0,opened
  const handle = incoming(()=>closed++, version=>{
    opened = version
    return {
      async keep(name,piece){received.resolve({name,piece});await pending.promise},
      retire(done){queued.resolve(done)},
    }
  })
  handle({kind:'attach',port:port2})
  const data = new Uint16Array([15,105,7])
  producer.keep('a',{data,view:data.subarray(1)})
  const visible = structuredClone(data,{transfer:[data.buffer]})
  assert.equal(data.byteLength,0)
  assert.deepEqual([...visible],[15,105,7])
  const {name,piece}=await received.promise
  assert.equal(opened,'terrain-build/wasm-build')
  assert.equal(name,'a')
  assert.deepEqual(piece.data,visible)
  assert.equal(piece.view.buffer,piece.data.buffer)
  handle({kind:'retire'})
  assert.equal(closed,0)
  pending.resolve()
  const commit = await queued.promise
  assert.equal(closed,0)
  commit()
  assert.equal(closed,1)
})

test('a blocked shelf bounds queued copies and immediately resumes after commit', async t=>{
  const {producer,port1,port2} = connection(t)
  const sent = []
  let mark
  port2.onmessage=({data})=>data===null?mark():sent.push(data)
  const drain=()=>new Promise(done=>{mark=done;port1.postMessage(null)})
  for(let i=0;i<50;i++)producer.keep(String(i),new Uint8Array(4))
  await drain()
  assert.equal(sent.length,8)
  const receipt=once(port1,'message')
  port2.postMessage(4)
  await receipt
  producer.keep('again',new Uint8Array(4))
  await drain()
  assert.equal(sent.at(-1).name,'again')
})

test('one large paint packet can travel alongside nearby tiles within their own byte limit', async t=>{
  const {producer,port1,port2} = connection(t)
  const delivered=[]
  const done=Promise.withResolvers()
  port2.onmessage=({data})=>data===null?done.resolve():delivered.push(data.name)
  producer.keep('paint',new Uint8Array(5*1024*1024))
  producer.keep('another',new Uint8Array(5*1024*1024))
  producer.keep('tile',new Uint8Array(4*1024*1024))
  producer.keep('overflow',new Uint8Array(1))
  port1.postMessage(null)
  await done.promise
  assert.deepEqual(delivered,['paint','tile'])
})

test('missing and broken writer channels fall back to the ordinary local shelf', async()=>{
  const kept=[]
  const local=outgoing('v',{keep:async (name,piece)=>kept.push([name,piece])})
  await local.keep('direct',1)
  local.connect({postMessage(){throw Error('disconnected')},close(){}})
  await local.keep('broken',2)
  local.connect()
  await local.keep('restored',3)
  assert.deepEqual(kept,[['direct',1],['broken',2],['restored',3]])
  let closed=0
  incoming(()=>closed++,assert.fail)({kind:'retire'})
  assert.equal(closed,1)
})
