import type { House } from '../../urban/commons/district'

// The occupied roof is laid out at the same time as the adjoining
// plant. Half span and half depth are on the ridge axes, the last two
// readings set the stair head off centre where an aisle runs on one
// side only. The schedule keys are edition, street, then wing.
// The footprint centre is independent of the number of corner cuts.
type Setback = [span:number, depth:number, along?:number, out?:number]
const schedule: Partial<Record<number,Setback>> = {
  // Original terraces. The bell gallery returns around a high bridge.
  0:[11.3,7],3:[14.1,4],4:[12,4.57],
  10:[11.6,6.03],11:[13.4,4.26,0,1.74],13:[19.6,4.19],15:[11,5.82],16:[5.31,4.4],
  21:[19.7,4.15],22:[8.3,4.07],24:[12.1,5.55],26:[12.1,7],
  30:[18.29,6],31:[10,5.32],32:[6.37,5],34:[22.2,7.1],35:[18.4,5.57],
  40:[13.1,8],42:[19.7,6.9],44:[16.4,8.1],46:[13.1,6.3],
  50:[21.6,4.6],52:[18,7.2],53:[16,7.2],54:[18.4,7.2],55:[15.6,5.2],
  60:[20,8],63:[15.61,8],64:[32.21,7.91],65:[12.5,8],
  70:[32.21,8.12],72:[25.3,5.88],73:[30.1,5.4],74:[12,4,0,1.36],76:[6.33,6],
  // Domestic leases. The eaves of small studios keep a dry walkway.
  100:[16.4,6.11],102:[8.4,3.76,0,.52],103:[18.4,7.3],
  112:[10.4,5.14],113:[13.4,7.4],114:[11.9,6.1],
  123:[13.5,4.1],124:[11.36,6.61],125:[10.3,7.1],
  131:[9.1,4.1],132:[15.2,7.95],133:[16.2,6.2],134:[24.4,8],135:[10.2,4.37],
  143:[11.1,5.1],144:[12.1,5.1],145:[14.1,7.05],146:[23.12,7.63],
  154:[15,8.1],155:[13.12,8.1],156:[14.2,7.81],157:[18.4,4.21],
  // Double-fronted homes.
  161:[28,8.1],162:[21,7.86,0,-1.6],163:[18.1,7.82],164:[10.5,5.41],
  171:[21.12,7.61],172:[24.1,6.13],173:[18.3,7.05],174:[20.95,7],
  // Workshops. Equipment rests on fixed skids rather than scaled copies.
  200:[10.7,5.91],203:[7.75,4.1],205:[14.73,7],
  215:[17.55,7.82],216:[17.2,7.51],
  222:[18.32,5.31],223:[19.65,8],224:[10.52,6.72],
  232:[25.5,6.81],233:[13.15,7.05],236:[11,5.82],
  244:[14.32,5.1],245:[26,7.53],246:[19.3,5.18],
  253:[8.1,6.62],254:[18.96,7.84],255:[16.3,7.18],257:[16.3,7.41],
  // The Armature screen occupies the return by the travelling drum.
  260:[20.52,8.1],262:[22.65,8.12],263:[15.4,7.95],264:[16.6,6.86],
  271:[20.1,7.34],272:[25,8.12],273:[14.4,6],274:[12.35,5.63],
  // Civic galleries. The audience faces the stage with a clear return.
  301:[16.3,5.27],302:[12.9,6],303:[10.71,5.47],
  313:[17.33,6.72,0,-2.3],324:[14.1,6.08],330:[16.75,8],
  340:[31,8.12],351:[22.2,7.88],
  361:[14.51,7],362:[14.6,5.12],363:[29,8],364:[21,7.5],
  371:[27.1,7.61],372:[24.32,7.66],373:[21.3,8],374:[13.3,6.19],
}

export function ridge(b:House) {
  const bay=schedule[b.d.edition*100+b.d.role*10+b.index]
  if(!bay)return
  const [w,r,u=0,v=0]=bay
  let a=Infinity,h=-Infinity,l=Infinity,f=-Infinity
  for(const [x,z] of b.outline){
    a=Math.min(a,x)
    h=Math.max(h,x)
    l=Math.min(l,z)
    f=Math.max(f,z)
  }
  const c=h-a>=f-l?1:0,s=1-c
  return {x:(a+h)*.5+u*c+v*s,z:(l+f)*.5-u*s+v*c,w,r,c,s,factor:1}
}
