import type { PortTheme } from '../../berths/reserve'
import { Inlay, octagon, type Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'

const cream=0xe4dcc8,gold=0xe6ae48,seal=0x252d31
const origin=.15, z0=.6, edge=10.364

/** Two 6.35 m turning radii share a half round. Offset bands are
 * registered on the tyre gauge. The full floor, including both banks
 * of the slot drain, remains one partition at the road datum. */
export function portPaving(g:Works,theme:PortTheme,lod:number){
  const ice=theme==='ice',dry=theme==='badlands'
  const pavement=dry?0x83796b:ice?0x929798:0x898b84
  const tar=dry?0x534841:ice?0x505a5e:0x494f50
  const wear=dry?0x443e39:ice?0x434c50:0x3e4446
  const service=ice?0x884a26:dry?0x864835:0x24615e
  const lid=octagon(0,(edge-18.5)/2,16,(edge+18.5)/2,0)
  const p=new Inlay(lid,pavement)
  const fill=(l:number,r:number,a:number,b:number,ink:number,m=finish.paint,c=0)=>
    p.cut(octagon((l+r)*.5,(a+b)*.5,(r-l)*.5,(b-a)*.5,c),ink,m)
  const wrap=(r:number,ink:number,treatment:number)=>{
    const ring:Plan[]=[[origin+r,edge],[origin-r,edge]]
    const n=lod?24:14
    for(let i=0;i<=n;i++){
      const a=i*Math.PI/n
      ring.push([origin-r*Math.cos(a),z0-r*Math.sin(a)])
    }
    p.cut(ring,ink,treatment)
  }
  fill(-15.123,15.123,-17.646,9.777,pavement,finish.nonslip)
  wrap(9.31,seal,finish.drainage)
  wrap(9.17,tar,finish.carrier)
  wrap(8.968,cream,finish.paint)
  wrap(8.809,tar,finish.carrier)
  if(lod){
    // Polished aggregate inside each track. The cut sequence leaves
    // a continuous dark sweep all the way around the rejoin.
    for(const r of [7.184,5.516]){
      wrap(r+.267,wear,finish.carrier)
      wrap(r-.267,tar,finish.carrier)
    }
  }
  wrap(4.058,gold,finish.paint)
  wrap(3.897,tar,finish.carrier)
  wrap(3.62,pavement,finish.extrusion)
  fill(-3.96,3.96,9.867,edge,tar,finish.carrier)
  fill(-3.442,3.442,.534,10.111,gold,finish.edge,.275)
  fill(-3.337,3.337,.676,10.019,seal,finish.edge,.239)

  // Driver's side hatch field, reader stance and protected strip
  // along the dispenser. Keep the wheeled lane clear of upstands.
  fill(8.126,10.938,.347,8.794,service,finish.nonslip,.286)
  fill(8.293,10.789,.511,8.641,pavement,finish.nonslip,.212)
  fill(4.772,8.046,-1.743,5.546,service,finish.nonslip,.296)
  fill(4.91,7.918,-1.605,5.401,wear,finish.carrier,.183)
  for(const x of [4.96,7.856])fill(x-.053,x+.053,-.943,4.73,cream)
  for(const x of [5.281,7.621])fill(x-.304,x+.304,.12,.317,gold)
  if(lod){
    for(let j=0;j<6;j++){
      const z=1.023+j*.793
      p.stroke([8.331,z],[9.354,z+.477],.131,cream)
    }
    fill(8.356,10.364,6.683,8.083,service,finish.nonslip,.137)
    for(let j=0;j<4;j++)fill(8.574,10.103,6.91+j*.292,6.979+j*.292,cream)
    // Slotted cross drains and load-bearing bars at both throats.
    for(const x of [-6.2,6.5]){
      fill(x-2.404,x+2.404,9.814,10.146,seal,finish.drainage)
      const count=lod===2?17:7
      for(let j=0;j<count;j++){
        const a=x-2.404+4.808*(j+.5)/count
        fill(a-.044,a+.044,9.817,10.144,pavement,finish.machined)
      }
    }
    fill(-8.291,-4.127,8.562,8.84,cream)
    for(let i=0;i<5;i++){
      const x=-7.872+i*.846
      p.cut([[x-.247,7.971],[x+.247,7.971],[x,8.416]],cream)
    }
  }
  const arrow=(x:number,z:number,sign:number)=>{
    fill(x-.132,x+.132,z-.689,z+.689,cream)
    p.cut([[x-.682,z+.671*sign],[x+.682,z+.671*sign],[x,z+1.544*sign]],cream)
  }
  arrow(6.5,8.067,-1)
  arrow(-6.2,5.15,1)
  p.render(g,0,ice?()=>true:undefined)
}
