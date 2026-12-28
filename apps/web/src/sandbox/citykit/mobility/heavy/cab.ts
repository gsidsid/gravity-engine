import { type V, type Coating, add, sub, mul, unit } from '../../../vessel/geometry'
import { type Car, iron, steel, seal, sides, alloy } from '../../../urban/fleet/schedule'
import { roadPane } from '../../../urban/fleet/cabin'
import { flank, front, handle, insert, shell, top, vent } from './form'

type Cell={ x:number; w:number; z:number; nose:number; floor:number; roof:number; cut:number; rake:number }
const cab:Record<number,Cell>={
  1:{x:.023,w:.881,z:.17,nose:1.872,floor:.992,roof:2.15,cut:.178,rake:.111},
  2:{x:-.397,w:.638,z:.81,nose:2.96,floor:1.091,roof:2.093,cut:.141,rake:.208},
  5:{x:0,w:1.021,z:.721,nose:2.988,floor:1.116,roof:2.297,cut:.193,rake:.243},
}
const mix=(a:V,c:V,u:number)=>add(a,mul(sub(c,a),u))

// Each window is the actual closure of its own aperture. The outer
// press, seal and recessed laminate travel around all eight corners.
// The stock shader receives the original glass band and flank direction.
function glazed(b:Car,p:V,q:V,c:V,e:V,n:V,flank:boolean,screen:boolean){
  const {t,mid,fine}=b
  const w=Math.min(Math.hypot(...sub(q,p)),Math.hypot(...sub(c,e)))
  const h=Math.min(Math.hypot(...sub(p,e)),Math.hypot(...sub(q,c)))
  const point=(u:number,v:number,d:number)=>add(mix(mix(p,q,u),mix(e,c,u),v),mul(n,d))
  const corners=[p,q,c,e]
  const rim=Math.min(w*.133,h*.11,screen?.052:.044)
  const cut=screen?.047:.034
  function ring(inset:number,d:number){
    const l=inset/w,r=1-l,a=inset/h,k=1-a
    const ch=cut-.28*inset,u=ch/w,v=ch/h
    return [point(l+u,a,d),point(r-u,a,d),point(r,a+v,d),point(r,k-v,d),
      point(r-u,k,d),point(l+u,k,d),point(l,k-v,d),point(l,a+v,d)]
  }
  let row=ring(0,0)
  for(let j=0;j<4;j++)t.face([corners[j],row[j*2],row[(j*2+7)%8]],b.ink,n)
  const fold=(inset:number,d:number,m:Coating)=>{
    const next=ring(inset,d)
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      t.face([row[j],row[k],next[k],next[j]],m,n)
    }
    row=next
  }
  fold(rim*.593,0,b.ink)
  if(mid)fold(rim*.735,.005,steel)
  if(fine)fold(rim*.881,-.017,iron)
  fold(rim,-.035,seal)
  // An eight-point road pane gets metric texture coordinates from
  // its first two vertices. Start on the upper edge, V down the glass.
  roadPane(b,[row[1],row[0],row[7],row[6],row[5],row[4],row[3],row[2]],n,flank)
  if(!fine)return
  if(screen){
    const shoe=point(.213,.967,-.005)
    const arm=point(.361,.825,-.013)
    t.beam(iron,point(.146,.822,-.009),point(.842,.834,-.009),.015,.014)
    t.beam(steel,shoe,arm,.019,.017)
    t.pipe(iron,point(.213,.967,-.026),point(.213,.967,.013),.019,10)
  }
}

