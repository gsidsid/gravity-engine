import { type Yard, ruby } from '../../urban/admiralty/works'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, trench, web } from './section'
import { hood, runner, screen } from './duct'

// Preserve the hazard pupil coordinates and their full survey height.
// The lens is a flush cut prism in a square armoured terminal head.
function beacon(d:Yard,x:number,z:number,base:number,height:number,r:number) {
  const top=base+height
  const part=(m:typeof ruby,a:number,b:number,k:number)=>
    seat(d,m,[x-k*r,x+k*r,a,b,z-k*r,z+k*r],k*r*.44)
  part(d.service,base,top-r*1.4,.71)
  part(seal,top-r*1.55,top-r*1.03,.92)
  part(ruby,top-r*1.11,top,1)
  part(ruby,top-.04,top+.074,.69)
  d.g.lamp([x,top-r*.49,z],0xff3721,Math.max(3,r*5),1)
}

// The pressure shell splits between the paired outlets and the main
// stack. The upper cover can slide at this joint. The continuous lower
// tray collects meltwater and seats both drains from the sleeve below.
function casing(d:Yard) {
  const joint=-146.325
  coat(d,basalt,[joint-2.62,joint+2.62,621.47,640.82,53.33,56.71],.71)
  web(d,chalk,[[-197.47,621.16],[-148.18,621.16],[-148.18,641.13],
    [-191.39,641.13],[-197.47,635.05]],53.36,58.24)
  web(d,chalk,[[-144.47,621.24],[-96.76,621.24],[-96.76,637.26],
    [-100.54,641.04],[-144.47,641.04]],53.28,57.94)
  coat(d,nickel,[joint-.72,joint+.72,622.42,639.84,56.53,57.69],.41)
  coat(d,marine,[joint-5.18,joint+5.18,633.28,637.31,56.28,58.97],.92)
  web(d,chalk,[[-197.63,582.64],[-191.38,576.39],[-104.42,576.39],
    [-97.17,583.64],[-97.17,592.73],[-197.63,592.73]],53.31,57.22)
  coat(d,basalt,[-156.47,-136.18,577.91,586.12,56.71,58.28],1.88)
  // A broad cowl shelters the rear exchanger but leaves every vane
  // open to the return air. Its drip edge overhangs the black grille.
  seat(d,chalk,[-195.48,-98.62,623.37,639.84,-66.26,-60.36],2.51)
  seat(d,marine,[-191.77,-102.14,622.46,624.23,-67.24,-60.54],3.17)
  if(!d.mid)return
  coat(d,nickel,[joint-3.41,joint+3.41,634.76,635.97,58.74,59.43],.31)
  for(const x of [-151.17,-141.48]){
    coat(d,d.lip,[x-2.23,x+2.23,579.44,585.32,57.99,59.49],.81)
    coat(d,rescue,[x-1.43,x+1.43,582.39,583.32,59.28,59.72],.25)
  }
  for(const x of [-190.42,-104.55]){
    coat(d,d.lip,[x-1.98,x+1.98,584.88,591.43,56.98,57.93],.57)
    coat(d,marine,[x-1.04,x+1.04,586.16,590.67,57.76,58.16],.45)
    if(d.fine)coat(d,nickel,[x-.64,x+.64,586.86,588.26,57.99,58.48],.19)
  }
}

// The return plant sheds air through two broad low side cassettes.
// The metering housings in the centre run right up to the two hazard
// lenses. Each of the stacks sits entirely on its own return chamber.
function condenser(d:Yard) {
  pier(d,d.alum,[-206,-88,574,644,-60.72,53.81],7.68,1.57,{
    front:[[594,608,'view',11],[610.14,619.83,'view',11]],
    rear:[[585,621.7,'return',12]],
    west:[[590,617,'return',17]],east:[[585.73,599.31],[611.72,632.43,'office',11]],
  })
  casing(d)
  pier(d,marine,[-142.71,-93.52,644,734,-54.31,48.44],5.12,1.87,{
    front:[[656.4,706.64,'return',4],[712.28,725.92,'view',2.1]],
    east:[[669.43,686.73,'office',6],[703.21,720.51,'view',6]],
    rear:[[660.64,694.71,'return',3],[712,725]],
  })
  for(const s of [-1,1]){
    const z=-3+28*s
    seat(d,basalt,[-139.67,-99.12,734,740.44,z-14.44,z+14.44],3.35)
    seat(d,nickel,[-136.48,-101.65,740.21,744.72,z-11.71,z+11.71],2.23)
    seat(d,trench,[-134.52,-103.72,744.66,747.92,z-8.27,z+8.27],1.72)
    beacon(d,-119,z,747.51,6.57,1.29)
    if(!d.mid)continue
    for(const p of [-1,1]){
      const x=-119+p*9.18
      seat(d,d.lip,[x-4.72,x+4.72,747.8,748.54,z-6.67,z+6.67],1.13)
      if(!d.fine)continue
      for(let j=-2;j<=2;j++) {
        const u=x+1.67*j
        seat(d,d.service,[u-.37,u+.37,748.46,748.94,z-5.79,z+5.79])
      }
    }
  }
  // The two westward outlets are of different duties. One is high and
  // open, one shuttered and equipped with a bypass manifold.
  for(const [x,z,w,h] of [[-188.47,-26.61,26.74,698.37],[-166.64,19.83,33.44,671.84]]){
    const r=w/2
    pier(d,basalt,[x-r,x+r,644,h,z-21.5,z+21.5],3.16,.87,
      {front:[[648.54,h-4.48,'return',2.61]]})
    seat(d,d.service,[x-r+.83,x+r-.83,h,h+2.28,z-19.64,z+19.64],3.46)
    seat(d,seal,[x-r+2.73,x+r-2.73,h+2.06,h+2.67,z-17.41,z+17.41],2.9)
    for(let j=-2;j<=2;j++){
      const u=z+j*6.16
      seat(d,j===2?d.spine:nickel,[x-r+3.37,x+r-3.37,h+2.62,h+3.41,u-1.09,u+1.09])
    }
    if(d.mid) {
      for(let i=0;i<3;i++){
        const u=z+i*8.66-8.66
        seat(d,d.lip,[x-r-1.4,x-r+.62,646.72,h-1.53,u-2.41,u+2.41])
      }
    }
  }
}

