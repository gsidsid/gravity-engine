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

// A low, full-width charge-air gallery behind the bumper. The shell
// is drawn back onto the crash beam at the bottom. All three shutter
// pivots sit behind the inner bevel, on twin pressed magnesium yokes.
function mouth(b:Car,q:number){
  const {mid,fine,t}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[
    [0,.223],[.312,.223],[.454,.223],[.49,.224],[.501,.226],
    [.511,.232],[.518,.243],[.538,.319],[.561,.404],[.56,.421],
    [.554,.432],[.541,.439],[.526,.441],[.392,.441],[.154,.441],[0,.441],
  ]
  const path=fine?lip:lip.filter((_,i)=> (mid?[0,2,4,6,8,10,12,13,15]:[0,2,6,8,10,12,15]).includes(i))
  const back=(y:number)=>2.1235+.00775*ease((y-.33)/.089)
  const throat=path.map(([x,y])=>{
    const upper=ease((y-.286)/.118)
    const p=(u:number,v:number,z:number)=>front(x*u,.332+(y-.332)*v,z-.034*x*x)
    const floor=.332+.841*(y-.332)
    return [p(1.104,1.5,2.075),p(1.074,1.389,2.149),
      p(1.036,1.223,2.177),p(1.019,1.11,2.185+upper*.004),
      p(1,1,2.184+upper*.004),p(.985,.954,2.18+upper*.003),
      p(.976,.932,2.166),p(.956,.895,2.145),front(x*.943,floor,back(floor))]
  })
  if(mid){
    press(b,b.ink,throat,q,0,3)
    press(b,faceplate,throat,q,3,4)
    press(b,brow,throat,q,4,5)
    press(b,iron,throat,q,5,6)
    press(b,coal,throat,q,6,8)
  }else{
    const stock=throat.map(v=>[v[0],v[3],v[5],v[8]])
    press(b,b.ink,stock,q,0,1)
    press(b,iron,stock,q,1,3)
  }
  const base=front(0,.334,back(.334))
  for(let j=1;j<throat.length;j++)t.face([base,throat[j-1][8],throat[j][8]],seal,[0,0,1])

  // The blade has a rolled leading edge and a darker underside. The
  // front edge recedes towards the end pivots to keep a single clean
  // light line at oblique views. No crossing fins across the opening.
  for(const [i,h] of (mid?[.264,.32,.376]:[.282,.368]).entries()){
    const span=.488+.245*(h-.225)
    const section=(u:number)=>{
      const x=span*u,head=2.158-.014*u*u+.002*i
      const p=(dy:number,z:number)=>front(x,h+dy,z)
      return [p(-.017,2.107),p(-.011,head-.008),p(-.007,head-.001),p(-.003,head),
        p(.001,head-.0007),p(.005,head-.006),p(.018,2.108)]
    }
    const rows=(fine?[0,.32,.592,.704,.819,1]:mid?[0,.666,1]:[0,1]).map(section)
    if(fine){
      press(b,coal,rows,q,0,2)
      press(b,i===1?brow:cast,rows,q,2,4)
      press(b,faceplate,rows,q,4,5)
      press(b,black,rows,q,5)
    }else{
      const short=rows.map(v=>[v[0],v[2],v[4],v[6]])
      press(b,coal,short,q,0,1)
      press(b,cast,short,q,1,2)
      press(b,iron,short,q,2)
    }
  }
  if(fine){
    // The exposed strip of condenser is some 48 mm behind the frame.
    // The lower crimp disappears under the flared bottom reveal.
    for(let i=0;i<15;i++){
      const x=.016+i*.031,y=.414
      const fin=(h:number,d:number)=>[front(x-.008,h,d-.011),
        front(x-.001,h,d+.005),front(x+.002,h,d+.005),front(x+.008,h,d-.011)]
      press(b,i%5?black:iron,[fin(.24,2.124),fin(.333,2.126),fin(y,2.131)],-q)
    }
  }

  // Boxed upright. Its foot engages the splitter while its upper end
  // turns into the return under the light. The blade trunnions remain
  // visible on the outboard side of the raised edge.
  const tie=(height:number,x:number,r:number)=>{
    const p=(k:number,z:number)=>front(x+k*r,height,z)
    return [p(-1,2.11),p(-.832,2.15),p(-.38,2.175),p(-.246,2.178),
      p(.183,2.178),p(.538,2.174),p(1,2.145),p(1,2.112)]
  }
  const uprights=[tie(.208,.327,.043),tie(.251,.332,.027),tie(.399,.351,.024),tie(.449,.354,.036)]
  if(mid){
    press(b,seal,uprights,-q,0,2)
    press(b,iron,uprights,-q,2,4)
    press(b,faceplate,uprights,-q,4,6)
    press(b,black,uprights,-q,6)
    if(fine)for(const [x,y] of [[.33,.243],[.352,.414]]){
      t.pipe(steel,front(x,y,2.171),front(x,y,2.1791),.0037,8)
    }
    // The short-range radar sits under a shield rather than a bright
    // tile on the leading edge. The pocket has a black elastomer seat.
    const mount=(x:number)=>{
      const p=(y:number,d:number)=>front(x,y,d-.005*(x/.087)**2)
      return [p(.36,2.107),p(.372,2.157),p(.378,2.165),p(.405,2.165),
        p(.416,2.171),p(.422,2.142),p(.436,2.111)]
    }
    const rows=[mount(0),mount(.073),mount(.087)]
    press(b,iron,rows,q,0,2)
    press(b,orbit,rows,q,2,3)
    press(b,faceplate,rows,q,3)
    t.face(rows[2],seal,[q,0,0])
  }else press(b,iron,[uprights[0],uprights[3]].map(v=>[v[0],v[2],v[5],v[7]]),-q)
  curtain(b,q)
}

