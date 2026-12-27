import { type Yard, sides } from '../../urban/admiralty/works'
import { slab, jamb, rooms, intake, legend, pad, beacon, screw } from '../fabric/armour'
import { iron, silt, oxide, blue, zinc, rod, oil, safety, sodium, day } from './stopgateIron'
import { steps, liner } from './scrubberLines'
import { walk } from './derrickStock'
import { returnWall } from './reveal'
import { freight, tug } from './slipwayFleet'
import { interval } from './plan'

// Side elevation looking east, towards the cargo link to the upper apron.
// Neither cage closes the north/south lane between them and the slip.
// Lift landings stay inset. Only the travelling decks reach out 51 m.
const cabs=[[-278,-246],[186,-108]] as const
export function freightBoxes(x:number) {
  const z=-74
  return [
    interval(x-25,x+2,z-407,z+406,-342,-9),
    ...cabs.flatMap(([u,h])=>[
      interval(x-43,x-21,z+u-69.5,z+u+69.5,-341.9,-21),
      interval(x-53,x-39,z+u-51,z+u+51,h-11,h+24)
    ])
  ]
}

export function stevedore(d:Yard) {
  const {box,mid}=d
  // Stepped elevation without changing the datum of any occupied floor.
  // The service train enters end-on above the long lower freight gallery.
  for(const [i,[a,b]] of [[-395,-349],[-205,110],[263,399]].entries()){
    const x=(a+b)/2,w=b-a
    slab(d,[x,-178,w,304,[9,9,12,12]],-3.16,5.29,i===2?silt:iron,1.86,zinc)
    slab(d,[x,-316,w-7,32,6],4.07,11.62,silt,1.93)
    if(i===0){
      for(let j=0;j<5;j++)intake(d,x,-272+j*50,5.33,w-12,36,11)
      continue
    }
    if(i===1) {
      // Three operations rooms bend around a freight shutter. There is
      // no continuous curtain wall in front of the massive pressure piers.
      for (const [j,p] of [-149,-47,54].entries()) {
        const top=j===1?-42:-59
        slab(d,[p,top-49,98,98,[21,21,10,10]],4.52,13.76,j===1?oxide:blue,3.15,zinc)
        jamb(d,[p,top-51,87,64,7],13.35,6.53,5.23,iron)
        for(const y of [top-65,top-39]) {
          rooms(d,p,y,15.22,77,23,96+j)
          box(iron,p,y+11.81,16.56,79,3.53,8.64,.67)
        }
        box(j===1?sodium:day,p,top-10,14,72,2.48,2.19)
        if(j===1)legend(d,'EAST',p,top-91.5,13.79,37,8.29,liner)
      }
      for(const [j,p] of [-143,-46,51].entries()) {
        slab(d,[p,-232,92,109,[5,5,14,14]],4.96,7.47,oil,.88)
        jamb(d,[p,-232,91.67,108.3,[5,5,13,13]],7.06,9.22,6.49,j===1?zinc:blue)
        for(let k=0;k<7;k++) {
          const y=-271.43+13.16*k
          box(j===1?oxide:silt,p,y,9.15,78,12.88,4.27)
          box(k===5?day:k===6?safety:iron,p,y+2.88,11.71,72,4.83,2.14)
          if(mid)for(const s of sides)box(zinc,p+s*31,y-2.6,11.41,7.42,2.81,1.79)
        }
      }
      box(iron,x,-289.61,10.38,w-5,7.74,18.67,1.24)
      walk(d,a+9,b-9,-285.86,20.1,1)
    }else{
      // Chilled transfer coolers. Counterweight housing inside the cheek
      // leaves a long, uninterrupted alignment stripe to read from afar.
      for(const s of sides) {
        const u=x+s*29
        slab(d,[u,-186,55.62,214,[6,6,17,17]],4.34,11.71,blue,2.01,zinc)
        for(let j=0;j<3;j++) intake(d,u,-249+61*j,11.74,42.41,47.15,16)
      }
      box(oxide,x,-189,14.63,17.44,218.5,9.11,2.1)
      box(rod,x,-197,19.21,4.77,181,3.16)
      slab(d,[x,-51.42,121,42.77,8.12],4.12,14.33,oxide,2.63,iron)
      legend(d,'PARTS',x,-50.61,14.36,82.83,19.21,liner)
      box(sodium,x,-66.54,14.88,94,2.71,2.63)
    }
  }
  for(const [i,[u,y]] of cabs.entries())lift(d,u,y,i)
}

