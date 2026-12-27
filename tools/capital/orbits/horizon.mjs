// Pure range scheduling. No worker, city data, terrain, or mesh upload.
import assert from 'node:assert/strict'
import {visibility} from '../../../apps/web/src/sandbox/citykit/orbits/visibility.ts'
const roadA=[],roadB=[],city={motorways:[roadA,roadB]}
const a={road:0},b={road:1}
const posts=[24,475,598,841].map(station=>({station}))
const spans=Array.from({length:10},(_,i)=>({a:{station:i*100,length:100,opening:i===2?a:i===9?b:undefined}}))
const chunks=[spans.slice(0,2),spans.slice(2,6),spans.slice(6,9),spans.slice(9)].map(spans=>({spans}))
const v=visibility(city,[{posts,spans}],chunks)
const check=(i,d,visible,stations,host,opening)=>{
 v.begin()
 if(v.within(i,d)&&visible)v.show(i)
 assert.deepEqual([...v.posts].map(p=>p.station).sort((x,y)=>x-y),stations)
 assert.equal(v.hosts.size,host?1:0)
 assert.equal(v.openings.size,opening?1:0)
 if(host)assert(v.hosts.has(host)&&v.openings.has(opening))
}
check(1,19870,true,[24,475,598,841],roadA,a)
check(1,24400,true,[24,475,598,841],roadA,a)
check(1,24400.001,true,[])
check(1,20200,false,[24,475,598,841])
check(3,24396,true,[24,841],roadB,b)
check(2,180,true,[24,598,841])
check(0,0,true,[24,475,841])
v.begin()
assert(v.within(1,17770));v.show(1)
assert(v.within(3,21180));v.show(3)
assert.equal(v.hosts.size,2)
assert.equal(v.openings.size,2)
assert.equal(v.posts.size,4)
console.log('8 cases passed including both range boundaries, multiple simultaneous mouths, hidden deck and lap seam')
