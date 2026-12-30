import { type Car, seal, iron, steel, sides } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { orbit, cast } from './marqueShell'
import { coal } from './shop'
import { valance } from './gtValance'
import { optics } from './coupeOptics'
import { lid } from './coupeReturns'
import { ease } from './gtPlan'
const brow=metal.satin(0x3c474c),faceplate=metal.satin(0x263034)

const sink=metal.carbon(0x101618), matrix=metal.satin(0x404645)
const foil=metal.turned(0x707064),ash=metal.carbon(0x22272a)
const manganese=metal.satin(0x343534),aero=metal.carbon(0x181b1c)
const inner=metal.carbon(0x0b1013),blackened=metal.satin(0x343632)
const nickel=metal.turned(0x776e61)

// Central charge-air opening. The pressing dies back onto an inset
// core. The die line on each side of the mouth transfers straight to
// the bridge under its lamp. Leave the centre line dead level.
function mouth(b:Car,q:number){
  const {mid,fine,t}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[
    [0,.213],[.264,.213],[.356,.213],[.387,.218],
    [.397,.225],[.405,.243],[.412,.272],[.446,.407],
    [.445,.427],[.439,.44],[.422,.446],[.376,.447],[0,.447],
  ]
  const path=fine?lip:lip.filter((_,i)=>(mid?[0,2,3,4,6,7,9,10,12]:[0,2,4,7,9,10,12]).includes(i))
  // The evaporator mounts to one vertical frame. Seat the fin roots
  // through its face instead of fanning the plate across the rails.
  // On the wide mesh the shoulder chord runs just ahead of the
  // detailed arch. Hold the wide condenser 10 mm forward in its frame.
  const back=mid?2.1245:2.1345
  const throat=path.map(([x,y])=>{
    const upper=ease((y-.286)/.118)*(mid?.005:.012)
    const p=(u:number,v:number,z:number)=>front(x*u,.332+(y-.332)*v,z-.044*x*x)
    const floor=.332+.841*(y-.332)
    return [p(1.203,1.494,2.072),p(1.139,1.374,2.152),
      p(1.067,1.219,2.174),p(1.032,1.121,2.178+upper),
      p(1,1,2.175+upper),p(.987,.968,2.17+upper),
      p(.96,.91,2.153),p(.942,.88,2.14),front(x*.923,floor,back)]
  })
  if(mid){
    press(b,b.ink,throat,q,0,2)
    press(b,aero,throat,q,2,4)
    press(b,manganese,throat,q,4,5)
    press(b,sink,throat,q,5,7)
    press(b,seal,throat,q,7,8)
  }else{
    const stock=throat.map(v=>[v[0],v[3],v[5],v[8]])
    press(b,b.ink,stock,q,0,1)
    press(b,iron,stock,q,1,3)
  }
  const base=front(0,.334,back)
  for(let j=1;j<throat.length;j++)t.face([base,throat[j-1][8],throat[j][8]],seal,[0,0,1])

  // Turn the outer shutters down into the condenser bed, with only
  // the rolled leading seam catching light. The longer centre foil
  // has a separate hard wear edge. No bright plane faces the sky.
  for(const [i,h] of (mid?[.264,.32,.376]:[.282,.368]).entries()){
    const span=.403+.238*(h-.253)
    const section=(u:number)=>{
      const x=span*u,head=(mid&&i===1?2.161:2.154)-.005*u*u
      const p=(dy:number,z:number)=>front(x,h+dy,z)
      return [p(-.011,2.111),p(-.0062,head-.004),p(-.0047,head),
        p(-.003,head+.0003),p(-.0018,head-.0027),p(.004,2.115)]
    }
    const rows=(fine?[0,.614,.807,1]:mid?[0,.71,1]:[0,1]).map(section)
    if(fine){
      press(b,sink,rows,q,0,1)
      press(b,aero,rows,q,1,2)
      press(b,i===1?foil:manganese,rows,q,2,3)
      press(b,ash,rows,q,3,4)
      press(b,sink,rows,q,4)
    }else{
      const short=rows.map(v=>[v[0],v[2],v[3],v[5]])
      press(b,sink,short,q,0,1)
      press(b,i===1?manganese:aero,short,q,1,2)
      press(b,sink,short,q,2)
    }
  }
  if(mid){
    // Folded condenser cores sit behind the shutters. Their returns
    // finish on the dark radiator face, clear of the leading edge.
    const count=fine?22:7
    for(let i=0;i<count;i++){
      const x=(i+.5)*.377/count
      const fin=(h:number,d:number)=>{
        const a=x+(h-.32)*.031
        return [front(a-.006,h,d-.005),front(a-.0014,h,d+.0047),
          front(a+.006,h,d-.005)]
      }
      const rows=[fin(.235,2.1228),fin(.428,2.125)]
      press(b,i%4===1?matrix:brow,rows,-q,0,1)
      press(b,ash,rows,-q,1,2)
    }
    // The two thin folded stays are bedded into the core. They pass
    // through each vane along its neutral axis, ending under the lip.
    for(const x of [.095,.284]){
      const leg=(y:number)=>{
        const at=(dx:number,z:number)=>front(x+dx,y,z)
        return [at(-.008,2.119),at(-.004,2.138),at(-.002,2.14),
          at(.002,2.14),at(.006,2.136),at(.008,2.119)]
      }
      const rows=[leg(.225),leg(.439)]
      press(b,sink,rows,-q,0,2)
      press(b,faceplate,rows,-q,2,3)
      press(b,ash,rows,-q,3,5)
    }
    // The sensor box is recessed behind the upper lip. A curved
    // shoulder keeps the upper blade free to swing past the boot.
    const mount=(x:number)=>{
      const p=(y:number,d:number)=>front(x,y,d-.004*(x/.074)**2)
      return [p(.37,2.11),p(.378,2.154),p(.384,2.162),p(.407,2.162),
        p(.413,2.169),p(.423,2.142),p(.437,2.112)]
    }
    const cover=fine?[mount(0),mount(.053),mount(.064)]:[mount(0),mount(.064)]
    press(b,iron,cover,q,0,2)
    press(b,orbit,cover,q,2,3)
    press(b,faceplate,cover,q,3)
    t.face(cover.at(-1)!,seal,[q,0,0])
  }
  bridge(b,q)
  curtain(b,q)
}

