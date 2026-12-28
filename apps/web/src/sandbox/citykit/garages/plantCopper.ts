import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { ash, both, brass, concrete, flax, gun, nickel, seal, steel, type Equipment } from './portEquipment'
import { dial, hatch, rail, strip, wheel } from './plantKit'

const ochre=metal.enamel(0xd29031),iron=metal.satin(0x5a4740),red=metal.enamel(0x992f25)

// Compressor crank, end bearing, spokes recessed in the rim and an
// independent oil thrower. Bolt heads stand on the machined shoulder.
function crank(b:Equipment){
  const {t,box,mid,fine,coat,dye}=b,n=fine?34:mid?20:12
  const x=.067,y=2.595,z=-10.827
  box(iron,x,1.513,-12.281,3.829,.908,1.683,.117)
  box(dye,x,2.51,-12.496,3.436,1.749,2.288,.231)
  t.pipe(steel,[x,y,-11.916],[x,y,-11.167],.759,n,.581)
  t.pipe(nickel,[x,y,-11.211],[x,y,-10.455],.271,n)
  t.turn(iron,[x,y,z],[[-.388,1.058],[-.388,1.271],[-.336,1.333],[.302,1.333],
    [.373,1.264],[.373,1.087],[.287,1.006],[-.308,1.006],[-.388,1.058]],n,[Z,X,Y])
  t.turn(coat,[x,y,z],[[-.352,.219],[-.352,.406],[.211,.438],[.316,.387],
    [.316,.286],[.448,.286],[.515,.235],[.515,0]],n,[Z,X,Y])
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7+.368,c=Math.cos(a),s=Math.sin(a)
    t.beam(coat,[x+c*.314,y+s*.314,z+.006],[x+c*1.117,y+s*1.117,z-.084],.242,.191,mid?.033:0)
    if(fine)b.nut(x+c*1.157,y+s*1.157,z+.373,.103)
  }
  if(mid){
    t.turn(ochre,[x,y,z],[[.192,1.318],[.192,1.342],[.294,1.342],[.307,1.326]],n,[Z,X,Y])
    t.turn(nickel,[x,y,z],[[-.215,1.312],[-.215,1.368],[-.073,1.368],[-.041,1.325]],n,[Z,X,Y])
    t.pipe(gun,[x,y,z+.502],[x,y,z+.564],.171,12)
    t.pipe(brass,[x,y,z+.551],[x,y,z+.632],.116,6)
  }
}

function barrelStage(b:Equipment,side:number){
  const {t,box,mid,fine,coat}=b
  // Unequal pressure stages drive a common crosshead. The nickel
  // necks expose the distance between the casting and the stem seals.
  const y=2.567,z=-12.501,r=side<0?.818:.652,n=fine?21:mid?14:8
  const x=side<0?-5.461:4.956,w=side<0?3.851:2.578
  t.pipe(nickel,[side*1.341,y,z],[x,y,z],.193,n)
  const a=side*2.333
  t.pipe(gun,[a-.332,y,z],[a+.332,y,z],.514,n)
  t.pipe(brass,[a-.188,y,z],[a+.188,y,z],.548,n)
  box(steel,a,1.636,z,.772,1.156,1.145,.098)
  t.turn(coat,[x,y,z],[[-w*.5,0],[-w*.5,r*.791],[.18-w*.5,r],[w*.5-.177,r],[w*.5,r*.791],[w*.5,0]],n)
  for(const k of both){
    const p=x+k*(w*.5-.213)
    t.pipe(iron,[p-.124,y,z],[p+.124,y,z],r+.113,n)
    box(gun,p,1.582,z,.443,1.133,1.429,.074)
    box(steel,p,1.148,z,.761,.223,1.699,.053)
    if(fine){
      box(nickel,p,1.535,z+.711,.286,.395,.142,.042)
      b.nut(p,1.53,z+.782,.115)
    }
  }
  // Intake and delivery chests extend to the visible inspection face.
  const g=z+r+.024
  t.turn(steel,[x,y,g],[[-.398,0],[-.398,.489],[.146,.489],[.226,.401],[.226,0]],n,[Z,X,Y])
  if(!mid)return
  t.pipe(gun,[x,y,g+.21],[x,y,g+.287],.287,n)
  t.pipe(ochre,[x,y,g+.272],[x,y,g+.361],.159,8)
  for(const sign of both){
    const count=side<0?6:3
    for(let j=0;j<count;j++){
      const p=x+sign*(.547+j*.137)
      t.pipe(steel,[p-.026,y,z],[p+.026,y,z],r+.086,n)
    }
    if(fine)for(let j=0;j<4;j++){
      const q=j*Math.PI*.25+.157
      b.nut(x+sign*.351*Math.cos(q),y+sign*.351*Math.sin(q),g+.226,.082)
    }
  }
  if(fine){
    formedTube(t,brass,[[x,y+.371,z+.201],[x,3.761,z+.201],
      [a,3.761,z+.201],[a,2.804,z+.201]],.064,.182,9)
    b.panel(flax,x,3.088,z+r-.039,.638,.141,.289,.028)
    b.panel(seal,x,3.081,z+r-.019,.523,.066,.061)
  }
}

