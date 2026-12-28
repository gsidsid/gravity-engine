// Measure *whole* frame response to both pixel and path work at once.
// These are diagnostic bounds. Inner resolutions below the product floor
// and 4x4 lighting are deliberately ineligible to ship from this sweep.
import {pathToFileURL} from 'node:url'
import {gridStudy} from './path-grid.mjs'
import {runOptics} from './optics-study.mjs'

export function factorial(width,v={}){
  if(width!==1280||v.sizes||v.grids||!v.timed||v.gpu)
    throw Error('Use --timed, native 1280x720, no profiling or overrides')
  const arm=(w,grid,label='w'+w+'g'+grid)=>{
    const inner=[w,w*9/16]
    return {label,inner,grid,paths:inner.map(n=>n/grid)}
  }
  // Cross both costs, spread expensive samples and bracket with two controls.
  const tests=[[640,4],[960,2],[512,4],[1280,4],[640,2],[960,4],[512,2]]
  if(v.reverse)tests.reverse()
  return [arm(width,2,'base'),...tests.map(([w,g])=>arm(w,g)),arm(width,2,'repeat')]
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  await runOptics({...gridStudy,plan:factorial})
