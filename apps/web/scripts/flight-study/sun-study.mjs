// node scripts/flight-study/sun-study.mjs BUILD forest OUT --variant A --channel chrome
// --timed instead runs a fresh-page bracket without any image capture.
import {pathToFileURL} from 'node:url'
import {runPair} from './path-pair.mjs'
import {sunPair} from './sun-pair.mjs'

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.includes('--timed')){
    const {runSunTimes}=await import('./sun-times.mjs')
    await runSunTimes()
  }else await runPair(sunPair)
}