function header(b:Equipment){
  const {t,box,fine,mid,dye,coat}=b
  const n=fine?19:mid?13:8,z=-11.307
  // The heavy take-offs run straight into the two vertical receiver
  // pedestals above the slab. Broad flanges hold a pair of sliding stems.
  t.pipe(steel,[6.027,3.486,z],[13.418,3.486,z],.293,n)
  t.pipe(iron,[7.728,1.531,z],[11.676,1.531,z],.219,n)
  for(const side of both){
    const x=side<0?7.721:11.676,y=side<0?2.387:2.582
    t.pipe(iron,[x,.96,z],[x,4.427,z],.382,n)
    t.pipe(steel,[x,1.764,z],[x,3.047,z],.447,n)
    t.turn(coat,[x,y,z],[[-.221,0],[-.221,.483],[.449,.471],[.603,.364],
      [.687,.364],[.687,.214],[.896,.214],[.896,0]],n,[Z,X,Y])
    t.pipe(nickel,[x,y,z+.871],[x,y,-10.108],.091,n)
    for(const h of [1.287,3.911])
      t.pipe(steel,[x,h-.104,z],[x,h+.104,z],.578,n)
    wheel(b,x,y,-10.049,side<0?.466:.379,side<0?ochre:red)
    if(!mid)continue
    for(const k of both){
      const a=x+.73*k
      t.pipe(dye,[a-.078,3.486,z],[a+.078,3.486,z],.412,n)
      t.pipe(nickel,[a-.026,3.486,z],[a+.026,3.486,z],.424,n)
    }
    if(fine)for(let j=0;j<8;j++){
      const a=j*Math.PI*.25
      b.nut(x+.285*Math.cos(a),y+.285*Math.sin(a),z+.687,.066)
    }
  }
  box(dye,9.712,1.923,-11.477,1.21,1.908,1.681,.081)
  b.panel(gun,9.712,2.204,-10.505,1.094,1.102,.297,.063)
  if(!mid)return
  dial(b,9.711,2.339,-10.337,.302,2.03)
  b.panel(ochre,9.719,1.847,-10.473,.781,.086,.121)
  for(const x of [9.401,10.041]){
    t.pipe(brass,[x,2.799,-11.311],[x,3.487,-11.311],.088,11)
    t.pipe(steel,[x,2.927,-11.311],[x,3.084,-11.311],.123,11)
  }
}

