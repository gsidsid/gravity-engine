// Bounded admission check outside the launch clock. No game metrics or
// build identity as inputs. The caller always runs on expiry, with every
// observation kept. This cannot qualify a flight or repair a failed run.
import {guestAttribution} from './guest-attribution.mjs'
import {writeFileSync} from 'node:fs'

export async function idleWindow({limit=15,sample=guestAttribution,save=()=>{}}={}){
  if(!Number.isSafeInteger(limit)||limit<2||limit>45)throw Error('Expected 2 to 45 observations')
  const report={version:1,seconds:4,maxBusy:.12,needed:2,limit,history:[],status:'observing'}
  let consecutive=0
  for(let i=0;i<limit;i++){
    const value=await sample({seconds:report.seconds})
    const t=value?.ticks,busy=t?.busyFraction
    const quiet=value?.status!=='invalid-ticks'&&Number.isFinite(busy)&&busy>=0&&busy<report.maxBusy&&
      Number.isFinite(t?.coverage)&&t.coverage>=.72&&t.coverage<=1.28&&value.elapsedMs>=3800&&value.elapsedMs<=5200
    consecutive=quiet?consecutive+1:0
    report.history.push(value)
    report.status=consecutive===report.needed?'quiet':i===limit-1?'expired':'observing'
    save(report)
    if(report.status!=='observing')break
  }
  return report
}

if(import.meta.main){
  const [dest,n,...extra]=process.argv.slice(2)
  if(extra.length||!dest||process.platform!=='darwin')throw Error('On macOS use NEW.json [limit]')
  let first=true
  const done=await idleWindow({limit:n===undefined?15:Number(n),save(report){
    writeFileSync(dest,JSON.stringify(report)+'\n',{flag:first?'wx':'w'})
    first=false
  }})
  console.log('Preflight',done.status,'after',done.history.length,'windows')
}
