import { formedTube, metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, edge, gun, nickel, pair, seal, steel, up } from './kit'
import { meter } from './watchCell'
import { aluminium, amber, cream, marine, mint, oxideRed, resin, safety } from './watchTask'

const hose=metal.elastic(0x344243),rubber=metal.elastic(0x232427)
const braid=metal.cord(0x987351),copper=metal.enamel(0xb56d44)
const slate=metal.enamel(0x355269)

// Demolition breaker on a return cradle. The handles float on rubber
// bushings at either end of the head. A thin guard shields the point
// without losing its silhouette in the shadow of the cabinet.
function hammer(b:Rig,x:number){
  const {box,rod,at,t,fine,ice,dry,plate}=b
  const skin=ice?marine:dry?oxideRed:safety
  const y=2.096,z=.447
  plate(ice?aluminium:cream,x,1.412,.14,1.084,1.818,.087,.051)
  for(const s of pair){
    const u=x+s*.333
    box(resin,u,y-.12,.335,.081,.142,.372)
    box(skin,u,y-.121,.526,.114,.116,.082)
    b.bolt(u,y-.112,.567,.014)
    const v=x+s*.174
    rod(edge,[v,y-.094,z],[u,y,z],.04,9)
    rod(gun,[x+s*.205,y,z],[x+s*.496,y,z],.054,12)
    rod(nickel,[v+s*.091,y,z],[v+s*.117,y,z],.06,11)
    if(fine)rod(steel,[x+s*.475,y,z],[x+s*.508,y,z],.062,10)
    const a=x+s*.498
    box(resin,a,1.383,.187,.019,1.377,.024)
    for(const h of [.617,2.221])b.bolt(a,h,.1835)
  }
  // Thumb trigger and pull rod lie beneath the control grip.
  rod(oxideRed,[x+.22,y-.042,z+.035],[x+.42,y-.082,z+.035],.014,7)
  plate(skin,x,1.979,.456,.389,.286,.237,.037)
  plate(gun,x,2.078,.456,.26,.151,.208,.042)
  plate(resin,x,1.994,.578,.205,.103,.027,.012)
  box(cream,x-.012,2.006,.594,.121,.021,.018)
  const n=fine?17:10
  // Forged barrel, split collar, bellows and hex tool socket.
  t.turn(skin,at(x,0,z),[[1.386,0],[1.386,.109],[1.454,.142],[1.709,.142],
    [1.767,.166],[1.863,.166],[1.863,0]],n,up)
  rod(steel,[x,1.266,z],[x,1.419,z],.101,13,.111)
  rod(rubber,[x,1.113,z],[x,1.301,z],.068,11,.103)
  if(fine){
    for(let j=0;j<4;j++){
      const h=1.151+.033*j
      rod(hose,[x,h,z],[x,h+.019,z],.09+j*.006,13)
    }
    // Tension rods and nuts keep the two end caps in compression.
    for(const s of pair){
      const u=x+.145*s
      rod(nickel,[u,1.362,z],[u,1.824,z],.014,8)
      rod(resin,[u,1.365,z],[u,1.454,z],.022,6)
    }
    box(cream,x,1.577,.587,.086,.171,.025)
    for(const h of [1.539,1.598])b.bolt(x,h,.5995,.012)
  }
  for(const h of [1.417,1.738])rod(resin,[x,h,z],[x,h+.029,z],h>1.5?.169:.153,13)
  rod(nickel,[x,1.057,z],[x,1.161,z],.054,9,.079)
  rod(safety,[x,1.028,z],[x,1.091,z],.069,8)
  rod(steel,[x,.64,z],[x,1.052,z],.039,6)
  plate(nickel,x,.646,z,.13,.097,.049,.014)
  // Keeper and spring clip. The blade never rests on the floor.
  box(resin,x,.909,.318,.197,.079,.321)
  rod(edge,[x,.853,z],[x,.949,z],.062,9)
  box(oxideRed,x,.909,.501,.173,.045,.034)
  box(steel,x,.558,.31,.294,.046,.342)
}

// Winding cassette. Independent flanges, exposed coils, three stamped
// spokes and a free crank. Exit hose leaves tangentially below the reel.
function reel(b:Rig,x:number){
  const {at,t,box,fine,rod,ice,dry}=b
  const y=1.739,z=.565,n=fine?27:14
  const paint=ice?oxideRed:dry?safety:marine
  box(resin,x,1.705,.226,.421,.431,.247)
  rod(aluminium,[x,y,.309],[x,y,.37],.404,24)
  rod(seal,[x,y,.353],[x,y,.525],.349,22)
  t.band(paint,at(x,y,z),-.071,.038,.427,.364,fine?.006:0,n,ahead)
  rod(gun,[x,y,.513],[x,y,.608],.117,14)
  rod(cream,[x,y,.588],[x,y,.632],.086,15)
  rod(bronze,[x,y,.616],[x,y,.654],.043,9)
  for(let j=0;j<(fine?4:2);j++){
    const r=.333-j*(fine?.054:.105)
    t.turn(j===2?braid:hose,at(x,y,z),[[-.051,r+.023],[-.019,r+.021],
      [-.011,r],[-.019,r-.019],[-.047,r-.02]],n,ahead)
  }
  for(let i=0;i<3;i++){
    const a=.64+i*Math.PI*2/3,c=Math.cos(a),s=Math.sin(a)
    const arm=(r:number)=>at(x+r*c,y+r*s,z+.021)
    t.beam(aluminium,arm(.08),arm(.392),.072,.028)
    b.bolt(x+.397*c,y+.397*s,z+.038,.016)
  }
  const u=x-.171,v=y+.122
  t.beam(edge,at(x,y,.644),at(u,v,.644),.052,.023)
  rod(steel,[u,v,.627],[u,v,.792],.018,9)
  rod(rubber,[u,v,.664],[u,v,.804],.036,11)
}

function pump(b:Rig,x:number){
  const {plate,box,rod,fine,dry,ice}=b
  const v=x+.179
  box(steel,x,.103,.439,.977,.177,.514)
  plate(ice?aluminium:slate,x,.585,.416,.932,.844,.562,.047)
  plate(resin,x,.736,.691,.838,.431,.082,.037)
  meter(b,x-.159,.776,.729,.139,dry?.746:ice?-.858:.413)
  box(safety,v,.803,.726,.076,.207,.039)
  rod(steel,[v,.799,.736],[v,.799,.773],.069,12)
  rod(gun,[v,.799,.769],[v,.799,.798],.048,10)
  box(dry?amber:mint,v,.652,.739,.144,.033,.029)
  for(const s of pair){
    const u=x+.321*s
    rod(steel,[u,.944,.483],[u,1.12,.483],.043,10)
    b.bolt(u,.565,.732,.012)
  }
  rod(oxideRed,[x-.344,1.112,.483],[x+.344,1.112,.483],.041,11)
  if(fine){
    for(let j=0;j<4;j++)box(aluminium,x,.304+j*.042,.704,.718,.019,.026)
    box(cream,v,.793,.799,.015,.069,.013)
  }
}

export function hire(b:Rig,x:number){
  const {t,at,fine,rod}=b
  const a=x-.516,c=x+.611
  hammer(b,a)
  reel(b,c)
  pump(b,c)
  formedTube(t,hose,[at(c+.319,1.638,.419),at(c+.319,1.229,.419),
    at(x-.082,1.229,.419),at(x-.082,1.758,.419),at(a+.119,1.758,.419)],
    .027,.085,fine?8:6)
  rod(copper,[a+.134,1.758,.419],[a+.239,1.758,.419],.044,8)
}
