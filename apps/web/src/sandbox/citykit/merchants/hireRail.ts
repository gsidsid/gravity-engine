import { metal } from '../../port/metalwork'
import { type Bench, pair, edge, seal, zinc, soot, diffuser } from '../tenants/workbench'
import { signature } from './lettering'
import type { Merchant } from './shops'
import { diecut } from './diecut'

const yellow=metal.enamel(0xe99d2c),graphite=metal.carbon(0x141717)
const ochre=metal.satin(0xa96428),lead=metal.carbon(0x363e41)
const crimson=metal.enamel(0x893422),buff=metal.grit(0xe6ad54)
const black=metal.grit(0x161711),rubber=metal.elastic(0x2b2421)
const amber=metal.optic(0x944515),lozenge=metal.optic(0x54747f)

function extraction(b:Bench,x:number,w:number){
  const {box,t,at,lod,fine,ice,dry}=b
  const count=ice?5:dry?12:8
  box(seal,x,.131,.008,w,.497,.073)
  box(dry?crimson:lead,x,.358,.047,w+.117,.128,.109)
  for(let i=0;i<count;i++){
    const pitch=(w-.099)/count
    box(i%4===0?ochre:zinc,x+pitch*(i+.5-count*.5),.073,.048,pitch*.483,.344,.078)
  }
  box(lead,x,-.248,.024,w+.134,.157,.102)
  if(lod)for(const a of pair){
    const k=x+a*w*.39
    box(zinc,k,-.221,.051,.106,.279,.103)
    t.pipe(ochre,at(k,-.226,.098),at(k,-.226,.125),.032,8)
    if(fine)box(soot,k,-.226,.121,.042,.009,.014)
  }
}

export function hireRail(b:Bench,m:Merchant){
  const {g,at,lod,box,t,wear,bolt,view:[n]}=b
  if(b.ice){
    extraction(b,2.676,2.127)
    // A pigmented lens, sandwiched between the finned battery heater
    // and a black die. The return bends key the lens to its side shoe.
    const x=-1.311
    diecut(b,lead,graphite,.049,-.018,[-4.013,.23,-3.742,-.381,1.124,-.391,
      1.407,-.097,1.36,.296,.146,.527,-3.636,.546])
    diecut(b,amber,ochre,.086,.036,[-3.88,.224,-3.649,-.309,
      1.074,-.318,1.318,-.074,1.279,.244,.134,.456,-3.581,.47])
    signature(g,m,at(x,.033,.114),4.034,.533,.042,lod,'name',n,graphite)
    for(let j=0;j<3;j++){
      const u=.837+j*.108
      box(graphite,u,.007,.087,.067,.293-j*.052,.014)
    }
    // Split pressure bars. The removable lens lifts upward after the
    // three smaller bronze jaws on its bottom edge have swung out.
    for(let j=0;j<3;j++){
      const u=-3.461+1.961*j
      box(lead,u,-.346,.045,.351,.134,.111)
      box(zinc,u,-.353,.097,.226,.106,.029)
      bolt(u,-.363,.1115,.021)
    }
    box(ochre,-2.041,.48,.033,2.896,.106,.124)
    box(soot,-2.043,.491,.098,2.72,.051,.014)
    if(lod)for(let i=0;i<12;i++)
      box(i<2?lozenge:zinc,-3.303+i*.124,.49,.103,.068,.021,.015)
    return
  }
  if(b.dry){
    extraction(b,-2.919,2.048)
    // Recovered side of a telescopic loader. The old livery passes
    // behind the rental stencil. Unequal return depths keep its folded
    // lip clear of the paint and leave the lower edge weather-exposed.
    diecut(b,crimson,lead,.056,-.021,
      [-1.628,-.341,-1.189,.553,3.97,.536,3.995,.209,3.61,-.391])
    diecut(b,buff,ochre,.069,.052,
      [-1.531,-.299,-1.17,.447,3.38,.454,3.054,-.309])
    signature(g,m,at(1.126,.082,.077),3.654,.59,.012,lod,'name',n,black)
    for(let j=0;j<3;j++){
      const u=3.062+j*.191
      diecut(b,j===2?black:buff,ochre,.074,.046,[u,-.293,u+.136,-.293,u+.484,.448,u+.343,.448])
    }
    box(lead,1.37,.518,.028,5.165,.079,.102)
    box(zinc,1.791,.562,.066,4.072,.047,.081)
    for(const u of [-1.077,.243,2.818,3.726])bolt(u,.523,.079,.019)
    wear(.73,.384,.069,3.766,.072,37,6.07)
    wear(.788,-.233,.069,4.209,.048,44,.281)
    wear(-1.006,.219,.069,.295,.147,5,3.017)
    return
  }
  extraction(b,2.927,1.903)
  // BRANT. A set of individual folded yellow channels projects through
  // a narrow perforated tool rail. Exposed end racks carry paired lead
  // screws and two bayonet keepers, in place of a flat sign cabinet.
  const x=-1.873
  box(lead,x,.027,.02,4.282,.121,.068)
  box(rubber,x,.027,.054,4.168,.061,.016)
  signature(g,m,at(x,.087,.141),3.959,.793,.149,lod,'name',n,yellow)
  if(lod)for(let j=0;j<2;j++){
    const u=-3.494+j*2.736
    box(soot,u,.514,.017,1.042,.059,.054)
    diffuser(b,u,.511,.039,.964,metal.optic(0xb47326))
  }
  for(let j=0;j<2;j++){
    const h=j?.324:-.183
    t.pipe(zinc,at(.414,h,.047),at(1.768,h,.047),.047,lod?12:8)
    box(lead,.466,h,.016,.143,.27,.089)
    box(yellow,1.641,h,.012,.224,.232,.09)
    for(const s of pair){
      const u=.927+s*.186
      t.pipe(ochre,at(u-.072,h,.047),at(u+.072,h,.047),.081,lod?14:8)
      if(lod)box(lead,u,h,.109,.068,.033,.048)
    }
    if(lod)bolt(1.642,h+.084,.057,.019)
  }
  box(graphite,1.344,.032,.018,.18,.801,.091)
  for(let j=0;j<5;j++){
    const v=.202-.086*j
    box(j===2?yellow:edge,1.346,v,.075,.119,.051,.032)
  }
}
