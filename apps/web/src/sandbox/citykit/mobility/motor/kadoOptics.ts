import { type Car, sides, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { brake, diode } from '../../../motorpool/shop'
import { black, edge, lens, obsidian, panel, red } from './die'
import { press } from './pressingDie'

// The inboard cut allows the port and its shoes to come straight out.
// The return at the rear faces a much deeper equipment compartment.
// Stock and exchange lamps share a plug datum and a twin screw pitch.
const front=[
  [.414,.625],[.427,.612],[.63,.525],[.661,.522],[.884,.522],
  [.914,.536],[.944,.567],[.951,.584],[.951,.706],[.933,.731],
  [.911,.736],[.437,.736],[.418,.728],[.414,.711],
]
const rear=[
  [.418,.542],[.437,.53],[.49,.524],[.86,.524],[.923,.548],
  [.952,.578],[.959,.603],[.959,.751],[.946,.781],[.923,.794],
  [.879,.798],[.449,.798],[.428,.791],[.418,.764],
]

function cradle(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const aft=s<0
  const axis:V=[0,0,s]
  const boundary=aft?rear:front
  const x=.696,y=aft?.672:.661
  const outline=fine?boundary:(aft?[0,2,3,5,7,9,11,13]:[0,3,4,6,8,10,11,13]).map(i=>boundary[i])
  const rows=outline.map(([u,v])=>{
    const sweep=Math.max(0,(u-.835)*7.3)**2
    const p=(d:number,k:number,r=0):V=>[q*(x+(u-x)*k),y+(v-y)*k,s*(b.nose-d-sweep*r)]
    const last=p(.0405,.809)
    if(!mid)return [p(.313,1.016),p(.022,.944)]
    if(!fine)return [p(.313,1.011),p(.0235,1,.007),p(.0175,.906,.004),last]
    return [p(.313,1.022),p(.061,1.026,.058),p(.031,1.016,.013),
      p(.0185,.99,.006),p(.014,.939,.004),p(.014,.887,.002),
      p(.0175,.864,.001),p(.025,.848),last]
  })
  const closed=rows.concat([rows[0]])
  const draw=(start:number,end:number,m:typeof iron)=>
    press(b,m,closed,s*q,start,end)
  if(!mid)draw(0,1,black)
  else if(!fine){
    draw(0,1,b.accent)
    draw(1,2,iron)
    draw(2,3,seal)
  }else{
    draw(0,3,b.accent)
    draw(3,4,seal)
    draw(4,5,iron)
    draw(5,6,edge)
    draw(6,8,black)
  }
  t.face(rows.map(r=>r[0]),iron,[0,0,-s])
  t.face(rows.map(r=>r.at(-1)!),obsidian,axis)
}

// The active optical guides are on the surveyed emitter plane. Return
// their solid sides all the way into the black lens bed. The small
// projector windows and their shades are distinct inserts on the front.
function guide(b:Car,s:number,q:number,a:number,l:number,c:number,h:number,turn=false){
  const p=(x:number,y:number,d=.005):V=>[q*x,y,s*(b.nose-d)]
  const outer=[p(a,h),p(c,h),p(c,l),p(a,l)]
  const back=outer.map(([x,y]):V=>[x,y,s*(b.nose-.0437)])
  b.rig.skin(turn?0xffac38:s>0?0xe8fbff:0xf53124,outer,[0,0,s],turn?9:s>0?diode:brake)
  const dir:V[]=[[0,1,0],[q,0,0],[0,-1,0],[-q,0,0]]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(!b.fine||(!turn&&s>0&&l<.62)){
      b.t.face([outer[i],outer[j],back[j],back[i]],black,dir[i])
      continue
    }
    const seat=(k:number,d:number,extra:number):V=>[
      outer[k][0]+q*(k===0||k===3?-extra:extra),
      outer[k][1]+(k<2?extra:-extra),s*(b.nose-d),
    ]
    const lip=seat(i,.009,.003),end=seat(j,.009,.003)
    const u=seat(i,.013,.009),v=seat(j,.013,.009)
    b.t.face([outer[i],outer[j],end,lip],s<0&&!turn?red:lens,dir[i])
    b.t.face([lip,end,v,u],i===0?edge:iron,dir[i])
    b.t.face([u,v,back[j],back[i]],black,dir[i])
  }
}

