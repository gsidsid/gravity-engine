import { formedTube, metal } from '../../../port/metalwork'
import {
  type Rig, bronze, edge, gun, nickel, pair, seal, soot, steel, zinc,
} from './kit'
import { aluminium, amber, cream, marine, mint, oxideRed, resin, safety } from './watchTask'

const cast=metal.carbon(0x4c5254),ochre=metal.enamel(0xad6a2f)
const iron=metal.turned(0x646b69),rubber=metal.elastic(0x333638)

// Battery impact driver and reversible socket set on the hire counter.
// Grip and trigger nest under the motor. The battery and the bit can
// both be removed without dismantling the tool.
export function driver(b:Rig,x:number,z:number){
  const {box,plate,at,t,fine,rod,p,ice,dry}=b
  const paint=ice?marine:dry?oxideRed:ochre
  const y=1.238
  plate(resin,x-.029,.996,z,.243,.103,.162,.016)
  plate(paint,x-.028,1.029,z,.211,.045,.167,.012)
  box(soot,x-.03,1.056,z,.111,.027,.106)
  t.beam(paint,at(x-.056,1.041,z),at(x-.018,1.213,z),.097,.084)
  plate(seal,x-.04,1.126,z,.069,.148,.091,.026)
  plate(oxideRed,x+.022,1.174,z,.039,.069,.056,.008)
  rod(paint,[x-.139,y,z],[x+.078,y,z],.069,14,.081)
  rod(rubber,[x-.166,y,z],[x-.124,y,z],.055,12,.073)
  rod(gun,[x+.069,y,z],[x+.118,y,z],.081,14,.053)
  rod(nickel,[x+.109,y,z],[x+.155,y,z],.054,13,.045)
  rod(cast,[x+.146,y,z],[x+.202,y,z],.049,11,.029)
  rod(iron,[x+.195,y,z],[x+.321,y,z],.012,6)
  rod(edge,[x+.294,y,z],[x+.335,y,z],.018,7,.007)
  box(resin,x-.054,y,z+.07,.101,.061,.022)
  box(cream,x-.056,y+.001,z+.081,.061,.019,.011)
  box(mint,x+.025,.996,z+.081,.051,.009,.009)
  // A tray of stepped 1/2-inch sockets in a low foam insert.
  const a=x-.604*p.hand
  box(steel,a,.979,z+.036,.422,.071,.187,.014)
  box(rubber,a,1.009,z+.041,.377,.029,.152)
  for(let j=0;j<5;j++){
    const u=a+.074*(j-2),end=1.073+.01*j,r=.018+j*.003
    rod(j%2?zinc:nickel,[u,1.016,z+.039],[u,end,z+.039],r,10)
    if(fine)rod(gun,[u,end-.002,z+.039],[u,end+.002,z+.039],r*.61,6)
  }
  if(!fine)return
  for(const s of pair)rod(steel,[x+s*.066-.039,.988,z+.077],
    [x+s*.066-.039,.988,z+.087],.008,6)
  for(let j=0;j<3;j++){
    const u=x-.123+j*.016
    box(soot,u,y+.045,z+.053,.008,.025,.018)
    box(soot,u-.021,.986,z+.08,.009,.025,.01)
    box(gun,x-.035,1.083+j*.024,z+.045,.044,.009,.008)
  }
  rod(iron,[x+.094,y,z],[x+.102,y,z],.067,14)
  rod(iron,[x+.183,y,z],[x+.193,y,z],.04,11)
  rod(nickel,[x-.181,y,z],[x-.159,y,z],.037,10,.043)
  box(safety,a+.097,.976,z+.132,.118,.018,.015)
}

