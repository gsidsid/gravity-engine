import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHandover,reachOf} from '../src/sandbox/view/handover.ts'

const fly=(step,from,to,speed,state)=>{
 const seen=[],way=Math.sign(to-from),seconds=1/30
 for(let height=from;way*(to-height)>0;height+=way*speed*seconds)seen.push({height,...step({height,range:40,seconds,standing:true,mapped:true,...state?.(height)})})
 return seen
}
const biggest=seen=>Math.max(...seen.slice(1).map((s,i)=>Math.abs(s.share-seen[i].share)))

test('ground and planet trade the land over a range of heights, up and down',()=>{
 const step=createHandover()
 fly(step,0,100,20)
 const up=fly(step,100,20000,500)
 assert.equal(up[0].share,0)
 assert.ok(biggest(up)<.02)
 // The ground only goes once nothing of it shows.
 for(const s of up)assert.ok(s.ground||s.share===1)
 assert.ok(up.at(-1).share===1&&!up.at(-1).ground)
 assert.ok(up.filter(s=>s.share>0&&s.share<1).length>200)
 const down=fly(step,20000,100,500)
 assert.ok(biggest(down)<.02&&down.at(-1).share===0&&down.at(-1).ground)
})
test('the ground stays while the planet has no maps',()=>{
 const step=createHandover()
 fly(step,0,100,20)
 const late=fly(step,100,14000,500,height=>({mapped:height>12000}))
 for(const s of late)if(s.height<12000)assert.ok(s.ground&&s.share===0)
 assert.ok(biggest(late)<.02)
})
test('ground that arrives late comes in softly',()=>{
 const step=createHandover()
 const down=fly(step,20000,3000,500,height=>({standing:height<6000}))
 for(const s of down)if(s.height>6000)assert.equal(s.share,1)
 assert.ok(down.some(s=>s.height>6000&&s.ground))
 assert.ok(biggest(down)<.02)
})
test('the planet begins at the edge of the ground and ends up all around',()=>{
 assert.ok(reachOf(0)[1]<52&&reachOf(0)[0]>20)
 assert.ok(reachOf(1)[1]<4)
})
