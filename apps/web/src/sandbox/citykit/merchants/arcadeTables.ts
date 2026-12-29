import type { Block } from '../../urban/bazaars/section'
import { type Stall, stall, pair, gold, walnut, ash, forward, glass, char, nickel, cream, tin, linen } from './arcadeKit'
import { bakery } from './arcadeSmallOven'
import { optics } from './arcadeSmallLens'
import { weaving } from './arcadeSmallCloth'
import { coffee } from './arcadeSmallCoffee'

// The payment reader sits at the far end of each separate counter. Its
// clear shoulder faces the customer. Leave the rear edge to the merchant.
export function arcadeTables(b:Block,s:number){
  if(s<0){
    const bread=stall(b,-14.449,27.876,'DAY BREAD')
    bakery(bread)
    bakeboard(bread)
    const lenses=stall(b,-31.117,27.876,'OPTICS')
    optics(lenses)
    instrument(lenses)
  }else{
    const bar=stall(b,14.449,27.876,'COFFEE')
    coffee(bar)
    enameled(bar)
    const cloth=stall(b,31.117,27.876,'WEAVE')
    weaving(cloth)
    woven(cloth)
  }
}

// A timber end board, pinned to the apron. The brass bakery seal is
// pressed separately and seated in a recess to the left of the word.
function bakeboard(b:Stall){
  const {box,stamp,detail,t,at}=b
  if(!detail){
    box(walnut,-.852,.479,.581,2.18,.521,.181)
    t.band(gold,at(-1.623,.482,.631),-.052,.052,.278,0,0,17,forward)
    return
  }
  t.band(b.field,at(-1.623,.482,.669),-.012,.019,.25,0,0,21,forward)
  stamp(-1.623,.482,.704,.354,.34,'seal')
  stamp(-.571,.486,.704,1.321,.326,'name')
  for(const j of pair){
    box(ash,-.56,.482+j*.234,.669,1.401,.026,.032)
    b.rod(gold,[.136,.473+.128*j,.65],[.136,.473+.128*j,.684],.019,9)
  }
}

// A smoked optical block held in a U-shaped machined saddle. The
// registration scale along its lower edge doubles as fixing points.
function instrument(b:Stall){
  const {box,stamp,detail,plate,bead,wall,rod}=b
  if(!detail){
    box(char,.803,.466,.571,1.974,.434,.145)
    plate(glass,.737,.507,.631,1.798,.432,.092,.031)
    box(wall,.8,.267,.633,2.018,.118,.127)
    return
  }
  stamp(.706,.539,.704,1.487,.276,'name')
  for(let j=0;j<17;j++){
    const x=.03+j*.089
    box(j%4?tin:b.rim,x,.284,.693,.009,j%4?.035:.065,.017)
  }
  for(const x of [-.134,1.657]){
    box(bead,x,.501,.661,.071,.454,.081)
    for(const j of pair)rod(nickel,[x,.497+j*.161,.687],[x,.497+j*.161,.706],.015,9)
  }
}

// The old enamel coffee badge fits over the end of a rolled, dark
// steel machine cover. Its longitudinal ribs wrap behind the dial.
function enameled(b:Stall){
  const {t,at,box,stamp,detail,field,bead}=b
  const c=at(-.434,.527,.601)
  if(!detail){
    box(char,.648,.514,.576,1.749,.413,.164)
    t.band(bead,c,-.098,.063,.309,0,.017,18,forward)
    return
  }
  t.band(field,c,.031,.076,.28,0,.011,23,forward)
  t.band(cream,c,.059,.079,.265,.253,0,25,forward)
  for(let j=0;j<4;j++)box(field,.64,.371+j*.097,.653,1.698,.088,.038,.008)
  stamp(-.434,.531,.704,.382,.351,'seal')
  stamp(.667,.526,.704,1.427,.288,'name')
  for(const y of [.279,.749])box(bead,.623,y,.636,1.837,.077,.087,.011)
}

// A small woven valance. The two rolled hems are the fasteners, with
// no hard sheet-metal perimeter on this counter.
function woven(b:Stall){
  const {rod,box,stamp,detail,field,bead}=b
  if(!detail){
    box(field,-.781,.482,.604,2.218,.463,.122)
    for(const y of [.229,.73])rod(walnut,[-1.973,y,.619],[.407,y,.619],.036,18)
    return
  }
  stamp(-.768,.485,.704,1.734,.327)
  for(const x of [-1.788,.22]){
    box(linen,x,.48,.658,.069,.514,.034)
    box(bead,x,.477,.674,.021,.413,.019)
    for(const y of [.23,.73])rod(ash,[x-.067,y,.619],[x+.067,y,.619],.049,12)
  }
}
