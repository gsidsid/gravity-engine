import { type V, along } from '../../vessel/geometry'
import { core, web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { facade } from '../../port/fabrication'
import { formedTube, gland } from '../../port/metalwork'
import { type Site, sides, copper, shadow, alloy, beam, rooms, canopy, lumen, plant } from './stock'
import { letters } from './entry'

// ORA. Both bedroom wings carry the ballroom at the 63rd floor. The
// ballroom and the public winter garden are the only shared floors above
// the lobby, leaving a view right through to the mountains behind.
export function hotel(b:Site){
  const {g,base,h,basalt,shell,frame,paint,cold,dry,detail}=b
  const lower=cold?121:dry?84:98
  for(const k of sides){
    const x=36*k,depth=30.5,half=24.3,z=0
    const stop=h-14
    rooms(b,x,z,half,depth,base-.61,stop,tile.windows,basalt)
    // Lift lobbies face the slot. On the cold site the shafts extend
    // past the garden to trap a deep, covered exterior service walk.
    const liftX=x-k*(half+1.41)
    const d=cold?17:11.7
    rooms(b,liftX,z-3,3.92,d,base-.78,stop-8,tile.ribbon,paint)
    beam(b,frame,[liftX,base+6,z+d-3],[liftX,stop-9,z+d-3],1.8,3.16)
    for(const t of sides){
      const xx=x+k*(half-.46),zz=z+t*(depth-5.5)
      beam(b,shell,[xx,base-1,zz],[xx,stop-.38,zz],5.82,4.8)
    }
    const summit=h
    plant(b,x,z,half-6.2,depth-1,stop-.45,summit)
    if(!detail){
      // One insulated shaft spans all floors, with a facing change at
      // each of the plant levels.
      const a=x+k*(half-.68),d0=z+depth-4
      core(g,a,d0,[
        [base-.39,4.34,6.14,1.1,paint],[lower-1,4.34,6.14,1.1,basalt],
        [lower+18,4.34,6.14,1.1,shell],[227,4.34,6.14,1.1,shell],
        [253,4.34,6.14,1.1,frame],[stop-5,4.34,6.14,1.1,paint],
      ])
    } else {
      // A set of bedroom loggias turns only the long street elevation.
      const front=z+depth
      for(let y=base+16;y<stop-8;y+=23.6) {
        const length=half*.62
        const cx=x+k*half*.21
        g.g.box(basalt,[cx,y,front+.97],[length,.55,2.34],.11)
        g.g.box(b.glass,[cx,y+.81,front+1.94],[length-.34,1.14,.12])
        g.g.box(alloy,[cx,y+1.42,front+1.94],[length,.11,.21])
        for(const s of sides)
          g.g.box(frame,[cx+s*(length*.5-.21),y+.89,front+.91],[.19,1.39,2.1])
      }
    }
  }
  rooms(b,0,0,13,15.46,lower,lower+(cold?22:13),tile.glazing,frame)
  canopy(b,0,0,13.41,15.72,lower+.6,4.5,paint)
  for(const k of sides){
    beam(b,frame,[k*11.62,lower-16,11],[k*11.62,lower-1,11],2.63,3.74)
    beam(b,frame,[k*11.62,lower-16,-12],[k*11.62,lower-1,-12],2.63,3.74)
  }

  rooms(b,0,0,59.5,31,245,282,tile.glazing,basalt)
  canopy(b,0,0,60,31.51,248,6,paint)
  canopy(b,0,0,60,31.46,286,5.1,basalt)
  // A brass sign hangs on the ballroom's solid acoustic end, leaving the
  // main dining hall uninterrupted and the paired piano lounges unshaded.
  if(!detail)g.g.box(paint,[24,265,31.66],[31.8,29,2.49],.8)
  letters(b,24,266,32.905,6.6)
  lumen(b,24,254,32.97,18,.26)
  for(const t of sides){
    const p=(x:number,y:number):V=>[x,y,t*29]
    for(const k of sides) {
      beam(b,frame,p(k*16,226),p(k*16,246),4.81,4.2)
      beam(b,shell,p(k*49,226),p(k*49,246),3.37,4.78)
      // A cheek bracket ties each roof bearing into the lift core.
      beam(b,frame,p(k*49,226),[k*49,226,t*17],5.23,5.4)
    }
  }
  if(detail){
    const deep=dry?4.18:1.73
    for(let i=0;i<8;i++){
      const x=-55+i*7.6
      g.g.beam(basalt,[x,247.7,31.2],[x,282.4,31.2],deep,.52)
    }
    for(let i=0;i<5;i++)g.g.box(alloy,[-24,271+i*1.67,32.27],[57,.13,2.82])
  }
}

// AXIS. Three trading floors in a central link. The two continuous
// dealing towers carry all six ends and support fully enclosed service
// risers rather than remote stays. The pipes terminate in accessible
// manifolds on the blind outer walls, away from the dining elevations.
export function exchange(b:Site){
  const {g,h,base,dry,cold,detail,paint,basalt,frame,shell}=b
  const depth=cold?36:dry?28:32
  const stop=h-14
  for(const side of sides){
    const x=side*39
    rooms(b,x,0,27,depth,base-.64,156,tile.offices,basalt)
    canopy(b,x,0,27.36,depth+.27,156.28,4.18,paint)
    rooms(b,x,0,25,depth-2,156.16,stop,tile.offices,paint)
    plant(b,x,0,19.73,depth-6,stop-.38,h)
    // Each side has a pressurised return duct. Lift banks enter both
    // the street podium and the full-height fire wall on that line.
    const bearing=side*65.48
    for(const dir of sides){
      const z=dir*(depth-7)
      if(!detail) {
        core(g,bearing,z,[
          [base-.43,4.21,6.08,.93,frame],[109,4.21,6.08,.93,shell],
          [154,4.21,6.08,.93,basalt],[stop-.61,4.21,6.08,.93,frame],
        ])
        g.g.pipe(copper,[side*71,base-.29,z],[side*71,stop-5,z],1.09,10)
        for(let j=0;j<5;j++){
          const y=base+6+53*j
          g.g.box(paint,[side*69.75,y,z],[5.18,2.13,5.32],.29)
        }
      }else{
        const path:V[]=[[side*66,stop-1,z],[side*71,stop-1,z],[side*71,stop-5.13,z]]
        formedTube(g.g,copper,path,1.09,2.56,12)
        for(let j=0;j<5;j++)gland(g.g,[side*71,base+8.11+53*j,z],[0,1,0],1.09,12)
        for(const m of sides){
          const a=z+m*2.19
          g.g.pipe(alloy,[side*70.23,base,a],[side*70.23,stop-7,a],.32,8)
          g.g.box(frame,[side*69.4,stop-7,a],[2.67,1.08,1.24])
        }
      }
      const px=side*17.8
      beam(b,shell,[px,base-.8,dir*(depth-.42)],[px,155.8,dir*(depth-.42)],3.81,3.54)
      beam(b,frame,[px,154.97,dir*(depth-2.76)],[px,stop-1,dir*(depth-2.76)],3.42,3.08)
    }
  }
  const floors=[[44,72],[111,146],[182,214]]
  for(const [i,[y,top]] of floors.entries()){
    const d=(cold?27:dry?20:23)-i*1.45
    const w=i===2?14.54:12.49
    rooms(b,0,0,w,d,y,top,tile.ribbon,basalt)
    canopy(b,0,0,w+.24,d+.31,y+.78,4.21,frame)
    canopy(b,0,0,w+.31,d+.288,top+1.07,3.34,paint)
    for(const k of sides){
      const z=k*(d+.17)
      beam(b,paint,[-14.66,y+2,z],[14.66,y+2,z],1.41,1.38)
      lumen(b,0,y+2,k*(d+.902),14,.36,k)
      if(detail)for(const end of sides){
        const x=end*9.3,front=k*(d+.81)
        g.g.box(copper,[x,(y+top)*.5,front],[.84,top-y-2.46,1.95],.12)
        g.g.box(frame,[x,top-1.75,front],[1.96,.83,2.43],.14)
      }
    }
    if(i===1){
      if(!detail)g.g.box(shadow,[39,129,depth+1.2],[35.2,15.3,3.18],.37)
      letters(b,39,129,depth+2.79,7.4)
      lumen(b,39,124.37,depth+2.87,24,.272)
    }
  }
}

// VENT. The temperature differential across the occupied towers drives
// eight cooling vanes. The tips enter trunnions on both flanking shafts.
export function wind(b:Site){
  const {g,base,h,paint,frame,shell,basalt,detail,dry,cold}=b
  for(const k of sides){
    rooms(b,60*k,-5,14.56,32,base-.72,212,tile.offices,basalt)
    if(!detail)for(const t of sides) {
      core(g,k*63,t*25,[
        [base-.78,12,13,1.34,frame],
        [48,12,13,1.34,paint],
        [94,12,13,1.34,basalt],
        [139,12,13,1.34,shell],
        [188,12,13,1.34,copper],
        [211,12,13,1.34,paint],
      ])
    }
    // Hollow intake mouths with a visible lower air gap. Each is wide
    // enough to see through the building when the baffles are feathered.
    beam(b,frame,[k*46,base-1,-23],[k*46,203,-23],5.16,5.4)
    beam(b,frame,[k*46,base-1,21],[k*46,203,21],5.16,5.4)
    if(detail)for(let j=0;j<9;j++){
      const y=33+j*18.37
      const px=k*63,pz=38
      g.g.box(shadow,[px,y,pz+.51],[9.76,4.35,3.83],.63)
      facade(g,tile.vent,[px,y,pz+2.49],8.3,2.73,'z',1)
    }
  }
  for(let j=0;j<8;j++){
    const y=42+j*19.6
    const d=cold?8.22:dry?12:9.7
    if(!detail) {
      g.g.loft(j===2||j===5?paint:copper,[[-47,2.4,d,.8],[47,2.4,d,.8]],[0,y,0],[[1,0,0],[0,1,0],[0,0,1]])
      for(const k of sides) g.g.turn(frame,[k*44,y,0],[[0,4.4],[5,4.4]],6,along([0,0,0],[k,0,0]))
    } else {
      g.g.beam(alloy,[-39,y,d],[39,y,d],.62,.83,.094)
      for(const k of sides){
        const x=k*44
        g.g.pipe(alloy,[x,y,0],[x,y,20],.88,10)
        g.g.pipe(frame,[x,y,18],[x,y,23.4],3.08,16)
        g.g.pipe(copper,[x,y,23],[x,y,24],2.07,16)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3
          g.g.pipe(alloy,[x+1.67*Math.cos(a),y+1.67*Math.sin(a),23.71],[x+1.67*Math.cos(a),y+1.67*Math.sin(a),24.31],.181,6)
        }
      }
    }
  }
  rooms(b,0,-2,72,28,193,220,tile.ribbon,frame)
  canopy(b,0,-2,74.73,31,195,5.72,paint)
  plant(b,0,-2,51,18,218,h)
  for(const k of sides){
    const x=55*k
    if(!detail)web(g,basalt,x,21,[[193,22],[193,37.69],[218,37.69],[218,22]])
    lumen(b,x,204,37.76,14,.61)
  }
  if(!detail)g.g.box(paint,[0,208,26.5],[54,18,2.67])
  letters(b,0,208,27.835,9.7)
}
