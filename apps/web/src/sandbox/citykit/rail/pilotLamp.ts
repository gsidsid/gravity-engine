import { X,Y,Z } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { rail } from './expressFixtures'
import { type Pilot, rim, edge, inside, rubber, sill, ironwork, plate, reveal } from './pilot'

// The controller swaps the running aspect ahead of these static
// diffusers. Both the 700 x 111 and 320 x 59 mm openings stay clear.
export function receiver(p:Pilot,x:number,rise:number){
  const {r,t,ice,sand,shell,body}=p
  const y=rise-.013,s=x<0?-1:1
  const bright=ice?rim:sand?ironwork:rail
  const peak=ice?11.766:sand?11.762:11.735
  const shelf=ice?shell:sand?rail:rim
  if(r.near){
    reveal(p,x,y,s,[
      [11.482,.986,.405,.084,body],
      [11.677,.986,.405,.084,body],
      [11.715,.91,.329,.059,bright],
      [11.715,.811,.269,.019,sill],
      [11.664,.811,.269,.019,rubber],
    ])
    t.box(rubber,[x,y,11.63],[.853,.303,.113])
    // The heated cap and sun shade share the drip rail's straight die.
    t.loft(shelf,[
      [11.609,.417,.046,0],[11.693,.441,.046,0],
      [peak,.387,.023,0,0,-.017],
    ],[x,y+.199,0],[Z,X,Y])
    t.box(inside,[x,rise-.039,11.688],[.752,.016,.032])
    for(const q of signs){
      t.box(rim,[x+q*.347,rise+.037,11.681],[.019,.113,.039])
      t.box(rail,[x+q*.151,rise-.089,11.689],[.018,.069,.021])
      t.pipe(edge,[x+q*.435,y,11.687],[x+q*.435,y,11.728],.016,6)
    }
  }else{
    // At 111 m only the silhouette, shadow and optical face resolve.
    plate(p,sill,x,y,.986,.405,0,11.482,11.685)
    plate(p,shelf,x,y+.199,.882,.092,0,11.61,peak)
    for(const q of signs){
      const u=x+q*.336
      t.face([[u,rise-.01,11.671],[u,rise+.088,11.671],[u,rise+.088,11.699],
        [u,rise-.01,11.699]],rail,[q,0,0])
    }
  }
  service(p,x,s,ice?1.462:1.911)
}

// On the R1 the cassette slides out toward the wing. Twin turn-buttons
// on the F2 release a sealed cover vertically below its de-icer.
function service(p:Pilot,x:number,s:number,y:number){
  const {r,t,ice,sand,line,body}=p
  plate(p,sand?inside:sill,x,y,.914,.276,0,11.517,r.near?11.637:11.66)
  if(!r.near){
    plate(p,ice||sand?rim:line,x,y+.037,.656,.061,0,11.637,11.685)
    return
  }
  if(sand){
    // Slats cantilever from an outboard spine. A narrow vertical port
    // exposes the dry side of the dust separator beside the pull bar.
    for(const j of [-1,0,1]){
      const z=11.666+j*.007
      t.box(rail,[x-s*.048,y+j*.064,z],[.697,.025,.103])
      t.box(ironwork,[x+s*.365,y+j*.064,11.652],[.079,.03,.046])
    }
    t.box(rim,[x+s*.299,y,11.667],[.028,.212,.108])
    t.box(body,[x-s*.425,y,11.645],[.052,.223,.06])
  }else if(ice){
    // Heater bus with an offset rebate under the two mounting lugs.
    plate(p,body,x,y+.029,.841,.185,0,11.615,11.666)
    plate(p,body,x,y-.086,.617,.045,0,11.615,11.666)
    t.box(rim,[x,y+.052,11.667],[.634,.033,.03])
    t.box(rubber,[x,y-.039,11.666],[.428,.044,.029])
    for(const q of signs){
      t.pipe(ironwork,[x+q*.364,y,11.661],[x+q*.364,y,11.69],.039,10)
      t.box(edge,[x+q*.364,y,11.686],[.018,.062,.025])
    }
  }else{
    // Rolled rain lip with a dark thumb pull and captive wing latch.
    plate(p,body,x-s*.041,y,.773,.229,0,11.614,11.66)
    plate(p,body,x+s*.3855,y-.044,.08,.141,0,11.614,11.66)
    t.box(line,[x-s*.055,y+.054,11.661],[.682,.062,.029])
    t.box(rubber,[x-s*.198,y-.045,11.665],[.32,.043,.028])
    t.box(rail,[x+s*.333,y-.024,11.664],[.071,.189,.042])
    t.pipe(edge,[x+s*.333,y-.041,11.678],[x+s*.333,y-.041,11.699],.021,6)
  }
}

// Straight-sided fuse carriers keep the recess square. The fuses on wet
// sets pull sideways. The snow seal hangs over the shoulder. Copper
// uses a fixed grille and a broad glove latch instead of a painted cap.
function breakers(p:Pilot,s:number){
  const {r,t,ice,sand,line}=p
  const x=s*.679
  if(!r.near){
    plate(p,line,x,1.667,.357,.205,0,11.659,11.723)
    return
  }
  plate(p,rail,x,1.668,.415,.273,0,11.654,11.704)
  if(sand){
    plate(p,ironwork,x,1.667,.357,.205,0,11.69,11.723)
    for(const j of [-1,1])
      t.box(line,[x,1.668+.062*j,11.727],[.291,.043,.032])
    t.box(rim,[x+s*.113,1.667,11.742],[.046,.175,.036])
  }else if(ice){
    plate(p,line,x,1.706,.357,.127,0,11.69,11.723)
    plate(p,line,x,1.6035,.237,.078,0,11.69,11.723)
    t.box(ironwork,[x,1.613,11.724],[.177,.054,.033])
    t.box(edge,[x,1.715,11.727],[.205,.024,.02])
  }else{
    plate(p,line,x+s*.034,1.667,.289,.205,0,11.69,11.723)
    plate(p,line,x-s*.1445,1.704,.068,.131,0,11.69,11.723)
    t.box(sill,[x+s*.037,1.626,11.721],[.225,.048,.034])
    t.box(rim,[x+s*.037,1.632,11.731],[.147,.019,.031])
    t.pipe(edge,[x+s*.112,1.719,11.713],[x+s*.112,1.719,11.742],.02,6)
  }
}

export function intake(p:Pilot){
  const {r,t,ice,sand,body}=p
  if(r.near){
    reveal(p,0,2.123,'intake',[
      [11.467,1.813,.263,.036,body],
      [11.628,1.813,.263,.036,body],
      [11.654,1.761,.211,.022,rail],
      [11.654,1.654,.159,.016,sill],
      [11.611,1.654,.159,.016,ironwork],
    ])
    t.box(inside,[0,2.123,11.589],[1.711,.181,.088])
    t.box(sill,[0,2.132,11.642],[.102,.202,.069])
    for(const s of signs){
      if(ice||sand){
        for(const y of [2.093,2.157])
          t.box(ice?rim:rail,[s*.426,y,11.641],[.719,.019,.043])
        t.box(sill,[s*.596,2.124,11.653],[.045,.184,.057])
      }else{
        for(let i=0;i<7;i++)
          t.box(rail,[s*(.103+i*.696/7),2.12,11.638],[.029,.163,.045])
      }
    }
  }else{
    plate(p,rail,0,2.123,1.813,.263,0,11.476,11.631)
    plate(p,inside,0,2.123,1.654,.159,0,11.613,11.663)
  }
  plate(p,rubber,0,1.669,1.821,.36,0,11.541,11.676)
  for(const s of signs)breakers(p,s)
}
