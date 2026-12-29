import { type Car, seal, iron, steel, sides, alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { end, front as longitudinal, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { flint, orbit, cast } from './marqueShell'
import { coal } from './shop'
import { coupeBadge } from './coupePlan'
import { optics } from './coupeOptics'
import { lid } from './coupeReturns'
import { ease } from './gtPlan'
const brow=metal.satin(0x3c474c),faceplate=metal.satin(0x263034)

// One radiator behind a low upper sill. The inboard edges of the brake
// ducts sit on the same rake as the cooler cheeks. Give the two draws a
// common leading line but a different depth behind the lip.
function mouth(b:Car,q:number){
  const {mid,fine,t}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[
    [0,.206],[.209,.204],[.389,.201],[.478,.201],[.499,.203],
    [.514,.21],[.521,.221],[.542,.287],[.584,.416],[.586,.436],
    [.581,.449],[.569,.457],[.541,.461],[.373,.466],[.146,.467],[0,.467],
  ]
  const path=fine?lip:lip.filter((_,i)=>![1,3,5,7,9,11,14].includes(i))
  const throat=path.map(([x,y])=>{
    const a=ease((y-.216)/.222)
    const p=(dx:number,dy:number,z:number)=>front(x*dx,.338+(y-.338)*dy,z-(.025+.017*a)*x*x)
    return [p(1.058,1.221,2.074),p(1.035,1.152,2.165),p(1.02,1.078,2.188),
      p(1.006,1.031,2.195),p(1,1,2.196),p(.989,.953,2.191),
      p(.968,.909,2.176),p(.954,.878,2.163),front(x*.948,.338+(y-.338)*.853,2.149-.009*x*x)]
  })
  if(mid){
    press(b,b.ink,throat,q,0,3)
    press(b,seal,throat,q,3,4)
    press(b,brow,throat,q,4,5)
    press(b,iron,throat,q,5,6)
    press(b,coal,throat,q,6,8)
  }else{
    const stock=throat.map(v=>[v[0],v[3],v[5],v[8]])
    press(b,b.ink,stock,q,0,1)
    press(b,iron,stock,q,1,3)
  }
  const base=front(0,.337,2.149)
  for(let j=1;j<throat.length;j++)t.face([base,throat[j-1][8],throat[j][8]],seal,[0,0,1])
  // Aft-shifted tips draw each foil back under the stamped perimeter.
  // Keep the clean air side darker than the leading edges of the slots.
  const count=fine?6:mid?4:2
  for(let i=0;i<count;i++){
    const h=mid?.262+i*(fine?.031:.049):.287+i*.099
    const x=.481+.302*(h-.218)
    const wing=(u:number)=>{
      const r=ease((u-.345)/.207),p=(v:number,z:number)=>front(u,h+v+.003*r,z-.028*u*u)
      return [p(-.009,2.144),p(-.004,2.172),p(-.0019,2.177),
        p(.001,2.178),p(.0031,2.176),p(.011,2.146)]
    }
    const span=(fine?[0,.104,.243,.337,.423,x]:[0,.27,x]).map(wing)
    if(mid){
      press(b,coal,span,q,0,2)
      press(b,i===0||i===count-1?brow:cast,span,q,2,4)
      press(b,faceplate,span,q,4,5)
    }else{
      press(b,iron,span.map(v=>[v[0],v[3],v[5]]),q)
    }
    t.face(span.at(-1)!,coal,[q,0,0])
  }
  if(fine){
    for(let i=0;i<24;i++){
      const x=.0115+i*.022
      const y0=Math.max(.229,.226+(x-.487)*3.04)
      const y1=.444-.032*x*x
      const z=2.149-.009*x*x
      const rib=(y:number)=>[front(x-.005,y,z-.004),front(x-.001,y,z+.004),
        front(x+.002,y,z+.004),front(x+.007,y,z-.004)]
      press(b,i%7===0?cast:iron,[rib(y0),rib(y1)],-q)
    }
  }
  if(mid){
    // Stamped ties for the adjustable shutters: two fasteners per stay
    // sit in the top and bottom folds, behind the leading pressure edge.
    for(const x of [.117,.426]){
      const stay=(y:number,r:number)=>{
        const pt=(k:number,z:number)=>front(x+k*r,y,z-.021*x*x)
        return [pt(-1,2.145),pt(-.67,2.172),pt(-.45,2.18),pt(.41,2.18),
          pt(.75,2.173),pt(1,2.145)]
      }
      const blade=[stay(.225,.014),stay(.271,.008),stay(.389,.008),stay(.454,.013)]
      press(b,seal,blade,-q,0,2)
      press(b,iron,blade,-q,2,3)
      press(b,faceplate,blade,-q,3,5)
      if(fine)for(const y of [.239,.432]){
        const z=2.18-.021*x*x
        t.pipe(steel,front(x,y,z-.003),front(x,y,z+.0013),.0037,6)
      }
    }
    // Surface of the flush forward-range aperture and the folded
    // mounting saddle beneath the badge. Preserve fan flow below it.
    const mount=(x:number)=>{
      const u=x/.084
      const p=(y:number,d:number)=>front(x,y+.007*u*u,d-.004*u*u)
      return [p(.384,2.141),p(.391,2.179),p(.396,2.182),p(.443,2.182),
        p(.448,2.179),p(.456,2.146)]
    }
    const mountRows=[mount(0),mount(.066),mount(.084)]
    press(b,iron,mountRows,q,0,2)
    press(b,orbit,mountRows,q,2,3)
    press(b,iron,mountRows,q,3,5)
    t.face(mountRows[2],seal,[q,0,0])
  }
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
  for(let i=0;i<(fine?6:4);i++){
    const u=fine?i*.159:i*.26
    const v=(f:number)=>{
      const x=.59+.066*u+.092*f
      const y=.243+.225*u+.018*f
      const p=(h:number,z:number)=>at(x,y+h,z)
      return [p(-.009,-.072),p(-.003,-.019),p(.001,-.018),p(.012,-.072)]
    }
    const blade=[v(0),v(.41),v(1)]
    press(b,coal,blade,q,0,1)
    press(b,i===0?brow:cast,blade,q,1,2)
    press(b,iron,blade,q,2,3)
    for(const j of [0,2])t.face(blade[j],seal,[j?q:-q,0,0])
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

function floorEdge(b:Car,q:number,s:number){
  if(s>0)return splitter(b,q)
  const cuts=[
    [0,2.194,.164],[.213,2.192,.16],[.47,2.182,.152],
    [.656,2.159,.151],[.762,2.128,.152],[.814,2.093,.157],
    [.842,2.049,.161],[.848,1.973,.179],
  ]
  if(!b.mid)cuts.splice(4,1)
  const rows=cuts.map(([x,z,y])=>{
    const at=(r:number,h:number,c:number):V=>[q*(x+r),y+h,s*(z-c*(1-.83*ease((2.097-z)/.127)))]
    return [at(0,-.012,.158),at(x*.031,-.016,.011),
      at(x*.044,-.007,.001),at(x*.046,.018,.004),
      at(x*.039,.026,.016),at(-x*.051,.054,.148)]
  })
  press(b,black,rows,q*s,0,3)
  press(b,flint,rows,q*s,3,4)
  press(b,iron,rows,q*s,4,5)
  const v=rows.at(-1)!
  for(let j=1;j+1<v.length;j++)b.t.face([v[0],v[j],v[j+1]],black,[0,0,-s])
  if(b.mid){
    for(const x of [.253,.508,.712]){
      const h=x>.65?.084:.072
      b.t.loft(flint,[[-2.182,.009,h*.521,.004,q*x,.2],[-2.151,.014,h,.005,q*x,.212],
        [-2.031,.013,h*.886,.006,q*x,.215],[-1.981,.009,h*.671,.003,q*x,.207]],[0,0,0],longitudinal)
    }
  }
}

// The exit plenums between the tail lamps and diffuser share a fine
// rolled perimeter. The hot side and cold side each carry an open bank
// of vanes. The deck-mounted lamps hard mount to the lip above them.
function tail(b:Car,q:number){
  const at=(u:number,v:number,d:number):V=>{
    const t=u*u
    return [q*(.272+u*.519+.032*v),.319+.019*t+v*(.157-.041*t),-2.143+t*t*.037-d]
  }
  const cuts=b.fine?9:b.mid?6:3
  const rows=Array.from({length:cuts+1},(_,i)=>{
    const u=i/cuts
    return [at(u,-.081,-.065),at(u,-.034,.043),at(u,.041,.046),
      at(u,.094,.005),at(u,.93,.005),at(u,.973,.037),
      at(u,1.051,.043),at(u,1.142,-.057)]
  })
  press(b,b.ink,rows,-q,0,1)
  press(b,black,rows,-q,1,3)
  press(b,coal,rows,-q,3,4)
  press(b,iron,rows,-q,4,5)
  press(b,flint,rows,-q,5,6)
  press(b,b.ink,rows,-q,6,7)
  for(const i of [0,cuts]){
    const v=rows[i],n:V=[i?q:-q,0,0]
    for(const [j,h,k] of [[0,1,3],[1,2,3],[0,3,7],[3,4,7],[4,5,7],[5,6,7]])
      b.t.face([v[j],v[h],v[k]],iron,n)
  }
  if(!b.mid)return
  const count=b.fine?19:9
  for(let i=1;i<=count;i++){
    const u=i/(count+1)
    const row=(v:number)=>{
      const w=u+.027*v
      return [at(w-.009,v,-.011),at(w-.006,v,.026),at(w+.002,v,.029),at(w+.009,v,-.004)]
    }
    const blade=[row(.017),row(.969)]
    press(b,black,blade,q,0,1)
    press(b,i%4?iron:flint,blade,q,1,2)
    press(b,black,blade,q,2,3)
  }
}

function fascia(b:Car,s:number){
  const {mid,fine,t}=b,front=s>0,axis=end(s)
  const p=(x:number,y:number,d:number):V=>[x,y,d*s]
  if(!front){
    insert(b,seal,p(0,.452,2.167),axis,.517,.209,.024,.117,mid?.009:0)
    insert(b,metal.enamel(0xd4d0bb),p(0,.452,2.176),axis,.456,.17,.009,.029,mid?.004:0)
    if(mid)for(const q of sides){
      insert(b,iron,p(q*.147,.551,2.184),axis,.078,.023,.005,.044)
      if(fine)pin(b,p(q*.241,.473,2.169),axis,.008,alloy)
    }
    if(fine){
      insert(b,cast,p(0,.564,2.187),axis,.073,.042,.011,.049,.005)
      t.pipe(orbit,p(0,.564,2.184),p(0,.564,2.195),.011,12)
    }
  }
  // The front badge seats directly in the continuous lamp pressing.
  if(!front)insert(b,coal,p(0,coupeBadge(s),2.178),axis,.337,.129,.016,.113,mid?.008:0)
}

export function coupeEnds(b:Car,q:number,shell:{back:V[],front:V[]}){
  for(const s of sides){
    lid(b,q,s,s>0?shell.front:shell.back)
    if(q>0)fascia(b,s)
    floorEdge(b,q,s)
    optics(b,s,q)
  }
  mouth(b,q)
  tail(b,q)
}
