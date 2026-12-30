import { type V, X } from '../../../vessel/geometry'
import { type Car, sides, seal, iron, steel } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { oil, front, flank, top, hydraulic, grit, insert, pin, shell } from './form'
import { formed } from './drawbarForm'

const vane=metal.satin(0x48504e), core=metal.carbon(0x212527)

// Hinged side screen over the offset intercooler. The screw rail and
// pull already on the heavy engine casing remain clear of the opening.
function louvres(b:Car) {
  const {t,mid,fine}=b
  const z=1.727
  const loop=(x:number,a:number,h:number,k:number)=>{
    const p=(u:number,v:number):V=>[x,1.302+v,z-u]
    const row=[p(-a+k,-h),p(-a,-h+k),p(-a,h-k),p(-a+k,h),
      p(a-k,h),p(a,h-k),p(a,-h+k),p(a-k,-h)]
    row.push(row[0])
    return row
  }
  const seat=loop(1.074,.594,.163,.035)
  const edge=loop(1.141,.569,.149,.031)
  const throat=loop(1.142,.531,.12,.02)
  const back=loop(1.101,.517,.111,.018)
  press(b,iron,mid?[seat,loop(1.129,.58,.156,.033),edge]:[seat,edge],1)
  press(b,hydraulic,[edge,throat],1)
  press(b,seal,[throat,back],1)
  t.face(back.slice(0,8),core,X)
  const pitch=fine?.048:mid?.067:.094
  for(let i=0,n=fine?4:mid?3:2;i<n;i++){
    const y=1.302+pitch*(i-(n-1)/2)
    const cross=(u:number):V[]=>[
      [1.095,y+pitch*.381,z+u],[1.127,y+pitch*.092,z+u],
      [1.138,y-pitch*.31,z+u],[1.137,y-pitch*.45,z+u],
      [1.091,y-pitch*.065,z+u],
    ]
    const row=[cross(.507),cross(-.507)]
    press(b,vane,row,-1,0,2)
    press(b,steel,row,-1,2,3)
    press(b,oil,row,-1,3)
    for(const i of [0,1])t.face(row[i],iron,[0,0,i?-1:1])
  }
  if(!mid)return
  for(const j of [-.311,.022,.357]){
    const v=z+j
    t.box(iron,[1.126,1.302,v],[.054,.254,.027])
    if(fine){
      t.box(vane,[1.15,1.321,v],[.009,.185,.013])
      pin(b,[1.153,1.202,v],flank(1),.009,steel)
    }
  }
  if(fine){
    for(const u of sides)for(const q of sides)
      pin(b,[1.141,1.302+q*.121,z+u*.544],flank(1),.009,oil)
  }
}

// Removable nose cap abuts the top hatch or the filtered riser. Its
// leading edge turns under the first row of the angled discharge port.
export function chargeDucts(b:Car) {
  const {mid,t,fine}=b
  louvres(b)
  const x=.711
  if(mid)formed(b,b.ink,[
    [2.438,.379,1.249,1.584,.036,.097,x],
    [2.463,.386,1.216,1.622,.037,.108,x],
    [2.554,.386,1.215,1.62,.041,.109,x],
    [2.694,.374,1.22,1.585,.042,.094,x],
    [2.843,.355,1.218,1.517,.048,.082,x],
    [2.976,.309,1.204,1.436,.037,.076,x],
    [3.017,.28,1.199,1.381,.034,.048,x],
    [3.033,.239,1.192,1.326,.03,.032,x],
  ],[0,0,0],1,grit,b.accent)
  else shell(b,b.ink,[
    [2.451,.384,1.217,1.621,.047,.108,x],
    [2.659,.377,1.22,1.598,.042,.089,x],
    [2.957,.316,1.206,1.449,.034,.075,x],
    [3.033,.239,1.192,1.326,.03,.032,x],
  ])
  insert(b,iron,[x,1.275,3.051],front,.398,.106,.023,.042,mid?.009:0)
  // The collector exits upwards, behind the impact horn. The split
  // slope follows the same die as the cowl, with a raised rain edge.
  const row=(u:number,d:number):V[]=>[
    [x+u,1.585+d,2.518],[x+u,1.626+d,2.563],
    [x+u,1.602+d,2.69],[x+u,1.537+d,2.846],
    [x+u,1.468+d,2.958],[x+u,1.428+d,2.973],
  ]
  press(b,oil,[row(-.193,0),row(.193,0)],-1)
  for(const q of sides){
    const p=.188*q,e=.206*q
    const outside=row(e,-.044),top=row(e,.009),lip=row(p,.013)
    press(b,vane,[outside,top],q)
    press(b,hydraulic,[top,lip],q)
    press(b,iron,[lip,row(p,-.029)],q)
  }
  const bars=mid?[
    [2.585,1.624],[2.65,1.615],[2.715,1.599],
    [2.78,1.571],[2.845,1.543],[2.91,1.506],
  ]:[
    [2.607,1.623],[2.722,1.594],[2.85,1.541],
  ]
  for(const [z,h] of bars){
    const slat=(u:number):V[]=>[
      [x+u,h-.039,z-.014],[x+u,h+.013,z-.012],
      [x+u,h+.01,z+.002],[x+u,h-.046,z+.016],
    ]
    const section=[slat(-.194),slat(.194)]
    press(b,iron,section,-1,0,1)
    press(b,vane,section,-1,1,2)
    press(b,grit,section,-1,2)
  }
  if(!mid)return
  // The release pads are flush with the near side of the casing.
  insert(b,seal,[1.102,1.359,2.609],flank(1),.136,.19,.022,.055,.006)
  t.box(hydraulic,[1.107,1.376,2.609],[.031,.113,.045])
  t.pipe(iron,[1.117,1.339,2.561],[1.117,1.339,2.658],.014,10)
  if(fine){
    for(const s of sides){
      pin(b,[x+s*.151,1.298,3.051],front,.014)
      pin(b,[x+s*.237,1.618,2.53],top,.012,iron)
    }
    t.beam(iron,[x-.063,1.28,3.048],[x+.063,1.28,3.048],.03,.024,.004)
  }
}
