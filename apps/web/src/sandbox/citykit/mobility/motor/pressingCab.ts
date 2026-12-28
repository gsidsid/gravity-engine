import type { V } from '../../../vessel/geometry'
import { type Car, sides, seal, iron } from '../../../urban/fleet/schedule'
import { black, panel, edge } from './die'
import { press, roll } from './pressingDie'

// Wear strip and the public identifier live on replaceable outer skins.
// Their inner lips bed on the depressed lower doors and their ends follow
// the actual clearances at the latch, rear exhaust and hinge.
export function hireDoors(b:Car,s:number){
  const close=(rows:V[][])=>{
    for(const j of [0,rows.length-1])b.t.face(rows[j].slice(0,-1),iron,[0,0,j?1:-1])
  }
  const blade=[
    [-.124,.443,.49,.906],[-.084,.437,.518,.923],
    [.106,.443,.558,.931],[.516,.467,.633,.937],
    [.729,.488,.662,.936],[.803,.508,.652,.923],[.855,.55,.584,.909],
  ].map(([z,l,h,x])=>{
    const p=(d:number,t:number):V=>[s*(x-d),l+t*(h-l),z]
    const row=[p(.113,.031),p(.031,0),p(.008,.077),p(.002,.19),p(0,.232)]
    if(b.fine)row.push(p(.002,.344),p(.008,.717))
    row.push(p(.021,.898),p(.109,1),row[0])
    return row
  })
  press(b,black,blade,-s,0,3)
  press(b,edge,blade,-s,3,4)
  press(b,b.ink,blade,-s,4)
  close(blade)

  // The plate itself spans -774.5 to -331.5 mm and retains the same
  // lamp and retainer seats. Only the drip edge projects past the case.
  const mount=[
    [-.877,.507,.565,.918],[-.812,.485,.646,.928],
    [-.775,.478,.657,.941],[-.328,.495,.657,.941],
    [-.289,.499,.642,.935],[-.226,.522,.576,.911],
  ].map(([z,l,h,x])=>{
    const p=(d:number,t:number):V=>[s*(x-d),l+t*(h-l),z]
    const row=[p(.139,.087),p(.032,0),p(.006,.114),p(0,.262),p(0,.848)]
    if(b.fine)row.push(p(.002,.927))
    row.push(p(.015,.988),p(.122,1),row[0])
    return row
  })
  press(b,seal,mount,-s,0,1)
  press(b,b.accent,mount,-s,1)
  close(mount)
}

// Curved spring-steel louvres span a shallow tapered aperture. Each folded
// leading lip has its own material and drops onto the two rails. The final
// blade stands proud of the paint by just over a centimetre.
export function hoodSlots(b:Car){
  const {t,fine}=b
  roll(b,black,[
    [1.555,.21,.012,.007,0,.862],[1.604,.306,.018,.011,0,.863],
    [1.861,.376,.018,.012,0,.842],[1.934,.348,.015,.01,0,.824],
  ])
  for(const s of sides)roll(b,iron,[
    [1.572,.011,.011,.006,s*.275,.876],[1.636,.019,.016,.008,s*.297,.878],
    [1.839,.021,.015,.009,s*.359,.859],[1.91,.013,.012,.006,s*.368,.847],
  ])
  const count=fine?5:3
  for(let j=0;j<count;j++){
    const u=j/(count-1),z=1.613+.252*u,y=.885-.023*u,w=.29+.077*u
    const rows=[-1,0,1].map(s=>{
      const p=(d:number,h:number):V=>[s*w,y+h+(s?-.003:.002),z+d]
      const strip=[p(-.027,-.008),p(-.018,.001),p(.012,.012),p(.02,.011),
        p(.023,.005),p(.016,-.003),p(-.021,-.015)]
      strip.push(strip[0])
      return strip
    })
    press(b,panel,rows,-1,0,3)
    press(b,edge,rows,-1,3,4)
    press(b,iron,rows,-1,4)
    for(const i of [0,2])t.face(rows[i].slice(0,-1),black,[i?1:-1,0,0])
  }
  if(fine)t.beam(iron,[0,.876,1.583],[0,.854,1.894],.016,.014,.003)
}
