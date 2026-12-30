import { metal } from '../../port/metalwork'
import { X,Y,Z,roll,tilt,tau } from '../../vessel/geometry'
import { type Yard, iron, seal, steel, sides } from './yard'

const pressure=metal.enamel(0x505e64)
const rim=metal.satin(0x8f999c)
const lint=metal.carbon(0x363f48)
const frost=metal.ceramic(0xafa993)
const hull=metal.carbon(0x465355)
const punch=metal.satin(0x707d7c)
const oxide=metal.enamel(0x8c4626)
const gravel=metal.grit(0x656c6a)

// Galvanised storm blades stand forward of the return well. Resistive
// traces run under the blade folds and empty the melt into the lower trough.
// The surrounds and covers stay cold.
export function frostReturn(b:Yard,x:number,w:number,i:number){
  const {v,t,box,g,fine}=b
  const h=5.319,y=3.824
  box(iron,x,h,v-.487,w+.224,3.207,.253)
  const middle=i%2===1
  const count=middle?6:8
  const pitch=2.756/count
  const a=roll(middle?.791:.556)
  for(const s of sides){
    const u=x+s*(.5*w-.026)
    box(b.frame,u,h,v-.323,.154,3.192,.451)
    if(fine){
      box(rim,u,h,v-.131,.081,2.821,.098)
      for(const j of [4.071,6.548])
        t.pipe(iron,[u,j,v-.116],[u,j,v-.062],.034,6)
    }
  }
  g.heatedFloor(()=>{
    for(let r=0;r<count;r++){
      const l=y+.131+(r+.5)*pitch
      t.box(middle?pressure:b.frame,[x,l,v-.247],[w-.047,.057,.293],0,a)
      if(fine)box(r===0?iron:rim,x,l+.141*a[2][1]-.03,v-.247+.141*a[2][2],
        w-.092,.067,.034)
    }
    box(lint,x,y,v-.293,w+.107,.178,.396)
    if(fine)box(rim,x,y-.027,v-.118,w-.017,.072,.123)
  })
  if(fine){
    box(iron,x,h+1.541,v-.341,w+.236,.145,.474)
    box(steel,x,h+1.488,v-.129,w+.061,.094,.16)
  }
}

function manifold(b:Yard,x:number,w:number,exposed:boolean){
  const {t,v,box,g,fine}=b
  box(lint,x,1.866,v-.322,w,2.126,.225)
  if(!exposed){
    // A closure blank and narrow compression latch protect an unused stack.
    b.lid(b.frame,x,1.885,v-.137,w-.096,1.964,.168,.094)
    box(steel,x,2.557,v-.134,w-.239,.109,.089)
    if(fine){
      box(iron,x,2.56,v-.087,w-.348,.044,.053)
      box(hull,x,1.633,v-.136,.246,.306,.049)
      box(seal,x,1.661,v-.113,.168,.212,.027)
      box(punch,x,1.721,v-.097,.111,.046,.074)
    }
    return
  }
  // Short exposed U-bends and service headers have room to be withdrawn
  // from the front. Only the operating register receives the heat chart.
  g.heatedFloor(()=>{
    box(iron,x,1.91,v-.248,w-.107,1.461,.126)
    // The pipes stand off a dark fin pack, picked up in separate headers.
    // Only the supply unions are bare. The return wears a graphite jacket.
    const axis=roll(.434)
    if(fine)for(let j=0;j<9;j++)
      t.box(hull,[x,1.374+j*.127,v-.174],[w-.184,.034,.089],0,axis)
    const span=w-.398
    for(let k=0;k<4;k++){
      const u=x+(k/3-.5)*span
      if(!fine){
        box(k%2===0?punch:pressure,u,1.862,v-.139,.072,1.252,.105)
        continue
      }
      t.pipe(k%2===0?punch:pressure,[u,1.289,v-.131],[u,2.469,v-.131],.041,8)
      t.pipe(k%2===0?steel:seal,[u,1.315,v-.131],[u,1.443,v-.131],.055,8)
      t.pipe(k%2===0?seal:rim,[u,2.303,v-.131],[u,2.444,v-.131],.053,8)
    }
    for(const y of [1.267,2.471]){
      t.pipe(iron,[x-w*.45,y,v-.162],[x+w*.45,y,v-.162],.079,fine?10:6)
      if(fine)for(const s of sides){
        const u=x+s*w*.342
        t.pipe(steel,[u-.045,y,v-.162],[u+.045,y,v-.162],.093,10)
      }
    }
    box(b.frame,x,.97,v-.221,w-.117,.184,.289)
    if(fine){
      t.pipe(iron,[x,.907,v-.139],[x,1.267,v-.139],.043,8)
      box(rim,x,.954,v-.088,w-.31,.053,.069)
    }
  })
  if(fine){
    box(hull,x,2.726,v-.212,w-.069,.182,.204)
    box(iron,x,2.704,v-.122,w-.198,.082,.046)
    box(punch,x,2.738,v-.1,w-.257,.029,.044)
    for(const y of [1.653,2.136]){
      box(lint,x,y,v-.091,w-.078,.057,.086)
      for(const s of sides)t.pipe(steel,[x+s*(w*.5-.089),y,v-.094],
        [x+s*(w*.5-.089),y,v-.033],.021,6)
    }
    for(const s of sides)
      box(iron,x+s*(w*.5-.079),1.871,v-.183,.063,1.754,.166)
  }
}

