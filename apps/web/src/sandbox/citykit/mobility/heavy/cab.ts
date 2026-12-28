import { type V, type Coating, add, sub, mul, unit } from '../../../vessel/geometry'
import { type Car, iron, steel, seal, sides, alloy, fibre, leather } from '../../../urban/fleet/schedule'
import { permit } from '../motor/screenKit'
import { roadPane } from '../../../urban/fleet/cabin'
import { amber, flank, front, handle, hydraulic, insert, oil, pin, shell, top, vent } from './form'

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
function glazed(b:Car,p:V,q:V,c:V,e:V,n:V,flank:boolean,screen:boolean,badge:boolean){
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
  if(mid)fold(rim+(screen?.023:.015),-.036,oil)
  // An eight-point road pane gets metric texture coordinates from
  // its first two vertices. Start on the upper edge, V down the glass.
  roadPane(b,[row[1],row[0],row[7],row[6],row[5],row[4],row[3],row[2]],n,flank)
  if(!mid)return
  if(badge)permit(b,(u,v)=>point(u,v,-.036),true)
  if(screen){
    const shoe=point(.213,.967,-.005)
    const arm=point(.361,.825,-.013)
    t.beam(iron,point(.146,.822,-.009),point(.842,.834,-.009),.015,.014)
    t.beam(steel,shoe,arm,.019,.017)
    t.pipe(iron,point(.213,.967,-.026),point(.213,.967,.013),.019,10)
    if(!fine)return
    t.pipe(steel,point(.213,.967,.007),point(.213,.967,.023),.011,6)
    // Washer manifold and sprung blade contact the recessed pane.
    t.beam(oil,point(.147,.831,-.031),point(.841,.843,-.031),.013,.017)
    for(const u of [.239,.431,.698])
      t.beam(hydraulic,point(u,.82+u*.017,-.011),point(u+.016,.83+u*.017,-.038),.014,.012)
  } else if(flank && w>.61) {
    const a=point(.089,.087,-.03),c=point(.91,.087,-.03)
    t.beam(oil,a,c,.023,.023)
  }
}

// Raised seat, bonded air duct and central steering pod. Clearance is
// measured from the glazing sill so the offset tractor and narrow
// municipal cab each keep the correct line of sight over the dashboard.
function footwell(b:Car,c:Cell,a:number,h:number) {
  const {t,fine,model}=b
  const {x,w,z,nose,cut}=c
  const anchor=x-(model===2?0:w*.39)
  const u=Math.min(.514,w*.804)
  const back=z+.44
  t.box(iron,[anchor,a+.047,back+.121],[u*.812,.13,.378],.021)
  t.box(fibre,[anchor,a+.121,back+.081],[u,.099,.454],.038)
  t.beam(leather,[anchor,a+.132,back-.087],[anchor,h-.219,back-.156],.095,u,.032)
  t.box(fibre,[anchor,h-.176,back-.155],[u*.63,.161,.144],.042)
  const dash=nose-cut-.232
  t.box(iron,[x,a+.049,dash],[2*(w-cut)-.061,.163,.266],.037)
  t.box(oil,[anchor,a+.113,dash-.069],[.372,.117,.259],.033)
  if(!fine)return
  t.pipe(iron,[anchor,a+.088,dash-.117],[anchor,a+.192,dash-.307],.039,12)
  t.beam(steel,[anchor-.149,a+.198,dash-.307],[anchor+.149,a+.198,dash-.307],.041,.05,.008)
  for(const s of sides){
    t.box(fibre,[anchor+s*.143,a+.2,dash-.307],[.042,.146,.052],.012)
    t.box(hydraulic,[x+s*(w-cut)*.71,a+.125,dash+.048],[.143,.024,.092],.006)
  }
}

