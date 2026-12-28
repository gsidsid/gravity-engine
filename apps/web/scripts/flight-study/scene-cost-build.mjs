// From apps/web, prepend --import ./scripts/flight-study/scene-cost-build.mjs
// to the Node invocation of scripts/renderer-fixture.mjs. No checkout edits.
import {registerHooks} from 'node:module'

// Method calls are gated at their actual owner, never via guessed minified
// names. An optional receiver must exist before a visit can be counted.
const points = {
  'view/surface.ts':[
    ['terrain','ground.follow(observer,2*Math.tan(camera.fov*.5)/scene.getEngine().getRenderHeight(),course)'],
    ['land','ground.update(time,weather,sun)'],
    ['transit','transit?.update(time,here)'],
    ['boroughs','boroughs?.update(time,here,sun,weather.wind_m_s)'],
    ['port','port?.update(time,Math.max(0,craft.altitude_m-180),power)'],
    ['flights','flights?.update(time,sun,weather.colours?.mist??mist[chart.theme],clamp(2.1/weather.visibility_m,.000047,.00085),weather.cloud)'],
    ['districts','districts?.update(time,observerPosition)'],
    ['streetscape','streetscape?.update(time,observerPosition,sun,weather.wind_m_s)'],
  ],
  'urban/index.ts':[
    ['capital','city?.update(time,eye,sun,wind)'],
    ['yards','standing.update(time,true)'],
    ['signals','lights.update(time)'],
  ],
  'urban/capital.ts':[
    // Population and publication are indivisible. Never publish an empty
    // book by calling streets.begin followed by end without populate.
    ['population',/if\(streets\.begin\(eye,installed\)\)\{[^{}]*streets\.end\(\)\s*\}/g],
    ['populate','populate(eye,installed?bayCover(theme,dock.position.y,eye):undefined)',true],
    ['publish','streets.end()',true],
    ['stream','streets.stream()'],
    ['streetLights','streets.light(sun)'],
    ['traffic',/arrivals\?\.update\(time,eye,sun\)[^{}]*signs\.update\(time,eye,sun\)/g],
  ],
  'land/index.ts':[
    ['tiles',/terrain\.tiles\.update\(eye, velocity\)(?=\s*const relaid = fit\(\))/g],
    ['fit',/const relaid = fit\(\)\s*followDetail\(\)/g,true],
    ['rocks',/boulders\?\.update\(eye, pixel\)\s*litter\(eye\)\s*pebble\(eye\)\s*sunken\?\.update\(eye\)/g],
    ['growth','growth?.update()'],
  ],
  'land/stands.ts':[
    ['stands',/approaches\(x, y, z\)\s*ground\(x, y, z\)\s*if \(close \|\| horizon\) gather\(x, y, z\)/g],
    ['woods','wild?.update(x, y, z, lens.getDirection(ahead), cone, arrival, elapsed)'],
    ['turf','turf?.update(x, y, z, outputLens().pixel)'],
  ],
}
export const surfaceCuts = Object.values(points).flat().filter(p=>!p[2]).map(p=>p[0])
export function transformSurface(name,code){
  if(!Object.hasOwn(points,name))return
  for(const [key,anchor,observe] of points[name]){
    // Match the complete expression including any context assertions.
    // Orbital warm-up calls the same tiles.update without the following fit.
    const matches=typeof anchor==='string'?null:code.match(anchor)
    const text=typeof anchor==='string'?anchor:matches?.[0]
    if(!text||(matches?matches.length!==1:code.indexOf(text)!==code.lastIndexOf(text)))
      throw Error('Ambiguous or missing '+name+' '+key)
    const receiver=typeof anchor==='string'?/^(\w+)\?\./.exec(text)?.[1]:undefined
    const enter='globalThis.__chartStep?.("'+key+'")'
    const leave='globalThis.__chartStep?.("'+key+'",true)'
    const body=observe?enter+'; '+text+'; '+leave+';':
      'if ('+(receiver?receiver+' && ':'')+'!'+enter+') { '+text+'; '+leave+'; }'
    code=code.replace(anchor,()=>body)
  }
  return code
}

export function chartPlugin(maps){
  const required=new Set(Object.keys(points))
  return {name:'chart-phase-cuts',enforce:'pre',
    transform(source,file){
      const name=file.replaceAll('\\','/').split('/src/sandbox/')[1]
      const code=transformSurface(name,source)
      if(!code)return
      required.delete(name)
      return maps?{code,map:maps.fixtureMap(source,code,file)}:code
    },
    buildEnd(error){
      if(!error&&required.size)throw Error('Missing chart modules '+[...required])
    },
  }
}

export function addPlugin(source){
  const anchor='plugins:[fixture]'
  if(!source.includes(anchor)||source.indexOf(anchor)!==source.lastIndexOf(anchor))
    throw Error('Expected one renderer fixture plugin list')
  return 'import {chartPlugin} from "./flight-study/scene-cost-build.mjs"\n'+
    source.replace(anchor,'plugins:[fixture,chartPlugin(maps)]')
}
const fixture=new URL('../renderer-fixture.mjs',import.meta.url).href
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==fixture)return result
  return {...result,source:addPlugin(Buffer.from(result.source).toString('utf8'))}
}})
