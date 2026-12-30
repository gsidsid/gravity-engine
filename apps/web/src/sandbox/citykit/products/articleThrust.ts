import { metal } from '../../port/metalwork'
import { Z, tau, type Coating, type V } from '../../vessel/geometry'
import { carbon, fore, joint, lip, steel, type Vessel } from './exhibit'
import { graphite, nickel, oxide, soot } from './yardTooling'

const carbonFibre=metal.carbon(0x232526)
const bond=metal.satin(0x733e28)
const copper=metal.turned(0x996048)
const silicide=metal.ceramic(0x777570)
const liner=metal.satin(0x56514d)
const shadow=metal.carbon(0x10161a)
const witness=metal.turned(0xb6ae96)

// A cold, safed engine viewed from the gallery. +Z is into the fuselage.
// Each station is a fraction of the engine radius. The aft most edge is
// the original transport plane, at -1.145. No lit reactor or open ship.
export function thrustCone(p:Vessel,at:V,r:number,line:3|5|6){
  const {t,detail}=p, hot=line===6,arc=line===5
  const n=detail>1?64:detail?32:16, full=detail>1
  const band=(m:Coating,z:number,end:number,rad:number,bore:number,bevel=0,count=n)=>
    t.band(m,at,z*r,end*r,rad*r,bore*r,bevel*r,count,fore)
  const spin=(m:Coating,path:[number,number][],count=n)=>
    t.turn(m,at,path.map(([z,w]):[number,number]=>[z*r,w*r]),count,fore)
  const radial=(u:number,v:number,d:number,z:number):V=>[at[0]+u*r*d,at[1]+v*r*d,at[2]+r*z]
  // A single pressure case, deep enough to see past the thermal return
  // into the transport lock. None of the flanges spans the throat.
  spin(carbon,[[-1.098,.938],[-1.098,1.003],[-.895,1.07],[-.28,1.07],[.22,.86],
    [.22,0],[-.149,0],[-.149,.365],[-.358,.524],[-.617,.717],[-1.098,.938]])
  band(lip,-1.132,-.997,1.033,.904,detail?.024:0)
  band(p.colour,-.464,-.228,1.113,.933)
  band(arc?oxide:hot?copper:steel,-1.102,-1.046,.94,.834)
  band(carbonFibre,-.397,-.203,.507,.352,0,detail?32:14)
  band(shadow,-.224,-.132,.409,0,0,detail?32:14)
  spin(soot,[[-1.087,.942],[-.658,.749],[-.326,.516],[-.348,.414],
    [-.519,.506],[-.787,.687],[-1.064,.867],[-1.087,.942]])
  // A removable axial spool. Long Arc's narrow collimator is set deeper
  // than the shielded plug of the solar vehicle or the sea launch cap.
  const nose=arc?-.529:hot?-.616:-.475
  const core=full?32:detail?20:10
  spin(arc?liner:hot?silicide:steel,[[nose,.067],[nose,.084],[nose+.063,.131],
    [-.345,.164],[-.201,.169],[-.201,.056],[nose,.067]],core)
  band(arc?bond:hot?oxide:p.accent,-.513,-.398,.469,.351,detail?.009:0,detail?40:16)
  if(!detail){
    band(joint,-.358,-.294,.065,0,0,10)
    return
  }
  // Concentric toroidal injector covers and the secured centre drive.
  // Leave a dark interval behind each admission slot and between the
  // spinner and its inspection recess.
  band(lip,nose-.007,nose+.023,.085,.059,.004,core)
  band(graphite,nose+.012,nose+.087,.079,0,0,core)
  band(nickel,nose+.003,nose+.033,.047,.029,0,12)
  band(joint,nose+.009,nose+.031,.031,0,0,6)
  band(nickel,-.362,-.335,.178,.154,.004,core)
  band(steel,-.423,-.308,.367,.318,.008,core)
  band(graphite,-.468,-.387,.379,.347,0,core)
  band(arc?nickel:hot?oxide:lip,-.49,-.456,.373,.341,.004,core)
  band(arc?steel:hot?silicide:carbon,-.596,-.484,.556,.472,.013)
  band(arc?copper:hot?oxide:nickel,-.611,-.568,.543,.504,.006)
  band(carbonFibre,-.684,-.584,.628,.558,0)
  band(steel,-.694,-.663,.598,.568,.006)
  band(nickel,-1.114,-1.063,.869,.827,.006)
  band(joint,-1.138,-1.114,.938,.917)
  band(p.accent,-.396,-.293,1.124,1.104)
  const fins=arc?16:hot?12:10
  for(let i=0;i<fins;i++){
    const a=tau*(i+.375)/fins,u=Math.cos(a),v=Math.sin(a)
    // The swept inner ends enter the spindle. The outer ends return to
    // the retaining ring. Separate blades leave a genuine black slot.
    t.loft(i%4===0?arc?copper:nickel:liner,[
      [-.386*r,.082*r,.008*r,0,.242*r,.027*r],
      [-.281*r,.102*r,.015*r,0,.248*r,-.012*r],
      [-.214*r,.113*r,.017*r,0,.25*r,-.036*r]],
      at,[Z,[u,v,0],[-v,u,0]])
  }
  if(!full)return
  // Replaceable refractory petals. Profile sectors carry their own end
  // returns. A short overlap under the rings closes each axial joint.
  const count=arc?24:hot?18:16
  for(let j=0;j<count;j++){
    const a=(j+.5)*tau/count,b=tau/count
    const face=j%(hot?3:4)===0?liner:hot?silicide:arc?metal.satin(0x655d57):metal.satin(0x505b59)
    t.turn(face,at,[[-1.063*r,.879*r],[-.681*r,.644*r],[-.695*r,.585*r],
      [-1.064*r,.838*r]],4,fore,a-.476*b,a+.476*b)
    const u=Math.cos(a),v=Math.sin(a)
    // Each sector is retained through a recessed socket ring. The rear
    // lock washer is a different alloy from the oxide on the throat.
    t.turn(j%3?steel:witness,radial(u,v,.98,-1.145),
      [[0,.014*r],[0,.026*r],[.024*r,.029*r],[.024*r,.011*r],[0,.014*r]],8,fore)
    t.turn(shadow,radial(u,v,.98,-1.139),
      [[0,0],[0,.016*r],[.012*r,.016*r],[.012*r,0]],6,fore)
    t.turn(carbonFibre,radial(u,v,.432,-.542),
      [[0,.018*r],[0,.026*r],[.043*r,.036*r],[.043*r,.018*r],[0,.018*r]],8,fore)
    if(j%2===0){
      t.loft(arc?oxide:hot?nickel:p.accent,[
        [-1.014*r,.033*r,.013*r,.006*r,.826*r,0],
        [-.744*r,.023*r,.011*r,.004*r,.625*r,0]],
        at,[Z,[u,v,0],[-v,u,0]])
    }
  }
  band(soot,-1.14,-1.124,1.015,.999,0,64)
  band(witness,-1.143,-1.135,1.009,1.003,0,64)
  band(liner,-.867,-.831,1.084,1.051,.006)
  // Six outer tension bridges keep the cold jacket against the flange.
  for(let j=0;j<6;j++){
    const angle=tau*j/6,u=Math.cos(angle),v=Math.sin(angle)
    t.loft(arc?steel:hot?oxide:p.colour,[[-1.012*r,.061*r,.046*r,.019*r,1.039*r,0],
      [-.869*r,.052*r,.042*r,.016*r,1.077*r,0],[-.454*r,.036*r,.037*r,.011*r,1.1*r,0]],
      at,[Z,[u,v,0],[-v,u,0]])
  }
}
