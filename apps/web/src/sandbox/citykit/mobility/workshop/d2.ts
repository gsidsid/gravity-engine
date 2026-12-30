import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { front, shell, flank, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast, flint, paint, silver } from './marqueShell'
import { coal, scrub } from './shop'
import { d2Wheels } from './d2Wheels'
import { d2Cab } from './d2Cab'
import { d2Ends } from './d2Ends'
import { d2Tasks } from './d2Tasks'
import { d2Ink } from './d2Plan'

// A 3.76 m ladder frame with two deep channels and a sealed traction
// sled between the axles. Springs and upper radius arms run inboard of
// the wheel tubs. The transfer box is protected by an upswept shoe.
function ladder(b:Car){
  const {t,mid,fine}=b
  shell(b,cast,[[-1.297,.495,.381,.618,.084,.025],[-1.105,.696,.336,.636,.079,.036],
    [.928,.709,.333,.634,.08,.031],[1.276,.527,.402,.62,.041,.032]])
  for(const y of [.471,.811])for(const z of b.axles)
    t.box(coal,[0,y,z],[y<.5?.991:.839,.113,.192],mid?.023:0)
  for(const q of sides){
    const x=.278*q
    t.loft(iron,[[-2.763,.075,.086,.021,x,.527],[-2.308,.086,.127,.024,x,.533],
      [-1.368,.085,.132,.026,x,.534],[1.361,.084,.129,.026,x,.528],
      [2.298,.085,.121,.024,x,.525],[2.724,.074,.088,.018,x,.547]],[0,0,0],front)
    // A narrow axle tube and boot at the inner end of each upright.
    for(const z of b.axles){
      const a=(u:number,y:number,l:number):V=>[q*u,y,z+Math.sign(z)*l]
      t.box(coal,a(.292,.727,0),[.165,.361,.197],mid?.026:0)
      t.pipe(iron,a(.195,.41,0),a(.732,.402,0),.092,mid?12:7)
      if(!mid)continue
      const s=flank(q)
      t.beam(flint,a(.346,.43,.028),a(.31,.628,-.655),.073,.071,.012)
      t.beam(iron,a(.389,.425,.018),a(.298,.623,.514),.059,.065,.014)
      t.pipe(steel,a(.317,.461,-.171),a(.31,.743,.087),.037,fine?12:8)
      t.pipe(cast,a(.313,.605,-.033),a(.306,.92,.26),.058,fine?14:8)
      if(fine){
        t.turn(seal,a(.421,.411,0),[[-.031,.088],[-.01,.101],[.038,.108],[.061,.095],
          [.069,.106],[.091,.097],[.1,.108],[.12,.101],[.135,.096],[.151,.085]],14,s)
        t.pipe(flint,a(.596,.405,0),a(.683,.405,0),.113,16)
        pin(b,a(.368,.527,.481),s,.018,steel)
      }
    }
  }
  if(mid){
    shell(b,flint,[[.81,.418,.326,.401,.018,.015],[1.114,.441,.323,.451,.018,.014],
      [1.511,.387,.412,.501,.015,.018]])
    for(const z of [-.914,-.24,.493])
      t.box(iron,[0,.353,z],[1.379,.061,.09],.012)
  }
}

