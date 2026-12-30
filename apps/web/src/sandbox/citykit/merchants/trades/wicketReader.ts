import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, edge, gun, linen, nickel, pair, seal, steel } from './kit'
import { aluminium, amber, cream, marine, mint, oxideRed, resin, safety } from './watchTask'

const LCD=metal.enamel(0x153637),ink=metal.enamel(0x40443d)
const white=metal.optic(0xcddbbf),casing=metal.enamel(0x41687d)

// Suspended traveller on a luggage scale, parcel mass on a moving band.
// These display instrument divisions and a needle, without imitation text.
function dial(b:Rig,x:number,y:number,z:number){
  const {rod,at,t,fine}=b
  const n=fine?22:13
  rod(gun,[x,y,z-.096],[x,y,z+.056],.164,n,.171)
  rod(cream,[x,y,z+.049],[x,y,z+.077],.146,n)
  t.band(b.ice?aluminium:bronze,at(x,y,z),.038,.083,.168,.146,.003,n,ahead)
  const angle=(b.p.index%6-3)*.459
  const point=(a:number,r:number,h:number)=>at(x+r*Math.sin(a),y+r*Math.cos(a),z+h)
  const steps=fine?6:3
  for(let j=-steps;j<=steps;j++){
    const a=j*2.098/steps
    t.beam(j===steps?oxideRed:ink,point(a,.118,.078),point(a,j%2?.099:.083,.078),.009,.007)
  }
  t.beam(oxideRed,point(angle,-.028,.084),point(angle,.113,.084),.013,.017)
  rod(nickel,[x,y,z+.075],[x,y,z+.103],.028,9)
}

// The reader, feed roller and paper path are above the weigh bridge so
// long straps can be taken off the counter without catching a bracket.
export function scale(b:Rig,x:number,h:number,z:number,bag:boolean){
  const {box,rod,plate,p,fine,ice,dry,at,t}=b
  const m=ice?casing:dry?marine:resin
  plate(m,x,h+.099,z,.426,.212,.296,.038)
  box(aluminium,x,h+.172,z-.023,.375,.105,.236)
  box(steel,x,h+.224,z-.035,.344,.033,.21)
  box(ink,x,h+.111,z+.149,.317,.092,.04)
  rod(nickel,[x-.141,h+.129,z+.153],[x+.132,h+.129,z+.153],.024,11)
  t.loft(linen,[[.145,.109,.005,0,0,.123],[.179,.109,.005,0,0,.123],
    [.22,.109,.005,0,0,.111],[.249,.109,.005,0,0,.076]],at(x,h,z),ahead)
  for(const s of pair){
    const a=x+s*.176
    box(gun,a,h+.107,z+.146,.027,.083,.039)
    b.bolt(a,h+.107,z+.1655,.009)
  }
  const v=z-.065
  rod(nickel,[x,h+.211,v],[x,h+.465,v],.031,12)
  rod(gun,[x,h+.224,v],[x,h+.278,v],.061,11,.048)
  const y=h+.473
  if(bag)dial(b,x,y,z)
  else{
    plate(aluminium,x,y,v+.045,.462,.259,.129,.038)
    plate(m,x,y,z+.045,.424,.218,.031,.021)
    box(LCD,x-.041,y,z+.065,.271,.147,.023)
    const stop=p.index%6
    for(let i=0;i<7;i++){
      const a=x-.137+.032*i
      box(i===stop?amber:i<stop?mint:steel,a,y+.022,z+.077,.019,i===stop?.064:.04,.009)
    }
    box(cream,x-.041,y-.043,z+.077,.213,.012,.008)
    for(const s of pair){
      const q=y+s*.039
      rod(s===1?white:seal,[x+.144,q,z+.047],[x+.144,q,z+.082],.025,9)
    }
  }
  if(!fine)return
  // Captive tear edge and pinstriped liner, with the cutter safely
  // behind the raised cheeks. The pressure roller sits just below it.
  box(steel,x,h+.175,z+.161,.272,.019,.046)
  for(let j=0;j<7;j++)box(ink,x-.075+j*.025,h+.128,z+.163,.007,.013,.031)
  for(const s of pair)box(edge,x+s*.161,h+.168,z-.025,.021,.123,.204)
  box(dry?safety:oxideRed,x-.087,h+.243,z+.043,.05,.019,.039)
}
