import { type Yard, sides, ink } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { type Panel, slab, jamb, rooms, legend, intake, screw } from '../fabric/armour'
import { iron, silt, blue, zinc, rod, oxide, safety, oil, day, sodium } from './stopgateIron'
import { walk } from './derrickStock'

// The exposed ends of the graving walls are deep, occupied structures.
// One end breathes through a stack filter. The other is a signal box
// with outboard galleries looking back down the receiving approach.
export function dockmouth(d:Yard,x:number,s:number) {
  const {box,mid,fine}=d
  const west=s<0
  const face:Panel=[x,-173,154,295,[20,20,13,13]]
  slab(d,face,353,369.29,iron,4.21,silt)
  for (const k of sides) {
    const p=x+k*64.43
    const a=k===s?11:4
    slab(d,[p,-174,26.49,287,[a,9,5,a]],365.91,395.26,west?oxide:blue,2.86,zinc)
    slab(d,[p,-183,14.25,218,[4,4,2,2]],394.22,396.25,oil,.77,silt)
    box(rod,p,-194,396.21,4.92,181,2.89,.64)
    // Strain collar and bearing number ticks. No light at the buried end.
    for (const [i,y] of [-266,-228,-115,-84].entries()) {
      const w=i===2?19.3:14.87,h=i===2?9.2:5.89
      box(i===2?safety:iron,p,y,397.23,w,h,5.3,.78)
      if(mid)box(i===3?sodium:zinc,p,y,399.95,w-4,1.6,1.48)
      if(fine)for(const a of sides)screw(d,p+a*(w*.5-1.14),y,399.88,.57)
    }
    box(oil,p,-57,395.46,17,19.78,2.27,.94)
    for(let i=0;i<3;i++)
      box(i===0?day:k===s?zinc:sodium,p,-50.73-i*5.96,396.76,12.63,2.21,1.55)
    d.g.lamp([p,-50.73,397.63],day[0],4.8)
  }
  // Toe and cap close independently over the two exposed machine bays.
  for (const [i,y] of [-300.32,-40.31].entries()) {
    slab(d,[x,y,121,i?30.78:25.31,[9,9,7,7]],367.72,395.31,i?iron:silt,3.1,zinc)
    box(oil,x,y,395.66,96,i?21.1:12.48,2.41,.88)
    if(i){
      legend(d,west?'PURGE':'CONTROL',x,y+.61,396.89,west?65:81,11.37,west?sodium:day)
    } else {
      for(let k=-2;k<=2;k++)
        box(k===0?safety:zinc,x+k*18.51,y,397,14.91,6.13,1.45,.54)
    }
  }
  if(west)filterBank(d,x)
  else dispatch(d,x)
}