// One compression bonnet per room, opposite the coil pack. The seal is
// visible through the annular gap and the T-bar can swing to unlock it.
function bonnet(b:Yard,x:number){
  const {t,box,v}=b,y=1.94
  t.pipe(lint,[x,y,v-.244],[x,y,v-.152],.323,24)
  t.band(rim,[x,y,v],-.192,-.117,.303,.229,.013,24,[Z,X,Y])
  t.pipe(seal,[x,y,v-.169],[x,y,v-.111],.218,22)
  t.pipe(b.frame,[x,y,v-.143],[x,y,v-.096],.201,22,.177)
  for(let j=0;j<6;j++){
    const a=tau*(j+.5)/6,u=x+.269*Math.cos(a),h=y+.269*Math.sin(a)
    t.pipe(iron,[u,h,v-.155],[u,h,v-.088],.023,6)
  }
  t.pipe(steel,[x,y,v-.112],[x,y,v-.061],.063,12)
  const a=tilt(-.28)
  t.box(rim,[x,y,v-.07],[.328,.047,.038],0,a)
  for(const s of sides)
    t.box(pressure,[x+a[0][0]*s*.139,y+a[0][1]*s*.139,v-.066],[.068,.069,.083],0,a)
  t.pipe(iron,[x,y,v-.077],[x,y,v-.039],.036,6)
  box(oxide,x,y+.256,v-.116,.045,.093,.037)
}

// Frame-side straps return behind the gasket. The barrel sits at the
// actual split so a cartridge door can be lifted off its two pin hinges.
function trunnion(b:Yard,split:number,s:number,y:number){
  const {v,t,box}=b
  const x=split-s*.028
  box(iron,split+s*.029,y,v-.266,.094,.246,.326)
  box(hull,x-s*.15,y,v-.199,.33,.164,.136)
  if(!b.fine)return
  box(steel,x-s*.15,y,v-.125,.295,.086,.044)
  t.pipe(iron,[x,y-.141,v-.119],[x,y+.167,v-.119],.042,8)
  t.pipe(punch,[x,y-.091,v-.119],[x,y+.097,v-.119],.063,10)
  for(const k of sides){
    t.pipe(lint,[x,y+k*.089,v-.119],[x,y+k*.136,v-.119],.068,8)
    const u=x-s*(.211+.062*k)
    t.pipe(iron,[u,y,v-.116],[u,y,v-.074],.024,6)
  }
}

// Lift-and-turn compression latch. The hand clears the back plate and
// the orange sleeve sits between the two returns, never over a spindle.
function latch(b:Yard,x:number,s:number){
  const {box,v,t}=b
  box(hull,x,1.938,v-.202,.237,.683,.148)
  box(seal,x,1.935,v-.129,.161,.534,.067)
  const u=x-s*.042
  box(oxide,u,1.996,v-.066,.056,.266,.059)
  for(const h of [1.865,2.128]){
    t.beam(punch,[x+.031*s,h,v-.164],[u,h,v-.059],.059,.044)
    if(b.fine)t.pipe(iron,[u,h,v-.097],[u,h,v-.026],.024,6)
  }
  if(!b.fine)return
  t.pipe(rim,[x,1.731,v-.139],[x,1.731,v-.072],.047,10)
  box(iron,x,1.731,v-.072,.013,.047,.019)
  for(const k of sides)
    t.pipe(iron,[x,1.939+k*.299,v-.161],[x,1.939+k*.299,v-.112],.02,6)
}

