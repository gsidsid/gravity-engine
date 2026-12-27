// Street crossing at the foot of a tower. Two routes share the last metre
// of deck. All three approaches carry continuous steel nosings for the
// adjacent buildings. Everything outside these plates can change shape.
import { add, Y, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { front, shade, sides, vertical } from '../form.ts'
import { cast, slag } from '../mineral.ts'
import { scuff } from '../wear.ts'
import { anchor, black, bronze, fire, iron, lane, lead, walk } from './site.ts'
import { quay } from './quay.ts'

function fork(b:Bench){
  const {g,theme,fine}=b,wet=theme==='alpine',cold=theme==='ice'
  const stop=3.6,start=lane+1.063
  walk(b,3.7)
  const n=wet?3:cold?5:2,step=(stop-start-.038)/n
  g.box(black,[0,.233,2.506],[2.147,.292,2.172],.023)
  for(let j=0;j<n;j++){
    const z=start+.004+(j+.5)*step
    const t:V=[0,.42,z]
    const stock=wet?slag:cold?metal.elastic(0x555e5e):metal.grit(0x785f48)
    if(wet)cast(g,stock,t,vertical,2.116,step-.009,.081,fine,{lot:j+3,pitch:.124})
    else {
      const c=add(t,[0,-.052,0])
      g.box(shade(stock,.931+.109*Math.sin(3*j)),c,[2.114,.104,step-.009],.009)
      if(cold)for(let k=0;k<5;k++){
        const p=add(t,[0,-.003,(k-2)*step*.16])
        g.box(black,p,[1.924,.009,.014],.001)
      }
    }
    for(const s of sides){
      const pos=add(t,[.897*s,0,-step*.212])
      g.box(j?iron:fire,pos,[.151,.002,.036],.001)
      if(fine){
        scuff(g,add(t,[.489*s,0,.019]),add(t,[.678*s,0,.047]),Y,.017,j+s,lead)
        const head=add(t,[.89*s,0,step*.27])
        g.band(bronze,head,-.016,.002,.023,0,.004,9,vertical)
      }
    }
  }
  g.box(iron,[0,.38,3.584],[2.111,.08,.032],.005)
  // Continuous vertical support for the three noses. Thermal break
  // avoids a continuous joint in the two different wearing surfaces.
  for(const s of sides){
    g.loft(black,[
      [1.593,.097,.113,.018,0,.177],[2.648,.087,.118,.017,0,.191],
      [3.373,.139,.147,.011,0,.148],[3.58,.158,.164,.019,0,.164],
    ],[s*.88,0,0],front)
    if(fine)anchor(b,[s*.882,.15,3.58],Z,.022)
  }
}

export function junction(b:Bench){
  fork(b)
  if(b.theme==='alpine')quay(b)
}