function lift(d:Yard,x:number,level:number,i:number) {
  const {box,mid,fine,t}=d
  slab(d,[x,-181.5,141,318,[18,18,12,12]],-2.31,4.61,oil,1.82)
  for(const [j,y] of [-296,-246,-159,-108,-57].entries()){
    box(iron,x,y+15.23,5.53,108,44.5,5.46,2.09)
    slab(d,[x,y+17,93.78,34.16,[3,3,6,6]],7.61,9.23,i===0?silt:blue,.81)
    box(j%2?safety:rod,x,y-1.52,9.88,104,3.07,3.19)
    if(mid)for(const s of sides) {
      box(rod,x+s*22.92,y+15.8,9.57,44.12,16.45,1.41)
      box(y===level?sodium:oil,x+s*22.92,y+18.4,10.32,39,6.13,.86)
    }
  }
  for (const s of sides) {
    const u=x+s*59.13
    slab(d,[u,-182.62,20.71,311.36,6.4],2.34,32.66,blue,2.87,zinc)
    box(iron,u,-186,33.57,12.29,285.23,6.11,1.36)
    box(rod,u,-183,36.83,4.07,277.12,2.29)
    for(let j=0;j<9;j++) {
      const y=-312+j*32.25
      box(silt,u,y,37.81,13.17,7.21,5.86,.86)
      if(mid)box(j%4===0?sodium:rod,u,y,40.66,10.22,3.61,1.33)
    }
    // The winch ropes travel behind the rollers and terminate in
    // two independent steel yokes on the extended load deck.
    for(const k of sides){
      const v=x+s*(45.73+1.29*k)
      t.pipe(rod,[v,level+14.11,30],[v,-38,30],.67,fine?10:6)
    }
    box(iron,x+s*49.71,level+5.57,29.81,15.71,26.23,19.24,1.93)
    box(oxide,x+s*49.71,level+6.38,39.51,13.61,20.47,3.71,.91)
    if(mid)for(let j=0;j<3;j++) {
      const y=level-.41+7.11*j
      box(j===1?sodium:zinc,x+s*49.71,y,41.16,9.28,3.43,1.7)
      if(fine)for(const k of sides)screw(d,x+s*49.71+k*5.55,y,41.38,.51)
    }
    const p=x+s*43.6
    t.pipe(iron,[p-8,-40,26],[p+8,-40,26],11.24,steps(d))
    t.pipe(rod,[p-2.74,-40,26],[p+2.74,-40,26],11.76,steps(d))
  }
  slab(d,[x,-35.11,129.4,25.26,[9,9,4,4]],4.41,23.82,i?oxide:silt,2.13,iron)
  legend(d,i?'EAST':'LIFT',x,-35.62,23.85,49.52,11.93,day)
  pad(d,x,30.32,98.83,42.36,level-9.32,level-2.52,4.9,iron,1.42)
  pad(d,x,30,93,40.33,level-3.05,level,4.12,zinc,.83)
  box(safety,x,level-5.2,51.48,81.23,3.88,1.72)
  for(const s of sides) {
    const p=x+s*35.67
    box(day,p,level-5.14,52.27,6.71,1.83,1.1)
    beacon(d,p,level,45.83,.61,1.21)
  }
  // Turn the load across the slip, out of the travel of either rope.
  const bay=returnWall(d,x,29.96,1)
  if(i===0)freight(bay,0,level,-5)
  else tug(bay,0,level-.019,2.8,false)
}
