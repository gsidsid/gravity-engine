import type { Works } from '../../port/kit'
import type { Merchant } from './shops'
import { signature } from './lettering'
import { cheek, pair } from './hangerKit'
import { bezel, housing, lens, tray } from './hangerMetal'
import { cloth, ledger, orchard, sprig } from './hangerCraft'

// Keep a single identifier on each approach. The overhead fascia already
// carries the full trading name, so only narrow service blades repeat it.
export function hanger(g:Works,m:Merchant,x:number,y:number){
  for(const side of pair){
    const b=cheek(g,m,x,y,side)
    const {kind,at,n,die,leaf,letter}=b
    switch(kind){
      case 'bezel':bezel(b);break
      case 'ledger':ledger(b);break
      case 'cloth':cloth(b);break
      case 'sprig':sprig(b);break
      case 'orchard':orchard(b);break
      case 'tray':tray(b);break
      case 'lantern':
        if(side<0)housing(g,m,x,y+die.y,b.bead,b.wall)
        lens(b)
    }
    const lettering=kind==='tray'
    const fired=kind==='sprig'||kind==='cloth'||kind==='orchard'||kind==='ledger'
    signature(g,m,at(0,0,die.raise),die.print,lettering?.181:die.print,
      die.raise+(kind==='cloth'?.007:.009),1,lettering?'name':'seal',n,fired?leaf:letter)
  }
}
