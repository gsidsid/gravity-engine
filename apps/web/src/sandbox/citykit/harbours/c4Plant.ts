import type { Yard } from '../../urban/admiralty/works'
import { coat, seat, basalt, nickel, seal, trench } from '../summits/section'
import { casting, bloom, fired, oil, slag } from '../summits/copperCast'

// Fixed, landward side of the C4 inspection galleries. All the high
// equipment stands on the +8.12 ledge beyond the +147.41 crown. Leave
// the track, guide lining and two approach lantern seats untouched.
function collector(d:Yard,x:number,y:number) {
  for(const s of [-1,1]){
    const z=169.32+10.35*s
    d.t.pipe(s===1?bloom:nickel,[x-212,y+12.11,z],[x+212,y+12.11,z],3.17,16)
    for(const q of [-107.43,17.33,139.64]){
      const p=x+q
      seat(d,d.service,[p-6.71,p+6.71,y+7.87,y+11.33,z-6,z+6],1.46)
      d.t.pipe(slag,[p-5.98,y+12.11,z],[p+5.98,y+12.11,z],4.213,16)
      d.t.pipe(d.lip,[p+2.71,y+12.11,z],[p+3.95,y+12.11,z],4.527,16)
    }
    const q=x+222*s
    seat(d,oil,[q-26.72,q+26.72,y+7.76,y+15.27,150.73,191.37],7.31)
    seat(d,fired,[q-22.66,q+22.66,y+14.86,y+16.12,154.2,188.91],5.34)
    for(const k of [-1,1]){
      seat(d,nickel,[q-17.76,q+17.76,y+15.93,y+16.62,169+k*9,173+k*9],1.27)
    }
  }
}

function intake(d:Yard,x:number,y:number){
  for(const [offset,w,n] of [[-174,139,7],[-18,141,8],[164,187,11]]){
    const p=x+offset,l=p-w*.5,r=p+w*.5
    seat(d,basalt,[l,r,y+7.84,y+11.94,151.94,196.42],6.37)
    seat(d,seal,[l+5.38,r-5.38,y+11.76,y+12.77,155.24,192.31],5.71)
    const pitch=(w-26.71)/n
    for(let j=0;j<n;j++){
      const q=p+(j-(n-1)/2)*pitch
      seat(d,j===0?bloom:d.lip,[q-pitch*.27,q+pitch*.27,y+12.46,y+15.37,158.29,189.37],1.61)
    }
    seat(d,oil,[l+11.26,r-11.26,y+11.48,y+15.99,152.63,156.71],1.06)
    seat(d,d.feature,[p-14.3,p+14.3,y+15.72,y+16.42,153.14,156.08],.67)
  }
}

// Pressure equalisation is local to each cylinder pair. A rigid feed
// rail couples the two accumulators. The keyed bypass returns to the
// lower block, clear of the working piston strokes and inspection walk.
function equaliser(d:Yard,x:number,y:number,u:number) {
  const step=(2*u-38)/4,h=91.37
  const l=x-step*1.5,r=x+step*1.5
  d.t.pipe(bloom,[l-7.63,h,251.31],[r+7.63,h,251.31],3.013,16)
  for(let i=0;i<4;i++){
    const p=l+i*step
    const high=i===0||i===3
    casting(d,slag,p,h-6.64,h+6.64,52.84,228.45,251.73,4.87,1.31)
    casting(d,high?oil:fired,p,h-10.11,h+9.27,18.71,249.32,258.19,4.19,1.41)
    d.t.pipe(d.lip,[p,h,257.28],[p,h,260.31],6.16,16)
    d.t.pipe(trench,[p,h,260.02],[p,h,261.48],4.43,16)
    coat(d,d.feature,[p-3.46,p+3.46,h-1.07,h+1.07,261.19,261.99],.62)
    const a=high?h+6.12:46.73,b=high?y-80.31:h-5.43
    const z=252.72,t=high?b-4.23:a+3.18
    d.t.pipe(high?nickel:bloom,[p,a,z],[p,b,z],2.64,16)
    coat(d,oil,[p-6.58,p+6.58,t-5.71,t+5.71,243.77,256.16],2.56)
    coat(d,d.lip,[p-4.38,p+4.38,t-1.18,t+1.18,255.96,256.91],.41)
  }
}

export function fixedPlant(d:Yard,s:number,u:number,y:number) {
  const x=s*u*.43
  if(s<0)intake(d,x,y)
  else{
    collector(d,x,y)
    equaliser(d,u*.47,y,.47*u-189)
  }
}