function receivers(b:Equipment){
  const {t,box,panel,coat,dye,fine}=b
  // The discharge lines turn into the shoulders of the two air receivers.
  // A single isolator separates the drying bank from the clean supply.
  const z=-11.283
  formedTube(t,iron,[[7.721,9.873,-12.342],[7.721,9.873,z],
    [11.676,9.873,z],[11.676,9.873,-12.342]],.198,.406,fine?14:8)
  for(const x of [8.568,10.837])
    t.pipe(steel,[x-.104,9.873,z],[x+.104,9.873,z],.287,fine?16:10)
  box(iron,9.719,9.874,z,.701,.632,.549,.115)
  wheel(b,9.719,9.843,-10.766,.287,red)
  for(const x of [7.721,11.676]){
    const a=x<8?x-.522:x+.522
    box(gun,a,8.142,-11.864,.392,3.326,.417,.055)
    panel(steel,a,8.103,-11.612,.323,2.723,.127,.06)
    panel(dye,a,8.105,-11.584,.129,2.419,.072)
    for(const h of [6.724,9.591])
      t.pipe(coat,[a,h,-12.235],[a,h,-11.489],.211,fine?17:9)
    if(!fine)continue
    const y=x<8?8.705:7.738
    for(let j=0;j<7;j++)panel(nickel,a+.072,7.231+j*.281,-11.567,.083,.029,.059)
    panel(ochre,a,y,-11.542,.266,.098,.082)
    for(const h of [6.724,9.591])b.nut(a,h,-11.489,.112)
  }
}

export function dryPlant(b:Equipment){
  const {t,box,panel,mid,fine,dye,coat}=b
  box(ash,-11.969,2.626,-12.611,4.362,3.723,4.316,.103)
  box(iron,13.606,2.671,-12.513,1.089,3.691,4.348,.113)
  b.bay(-11.904,1.028,-10.229,3.643,3.131,1)
  box(steel,-.968,1.046,-12.807,17.039,.276,3.397,.067)
  box(concrete,10.026,1.062,-12.326,6.881,.286,3.561,.072)
  // Bearing yokes run through to the dry cooler feet. Deep standoff
  // leaves a straight service route past the bolted inspection covers.
  for(const x of [-9.173,-2.917,6.589,12.966]){
    box(dye,x,2.687,-11.326,.388,3.643,.827,.067)
    box(steel,x,3.931,-11.686,.687,.886,2.307,.059)
    box(iron,x,1.238,-11.613,.704,.697,2.12,.044)
    if(mid){
      panel(steel,x,2.591,-10.836,.291,2.019,.177)
      if(fine)for(const y of [1.716,3.426])b.nut(x,y,-10.836,.119)
    }
  }
  crank(b)
  for(const s of both)barrelStage(b,s)
  header(b)
  const n=fine?14:mid?9:6
  formedTube(t,steel,[[-8.585,4.441,-12.501],[-8.585,2.567,-12.501],[-7.168,2.567,-12.501]],.284,.413,n)
  formedTube(t,brass,[[5.575,2.824,-12.501],[5.575,3.486,-12.501],[5.575,3.486,-11.307],[6.384,3.486,-11.307]],.19,.34,n)
  if(!mid)return
  // Shield the moving gear below the waist without hiding the hub.
  rail(b,-.154,1.002,-10.297,4.148,.899,ochre)
  rail(b,-5.647,1.001,-10.351,4.788,.947,steel)
  strip(b,-5.642,4.347,-10.629,3.657)
  strip(b,1.114,4.335,-10.416,3.267)
  strip(b,9.388,4.341,-10.327,2.733)
  t.pipe(steel,[-8.585,2.972,-12.501],[-8.585,3.138,-12.501],.397,n)
  t.pipe(steel,[-8.585,3.364,-12.501],[-8.585,3.532,-12.501],.391,n)
  box(iron,-8.593,1.703,-12.526,.681,1.187,.887,.069)
  // Lift-out panel for the central air bank and a guarded upper walk.
  rail(b,-1.887,8.747,-11.384,7.781,1.033,ochre)
  hatch(b,-1.934,8.737,-15.842)
  hatch(b,-10.887,13.902,-13.576)
  rail(b,9.695,5.946,-16.211,7.244,1.106,steel)
  receivers(b)
  if(fine){
    // Slotted keeper on the western oil pipe.
    box(coat,-8.563,1.859,-11.996,.594,.291,.328,.053)
    for(const k of both)b.nut(-8.563+.184*k,1.86,-11.832,.084)
  }
}