function lowBeam(b:Car,q:number,x:number){
  guide(b,1,q,x-.021,.586,x+.021,.602)
  if(!b.mid)return
  const p:V=[q*x,.597,b.nose-.042]
  const axis=[[0,0,1],[1,0,0],[0,1,0]] as [V,V,V]
  if(!b.fine){
    b.t.loft(iron,[[-.006,.046,.043,.009],[.023,.04,.035,.008]],p,axis)
    return
  }
  b.t.loft(iron,[[-.006,.046,.043,.009],[.018,.045,.04,.009],
    [.023,.04,.035,.008]],p,axis)
  b.t.loft(lens,[[.021,.038,.031,.007],[.029,.034,.027,.006],
    [.031,.029,.024,.005]],p,axis)
  b.t.box(alloy,[q*x,.619,2.888],[.052,.004,.008])
  b.t.box(black,[q*x,.572,2.884],[.059,.007,.013])
}

// A side-facing reflector is bonded to the end of the rear guide. Its
// horizontal return is part of the service block, off the active bus.
function corner(b:Car,q:number){
  const offsets=[[.871,2.852,0,1],[.921,2.854,.174,.984],[.969,2.839,.552,.834],
    [1.012,2.798,.822,.571],[1.063,2.704,.952,.303],[1.072,2.664,1,0],[1.068,2.6065,1,0]]
  const rows=offsets.filter((_,i)=>b.fine||![1,5].includes(i)).map(([x,d,dx,dz])=>{
    const p=(v:number,y:number):V=>[q*(x+v*dx),y,-d-v*dz]
    const row=[p(-.062,.701),p(-.003,.701),p(.003,.707),p(.003,.725),
      p(.007,.73),p(.007,.749),p(.003,.752),p(.003,.763),p(-.062,.763)]
    row.push(row[0])
    return row
  })
  press(b,iron,rows,-q,0,3)
  press(b,red,rows,-q,3,6)
  press(b,black,rows,-q,6)
  for(const i of [0,rows.length-1]){
    const r=rows[i],a:V=[i?q*1.029:q*.871,.736,i?-2.6065:-2.822]
    const n:V=i?[0,0,1]:[-q,0,0]
    for(let j=1;j<r.length;j++)b.t.face([a,r[j-1],r[j]],iron,n)
  }
}

export function kadoOptics(b:Car,s:number){
  const {t,mid,fine}=b
  for(const q of sides){
    cradle(b,s,q)
    if(s>0){
      guide(b,1,q,.461,.677,.824,.698)
      guide(b,1,q,.858,.581,.898,.695,true)
      lowBeam(b,q,.697)
      lowBeam(b,q,.794)
      if(!mid)continue
      t.box(panel,[q*.652,.644,2.866],[.368,.012,.021])
      if(fine){
        t.box(steel,[q*.65,.648,2.874],[.336,.003,.009])
        t.box(black,[q*.842,.628,2.865],[.011,.137,.023])
        for(const x of [.538,.566,.594]){
          t.beam(iron,[q*x,.613,2.857],[q*(x+.012),.637,2.874],.007,.009)
        }
      }
      continue
    }
    guide(b,-1,q,.468,.727,.89,.751)
    guide(b,-1,q,.478,.598,.748,.634)
    guide(b,-1,q,.798,.584,.896,.626,true)
    if(!mid)continue
    corner(b,q)
    t.box(iron,[q*.684,.698,-2.867],[.429,.012,.027])
    t.box(lens,[q*.842,.658,-2.866],[.103,.023,.024])
    if(!fine)continue
    t.box(steel,[q*.843,.661,-2.878],[.089,.007,.006])
    t.box(black,[q*.768,.622,-2.873],[.014,.136,.033])
    for(let i=0;i<9;i++){
      const x=.487+i*.031
      t.beam(panel,[q*x,.652,-2.867],[q*(x+.009),.68,-2.858],.011,.011)
    }
  }
}
