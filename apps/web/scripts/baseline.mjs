import {cpus} from 'node:os'
// Sample before starting the server or Chrome. Report clock throughput
// separately, never divide an FPS measurement by a CPU occupancy number.
function read() {
  return cpus().map(c=>({total:Object.values(c.times).reduce((x,y)=>x+y,0),idle:c.times.idle}))
}
const before = read()
await new Promise(resolve=>setTimeout(resolve,1700))
const busy = read().map((c,i)=>1-(c.idle-before[i].idle)/Math.max(1,c.total-before[i].total))
function work(seed) {
  let x=seed
  const start=performance.now()
  for(let j=0;j<7000000;j++) x=Math.imul(x^(x>>>15),0x41c64e6d)+17|0
  return {x,ms:performance.now()-start}
}
work(19)
console.log(JSON.stringify({busy,probe:[work(91),work(83),work(105)]}))
