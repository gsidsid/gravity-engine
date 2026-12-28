import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { edge, pair, seal, soot, zinc } from '../tenants/workbench'
import {
  bronze, cartridge, chalk, claret, frost, handle, iron, navy, nickel,
  ochre, ticket, verdigris, vertical, work,
} from './toolHireBench'

const clay=metal.grit(0x76533a),grip=metal.elastic(0x373834),moss=metal.grit(0x4d5e4f)
const amber=metal.optic(0xbb7133)

// Returnable cases stand on their broad edge. The lid is drawn over
// two moulded feet. Each catch has a steel tab over a black undercut.
function clamshell(b:Bay,x:number,y:number,w:number,h:number,colour:Coating){
  const {box,at,t,view,lod,fine,bolt,wear}=b
  const a=w*.5,c=h*.5
  const v=y+c
  const bottom=y+.014
  for(const s of pair)box(grip,x+s*w*.325,bottom,.15,.14,.046,.202)
  t.loft(iron,[[.021,a-.022,c-.038,.043],[.044,a,c-.021,.046],
    [.15,a,c-.021,.046]],at(x,v,0),view)
  t.loft(colour,[[.132,a-.011,c-.028,.046],[.188,a-.012,c-.026,.044],
    [.225,a-.032,c-.041,.03]],at(x,v,0),view)
  handle(b,x,y+h-.036,.143,Math.min(.227,w*.239),.097,colour)
  for(const s of pair){
    const u=x+s*w*.352
    box(grip,u,v,.224,.081,h-.065,.035)
    box(zinc,u,y+h-.062,.202,.106,.098,.089)
    if(lod){
      box(iron,u,y+h-.082,.241,.071,.109,.038)
      box(nickel,u,y+h-.068,.26,.046,.056,.016)
      box(seal,u,y+h-.073,.267,.03,.009,.006)
      box(iron,u,y+.067,.238,.096,.078,.021)
      if(fine)bolt(u,y+.057,.2485,.012)
    }
  }
  if(!lod)return
  const dents=w>1?2:1
  for(const s of pair)for(let i=0;i<dents;i++){
    const u=x+s*w*(dents===2?.121+.104*i:.214)
    t.loft(colour,[[.213,.027,c-.068,.013],[.252,.018,c-.077,.009]],at(u,v,0),view)
    if(fine)wear(u,v+c-.085,.252,.028,.044,2,x)
  }
  ticket(b,x,v-.046,.225)
  if(fine)wear(x,y+.069,.225,w*.512,.022,7,y)
}

// The charger is a keyed bed with both empty and partly issued stock.
// Cartridges rest in the dog at the front. Cooling slots
// appear only on inserted packs and leave the open bus contacts visible.
function battery(b:Bay,x:number,y:number,span:number,count:number){
  const {at,t,box,pan,dry,ice,lod,fine}=b
  const pitch=(span-.058)/count
  const n=ice?0:dry?count-1:1
  pan(iron,x,y+.116,.137,span-.022,.205,.279,.026)
  box(seal,x,y+.03,.124,span-.041,.067,.238)
  box(zinc,x,y+.198,.153,span-.031,.057,.261)
  for(let i=0;i<count;i++){
    const u=x+pitch*(i-(count-1)*.5),w=pitch-.042
    const h=.211+.041*((i+Number(ice))%3)
    const ink=i%2?b.stain:ice?frost:dry?clay:moss
    box(soot,u,y+.211,.167,w,.071,.214)
    if(i!==n){
      t.loft(ink,[[-.006,w*.41,.087,.022],[.057,w*.5,.11,.026],
        [h-.023,w*.5,.11,.026],[h,w*.456,.094,.019]],at(u,y+.225,.161),vertical)
      if(lod){
        box(seal,u,y+.255,.27,w-.052,.085,.025)
        box(i%2?ochre:zinc,u,y+.262,.283,w*.38,.042,.017)
        for(let k=0;k<(fine?4:2);k++){
          const q=y+.225+h-.054-.024*k
          box(iron,u,q,.27,w-.095,.011,.008)
        }
      }
    }else{
      for(const s of pair)box(bronze,u+w*.221*s,y+.259,.129,.029,.084,.084)
    }
    if(lod){
      box(seal,u,y+.103,.278,w-.061,.068,.016)
      box(i===n?iron:i===0?amber:work,u,y+.112,.286,.083,.015,.007)
      if(fine)box(chalk,u+.027,y+.084,.287,.042,.008,.004)
    }
  }
}

