import type { Coating, V } from '../../vessel/geometry'
import type { Bay } from './courtBay'
import { drawBand } from './trolley'
import { hands } from './supportsKit'

// Overlapping anti-splash vinyl. Each strip is clamped into the hood
// at its top, with a much heavier welded return on the free end.
// The centre leaves are short to pass the highest mug and its tray.
//       cut height, billow,  set,   corner rise,   twist (metres)
const cut=[
  [1.206,.012,-.008, .013,-.013],
  [1.184,.019, .008,-.011, .009],
  [1.399,.023, .018, .021,-.007],
  [1.427,.018,-.005, .011, .013],
  [1.407,.012,-.011,-.018,-.008],
  [1.198,.017, .014, .009,-.012],
  [1.211,.014,-.016,-.014, .008],
]
const smoke:Coating=[0x2e4a42,.446,72],reed:Coating=[0x527064,.491,72]
const blue:Coating=[0x3b5360,.438,72],blueLip:Coating=[0x637579,.501,72]
const ochre:Coating=[0x754129,.464,72],ochreLip:Coating=[0x986449,.481,72]
const seal:Coating=[0x242f30,.56,72]

export function strips(r:Bay,x:number){
  const {b,at}=r
  const clear=b.ice?blue:b.dry?ochre:smoke
  const rim=b.ice?blueLip:b.dry?ochreLip:reed
  for(let i=0;i<cut.length;i++){
    const [floor,bow,set,rise,twist]=cut[i]
    const left=x-.909+.257*i
    const width=.273,depth=i%2?-.771:-.694
    const curl=b.ice?.012:b.dry?.024:.019
    const wave=(k:number,u:number)=>{
      const t=2*u-1,crease=Math.cos(Math.PI*(1.69*u-.118*i+.08*k))
      const h=floor+rise*t*.6+.007*t*t+.003*crease
      // Curl only the bottom of the sheet. Adjacent overlapped edges
      // cannot swap layers despite the change of pitch under pressure.
      const y=1.8+(h-1.8)*k
      const z=depth+bow*crease*(.33+.67*k)+k*(twist*t+.008)
        +curl*(.76+.24*t)*k**7
      return at(left+u*width+set*k*k+.003*crease*k,y,z)
    }
    const grid=[0,.12,.46,.773,.92,.974,1].map(k=>
      [0,.08,.24,.47,.68,.887,1].map(u=>wave(k,u)))
    const heel=grid.at(-1)!
    const inset=([a,h,c]:V):V=>[a,h,c-.005]
    const tip=heel.map(([a,h,c]):V=>[a,h-.002,c-.003])
    drawBand(r,clear,grid.slice(0,-1))
    drawBand(r,rim,grid.slice(-2))
    drawBand(r,seal,[heel,tip])
    for(const sign of hands){
      const j=sign<0?0:heel.length-1
      drawBand(r,seal,grid.map(line=>[line[j],inset(line[j])]),sign)
    }
  }
}
