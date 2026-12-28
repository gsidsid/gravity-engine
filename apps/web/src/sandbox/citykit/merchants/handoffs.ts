import { metal } from '../../port/metalwork'
import type { Bay } from '../tenants/returnsJoinery'
import { edge, linen, pair, seal, soot, zinc, diffuser } from '../tenants/workbench'
import { diecut } from './diecut'

const rod=metal.turned(0xc6b791),bronze=metal.satin(0xba7e4e)
const brass=metal.enamel(0xa56325),earth=metal.cord(0x62462d)
const fibre=metal.grit(0xc3a776),red=metal.grit(0x913f26)
const emerald=metal.optic(0x459c70),amber=metal.optic(0xb87729)

// Interchangeable drums above the public slot, behind the same inward
// glazing stop. The ledge and pull below remain at their surveyed height.
// Each drum has its own fixed pictogram or an actual sample to identify
// the mechanism when the small service light is out.
export function exchangeDrum(b:Bay,station:string,y:number){
  const {x,w,box,t,at,lod,fine,trim,bolt,ice,dry}=b
  if(station==='CLAIM'){
    // Hanger and tagged ticket loop. A duplicate slip is retained on
    // the inward spool. The far end of the loop is open for take-up.
    const u=x-.136
    box(soot,x,y,.036,w-.073,.397,.115)
    box(dry?fibre:ice?metal.ceramic(0x607478):metal.enamel(0x643741),u,y,.108,.579,.338,.046)
    const stock=dry?earth:rod
    for(const a of pair){
      // Leave a true mitre gap where the wire enters the hook.
      diecut(b,stock,stock,.169,.126,[u+.006*a,y+.053,u+.006*a,y+.022,
        u+.229*a,y-.103,u+.229*a,y-.072])
      box(stock,u+.219*a,y-.089,.143,.034,.051,.046)
    }
    box(stock,u,y-.103,.14,.436,.022,.035)
    t.pipe(stock,at(u,y+.024,.147),at(u,y+.108,.147),.019,lod?12:7)
    box(stock,u+.024,y+.121,.146,.081,.023,.038)
    const v=x+.314
    box(zinc,v,y,.108,.237,.324,.086)
    box(seal,v,y+.093,.142,.193,.067,.048)
    box(linen,v,y+.032,.161,.136,.113,.023)
    box(emerald,v,y-.092,.151,.079,.023,.019)
    if(lod)for(let j=0;j<5;j++)box(earth,v-.041+j*.021,y+.018,.172,.012,j%2?.035:.062,.007)
    return
  }
  if(station==='LINEN'){
    // A clean towel retained on two removable pins against a warm
    // back. No machine legend competing with the main ceramic seal.
    const u=x+.112
    box(seal,x,y,.045,w-.081,.421,.123)
    t.pipe(zinc,at(x-w*.416,y+.107,.166),at(x+w*.416,y+.107,.166),.039,lod?12:7)
    for(const a of pair)box(trim,x+w*.365*a,y+.095,.114,.099,.191,.147)
    diecut(b,ice?linen:dry?fibre:metal.grit(0xabcfb2),earth,.191,.152,
      [u-.188,y+.122,u-.18,y-.15,u+.176,y-.168,u+.18,y+.122],true)
    box(trim,u,y-.088,.191,.33,.041,.013)
    if(lod)for(const a of pair)box(edge,u+.136*a,y+.107,.192,.043,.09,.037)
    const v=x-.266
    t.pipe(zinc,at(v,y-.038,.079),at(v,y-.038,.181),.108,lod?18:8)
    t.pipe(ice?emerald:amber,at(v,y-.038,.174),at(v,y-.038,.187),.083,lod?16:8)
    if(lod)t.beam(soot,at(v-.016,y-.049,.188),at(v+.049,y-.006,.188),.009,.011)
    return
  }
  if(station!=='RETURN')return
  // The inbound reader is recognisable from its paired wipe rollers
  // and the yellow intake arrow on the tip of the removable lock key.
  box(soot,x,y,.044,w-.107,.362,.129)
  box(trim,x,y+.152,.105,w-.076,.073,.088)
  diffuser(b,x,y+.152,.148,w-.214,ice?emerald:amber)
  for(const s of pair){
    const u=x+s*.243
    t.pipe(earth,at(u-.08,y,.136),at(u+.083,y,.136),.083,lod?12:8)
    for(const a of pair){
      const v=u+.071*a
      t.pipe(bronze,at(v-.015,y,.136),at(v+.018,y,.136),.092,lod?12:8)
    }
    box(seal,u,y-.101,.102,.197,.067,.069)
    if(fine)bolt(u,y-.11,.136,.009)
  }
  const coat=dry?red:brass
  diecut(b,coat,earth,.172,.092,[x-.092,y+.103,x-.092,y-.032,
    x,y-.148,x+.092,y-.032,x+.092,y+.103])
  box(linen,x,y+.044,.17,.036,.092,.014)
  diecut(b,linen,earth,.181,.168,[x-.064,y+.003,x,y-.083,x+.064,y+.003])
}
