import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating,V } from '../../vessel/geometry'
import { Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { datum,finishes,edgeWear } from './paint'
import { merchant } from './shops'
import { signature } from './lettering'

const peg=metal.turned(0xaca595),boot=metal.elastic(0x221f1c),iron=metal.carbon(0x353c3d)
const alloy=metal.satin(0x817358),ceramic=metal.ceramic(0xc4d3d3),fibre=metal.grit(0xac874b)
const shell=metal.enamel(0x97391b),rub=metal.grit(0x463529),ivory=metal.ceramic(0xecdec3)
const sides=[-1,1]

// The three trunk couriers lease the top hanger above the actual P1/A1
// waybills. Its two bosses stay fixed, independent of the desk printing
// machine, transfer arrow, roof flashings and the lamp at y=2.493.
export function waybill(g:Works,theme:PortTheme,lod:number){
  const t=g.g,m=merchant(theme,'PARCELS')
  const c:V=[-.494,2.967,1.091],at=datum(c,Z)
  const {wall,field,letter,bead}=finishes(m)
  const snow=theme==='ice',dry=theme==='badlands',fine=lod===2
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(p,at(x,y,z),[w,h,d],fine?r:0)
  function pin(x:number,y:number,z:number){
    if(!fine)return
    t.pipe(peg,at(x,y,z-.009),at(x,y,z+.008),.019,9)
    t.pipe(boot,at(x,y,z+.006),at(x,y,z+.009),.008,6)
  }
  for(const s of sides){
    const x=s*.379*4.663
    box(iron,x,.073,-.109,.227,.178,.124,.008)
    if(lod)box(peg,x,.111,-.087,.188,.12,.106)
  }
  if(snow){
    // Sealed air-mail hatch. The route crest is a separate cast vane
    // with a darker anti-icing shield. The channels terminate in plugs.
    box(iron,-.017,.041,-.08,4.465,.212,.073)
    const x=.243
    box(ceramic,x,.011,-.037,2.812,.527,.111,.027)
    box(field,x,.017,.014,2.704,.44,.064)
    box(bead,x,-.197,.043,2.297,.047,.03)
    signature(g,m,at(x,.024,.091),2.492,.347,.058,lod,'name',Z,letter)
    const k=-1.636
    t.pipe(iron,at(k,0,-.131),at(k,0,.017),.372,lod?36:14)
    t.pipe(ceramic,at(k,0,.01),at(k,0,.052),.327,lod?36:14)
    signature(g,m,at(k,0,.077),.459,.46,.032,lod,'seal',Z,field)
    for(let i=0;i<4;i++){
      const u=1.73+i*.124
      box(iron,u,.024,-.041,.098,.491-i*.072,.097)
      box(i===1?letter:wall,u,.039,.012,.067,.356-i*.067,.041)
    }
    for(const s of sides)pin(x+s*1.344,.191,.044)
  }else if(dry){
    // Two faded freight straps retain a repurposed side panel. A
    // second, much older parcel stencil survives on the right-hand flap.
    box(rub,0,-.002,-.084,4.346,.357,.089)
    box(iron,-.334,.233,-.041,3.793,.089,.109)
    box(shell,-.471,-.01,-.015,2.811,.558,.09)
    box(fibre,-.472,.003,.013,2.549,.473,.078)
    signature(g,m,at(-.518,.012,.065),2.29,.379,.016,lod,'name',Z,rub)
    for(const s of sides){
      const u=-.476+s*1.322
      box(iron,u,-.017,.027,.064,.61,.091)
      box(peg,u,.156,.067,.098,.081,.038)
      pin(u,.157,.086)
    }
    box(wall,1.479,.012,-.028,.712,.647,.119)
    box(field,1.486,-.008,.023,.659,.544,.063)
    signature(g,m,at(1.488,.009,.067),.487,.473,.024,lod,'seal',Z,ivory)
    if(fine)edgeWear(t,m,(u,v,d)=>at(u-.471,v,d),Z,2.369,-.207,.052)
    t.pipe(alloy,at(1.031,.286,.024),at(1.921,.286,.024),.046,lod?14:8)
    for(const s of sides)box(peg,1.498+.234*s,-.258,.044,.083,.096,.06)
  }else{
    // A pair of visible rails carries a folded bottle-green field
    // with independent yellow enamel parcel vanes at the left end.
    for(const s of sides){
      const y=s*.143
      box(iron,0,y,-.074,4.223,.087,.089)
      box(alloy,0,y,-.039,4.012,.016,.035)
    }
    for(const s of sides){
      const u=s*1.899
      box(iron,u,0,-.083,.079,.433,.097)
      pin(u,0,-.0345)
    }
    const x=.203
    box(field,x,-.007,-.027,2.661,.463,.104)
    box(bead,x,.233,-.012,2.394,.044,.11)
    box(alloy,x,-.251,.008,2.833,.033,.086)
    signature(g,m,at(x,-.006,.081),2.423,.37,.062,lod,'name',Z,letter)
    box(wall,-1.54,-.029,-.039,.614,.589,.115)
    signature(g,m,at(-1.527,-.022,.081),.514,.496,.074,lod,'seal',Z,ivory)
    for(const j of [-1,0,1]){
      const u=1.768
      box(j?wall:bead,u,j*.093,.003,.307,.056,.13)
    }
  }
}