// Raised ways, DRO, chuck index, tailstock clamp and the pinion scale.
// Contact surfaces on the tool rest remain visible just below the work.
export function saddle(b:Rig,x:number){
  const {box,rod,t,at,plate,fine,dry,ice}=b
  const m=dry?ochre:ice?marine:resin
  rod(iron,[x-.508,1.341,.448],[x-.481,1.341,.448],.214,17)
  rod(gun,[x+.691,1.341,.448],[x+.748,1.341,.448],.135,17)
  rod(edge,[x+.074,1.341,.448],[x+.105,1.341,.448],.065,14)
  plate(m,x-.89,1.706,.418,.396,.166,.154,.029)
  box(soot,x-.889,1.715,.493,.312,.102,.031)
  box(dry?amber:mint,x-.94,1.736,.512,.131,.016,.012)
  box(aluminium,x-.868,1.69,.511,.226,.009,.014)
  rod(steel,[x-1.018,1.523,.421],[x-1.018,1.661,.421],.026,9)
  t.beam(gun,at(x+.867,1.394,.439),at(x+.968,1.558,.439),.023,.027)
  rod(m,[x+.962,1.544,.439],[x+1,1.6,.439],.033,11)
  // Split guard over the polished lead screw.
  box(iron,x-.49,.975,.691,.763,.038,.073)
  box(m,x+.576,.926,.688,.641,.094,.096)
  if(!fine)return
  for(let j=0;j<9;j++){
    const u=x+.329+j*.062
    box(aluminium,u,.947,.736,.011,j%4?.026:.041,.009)
  }
  for(let j=-2;j<=2;j++){
    const a=j*.598
    rod(iron,[x-.439,1.341+.155*Math.sin(a),.448+.155*Math.cos(a)],
      [x-.439,1.341+.191*Math.sin(a),.448+.191*Math.cos(a)],.018,7)
  }
  for(const s of pair){
    box(m,x+.148+s*.123,1.165,.644,.035,.047,.092)
    rod(edge,[x+.15+s*.126,1.145,.644],[x+.15+s*.126,1.213,.644],.022,6)
    rod(gun,[x+1.115,1.341+s*.06,.448],[x+1.156,1.341+s*.06,.448],.017,7)
  }
  rod(oxideRed,[x+.318,1.392,.625],[x+.393,1.406,.625],.027,9)
  rod(amber,[x-.789,1.181,.711],[x-.789,1.181,.739],.019,10)
  // Two turned grip diameters with leather inserts, rather than
  // a solid pointer merging into a bright panel.
  for(const u of [x-.939,x-.779]){
    rod(iron,[u,1.363,.723],[u,1.363,.745],.044,12)
    box(rubber,u,1.361,.749,.017,.072,.016)
  }
}

// Working beam with side keepers, pin locks and a presence beam sunk
// into the return. Leave the central load path clear below the ram.
export function crosshead(b:Rig,x:number){
  const {box,t,rod,at,fine,ice,dry}=b
  const m=ice?cream:dry?oxideRed:ochre
  for(const s of pair){
    const u=x+.475*s
    box(steel,u,2.145,.68,.081,.254,.044)
    box(m,u,2.188,.708,.09,.092,.034)
    const a=x+.278*s
    box(resin,a,1.991,.462,.089,.138,.287)
    rod(nickel,[a,1.704,.459],[a,1.966,.459],.022,9)
    rod(m,[a,1.691,.459],[a,1.734,.459],.038,9)
    box(gun,x+.58*s,1.245,.662,.108,.217,.07)
    box(aluminium,x+.578*s,1.234,.695,.079,.164,.031)
    box(s===1?mint:amber,x+.577*s,1.294,.712,.046,.024,.009)
    if(fine){
      b.bolt(u,2.089,.702,.016)
      b.bolt(x+.582*s,1.189,.71,.012)
      for(let j=0;j<7;j++){
        const y=1.771+.022*j
        rod(iron,[a,y,.459],[a,y+.011,.459],.036,8)
      }
    }
  }
  box(iron,x,1.708,.473,.618,.064,.119)
  rod(m,[x,1.661,.476],[x,1.744,.476],.098,13)
  box(gun,x,2.174,.682,.588,.128,.057)
  const count=fine?9:5
  for(let j=0;j<count;j++)box(m,x+(j-(count-1)*.5)*.056,2.174,.709,.031,.077,.018)
  if(!fine)return
  // Return line, pressure fittings and the button guard.
  formedTube(t,dry?seal:bronze,[at(x+.119,2.351,.476),at(x+.982,2.351,.476),
    at(x+.982,1.644,.476)],.023,.079,9)
  rod(iron,[x+.156,2.351,.476],[x+.251,2.351,.476],.037,8)
  rod(edge,[x+.982,1.638,.476],[x+.982,1.739,.476],.037,9)
  rod(nickel,[x+.981,1.292,.655],[x+.981,1.292,.702],.066,14)
  for(const s of pair)rod(iron,[x+s*.306,1.068,.493],[x+s*.306,1.106,.493],.037,8)
}