export function driver(b:Car) {
  const {t,model,mid,fine}=b
  const {x,w,z,nose,floor,roof,cut,rake}=cab[model]
  const a=floor+(model===5?.204:.15),h=roof-(model===1?.149:.137)
  const rear=z+.046,fore=nose-rake
  const p:V=[x,0,0]
  // Half widths and the plan's two mitres meet the glass course
  // exactly. The sill has an independent rubber anti-drip strip.
  shell(b,b.ink,[
    [floor-.064,w-.044,-nose+.09,-z-.02,cut-.035,cut-.039],
    [floor+.058,w+.011,-nose-.011,-z+.011,cut+.006,cut+.006],
    [a-.025,w+.011,-nose-.011,-z+.011,cut+.006,cut+.006],
    [a,w,-nose,-z,cut,cut],
  ],p,top)
  // Torsion beam on two rubber mounts above the leading axle.
  const frontAxle=b.axles.at(-1)!
  t.box(iron,[x*.129,floor-.097,frontAxle],[.736,.186,.33],mid?.031:0)
  for(const s of sides)t.box(seal,[s*.289,floor-.154,frontAxle],[.193,.167,.261],mid?.022:0)

  const ring=(y:number,back:number,front:number):V[]=>[
    [x-w+cut,y,front],[x+w-cut,y,front],[x+w,y,front-cut],[x+w,y,back+cut],
    [x+w-cut,y,back],[x-w+cut,y,back],[x-w,y,back+cut],[x-w,y,front-cut],
  ]
  const low=ring(a,z,nose),high=ring(h,rear,fore)
  for(let j=0;j<8;j++){
    const k=(j+1)%8
    const u=low[k][0]-low[j][0],v=low[k][2]-low[j][2]
    const n=unit([-v,(v*(high[j][0]-low[j][0])-u*(high[j][2]-low[j][2]))/(h-a),u])
    if(j%2||j===4&&model===5) {
      t.face([low[j],low[k],high[k],high[j]],j===4?iron:b.ink,n)
      if(mid&&j!==4)t.beam(iron,mix(low[j],low[k],.47),mix(high[j],high[k],.47),.067,.065)
      continue
    }
    const side=j===2||j===6
    const split=j===4?1:side?(j===2?.633:.367):model===5?.384:.5
    for(const [l,r] of split===1?[[0,1]]:[[0,split],[split,1]]){
      glazed(b,mix(high[j],high[k],l),mix(high[j],high[k],r),
        mix(low[j],low[k],r),mix(low[j],low[k],l),n,side,j===0)
    }
  }
  shell(b,b.accent,[
    [h,w,-fore,-rear,cut,cut],
    [h+.027,w+.022,-fore-.026,-rear+.019,cut+.013,cut+.011],
    [roof-.047,w+.022,-fore-.026,-rear+.019,cut+.013,cut+.011],
    [roof,w-.025,-fore+.021,-rear-.028,cut-.014,cut-.016],
  ],p,top)
  // The hood belongs to the roof. A shallow upper brake catches the
  // wiper spray while leaving the sight line to the leading bumper open.
  insert(b,iron,[x,h+.046,fore+.069],front,2*(w-cut)+.106,.086,.022,.115,mid?.009:0)
  for(const s of sides) {
    const side=x+s*(w+.011)
    const length=model===1?.116:model===2?.103:.109
    const feet=z+cut+.217
    handle(b,[side+s*.01,a-.058,feet],flank(s),.224,.071,steel)
    const base:V=[side-s*.049,a+.137,nose-cut-.122]
    const end:V=[side+s*length,a+.197,nose-cut-.176]
    t.beam(iron,base,end,.046,.064,mid?.008:0)
    t.box(iron,end,[.076,.193,.112],mid?.019:0)
    if(mid){
      t.box(alloy,[end[0],end[1]+.002,end[2]-.055],[.061,.157,.021],.007)
      insert(b,b.livery,[side+s*.004,a-.076,feet+.352],flank(s),.217,.04,.008,.024)
    }
    if(fine) {
      const q=nose-cut-.189
      t.box(steel,[side,a-.021,q],[.034,.073,.031],.004)
      for(const j of [-1,0,1]){
        const v=x+s*(w-cut-.11+j*.046)
        t.box(j===0?b.livery:iron,[v,h+.048,fore+.068],[.024,.043,.023],.003)
      }
    }
  }
  if(mid&&model===2)vent(b,[x-.103,roof+.003,1.576],top,.492,.41,6)
}