// Cold front monitoring aerial. Separate signal blades reach their
// own rated elevations. The pilot light remains at x119, z−3, y928.8984.
function aerial(d:Yard) {
  seat(d,d.service,[91.6,151.28,877,882.56,-36.71,18.42],4.17)
  seat(d,nickel,[96.27,145.33,882.44,887.24,-32.65,16.17],3.17)
  pier(d,marine,[103.12,136.87,887.24,904.72,-18.6,13.41],3.11,.52,
    {front:[[891.38,900.32,'return',1.83]]})
  seat(d,basalt,[107.38,130.54,904.72,912.6,-12.78,8.82],2.47)
  seat(d,trench,[114.71,123.29,912.48,921.44,-6.74,.74],1.34)
  beacon(d,119,-3,921.02,8.78,1.84)
  for(const x of [105.64,134.71]){
    seat(d,x<120?chalk:d.lip,[x-2.18,x+2.18,887.17,918.34,-6.87,-.72],.78)
    seat(d,trench,[x-1.6,x+1.6,918.27,919.41,-6.11,-1.52],.47)
    if(!d.mid)continue
    for(const y of [909.57,913.34,916.27]){
      seat(d,nickel,[x-2.46,x+2.46,y-.34,y+.34,-7.12,-.46])
    }
  }
}

function command(d:Yard) {
  // The command core is a single plumb pressure vessel, uninterrupted
  // from the transfer floor to the upper watch. Its outer fins stop on
  // different service levels, leaving a narrow slot in the lee jacket.
  pier(d,marine,[91.46,155.63,574,877,-56.71,45.91],6.14,1.64,{
    front:[[597.13,610.81],[617.56,636.14,'office'],[691.16,731.14,'return',8],
      [751.43,766.87],[772.11,780.58],[809,824,'office'],[843.74,857.61],[861,871.14]],
    east:[[617,634],[697,724,'office'],[796,813,'view',13],[843.74,857.61],[861,871.14]],
    rear:[[594.7,629,'return',6],[677.7,694.1,'office',7],[737,753],[791.4,827.13,'return',6],[844,861]],
    west:[[614,637],[739,759],[843.74,857.61],[861,871.14]],
  })
  pier(d,chalk,[65.12,88.33,574,824.44,-51.84,50.41],4.37,1.31,{
    east:[[642.41,663.81,'return',29],[775,797,'view',9]],
    west:[[588.27,612.17,'return',30],[681,696],[710.43,728.74,'office',7],[779,799,'view',11]],
  })
  runner(d,76.46,596.36,801.7,50.26,54.19,8.24,d.spine)
  pier(d,d.hull,[164.43,188.73,574,743.29,-49.46,33.21],4.07,1.32,{
    east:[[595.8,617.26,'office',7],[674.19,721.39,'return',18]],
  })
  for(const [x,a,b] of [[86.9,613.47,639.78],[86.9,734.28,785.44],[157.4,648.21,687.91]]){
    seat(d,basalt,[x-9.37,x+9.37,a,b,-41.44,32.32],3.41)
  }
  // Receiver hides behind a long defrosting louvre. A dull orange
  // access lid from the same service system as the lift is visible
  // through the aperture at descent range.
  screen(d,123.29,662.3,43.11,39.64,45.68,51.14,d.lip)
  coat(d,rescue,[170.27,182.94,615.4,687.41,33.12,35.18],2.66)
  hood(d,176.63,678.19,35.18,8.86)
  if(d.mid){
    for(const y of [786.73,834.13]){
      coat(d,d.hull,[98.92,148.17,y-1.17,y+1.17,45.53,47.84],.8)
      if(d.fine)coat(d,cold,[126.41,142.11,y-.28,y+.28,47.63,48.14])
    }
  }
  aerial(d)
}

export function summit(d:Yard) {
  condenser(d)
  command(d)
}
