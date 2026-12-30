import { metal } from '../../port/metalwork'
import { X,Y,Z,roll,tilt,tau } from '../../vessel/geometry'
import { type Yard, iron, seal, steel, sides } from './yard'

const pressure=metal.enamel(0x737f87)
const rim=metal.satin(0x8f999c)
const lint=metal.carbon(0x363f48)
const frost=metal.ceramic(0xb6b9ad)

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
      box(pressure,x,1.633,v-.136,.246,.306,.049)
    }
    return
  }
  // Short exposed U-bends and service headers have room to be withdrawn
  // from the front. Only the operating register receives the heat chart.
  g.heatedFloor(()=>{
    box(b.frame,x,1.91,v-.234,w-.107,1.461,.165)
    const count=fine?6:4,span=w-.322
    for(let k=0;k<count;k++){
      const u=x+(k/(count-1)-.5)*span
      box(k===0?pressure:rim,u,1.862,v-.152,fine?.041:.082,1.252,.129)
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
    box(pressure,x,2.726,v-.212,w-.069,.182,.204)
    for(const y of [1.653,2.136])
      box(lint,x,y,v-.112,w-.078,.048,.084)
    for(const s of sides)
      box(iron,x+s*(w*.5-.079),1.871,v-.183,.063,1.754,.166)
  }
}

// One compression bonnet per room, opposite the coil pack. The seal is
// visible through the annular gap and the T-bar can swing to unlock it.
function bonnet(b:Yard,x:number){
  const {t,box,v}=b,y=1.94
  t.pipe(lint,[x,y,v-.244],[x,y,v-.153],.323,24)
  t.band(rim,[x,y,v],-.192,-.117,.303,.229,.013,24,[Z,X,Y])
  t.pipe(seal,[x,y,v-.169],[x,y,v-.111],.218,22)
  t.pipe(b.frame,[x,y,v-.143],[x,y,v-.096],.201,22,.177)
  for(let j=0;j<6;j++){
    const a=tau*(j+.5)/6,u=x+.269*Math.cos(a),h=y+.269*Math.sin(a)
    t.pipe(iron,[u,h,v-.155],[u,h,v-.088],.023,6)
  }
  t.pipe(steel,[x,y,v-.112],[x,y,v-.061],.063,12)
  t.box(rim,[x,y,v-.07],[.328,.047,.038],0,tilt(-.28))
  t.pipe(iron,[x,y,v-.077],[x,y,v-.039],.036,6)
  box(b.paint,x,y+.256,v-.116,.045,.093,.037)
}

export function coldTrap(b:Yard,x:number,l:number,i:number,last:boolean){
  const {t,box,v,mid,fine}=b
  const s=last?1:-1,w=l-.438,cw=last?1.019:i%2===0?.803:1.22
  const u=x+s*cw*.5,clear=w-cw,q=x-s*(clear*.5+.047)
  box(b.frame,x,1.881,v-.653,l-.258,2.417,.588,.062)
  box(seal,u,1.889,v-.346,clear,2.216,.161)
  b.lid(last?pressure:frost,u,1.916,v-.201,clear-.119,2.053,.145,.083)
  if(!mid)return
  manifold(b,q,cw-.103,last||i%2!==0)
  // Staggered rebates keep the cold bridge away from the lower seal.
  const inner=u+s*(clear*.5-.286),outer=u-s*(clear*.5-.312)
  box(b.frame,u,1.166,v-.217,clear-.182,.473,.163)
  box(rim,u,1.331,v-.128,clear-.269,.06,.077)
  box(iron,outer,1.918,v-.167,.241,.67,.134)
  box(b.paint,outer,1.974,v-.122,.107,.337,.125)
  for(const y of [1.531,2.642]){
    box(iron,inner,y,v-.193,.388,.141,.172)
    if(fine)t.pipe(rim,[inner+s*.064,y-.107,v-.127],[inner+s*.064,y+.107,v-.127],.057,8)
  }
  if(!fine)return
  if(last)bonnet(b,u)
  // Dropped latch knuckles. No live light behind the small witness glass.
  t.pipe(steel,[outer,1.748,v-.093],[outer,1.988,v-.093],.039,8)
  t.pipe(seal,[outer,2.158,v-.162],[outer,2.158,v-.077],.061,11)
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
    const x=inner+s*.064
    t.pipe(iron,[x,1.531+k*.092,v-.127],[x,1.531+k*.129,v-.127],.064,9)
  }
  for(const hand of sides){
    const a=u+hand*(clear*.5-.204)
    t.pipe(iron,[a,1.113,v-.176],[a,1.113,v-.105],.037,6)
    t.pipe(steel,[a,2.856,v-.231],[a,2.856,v-.183],.032,6)
  }
}