// Separate pressed wings over the portal drives. The return continues
// all the way to the dark inboard liner. Cross-section rolls outward
// above the rim and tightens where the stone guard comes down.
function wing(b:Car,s:number,z:number){
  const {t,fine,mid,r}=b
  const n=fine?32:mid?18:10
  const v:V[]=[]
  const surface:V[][]=[]
  const apron:V[][]=[]
  const hand:V=[s,0,0]
  for(let i=-1;i<=n+1;i++){
    const a=Math.PI*Math.min(1,Math.max(i/n,0))
    const l=-Math.cos(a),h=Math.sin(a),k=h*h
    const y=i>=0&&i<=n?r:.338
    const p=(x:number,d:number):V=>[x*s,y+d*h,z+d*l]
    const wide=.996+.055*k
    const line=mid?[
      p(.318,.483),p(wide-.056,.483),p(wide-.012,.483),p(wide+.007,.499),
      p(wide+.008,.526),p(wide+.002,.531),p(wide+.003,.548),
      p(wide-.005,.574),p(wide-.024,.591),p(.931,.607),p(.816,.612),
    ]:[p(.318,.483),p(wide-.014,.483),p(wide+.008,.514),p(wide,.573),p(.816,.612)]
    surface.push(line)
    v.push(line[0])
    const foot=p(.917,.593)
    const cap:V=[s*.906,1.079,foot[2]]
    if(i>=0&&i<=n)apron.push([p(.351,.593),foot,cap,[.356*s,cap[1],cap[2]]])
    else {
      const inward:V=[0,-1,0]
      const heel:V=[s*.908,.338,z+.543*l]
      for(let j=0;j<line.length;j++)t.face([heel,line[j],line[(j+1)%line.length]],iron,inward)
    }
  }
  if(mid){
    press(b,seal,surface,-s,0,2)
    press(b,coal,surface,-s,2,5)
    press(b,flint,surface,-s,5,6)
    press(b,cast,surface,-s,6,9)
    press(b,iron,surface,-s,9,10)
  }else{
    press(b,seal,surface,-s,0,1)
    press(b,cast,surface,-s,1,4)
  }
  // The panel deliberately follows the outer structural radius,
  // leaving the lock sweep and the centre of the quadrant open.
  press(b,iron,apron,-s,0,1)
  press(b,z<0?cast:b.ink,apron,-s,1,2)
  press(b,coal,apron,-s,2,3)
  for(let j=1;j<v.length;j++){
    const k=(p:V):V=>[p[0],.313,p[2]]
    if(j>1&&j<v.length-1)sheet(b,seal,v[j-1],v[j],k(v[j]),k(v[j-1]),hand)
  }
  for(const i of [0,apron.length-1]){
    const [l,a,c,d]=apron[i]
    t.face([l,a,c,d],cast,[0,0,i?1:-1])
    const dir=i?1:-1
    const plate=(x:number,y:number,u:number):V=>[s*x,y,z+dir*(.58+u)]
    if(!mid)continue
    t.beam(iron,plate(.397,.976,-.01),plate(.835,.571,-.01),.077,.073)
    // Individual sacrificial flaps are narrower than the fender, with
    // an elastomer return, serrated pinch plate and replaceable foot.
    if(!i){
      t.box(seal,plate(.724,.335,-.044),[.376,.17,.049])
      t.beam(steel,plate(.555,.37,-.021),plate(.927,.37,-.021),.019,.029)
      t.beam(coal,plate(.567,.263,-.041),plate(.944,.263,-.041),.029,.033)
    }
    if(fine)for(const k of [2,5,8,11,14]){
      const a=Math.PI*k/n,u=i?1:-1,x=.999+.055*Math.sin(a)**2
      pin(b,[s*x,r+.542*Math.sin(a),z+u*.542*Math.cos(a)],flank(s),.009,steel)
    }
  }
}

// The lower sill is a replaceable twin-tube slider. The outside bar
// clears both tyre sweeps with the cab mounted on its soft bushes.
function steps(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  for(const z of [-.519,.186,1.018]){
    t.beam(iron,p(.617,.539,z),p(1.021,.428,z),.082,.082,fine?.012:0)
    if(mid)t.beam(flint,p(.858,.597,z),p(.987,.438,z+.11),.053,.038,.006)
  }
  t.pipe(coal,p(1.03,.423,-.723),p(1.03,.423,1.212),.049,fine?16:8)
  if(!mid)return
  t.pipe(steel,p(.933,.444,-.69),p(.933,.444,1.199),.036,10)
  for(const [a,z] of [[-.591,.096],[.343,1.139]]){
    const c=(a+z)/2
    t.box(flint,p(.964,.463,c),[.201,.037,z-a],.009)
    t.beam(steel,p(1.058,.481,a+.045),p(1.058,.481,z-.045),.019,.017)
    if(fine){
      const count=13
      for(let j=1;j<count;j++){
        const v=a+(z-a)*j/count
        t.beam(j%4===3?flint:iron,p(.907,.481,v),p(1.027,.481,v+.021),.015,.01)
      }
      scrub(b,p(1.0645,.463,c),flank(s),.417,.017,a<0?32:19)
    }
  }
  for(const z of [-.704,1.195])pin(b,p(1.079,.423,z),flank(s),.016,silver)
}

export function d2(car:Car,panels=false){
  if(car.model!==3)throw Error('D2 needs paired portal drives')
  const b={...car,ink:paint(d2Ink,.328),accent:paint(0xd4bc78,.354),livery:flint}
  if(!panels)ladder(b)
  for(const s of sides){
    for(const z of b.axles)wing(b,s,z)
    steps(b,s)
  }
  d2Cab(b)
  d2Tasks(b)
  d2Ends(b)
  if(!panels)d2Wheels(b)
}