// A pair of hollow painted buttresses carries the outboard lamp
// brackets down to the front sled. The flanges disappear inside both
// adjacent castings. A short bleed slot unloads the brake guide.
function bridge(b:Car,q:number){
  const {fine,mid,t}=b
  // The outside hem stays behind the inboard duct wall even
  // at full steering-side sightlines across the curtain mouth.
  const cut=[
    [.159,.378,.568,2.146,0],[.185,.39,.545,2.175,0],
    [.212,.399,.548,2.187,.003],[.246,.409,.552,2.189,.159],
    [.292,.425,.569,2.186,1],[.399,.452,.6,2.183,1],
    [.433,.458,.61,2.182,.489],[.451,.458,.62,2.181,.097],
    [.472,.432,.647,2.175,0],[.494,.383,.687,2.144,0],
  ]
  const cuts=fine?cut:cut.filter((_,i)=>(mid?[0,2,4,5,7,9]:[0,3,6,9]).includes(i))
  const rows=cuts.map(([y,x,k,d,w])=>{
    const p=(u:number,h:number,lift=0):V=>[q*(x+(k-x)*u),y,d-h-lift*w]
    return [p(-.251,.092),p(-.041,.046),p(.016,.013),p(.078,.003),
      p(.446,0),p(.534,.002),p(.58,.005,.016),p(.678,.006,.015),
      p(.721,.005,.001),p(.799,.007),p(.901,.017),p(1,.038+.026*(1-ease((y-.245)/.061))),p(1.118,.096)]
  })
  if(fine){
    press(b,black,rows,-q,0,2)
    press(b,b.ink,rows,-q,2,5)
    press(b,faceplate,rows,-q,5,6)
    press(b,sink,rows,-q,6,7)
    press(b,iron,rows,-q,7,8)
    press(b,b.ink,rows,-q,8,12)
    for(const j of [4,5]){
      const p=rows[j][6]
      const x=p[0]+q*.007,d=p[2]
      t.pipe(steel,[x,p[1],d-.003],[x,p[1],d+.002],.0038,8)
    }
  }else if(mid){
    const face=rows.map(v=>[v[0],v[2],v[4],v[6],v[8],v[10],v[12]])
    press(b,black,face,-q,0,1)
    press(b,b.ink,face,-q,1,2)
    press(b,ash,face,-q,2,4)
    press(b,b.ink,face,-q,4,6)
  }else{
    const rough=rows.map(v=>[v[0],v[4],v[12]])
    press(b,b.ink,rough,-q)
  }
}