// Splitter-fed brake duct. The narrow outer exit pulls air past the
// leading tyre edge. Inboard of its turning vane the heat exchanger
// and its slanted vanes are set further forward to take ram pressure.
function curtain(b:Car,q:number){
  const {mid,fine,t}=b
  const d=(x:number)=>2.193-.042*ease((x-.594)/.194)-.033*ease((x-.738)/.099)
  const at=(x:number,y:number,k:number):V=>[q*x,y,d(x)+k]
  const outline=[
    [.555,.207],[.605,.207],[.724,.215],[.763,.221],[.779,.234],
    [.788,.259],[.819,.422],[.819,.45],[.811,.464],[.793,.472],
    [.738,.476],[.656,.478],[.645,.474],[.638,.462],[.562,.239],
  ]
  const cuts=fine?outline:outline.filter((_,i)=>![1,3,5,7,9,10,12].includes(i))
  const rim=cuts.map(([x,y])=>{
    const p=(r:number,z:number)=>at(.702+r*(x-.702),.343+r*(y-.343),z)
    const root:V=[q*(.678+(x-.702)*.872),.348+(y-.343)*1.168,1.998]
    return [root,p(1.135,-.028),p(1.062,-.006),p(1.012,-.001),
      p(1,-.002),p(.972,-.009),p(.898,-.034),p(.879,-.049)]
  })
  rim.push(rim[0])
  if(mid){
    press(b,b.ink,rim,q,0,3)
    press(b,faceplate,rim,q,3,4)
    press(b,iron,rim,q,4,6)
    press(b,seal,rim,q,6,7)
  }else{
    const stock=rim.map(v=>[v[0],v[3],v[7]])
    press(b,b.ink,stock,q,0,1)
    press(b,seal,stock,q,1,2)
  }
  const well=at(.708,.342,-.054)
  for(let i=1;i<rim.length;i++)t.face([rim[i-1][7],rim[i][7],well],seal,[q*.46,0,1])
  const row=(u:number)=>{
    const x=.686+.072*u+.005*Math.sin(u*Math.PI),y=.212+.264*u
    const p=(offset:number,k:number)=>at(x+offset,y,k)
    return [p(-.023,-.081),p(-.008,-.006),p(-.003,.006),p(.003,.008),p(.006,.006),p(.019,-.078)]
  }
  const vane=(fine?[0,.099,.283,.572,.86,1]:[0,.476,1]).map(row)
  press(b,faceplate,vane,-q,0,2)
  press(b,mid?brow:coal,vane,-q,2,4)
  press(b,coal,vane,-q,4,5)
  for(const i of [0,vane.length-1])t.face(vane[i],seal,[0,i?1:-1,0])
  if(!mid)return
  // Offset brake bleed in the lee of the vertical vane. The vanes
  // align with the cassette inboard but stop short of the bypass slot.
  for(const [i,u] of [.201,.476,.763].entries()){
    const v=(f:number)=>{
      const x=.576+.081*u+.094*f
      const y=.211+.225*u
      const p=(h:number,z:number)=>at(x,y+h,z-.006*f)
      return [p(-.013,-.073),p(-.006,-.027),p(-.003,-.024),p(.003,-.024),p(.017,-.072)]
    }
    const blade=fine?[v(0),v(.533),v(1)]:[v(0),v(1)]
    press(b,coal,blade,q,0,2)
    press(b,i===1?brow:cast,blade,q,2,3)
    press(b,iron,blade,q,3)
    for(const j of [0,blade.length-1])t.face(blade[j],seal,[j?q:-q,0,0])
  }
}

// Pressure splitter with a raised middle and a downward kick at each
// corner. The two end fences turn back to the wheel instead of extending
// the entire front of the car with a flat lip.
function splitter(b:Car,q:number){
  const marks=[
    [0,2.195,.143,0],[.179,2.194,.143,0],[.375,2.193,.142,0],
    [.489,2.19,.14,.02],[.55,2.188,.136,.04],[.669,2.181,.135,.086],
    [.749,2.164,.137,.19],[.787,2.144,.139,.312],
    [.825,2.109,.143,.484],[.849,2.068,.148,.714],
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
    press(b,faceplate,rows,q,3,5)
    press(b,coal,rows,q,5,7)
    press(b,b.ink,rows,q,7,8)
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
