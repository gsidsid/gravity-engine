import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { hands, steel, iron, gun, nickel, brass } from './supportsKit'
import { boot, grey, black, enamel, copper } from './skylineRig'

const liner=metal.satin(0x241820)
const shell=metal.enamel(0x48142a)

// A black acoustic drum with a separately rolled rim. The needle arm
// and operator's comb sit on the short rail below the open slot.
export function acoustic(b:Site,x:number,y:number,z:number) {
  const {box,t,fine}=b
  const n=fine?40:22
  t.turn(liner,[x,y+1.074,z],[[-.112,0],[-.112,1.52],[.112,1.52],[.112,0]],n)
  t.turn(shell,[x,y+1.074,z],[
    [-.127,1.499],[-.127,1.549],[-.095,1.584],[.095,1.584],[.127,1.549],[.127,1.499],[-.127,1.499]
  ],n)
  box(liner,x,y-1.048,z,.235,.82,3.166)
  box(grey,x,y-.64,z,.259,.055,3.231)
  // The shorter outboard trunnion supports the drum. Only the tie
  // side carries the lift rail and its diagonal knee.
  box(grey,x,y+3.276,z-.712,.272,.128,2.054)
  box(black,x,y+3.172,z-.693,.196,.094,1.829)
  t.beam(iron,[x,y+2.413,z-1.672],[x,y+3.264,z-.821],.135,.174)
  box(gun,x,y+2.83,z,.126,.666,.177)
  for(const k of hands){
    box(gun,x,y+1.071,z+1.532*k,.29,.402,.216)
    box(iron,x,y-.56,z+.439*k,.161,.516,.136)
    if(fine){
      for(const h of [-.833,.288,2.684])
        box(gun,x,y+h,z+k*1.487,.244,.199,.243)
      t.pipe(nickel,[x-.167,y+1.077,z+1.521*k],[x+.167,y+1.077,z+1.521*k],.075,7)
    }
  }
  if(fine){
    box(shell,x,y+3.295,z+.277,.309,.19,.109)
    box(copper,x,y+3.111,z,.225,.185,.263)
    t.pipe(brass,[x-.146,y+3.095,z],[x+.146,y+3.095,z],.061,8)
  }
}

// Five individually flanged modules seat on the heated collector.
// The insulation wraps the bus at both ends. Two separate hot returns
// rise up the dry sides, behind the covers at the maintenance edge.
export function heater(b:Site,x:number,y:number,z:number) {
  const {box,t,fine}=b
  const cassette=(u:number,d:number,top:number)=>{
    const low=-1.14
    box(enamel,x,y+(top+low)*.5,z+u,.222,top-low,d)
    box(black,x,y+top,z+u,.263,.087,d+.037)
    box(steel,x,y+top+.073,z+u,.32,.089,d+.094)
    if(fine){
      box(boot,x,y+top+.115,z+u,.286,.046,d+.057)
      box(grey,x,y+top+.161,z+u,.355,.057,d+.084)
      for(const k of hands){
        const v=z+u+k*(d*.5-.052)
        t.pipe(nickel,[x-.17,y+top+.061,v],[x+.17,y+top+.061,v],.026,6)
      }
    }
  }
  box(black,x,y-1.261,z,.265,.397,3.219)
  box(steel,x,y-1.291,z,.292,.089,3.266)
  cassette(0,1.216,3.04)
  for(const k of hands){
    const v=z+1.445*k
    cassette(.863*k,.479,2.186)
    cassette(1.231*k,.225,1.361)
    // A weather step carries the riser across each module. Sight
    // gaps are deliberately narrow to preserve the outline by day.
    box(gun,x,y+1.983,z+1.088*k,.184,.12,1.031)
    box(iron,x,y+.494,z+1.376*k,.162,.166,.501)
    box(grey,x,y+.12,v,.169,2.578,.151)
    t.pipe(copper,[x,y-.209,v],[x,y+1.987,v],.101,fine?10:6)
    box(boot,x,y+1.399,v,.266,.186,.234)
    if(!fine)continue
    for(const h of [-.621,.832,1.873]){
      box(black,x,y+h,z+1.509*k,.254,.16,.241)
      t.pipe(nickel,[x-.141,y+h,z+1.482*k],[x+.141,y+h,z+1.482*k],.039,7)
    }
    for(const j of hands){
      box(gun,x+j*.112,y+.471,z+.615*k,.036,3.107,.043)
      box(steel,x+j*.111,y+.217,z+1.112*k,.031,2.552,.038)
    }
  }
}