// Splitter-fed brake duct. The narrow outer exit pulls air past the
// leading tyre edge. Inboard of its turning vane the heat exchanger
// and its slanted vanes are set further forward to take ram pressure.
function curtain(b:Car,q:number){
  const {mid,fine,t}=b
  const d=(x:number)=>2.185-.036*ease((x-.599)/.168)-.059*ease((x-.763)/.074)
  const at=(x:number,y:number,k:number):V=>[q*x,y,d(x)+k]
  const outline=[
    [.533,.213],[.59,.21],[.723,.209],[.765,.213],[.783,.224],
    [.792,.254],[.818,.411],[.818,.427],[.81,.442],[.787,.45],
    [.728,.451],[.649,.451],[.627,.445],[.616,.43],[.54,.239],
  ]
  const cuts=fine?outline:outline.filter((_,i)=>![1,3,5,7,9,10,12].includes(i))
  const rim=cuts.map(([x,y])=>{
    const p=(r:number,z:number)=>at(.702+r*(x-.702),.343+r*(y-.343),z)
    // Roll the outboard jamb into the side of the actual pressing.
    // The landing follows the wing instead of ending on its own
    // vertical box in front of the tyre. The inner flange is buried.
    const shoulder=ease((x-.697)/.117)
    const root:V=[q*(.678+(x-.702)*.872+.018*shoulder),.344+(y-.343)*1.152,1.979]
    // Pick up the lower half of the wing before turning into the
    // aperture. The upper edge is already proud of the arch hem.
    const draw=.016*ease((x-.722)/.059)*(1-ease((x-.785)/.059))
    const heel:V=[q*(.684+(x-.702)*1.041+.033*shoulder+draw),.347+(y-.343)*1.213,2.046-.038*shoulder]
    return [root,heel,p(1.16,-.039),p(1.071,-.012),p(1.014,-.002),
      p(1,-.003),p(.958,-.015),p(.925,-.033),p(.898,-.043)]
  })
  rim.push(rim[0])
  if(mid){
    press(b,b.ink,rim,q,0,3)
    press(b,aero,rim,q,3,4)
    press(b,blackened,rim,q,4,5)
    press(b,iron,rim,q,5,6)
    press(b,sink,rim,q,6,7)
    press(b,inner,rim,q,7,8)
  }else{
    const stock=rim.map(v=>[v[0],v[4],v[8]])
    press(b,b.ink,stock,q,0,1)
    press(b,seal,stock,q,1,2)
  }
  const well=mid?at(.704,.333,-.061):at(.711,.334,-.046)
  for(let i=1;i<rim.length;i++)t.face([rim[i-1][8],rim[i][8],well],inner,[q*.46,0,1])
  // Keep a tall, unobstructed bypass outboard of the primary vane.
  // The second blade turns the flow inboard. Three short inlets tap
  // that high-pressure side on the same pitch as the centre shutters.
  const blade=(ratio:number)=>{
    const shift=ratio===0?.017:.001
    const row=(u:number)=>{
      const x=.699-.04*ratio+.074*u+.0055*Math.sin(u*Math.PI)
      const y=.214+.256*u
      const tip=fine?.02*ease((u-.788)/.141)+.01*ease((.174-u)/.174):0
      const p=(r:number,k:number)=>at(x+r,y,k+shift-tip)
      return [p(-.022,-.102),p(-.012,-.031),p(-.004,-.012),p(.001,-.011),
        p(.006,-.016),p(.013,-.053),p(.016,-.097)]
    }
    const rows=(fine?[0,.079,.152,.469,.776,.864,.934]:[0,.934]).map(row)
    if(fine){
      press(b,inner,rows,-q,0,1)
      press(b,ratio?sink:brow,rows,-q,1,2)
      press(b,ratio?blackened:nickel,rows,-q,2,3)
      press(b,ratio?ash:faceplate,rows,-q,3,4)
      press(b,sink,rows,-q,4)
      for(const j of [0,rows.length-1])t.face(rows[j],seal,[0,j?1:-1,0])
    }else{
      const ribbon=rows.map(v=>[v[0],v[2],v[3],v[6]])
      press(b,sink,ribbon,-q,0,1)
      press(b,ratio?brow:iron,ribbon,-q,1,2)
      press(b,black,ribbon,-q,2)
      for(const j of [0,1])t.face(ribbon[j],seal,[0,j?1:-1,0])
    }
  }
  blade(0)
  if(!mid)return
  blade(1)
  for(const [i,h] of [.264,.32,.376].entries()){
    // Each return starts behind the inner reveal, crosses the root
    // of the second blade and ends inside the primary turning vane.
    const sweep=(h-.214)/.256
    const root=.515+.105*sweep,stop=.697+.074*sweep
    const rows=(fine?[0,.41,.733,1]:[0,1]).map(t=>{
      const x=root+(stop-root)*t
      const z=-.016-.014*t*t+(i===1?.004:0)
      return [at(x,h-.012,-.079),at(x,h-.0065,z-.004),
        at(x,h-.004,z),at(x,h-.001,z-.001),at(x,h+.004,-.074)]
    })
    if(fine){
      press(b,sink,rows,q,0,1)
      press(b,ash,rows,q,1,2)
      press(b,i===1?foil:matrix,rows,q,2,3)
      press(b,aero,rows,q,3,4)
    }else press(b,ash,rows.map(v=>[v[0],v[2],v[4]]),q)
  }
  if(!fine)return
  // The small oil cooler follows the inboard wall of each brake scoop.
  // Its pressed webs rake across the front face. Keep the other side
  // of the guide entirely open for the jet along the wheelhouse.
  for(let i=0;i<8;i++){
    const post=i===2||i===7
    const rib=(y:number)=>{
      const u=(y-.214)/.256
      const x=.554+.0141*i+.096*u
      const h=post?-.035:-.041
      const p=(dx:number,k:number)=>at(x+dx,y,k)
      return [p(-.006,-.079),p(-.003,h-.002),p(post?.004:.0005,h),p(.007,-.078)]
    }
    const wall=[rib(.232),rib(.329),rib(.438)]
    press(b,inner,wall,-q,0,1)
    press(b,post?brow:blackened,wall,-q,1,2)
    press(b,ash,wall,-q,2,3)
  }
}