function filterBank(d:Yard,x:number) {
  const {box,mid,t,fine}=d
  // Two independent dust blowers behind a blast grille. The hubs are
  // interrupted by the safety grid and the return duct to the rail deck.
  const c:Panel=[x,-167.5,107.22,224.8,[14,14,5,5]]
  slab(d,c,367,372.08,oil,1.87)
  jamb(d,c,371.14,19.67,6.7,iron)
  for (const [i,y] of [-226,-139].entries()) {
    const r=i?39.3:34.82,n=fine?40:mid?28:20
    t.turn(rod,[x,y,372],[[0,0],[0,r],[3.4,r],[5.2,r-1.8],[5.2,r-4.5],[1.74,r-6],[1.74,0]],n,[Z,X,Y])
    t.pipe(ink,[x,y,373.21],[x,y,374.66],r-5.3,n)
    const blades=mid?14:9
    for(let j=0;j<blades;j++){
      const a=j*Math.PI*2/blades
      const p=Math.cos(a),q=Math.sin(a)
      t.box(i?blue:zinc,[x+p*(r-1)*.509,y+q*(r-1)*.509,374.97],
        [r*.705,mid?3.67:5.5,1.58],0,[[p,q,0],[-q*.8,p*.8,.6],[q*.6,-p*.6,.8]])
    }
    t.pipe(iron,[x,y,374.4],[x,y,381.13],r*.284,n,r*.22)
    t.pipe(i?safety:rod,[x,y,381],[x,y,382.83],r*.154,n)
    if(mid)for(let j=0;j<10;j++){
      const a=j*Math.PI/5
      screw(d,x+(r-2.75)*Math.cos(a),y+(r-2.75)*Math.sin(a),377.14,.796)
    }
  }
  for(let i=-2;i<=2;i++)
    box(i===0?silt:iron,x+18*i,-167.55,384.5,i===0?3.72:2.09,215,4.1,.44)
  for(let j=0;j<9;j++) {
    const y=-263+21.14*j
    box(j===4?zinc:iron,x,y,386.37,98,2.61,3.79,.53)
    if(fine)for(let i=-2;i<=2;i++)screw(d,x+18*i,y,388.236,.732)
  }
  slab(d,[x,-77,93.91,34.39,5.3],371.62,387.21,blue,1.76,rod)
  intake(d,x,-78,387.23,79,16.4,9)
  box(sodium,x,-64.7,387.36,74,2.05,1.51)
  for(const k of sides) {
    const p=x+49*k
    box(silt,p,-179.5,392.9,8.3,178.7,6.82,.9)
    if(!mid)continue
    for(let j=0;j<8;j++)box(j<2?safety:rod,p,-260+22.7*j,396.73,5.67,13.6,1.28)
  }
}

function dispatch(d:Yard,x:number){
  const {box,mid,fine,t}=d
  const boxOffice:Panel=[x,-101,109.34,90.21,[18,18,7,7]]
  slab(d,boxOffice,367.74,395.86,iron,3.17,blue)
  jamb(d,[x,-98.47,105.13,79.12,[14,14,5,5]],395.55,10.14,5.6,zinc)
  for(const [i,y] of [-113.59,-82.95].entries()){
    const w=i?93:84
    rooms(d,x,y,397.94,w,26.62,i*11+61)
    box(blue,x,y+13.52,400.59,w+1.2,3.41,9.34,.74)
    box(i?day:sodium,x,y+12.1,405.14,w-8,.89,1.19)
    if(mid)for(const k of sides){
      const p=x+k*(w*.27)
      box(iron,p,y,398.56,2.64,25.77,5.97,.72)
      if(fine)box(rod,p,y+2.18,401.45,1.13,18.16,1.41)
    }
  }
  // The lower gallery returns to the pressure doors, with a recessed
  // storm shutter below the sill and instrument pipes either side.
  slab(d,[x,-213,107,148,[15,15,9,9]],368.74,379.73,silt,2.42,iron)
  slab(d,[x,-203,70.4,103.96,[11,11,4,4]],378.81,381.68,oil,1.32)
  jamb(d,[x,-203,69,101,9],381.31,11.16,6.75,blue)
  for(const k of sides) {
    const p=x+k*13.92
    slab(d,[p,-203,27.18,88.6,4.03],381.49,386.32,oxide,1.97,rod)
    if(mid)for(let i=0;i<5;i++){
      const y=-236+16.82*i
      box(iron,p,y,386.46,19.2,11.71,1.49,.68)
      box(i===4?day:zinc,p,y-.42,387.23,15,2.16,.84)
    }
    const q=x+k*43.51
    t.pipe(rod,[q,-266,385.7],[q,-158,385.7],4.42,fine?18:10)
    for(const y of [-255,-224,-188,-165]){
      box(blue,q,y,385,13.71,5.23,13.4,.69)
      if(mid)box(safety,q,y,391.94,10,3.26,1.19)
    }
  }
  box(iron,x,-257.92,387.81,81,6.91,20.44,1.08)
  walk(d,x-39,x+39,-254.52,396.81,1)
  intake(d,x,-274.2,379.78,69.55,14.48,8)
}
