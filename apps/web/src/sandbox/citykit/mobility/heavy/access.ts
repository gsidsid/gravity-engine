import { type V, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { amber, end, flank, front, hydraulic, insert, oil, pin, shell } from './form'

type Cell={ x:number; w:number; z:number; nose:number; cut:number; rake:number }
const reflection=metal.glass(0x587079),rub=metal.grit(0x3a3e40)
const copper=metal.turned(0x99816a)

// A rear-view head on the steel front corner, not the opening pane. The
// high tractor head clears the intercooler. The municipal head is lower,
// so the operator can see the kerb and the near brush in its convex lens.
export function access(b:Car,c:Cell,side:number,sill:number,head:number,taper:number){
  const {model,mid,fine,t}=b
  const {x,w,z,nose,cut,rake}=c
  const municipal=model===1,tug=model===2,van=model===5
  const s=side,f=flank(s),right=tug&&s>0
  const back=z+cut,frontPost=nose-cut,l=frontPost-back
  const at=(u:number,v:number,d:number):V=>[x+s*(w-taper*v+d),sill+(head-sill)*v,
    back+.046*v+u*(l-(.046+rake)*v)]
  const h=right?.817:tug?.574:municipal?.389:.493
  const a=at(1,h,0)
  const cx=x+s*(w+(municipal?.095:tug?.088:.103))
  const length=municipal?.098:van?.127:.111
  const mirror:V=[cx,a[1]+.026,a[2]+length]
  const [mx,my,mz]=mirror
  const root=at(.999,h,-.036)
  const elbow:V=[cx,a[1]-.046,a[2]+.037]
  const height=municipal?.127:tug?.143:.166
  const width=municipal?.067:.065
  t.beam(iron,root,elbow,.037,.042,mid?.006:0)
  t.beam(iron,elbow,mirror,.037,.041)
  shell(b,municipal?b.accent:iron,[
    [-.046,width-.008,-height+.009,height-.009,.018,.014],
    [-.031,width,-height,height,.021,.022],
    [.018,width,-height,height-.003,.026,.016],
    [.044,width-.009,-height+.016,height-.019,.034,.015],
    [.057,width-.028,-height+.052,height-.048,.016,.011],
  ],mirror,front)
  if(!mid)return
  const point=(q:number,d:number):V=>[mx,my+q,mz+d]
  const rear=end(-1)
  insert(b,oil,point(0,-.051),rear,.108,2*height-.023,.016,.026,.004)
  insert(b,reflection,point(height*.265,-.057),rear,.097,1.326*height,.012,.016,.003)
  insert(b,reflection,point(-height*.661,-.059),rear,.09,height*.48,.011,.018,.003)
  insert(b,hydraulic,point(.018,.063),front,.083,2*height-.118,.012,.025,.006)
  insert(b,b.ink,point(.023,.071),front,.068,2*height-.149,.011,.019,.005)
  t.box(amber,[mx+s*(width-.002),my-.055,mz-.006],[.009,.031,.037],.003)
  // Split clamp bears on the mitred A post. Both arms return into the
  // housing so the glass remains clear at full lock.
  const pivot=at(1,h,.011)
  insert(b,seal,pivot,f,.09,.137,.014,.076,.006)
  t.pipe(steel,at(1,h,-.017),at(1,h,.032),.025,10)
  if(fine){
    t.beam(hydraulic,at(1,h+.047,-.018),point(.082,.006),.017,.022,.003)
    for(const q of sides)pin(b,[pivot[0],pivot[1]+.049*q,pivot[2]],f,.011)
    t.pipe(oil,point(-height+.021,.011),point(-height-.014,.011),.021,10,.016)
    t.pipe(reflection,point(-height-.011,.011),point(-height-.019,.011),.011,10)
  }
  if(right)return

  // A split aligned with the true 36.7% mullion is the door's lock
  // edge. Two external hinge knuckles carry the opposite return.
  const joint=.367
  t.beam(seal,at(joint,-.017,.001),at(joint,1.013,.001),.034,.04,.004)
  t.beam(steel,at(joint,.026,.022),at(joint,.974,.022),.013,.012)
  const lug=municipal?.108:van?.154:.126
  for(const v of [.112,.832]){
    const p=at(.995,v,.008)
    insert(b,van?b.livery:iron,p,f,.096,lug,.021,.046,.005)
    const h=lug*.424,px=p[0]+s*.018
    t.pipe(hydraulic,[px,p[1]-h,p[2]],[px,p[1]+h,p[2]],.023,fine?12:7)
    if(!fine)continue
    t.pipe(steel,[px,p[1]-.013,p[2]],[px,p[1]+.013,p[2]],.026,10)
    for(const q of sides)pin(b,[p[0],p[1]+q*.044,p[2]-.031],f,.008)
  }
  const a0=municipal?.132:.101,a1=municipal?.433:.39
  const rail=(v:number,d:number)=>at(joint,v,d)
  for(const v of [a0,a1]){
    insert(b,iron,rail(v,.031),f,.092,.078,.019,.066,.005)
    t.beam(hydraulic,rail(v,.022),rail(v,.086),.03,.027)
  }
  t.beam(van?steel:rub,rail(a0-.019,.076),rail(a1+.019,.076),.033,.031,.005)
  if(fine){
    for(const v of [a0+.033,a1-.046])t.pipe(van?copper:steel,rail(v,.076),rail(v+.012,.076),.021,9)
    t.pipe(oil,rail(a0+.056,.076),rail(a1-.058,.076),.019,10)
  }
  // Rain guard follows the moving door top from the lock to the front
  // knuckle. Pressure doors have a wider insulated cover and end caps.
  const endA=at(joint+.017,.989,.021),endB=at(.964,.989,.021)
  t.beam(van?b.livery:iron,endA,endB,van?.059:.036,van?.062:.049,.007)
  if(fine)for(const p of [endA,endB]){
    t.pipe(iron,[p[0],p[1]-.021,p[2]],[p[0],p[1]+.028,p[2]],.023,8)
    t.turn(steel,p,[[.026,.014],[.035,.011],[.035,0]],6,[Y,[1,0,0],[0,0,-1]])
  }
}
