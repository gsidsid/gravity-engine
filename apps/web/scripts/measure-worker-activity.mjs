import { spawnSync } from 'node:child_process'
import { cpus, totalmem } from 'node:os'
import { appendFileSync, closeSync, openSync, readFileSync } from 'node:fs'
import { frameCases } from './frame-cases.mjs'

const selected = process.env.ROUTES.split(',')
const tracks = [...frameCases({ suite:'full' }), ...frameCases({ suite:'braking' })].filter(job => selected.includes(job.id))
if (tracks.length !== selected.length) throw Error('Invalid case selection')
function guest() {
  let idle = 0, total = 0
  for (const {times} of cpus()) {
    idle += times.idle
    total += Object.values(times).reduce((a,b)=>a+b,0)
  }
  return {idle, total}
}
for (const method of ['rate','work','gpu','cpu','workers','pacing','rate2']) {
  const fixture = method === 'workers' ? 'marked' : method === 'work' ? 'scope' : 'live'
  for (const job of tracks) {
    const sample = job.id + '-' + method
    const name = 'traces/' + sample
    const before = guest()
    await new Promise(resolve=>setTimeout(resolve, 1800))
    const after = guest()
    const busy = 100*(1 - (after.idle-before.idle)/Math.max(1,after.total-before.total))
    console.log(sample, 'pre-browser busy %', busy)
    appendFileSync('traces/host.jsonl',JSON.stringify({sample,busy,before,after,cpu:cpus()[0].model,cores:cpus().length,mem:totalmem()})+'\n')
    const args = [job.script,'--dist',process.env.RUNNER_TEMP+'/'+fixture, '--out',name,...job.args]
    if (!method.startsWith('rate')) args.push('--profile-frame',method)
    if (method === 'pacing') args.push('--trace-pacing')
    if (method === 'gpu') args.push('--tile-counts')
    const fd = openSync(name+'.log','w')
    const result = spawnSync(process.execPath,args,{stdio:['ignore',fd,fd],timeout:510000})
    closeSync(fd)
    if (result.status!==0) {
      console.error('failed',sample,result.status,result.error?.message,readFileSync(name+'.log','utf8').slice(-700))
      process.exitCode=1
    } else console.log('complete',sample)
  }
}
