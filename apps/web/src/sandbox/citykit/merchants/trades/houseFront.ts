import { type Rig, gun, seal } from './kit'
import { coda } from './houseCoda'
import { elsi } from './houseElsi'
import { opera } from './houseOpera'
import { studio } from './houseStudio'

const joinery=(b:Rig)=>b.p.m.business!=='theatre'?studio:b.ice?elsi:b.dry?opera:coda

// The pressure frame stays behind the different street faces. The sash
// returns overlap the clear openings slightly, including on a mirrored lease.
export function houseWindows(b:Rig){
  const {p,box,fine}=b
  const {depth:d,bays,left}=p
  const house=joinery(b)
  for(let j=0;j<=bays.length;j++){
    const x=j?bays[j-1].r:left,end=!j||j===bays.length
    box(gun,x,1.612,d-.036,end?.129:.109,3.194,.164)
    house.jamb(b,x,end)
  }
  for(const [i,lite] of bays.entries()){
    const {l,r,sill,lintel}=lite
    const w=r-l,x=(l+r)*.5
    box(seal,x,sill*.5+.005,d-.092,w-.088,sill-.006,.218)
    box(gun,x,(3.211+lintel)*.5,d-.087,w-.09,3.239-lintel,.211)
    if(fine){
      box(seal,x,sill+.006,d-.009,w-.082,.028,.075)
      box(seal,x,lintel-.004,d-.013,w-.089,.03,.073)
    }
    house.bay(b,x,w,i)
  }
  house.crown(b)
}

export function houseEntry(b:Rig,u:number,w:number){
  const {p,box,wall}=b
  const {depth:d,door:x,entry:e}=p
  box(wall,u,1.62,d-.215,w+.021,3.212,.439)
  box(gun,x,2.841,d-.125,e+.121,.726,.277)
  joinery(b).entry(b,u)
}