// A draw-formed service pan over the insulated leaf. The second room
// carries a removable pleat trap in place of the pump inspection cap.
function servicePan(b:Yard,x:number,w:number,last:boolean){
  const {v,t,box,fine}=b
  const a=Math.min((w-1.015)*.5,.857)
  box(lint,x,1.935,v-.247,2*a+.064,.976,.089)
  t.loft(last?hull:pressure,[[-.23,a,.46,.026],[-.201,a-.033,.424,.026],
    [-.185,a-.057,.399,.014]],[x,1.938,v],[Z,X,Y])
  if(!last){
    box(seal,x,1.924,v-.185,a*1.43,.453,.062)
    for(let r=0;r<4;r++)
      t.box(r===0?hull:punch,[x,1.762+r*.113,v-.152],[a*1.393,.05,.123],0,roll(.426))
    if(fine)for(const s of sides)box(iron,x+s*a*.708,1.931,v-.143,.067,.449,.16)
  }
  if(!fine)return
  if(last)bonnet(b,x)
  for(const s of sides){
    const q=x+s*(a-.097)
    for(const h of [1.61,2.264])
      t.pipe(steel,[q,h,v-.223],[q,h,v-.15],.029,6)
  }
}

export function coldTrap(b:Yard,x:number,l:number,i:number,last:boolean){
  const {t,box,v,mid,fine}=b
  const s=last?1:-1,w=l-.438,cw=last?1.019:i%2===0?.803:1.22
  const u=x+s*cw*.5,clear=w-cw,q=x-s*(clear*.5+.047)
  box(b.frame,x,1.881,v-.653,l-.258,2.417,.588,.062)
  box(seal,u,1.889,v-.346,clear,2.216,.161)
  // Folded sheet over dense backing, with a narrow dark hinge return.
  box(last?pressure:gravel,u,1.916,v-.291,clear-.119,2.053,.154)
  if(!mid)return
  manifold(b,q,cw-.103,last||i%2!==0)
  // Staggered rebates keep the cold bridge away from the lower seal.
  const outer=u-s*(clear*.5-.312)
  box(b.frame,u,1.166,v-.217,clear-.182,.473,.163)
  box(punch,u,1.331,v-.128,clear-.269,.06,.077)
  latch(b,outer,s)
  for(const y of [1.531,2.642])trunnion(b,u+s*clear*.5,s,y)
  servicePan(b,u,clear,last)
  if(!fine)return
  // Recessed kick plate below the door. Scuffed runners stand proud so
  // boots touch the skids and leave the service screws accessible.
  const k=clear-.843
  box(iron,u,1.112,v-.15,k,.226,.101)
  t.box(hull,[u,1.168,v-.1],[k-.08,.044,.084],0,roll(.348))
  t.box(punch,[u,1.061,v-.105],[k-.121,.051,.08],0,roll(.319))
  box(iron,u,2.629,v-.193,Math.min(.996,clear*.36),.284,.076)
  box(steel,u,2.629,v-.156,Math.min(.91,clear*.346),.175,.038)
  box(b.frame,u,2.629,v-.138,Math.min(.879,clear*.309),.122,.037)
  box(rim,u,2.781,v-.163,Math.min(.999,clear*.366),.048,.163)
  const span=Math.min(.372,clear*.122)
  box(lint,u,2.637,v-.123,span*1.96,.079,.028)
  box(frost,u-span*.471,2.642,v-.112,span*.899,.041,.017)
  box(b.paint,u-span*.055,2.636,v-.103,.031,.086,.023)
  for(const k of sides){
    box(b.frame,u+k*span*.836,2.64,v-.108,.016,.071,.015)
  }
  for(const hand of sides){
    const a=u+hand*(clear*.5-.204)
    t.pipe(iron,[a,1.113,v-.176],[a,1.113,v-.105],.037,6)
    t.pipe(steel,[a,2.856,v-.231],[a,2.856,v-.183],.032,6)
  }
}
