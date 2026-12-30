import type { V } from '../../../vessel/geometry'
import type { Car } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { black, bronze, edge, lens, obsidian, orange, rubber } from '../motor/die'
import { cast, flint } from './marqueShell'

// The breakaway pedestal rises from a long shoe centred on the
// shoulder. The folded stem sweeps back to a single vertical hinge.
function pedestal(b:Car,s:number){
  const {t,mid,fine}=b
  const sections=[
    [.854,.862,.817,.024,.064,0],
    [.857,.878,.816,.025,.065,2],
    [.862,.892,.811,.022,.057,1],
    [.867,.905,.806,.018,.044,2],
    [.873,.929,.787,.014,.032,0],
    [.871,.946,.754,.014,.029,2],
    [.868,.959,.734,.016,.029,1],
    [.862,.968,.719,.022,.031,0],
    [.862,.977,.719,.023,.029,1],
  ]
  const count=fine?12:mid?8:6
  const rows=sections.filter(a=>a[5]<=(fine?2:mid?1:0)).map(([x,y,z,w,h])=>{
    const row=Array.from({length:count},(_,i):V=>{
      const u=2*Math.PI*i/count
      return [s*(x+w*Math.cos(u)),y,z+h*Math.sin(u)]
    })
    return [...row,row[0]]
  })
  const foot=fine?2:1
  press(b,rubber,rows.slice(0,foot+1),s)
  press(b,black,rows.slice(foot),s)
  t.face(rows[0].slice(0,-1),rubber,[0,-1,0])
  t.face(rows.at(-1)!.slice(0,-1),black,[0,1,0])
  t.pipe(black,[s*.862,.962,.719],[s*.862,.992,.719],.026,count)
  if(fine)t.pipe(flint,[s*.862,.968,.719],[s*.862,.971,.719],.0266,count)
}

// The glass stays planar at z=.618. A high outside corner gives the
// driver a low inner sightline, with a sweep back under the camera.
const outline=[
  [1,0],[.976,.48],[.868,.816],[.67,.961],
  [.382,1],[-.52,.946],[-.863,.829],[-.973,.576],
  [-1,.036],[-.986,-.48],[-.911,-.769],[-.741,-.932],
  [-.454,-1],[.492,-.91],[.823,-.735],[.965,-.49],
]

export function namiMirror(b:Car,s:number){
  const {t,mid,fine,theme}=b
  pedestal(b,s)
  const at=(x:number,y:number,z:number):V=>[s*(b.half-.081+x),1.019+y,.7+z]
  const stations=[
    [-.082,.063,.034,0,0,0],
    [-.089,.064,.035,0,0,0],
    [-.089,.067,.038,0,0,0],
    [-.086,.071,.041,0,0,2],
    [-.078,.074,.044,0,0,1],
    [-.064,.076,.046,0,0,0],
    [-.057,.076,.0465,0,0,2],
    [-.026,.077,.046,0,.001,1],
    [.009,.074,.043,-.003,.002,0],
    [.037,.065,.039,-.009,.004,2],
    [.058,.054,.034,-.014,.005,1],
    [.077,.036,.024,-.018,.007,2],
    [.083,.023,.018,-.019,.007,0],
  ]
  const rim=fine?outline:outline.filter((_,i)=>i%2===0)
  const rows=stations.filter(a=>a[5]<=(fine?2:mid?1:0)).map(([z,w,h,x,y])=>{
    const row=rim.map(([u,v])=>at(x+w*u,y+h*v,z))
    return [...row,row[0]]
  })
  const paint=fine?6:mid?4:3
  t.face(rows[0].slice(0,-1),lens,[0,0,-1])
  press(b,obsidian,rows.slice(0,2),-s)
  press(b,rubber,rows.slice(1,3),-s)
  press(b,black,rows.slice(2,paint+1),-s)
  press(b,b.ink,rows.slice(paint),-s,0,rim.length/2)
  press(b,cast,rows.slice(paint),-s,rim.length/2)
  t.face(rows.at(-1)!.slice(0,-1),black,[0,0,1])
  const n=fine?12:8
  const eye=(z:number)=>at(-.019,.007,z)
  t.pipe(black,eye(.081),eye(.086),.015,n)
  if(!mid)return
  t.pipe(edge,eye(.085),eye(.088),.012,n,.011)
  t.pipe(obsidian,eye(.087),eye(.09),.008,n)
  // The repeater follows the changing section of the cap. Its rim
  // and lens roll into the housing together at both ends.
  const strip=[[-.056,.076,-.003],[-.053,.0762,.001],[-.026,.077,.001],
    [.009,.071,.001],[.012,.0695,-.003]].map(([z,x,h])=>{
    const p=(v:number,a:number)=>at(x+h+a,v,z)
    return [p(-.012,-.005),p(-.012,0),p(-.008,0),p(-.007,.001),
      p(-.001,.001),p(0,0),p(.002,0),p(.002,-.005)]
  })
  press(b,rubber,strip,-s,0,2)
  press(b,orange,strip,-s,2,5)
  press(b,rubber,strip,-s,5)
  if(!fine)return
  if(theme==='ice'){
    for(const k of [-1,1])t.box(bronze,at(-.003,.027*k,-.0825),[.091,.0018,.002])
  }else if(theme==='badlands'){
    for(const k of [-1,1])
      t.beam(edge,at(-.019+.018*k,.007,.077),at(-.019+.018*k,.007,.093),.018,.005,.001)
  }else{
    t.beam(black,at(-.045,.037,-.086),at(.04,.039,-.086),.005,.009,.001)
    t.pipe(rubber,at(-.047,.035,-.082),at(-.047,.036,-.064),.003,8)
  }
}