// Pressure splitter with a raised middle and a downward kick at each
// corner. The two end fences turn back to the wheel instead of extending
// the entire front of the car with a flat lip.
function splitter(b:Car,q:number){
  const marks=[
    [0,2.195,.143,0],[.179,2.194,.143,0],[.375,2.193,.142,0],
    [.489,2.189,.14,.02],[.55,2.186,.136,.04],[.669,2.175,.135,.086],
    [.749,2.157,.137,.19],[.787,2.137,.139,.312],
    [.825,2.102,.143,.484],[.849,2.065,.148,.714],
    [.858,2.016,.159,.963],[.854,1.972,.174,1],
  ]
  const rows=(b.fine?marks:marks.filter((_,i)=>![1,4,7,10].includes(i))).map(([x,z,y,h])=>{
    const a=h*Math.PI*.5
    const p=(k:number,j:number):V=>[q*(x-k*Math.sin(a)),y+j,z-k*Math.cos(a)]
    return [p(.139,.009),p(.041,.001),p(.009,0),p(.001,.004),p(0,.012),
      p(.004,.016),p(.026,.018),p(.085,.027),p(.123,.078)]
  })
  if(b.mid){
    press(b,black,rows,q,0,3)
    press(b,manganese,rows,q,3,5)
    press(b,sink,rows,q,5,6)
    press(b,faceplate,rows,q,6,7)
    press(b,aero,rows,q,7,8)
  }else{
    const cold=rows.map(a=>[a[0],a[2],a[5],a[8]])
    press(b,black,cold,q,0,2)
    press(b,iron,cold,q,2,3)
  }
  const tip=rows.at(-1)!
  for(let i=1;i<tip.length-1;i++)b.t.face([tip[0],tip[i],tip[i+1]],coal,[0,0,-1])
  if(!b.mid)return
  const wall=(x:number,z:number,h:number,height:number,a:number)=>{
    const p=(k:number,y:number):V=>[q*(x-k*Math.cos(a)),h+y,z-k*Math.sin(a)]
    return [p(.002,0),p(0,height-.003),p(.003,height),p(.007,height),p(.012,0)]
  }
  const fence=[wall(.766,2.138,.15,.013,.52),wall(.809,2.103,.155,.035,.37),
    wall(.832,2.047,.157,.059,.16),wall(.835,2.003,.17,.035,.018),wall(.833,1.985,.173,.012,0)]
  press(b,cast,fence,q,0,2)
  press(b,brow,fence,q,2,3)
  press(b,black,fence,q,3,4)
  for(const i of [0,4])b.t.face(fence[i],seal,[0,0,i?-1:1])
}

export function coupeEnds(b:Car,q:number,shell:{back:V[],front:V[]}){
  for(const s of sides){
    lid(b,q,s,s>0?shell.front:shell.back)
    if(s>0)splitter(b,q)
    optics(b,s,q)
  }
  mouth(b,q)
  valance(b,q)
}