export function driver(b:Car) {
  const {t,model,mid,fine}=b
  const {x,w,z,nose,floor,roof,cut,rake}=cab[model]
  const a=floor+(model===5?.204:.15),h=roof-(model===1?.149:.137)
  const rear=z+.046,fore=nose-rake
  const taper=model===1?.036:model===2?.051:.064
  const cap=w-taper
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

  const ring=(y:number,back:number,front:number,w:number):V[]=>[
    [x-w+cut,y,front],[x+w-cut,y,front],[x+w,y,front-cut],[x+w,y,back+cut],
    [x+w-cut,y,back],[x-w+cut,y,back],[x-w,y,back+cut],[x-w,y,front-cut],
  ]
  const low=ring(a,z,nose,w),high=ring(h,rear,fore,cap)
  if(fine)footwell(b,cab[model],a,h)
  for(let j=0;j<8;j++){
    const k=(j+1)%8
    const u=low[k][0]-low[j][0],v=low[k][2]-low[j][2]
    const n=unit([-v,(v*(high[j][0]-low[j][0])-u*(high[j][2]-low[j][2]))/(h-a),u])
    if(j%2||j===4&&model===5) {
      t.face([low[j],low[k],high[k],high[j]],j===4?iron:b.ink,n)
      if(mid&&j!==4) {
        // Shallow returns wrap both edges of the pierced corner post.
        // The rubber rain seal sits on the outer face of each glazing
        // while the centre remains painted and structurally continuous.
        const post=(u:number,v:number,d:number):V=>add(mix(
          mix(low[j],low[k],u),mix(high[j],high[k],u),v),mul(n,d))
        for(const u of [.095,.895]) {
          t.beam(iron,post(u,-.01,.004),post(u,1.009,.004),.032,.037,.005)
          if(fine)t.beam(steel,post(u,.113,.022),post(u,.909,.022),.008,.011)
        }
        if(fine)for(const v of [.081,.918])
          t.pipe(hydraulic,post(.493,v,-.009),post(.493,v,.013),.018,6)
      }
      continue
    }
    const side=j===2||j===6
    const split=j===4?1:side?(j===2?.633:.367):model===5?.384:.5
    for(const [l,r] of split===1?[[0,1]]:[[0,split],[split,1]]){
      glazed(b,mix(high[j],high[k],l),mix(high[j],high[k],r),
        mix(low[j],low[k],r),mix(low[j],low[k],l),n,side,j===0,j===0&&l>0)
    }
  }
  shell(b,b.accent,[
    [h,cap,-fore,-rear,cut,cut],
    [h+.019,cap+.021,-fore-.019,-rear+.019,cut+.012,cut+.011],
    [h+.041,cap+.036,-fore-.038,-rear+.033,cut+.023,cut+.016],
    [roof-.066,cap+.036,-fore-.04,-rear+.033,cut+.023,cut+.016],
    [roof-.023,cap-.007,-fore+.003,-rear-.01,cut-.002,cut-.009],
    [roof,cap-.051,-fore+.052,-rear-.048,cut-.022,cut-.023],
  ],p,top)
  // The hood belongs to the roof. A shallow upper brake catches the
  // wiper spray while leaving the sight line to the leading bumper open.
  insert(b,iron,[x,h+.046,fore+.069],front,2*(cap-cut)+.106,.086,.022,.115,mid?.009:0)
  for(const s of sides) {
    const side=x+s*(w+.011)
    const length=model===1?.116:model===2?.103:.109
    const feet=z+cut+.217
    handle(b,[side+s*.01,a-.058,feet],flank(s),.224,.071,steel)
    const base:V=[side-s*.049,a+.137,nose-cut-.122]
    const end:V=[side+s*length,a+.197,nose-cut-.176]
    t.beam(iron,base,end,.046,.064,mid?.008:0)
    shell(b,iron,[
      [-.109,.02,-.051,.049,.014,.012],[-.054,.037,-.107,.093,.022,.018],
      [.027,.035,-.101,.084,.021,.019],[.073,.021,-.051,.042,.01,.012],
    ],end,front)
    if(mid){
      t.box(alloy,[end[0],end[1]+.002,end[2]-.074],[.061,.157,.017],.006)
      // Glove guard and stainless scuff rail are on the door sill.
      const f=flank(s),d=nose-z-2*cut
      insert(b,iron,[side+.009*s,a-.029,z+cut+.5*d],f,d-.038,.029,.008,.034,.003)
      insert(b,hydraulic,[side+.016*s,floor+.061,z+cut+.5*d],f,d-.061,.033,.009,.071,.003)
      const u=z+cut+.057
      const z0=z+cut+d-.055
      for(const v of [u,z0]) {
        t.beam(oil,[side,a-.037,v],[side,floor+.048,v],.019,.022)
        if(fine)pin(b,[side+.009*s,floor+.089,v],f,.011)
      }
      const head=x+s*(cap+.033)
      t.beam(iron,[head,h+.05,fore-cut-.013],[head,h+.05,rear+cut+.016],.028,.028)
      insert(b,amber,[head+s*.022,h+.052,fore-cut-.139],f,.154,.036,.008,.043,.005)
      insert(b,b.livery,[side+s*.004,a-.076,feet+.352],flank(s),.217,.04,.008,.024)
    }
    if(fine) {
      const q=nose-cut-.189
      t.box(steel,[side,a-.021,q],[.034,.073,.031],.004)
      for(const j of [-1,0,1]){
        const v=x+s*(cap-cut-.11+j*.046)
        t.box(j===0?b.livery:iron,[v,h+.048,fore+.068],[.024,.043,.023],.003)
      }
    }
  }
  if(mid&&model===2)vent(b,[x-.103,roof+.003,1.576],top,.492,.41,6)
}
