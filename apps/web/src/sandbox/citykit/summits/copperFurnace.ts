import type { Yard } from '../../urban/admiralty/works'
import { type V, Y, cross, sub } from '../../vessel/geometry'
import { basalt, coat, nickel, pier, seal, seat, trench } from './section'
import { hood, screen, runner } from './duct'
import { alloy, binder, bloom, brick, casting, ember, feed, fired, oil, refractory, slag, warning } from './copperCast'

// Open-topped rectangular exhaust. The cap is a folded stack of jackets
// with a deep charred liner, two heat baffles and a continuous grate.
function chimney(d:Yard,x:number,core:boolean) {
  const z=-38,top=core?625:607
  const row=(y:number,u:number,v:number,k:number):V[]=>[
    [x-u+k,y,z-v],[x+u-k,y,z-v],[x+u,y,z-v+k],[x+u,y,z+v-k],
    [x+u-k,y,z+v],[x-u+k,y,z+v],[x-u,y,z+v-k],[x-u,y,z-v+k],
  ]
  let prev=row(529.17,18.12,15.6,4.83),level=529.17
  const layer=(y:number,u:number,v:number,k:number,m:typeof seal)=>{
    const q=row(y,u,v,k)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      const edge=sub(prev[j],prev[i])
      d.t.face([prev[i],prev[j],q[j],q[i]],m,y===level?Y:cross([0,y-level,0],edge))
    }
    prev=q;level=y
  }
  const cut=(u:number)=>4.83+(u-18.12)*(2-Math.SQRT2)
  layer(top-9,18.12,15.6,4.83,core?oil:slag)
  layer(top-7.16,19.96,17.44,cut(19.96),bloom)
  layer(top+3.85,19.96,17.44,cut(19.96),basalt)
  layer(top+5.86,17.95,15.43,cut(17.95),alloy)
  layer(top+5.86,14.56,12.04,cut(14.56),binder)
  layer(top+4.33,13.03,10.51,cut(13.03),bloom)
  layer(top-12.8,13.03,10.51,cut(13.03),seal)
  d.t.face(prev,trench,Y)
  for(const s of [-1,1]){
    const a=x+7.11*s
    seat(d,ember,[a-1.23,a+1.23,top-12.96,top-12.41,z-8.23,z+8.23])
    const b=x+s*16.58
    seat(d,brick,[b-3.77,b+3.77,536.24,top-11.73,z-9.63,z+9.63],2.44)
    const c=x+s*19.86
    seat(d,bloom,[c-1.26,c+1.26,537.83,top-14.73,z-3.86,z+3.86],1.04)
  }
  const count=d.mid?7:3
  for(let j=0;j<count;j++){
    const v=z+14.66*(j/(count-1)-.5)
    seat(d,d.service,[x-13.44,x+13.44,top-4.41,top-.41,v-.65,v+.65])
    if(d.fine)seat(d,nickel,[x-13.1,x+13.1,top-.67,top-.19,v-.41,v+.41])
  }
  // Reserve the surveyed warning lens on the lip of every stack.
  warning(d,x-1.727,z+15.037,top+5.687,4.994,.884)
}