// Two service tool sets in the full-width leaf. A long instrument
// chest sits below a row of consumables. No two stores rent the same
// kit, or fit the same number of charge slots into the middle shelf.
export function consumables(b:Bay){
  const {x,w,base:y,ice,dry}=b
  const rest=y+.106
  const charger=rest+(ice?.839:dry?.757:.736)
  const top=charger+.613
  for(const v of [rest,charger,top])shelf(b,v)
  if(dry){
    clamshell(b,x-.431,rest,.942,.471,clay)
    clamshell(b,x+.487,rest,.732,.588,iron)
  }else clamshell(b,x+.027,rest,w-.138,ice?.671:.54,ice?navy:verdigris)
  battery(b,x,charger,w-.074,ice?5:dry?3:4)
  const u=x+(ice?-.312:.309)
  if(dry){
    for(const s of pair)cartridge(b,x+s*.718,top,.159,.509,bronze)
    clamshell(b,x,top,.917,.422,moss)
  }else{
    clamshell(b,u,top,ice?1.084:1.032,ice?.395:.488,ice?frost:moss)
    const shift=ice?.597:-.576
    for(const s of pair)cartridge(b,x+shift+s*.151,top,.148,s<0?.406:.529,s===1?iron:b.accent)
  }
}

// Pair of long sockets and a removable torque multiplier. One drive
// has been taken off the rack, leaving the two sprung keeper fingers.
function leverage(b:Bay,x:number,y:number,w:number){
  const {t,at,box,pan,lod,fine,ice,dry}=b
  const n=fine?14:lod?9:6
  const ord=ice?[1,2,0,3]:dry?[3,1,2,0]:[2,0,3,1]
  const pitch=(w-.136)/4
  for(const k of [y+.161,y+.586])box(iron,x,k,.028,w-.067,.104,.079)
  for(let j=0;j<4;j++){
    const u=x+(j-1.5)*pitch
    const socket=ord[j]
    const head=y+.697+.081*socket
    box(zinc,u,y+.582,.07,.184,.079,.114)
    for(const s of pair)box(seal,u+.039*s,y+.169,.094,.029,.082,.134)
    if(socket===0)continue
    t.pipe(nickel,at(u,y+.057,.124),at(u,head,.124),.036,n)
    t.pipe(socket===2?b.accent:grip,at(u,y+.067,.124),at(u,y+.384,.124),.055,n)
    t.pipe(iron,at(u,y+.041,.124),at(u,y+.093,.124),.061,n)
    pan(socket===1?zinc:iron,u,head,.123,.158,.214,.139,.054)
    t.pipe(edge,at(u,head+.017,.171),at(u,head+.017,.226),.069,n)
    if(lod){
      t.pipe(soot,at(u,head+.017,.209),at(u,head+.017,.232),.049,6)
      t.pipe(bronze,at(u,y+.363,.124),at(u,y+.397,.124),.058,n)
      box(b.coat,u,head-.068,.192,.061,.024,.022)
      if(fine)for(let k=0;k<5;k++){
        const v=y+.208+k*.026
        t.pipe(seal,at(u,v,.124),at(u,v+.013,.124),.058,9)
      }
    }
  }
}

export function sockets(b:Bay){
  const {base:y,x,w,ice,dry}=b
  shelf(b,y+.093)
  if(ice){
    const v=y+.859
    clamshell(b,x-.146,y+.093,.938,.573,ochre)
    cartridge(b,x+.527,y+.093,.166,.637,zinc)
    shelf(b,v)
    leverage(b,x,v,w)
  }else{
    const v=y+1.352
    leverage(b,x,y+.081,w)
    shelf(b,v)
    if(dry)clamshell(b,x-.035,v,w-.197,.543,claret)
    else battery(b,x,v,w-.065,3)
  }
}
