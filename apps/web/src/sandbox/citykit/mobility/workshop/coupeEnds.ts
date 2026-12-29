import { type Car, seal, iron, steel, sides, alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { end, front as longitudinal, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { flint, silver, orbit, cast } from './marqueShell'
import { coal } from './shop'
import { coupeBadge } from './coupePlan'
import { optics } from './coupeOptics'
import { lid } from './coupeReturns'
import { ease } from './gtPlan'
// One draw behind the chin, with a narrow leading return and a deeper
// pressure face. The aperture is continuous through the centre. The
// lower corners tighten into the curved ends of the induction plenum.
function mouth(b:Car,q:number){
  const {mid,fine,t}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[
    [0,.215],[.318,.212],[.431,.216],[.491,.224],[.537,.245],[.577,.281],
    [.606,.321],[.615,.349],[.611,.373],[.595,.401],[.563,.427],[.515,.446],
    [.467,.455],[.302,.472],[.152,.481],[0,.482],
  ]
  const path=(fine?lip:lip.filter((_,i)=>![2,5,8,10,12,14].includes(i)))
  const throat=path.map(([x,y])=>{
    const p=(dx:number,dy:number,z:number)=>front(x*dx,.342+(y-.342)*dy,z-.028*x*x)
    return [p(1.046,1.126,2.079),p(1.021,1.091,2.177),p(1.009,1.043,2.192),
      p(1,1,2.196),p(.99,.955,2.193),p(.974,.928,2.185),
      p(.954,.884,2.164),front(x*.948,.342+(y-.342)*.872,2.149-.009*x*x)]
  })
  press(b,b.ink,throat,q,0,3)
  press(b,black,throat,q,3,5)
  press(b,iron,throat,q,5,6)
  press(b,coal,throat,q,6,7)
  const base=front(0,.343,2.149)
  for(let j=1;j<throat.length;j++)t.face([base,throat[j-1][7],throat[j][7]],seal,[0,0,1])
  if(!mid)return
  // Form the heel and the tip of each foil at different depths so the
  // fins behind them remain visible along oblique rays.
  for(let i=0;i<(fine?6:4);i++){
    const h=.262+i*(fine?.031:.049)
    const x=.587-1.23*Math.abs(h-.342)
    const wing=(u:number)=>{
      const pt=(v:number,z:number)=>front(u,h+v,z-.028*u*u)
      return [pt(-.008,2.144),pt(-.006,2.171),pt(-.003,2.177),
        pt(0,2.178),pt(.003,2.176),pt(.009,2.146)]
    }
    const span=(fine?[0,.119,.263,.391,x]:[0,.191,.384,x]).map(wing)
    press(b,coal,span,q,0,2)
    press(b,i===0||i===5?steel:cast,span,q,2,4)
    press(b,iron,span,q,4,5)
    t.face(span.at(-1)!,coal,[q,0,0])
  }
  if(fine){
    for(let i=0;i<22;i++){
      const x=.0125+i*.025
      const base=Math.max(.242,.258+(x-.43)*.8)
      const top=Math.min(.441-.03*x,.421-(x-.435)*.735)
      const z=2.149-.009*x*x
      const rib=(y:number)=>[front(x-.005,y,z-.004),front(x-.001,y,z+.006),
        front(x+.002,y,z+.006),front(x+.007,y,z-.004)]
      press(b,i%6===0?cast:iron,[rib(base),rib(top)],-q)
    }
    for(const x of [.125,.399])t.pipe(flint,front(x,.239,2.154),front(x,.435,2.154),.0047,7)
  }
  // The outboard curtain turns back into the wheelhouse. Its tail is
  // keyed into the fixed wing, even where the lower flank pulls in.
  const channel=[
    [.627,.225,2.177],[.678,.214,2.169],[.738,.218,2.156],[.775,.236,2.14],
    [.797,.291,2.124],[.812,.394,2.108],[.813,.46,2.106],
    [.796,.478,2.119],[.724,.49,2.166],[.703,.48,2.173],
  ]
  const cuts=(fine?channel:channel.filter((_,j)=>![1,3,5,7].includes(j)))
  const rim=cuts.map(([x,y,z])=>{
    const pt=(h:number,d:number)=>front(.737+h*(x-.737),.351+h*(y-.351),z+d)
    const end=front(.703+(x-.737)*.854,.352+(y-.351)*1.253,1.989)
    return [end,pt(1.142,-.012),pt(1.062,.001),pt(1,.002),pt(.902,-.016),pt(.891,-.035)]
  })
  // The pressed skin of both recesses overlaps the same fixed beam.
  // Bring the swept corner back inside the front fender width before
  // it approaches the steering envelope.
  rim.push(rim[0])
  press(b,b.ink,rim,q,0,2)
  press(b,flint,rim,q,2,3)
  press(b,iron,rim,q,3,4)
  press(b,coal,rim,q,4,5)
  const well=front(.735,.348,2.095)
  for(let i=1;i<rim.length;i++)t.face([rim[i-1][5],rim[i][5],well],seal,[q,0,1])
  for(let i=0;i<3;i++){
    const f=.156+i*.323
    const row=(u:number)=>{
      const x=.635+.078*f+u*(.14-.031*f)
      const y=.24+.233*f+.008*u
      const z=2.163-.046*u-.01*u*u
      return [front(x,y-.007,z-.044),front(x,y-.004,z),front(x,y+.003,z),front(x,y+.016,z-.055)]
    }
    const bars=[row(0),row(.53),row(1)]
    press(b,cast,bars,q,0,1)
    press(b,i===2?silver:flint,bars,q,1,2)
    press(b,coal,bars,q,2,3)
  }
}

function floorEdge(b:Car,q:number,s:number){
  const front=s>0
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
  press(b,front?b.ink:iron,rows,q*s,4,5)
  const v=rows.at(-1)!
  for(let j=1;j+1<v.length;j++)b.t.face([v[0],v[j],v[j+1]],black,[0,0,-s])
  if(!front&&b.mid){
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
  // The measured mark fits the original lamp datum. Keep a straight
  // landing under the inlay, then draw it into the central crosspiece.
  insert(b,front?b.ink:coal,p(0,coupeBadge(s),front?2.182:2.178),axis,
    front?.284:.337,front?.127:.129,.016,.113,mid?.008:0)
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