function battery(d:Yard,x:number,s:number) {
  const c=x+s*31,a=x+s*108,b=x+s*98.47
  const outer:[number,number,'return'|'view'|'office',number][]=[
    [216.6,226.9,'view',11],[231.3,243.8,'view',14],[262.8,315.3,'return',17],
  ]
  pier(d,slag,[Math.min(a,c),Math.max(a,c),131.779,346,-108.8,54.71],10.7,2.21,{
    [s<0?'west':'east']:outer,
    rear:[[161.84,199.92,'return',6],[285.33,296.9,'office',8],[300.82,309.8,'view',8]],
  })
  pier(d,oil,[Math.min(b,c),Math.max(b,c),346,513.79,-96.81,46.11],8.61,2,{
    [s<0?'west':'east']:[[359,381,'return',7],[428,441,'view',9],[445,453,'office',9]],
    rear:[[389.13,433.64,'return',9],[478.71,488.55,'view',8]],
  })
  const p=x+s*74.7
  casting(d,basalt,p,157.46,340.91,56.67,54.11,68.26,8.72,2.32)
  for(const t of [-1,1]){
    const q=p+t*13.02
    refractory(d,q,165.22,331.58,23.68,67.72,77.64,Number(t===s),false)
  }
  const a1=x+s*65.1
  casting(d,slag,a1,352.36,508.07,54.66,45.68,56.87,10.68,2.27)
  screen(d,a1,472.36,44.41,52.68,55.84,65.48,bloom)
  for(const j of [-1,1]){
    const q=a1+10.86*j
    feed(d,q,63.61,360.28,440.73,4.38,j===s?bloom:alloy,56.87)
  }
  // Quench mains on the canal side. They pass behind the receiving
  // floor and terminate in the reducer below the exhaust manifold.
  feed(d,x+s*73.49,-103.43,356.28,492.26,4.53,d.lip,-96.81)
  const track=x+s*39.07
  runner(d,track,159,335.7,54.71,63.85,9.71,d.lip)
  const j=x+s*31.75
  seat(d,trench,[j-6.47,j+6.47,176.7,428.66,-53.54,-21.67],4.88)
  seat(d,bloom,[j-5.16,j+5.16,179.39,427.34,-23.4,-15.52],2.66)
  if(!d.mid)return
  for(let i=0;i<4;i++){
    const y=204+i*59.75
    seat(d,oil,[j-9.77,j+9.77,y-6.88,y+6.88,-52.47,-11.28],3.7)
    seat(d,d.lip,[j-10.47,j+10.47,y-4.33,y+4.33,-46.8,-9.72],3.6)
    if(d.fine)hood(d,j,y,-9.72,11.12,false)
  }
}

export function furnace(d:Yard,x:number) {
  for(const s of [-1,1])battery(d,x,s)
  // Pressure transfer below. An uninterrupted slot between the two
  // filter walls allows a hot vessel to be lifted through the core.
  pier(d,basalt,[x-47.38,x+47.38,132.13,177.31,-99.16,59.56],9.98,2.23,{
    rear:[[143,161,'return',8]],
  })
  casting(d,oil,x,146.1,173.47,62.7,59.16,70.23,4.3,1.63)
  screen(d,x,159.7,53.17,18.62,69.64,74.37,slag)
  seat(d,seal,[x-29,x+29,177,182.78,-69.36,32.88],9)
  for(const s of [-1,1]){
    const j=x+s*14.83
    seat(d,fired,[j-10.6,j+10.6,182.44,191.94,-44.73,6.79],4.42)
    seat(d,bloom,[j-8.88,j+8.88,191.38,193.62,-40.29,2.41],2.71)
  }
  pier(d,brick,[x-45.12,x+45.12,423.47,514,-92.52,47.6],8.19,2.48,{
    front:[[464,476,'office',8],[479.9,492.58,'view',6]],
    rear:[[445,468,'return',6],[485,497,'view',8]],
  })
  casting(d,oil,x,429.62,456.86,66.71,47.12,58.99,5.61,1.77)
  hood(d,x,451.67,58.99,44.71,false)
  seat(d,slag,[x-88.74,x+88.74,513.32,529.74,-66.26,-8.83],6.64)
  for(const j of [-1,0,1]){
    const p=x+j*58
    seat(d,basalt,[p-22.38,p+22.38,529.45,534.76,-59.1,-16.9],4.17)
    chimney(d,p,j===0)
  }
  for(const s of [-1,1]){
    const c=x+s*44.87
    pier(d,oil,[c-40.28,c+40.28,513.54,530.63,8.76,52.67],4.54,1.04,{
      front:[[516,528.68,'return',5]],
    })
    seat(d,trench,[c-34,c+34,530.45,531.18,13.88,47.74],2.72)
    const n=d.mid?12:6
    for(let i=0;i<n;i++){
      const t=c+58.87*(i/(n-1)-.5)
      seat(d,d.spine,[t-1.41,t+1.41,530.9,532.73,16.06,45.69],.64)
      if(d.fine)seat(d,alloy,[t-.72,t+.72,532.47,532.86,17.63,43.94])
    }
  }
}
