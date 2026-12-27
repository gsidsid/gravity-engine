// Solar thermal plant and covered growing bays. Each tenant has a fixed
// relationship between its overrun, wash aisle and inclined carriers.
import type { Drawing } from '../../urban/estates/drawing'
import { type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { shop, type Plot, type Shop, casing, tray, sides, iron, cast, zinc, steel, copper,
  caution, charcoal, seal } from './shop'
import { fins, flue } from './machine'
import { hatch } from './service'
import { recovery, scraper } from './receiver'
import { rack, cells, absorber, slats } from './racks'

const moss=metal.grit(0x4c583f), substrate=metal.grit(0x393a31)
const blackwater=metal.glass(0x253937)
type Order = 'saw'|'paired'|'tall'|'split'|'shade'|'nursery'
const orders:Record<string,Order>={
  Sundial:'saw', Concord:'tall', Sandpiper:'split', 'Leather Market':'paired',
  'Mach House':'paired', Helium:'split', Juniper:'nursery', Heath:'split',
  'Orchard Steps':'shade', 'Spring Court':'nursery','Forum West':'shade','Echo Bank':'shade',
}

// The plant shares a wall with the stair enclosure. Two service levels
// divide the heat exchanger, the access hatch and the wet filter.
function head(a:Shop, x:number, z:number, l:number, d:number, order:Order) {
  const {block,h,lod,near,hot,cold,paint,insulator,band,seam} = a
  const y=h*(cold?.692:hot?.619:order==='tall'?.678:.742)
  const b=Math.min(d,l)*.138
  if(!lod) {
    casing(a,x,z,[[0,l,d,b,paint],[y,l-.223,d-.223,b-.063,paint]],seam)
    const u=hot?.268*d:cold?-.036*d:-.173*d
    block(cold?insulator:band,x,(h+y)*.5,z+u,l*.727,h-y,d*(cold?.721:hot?.336:.457))
    return
  }
  casing(a,x,z,[[0,l-.224,d-.224,b-.066,iron],[y*.114,l-.224,d-.224,b-.066,zinc],
    [y*.114+.112,l,d,b,paint],[y-.21,l,d,b,band],[y-.131,l,d,b,seam],
    [y,l-.262,d-.262,b-.074,paint]],iron)
  const q=x+.5*l,v=z+.5*d, open=.5*y
  const n=Math.min(6,Math.max(1,Math.ceil(d/2.823)))
  for(const s of sides) {
    const pitch=(d-2*b-.194)/n
    const u=x+s*l*.5
    for(let j=0;j<n;j++) {
      const k=z+pitch*(j+.5-n*.5)
      block(s<0?seam:cast,u,open,k,.047,y*.572,pitch-.067)
      if(!near)continue
      block(s<0?iron:paint,u+.034*s,open,k,.059,y*.525,pitch-.109,.017)
      block(band,u+.065*s,open+y*.163,k,.041,y*.071,pitch-.137)
      if(s<0) {
        for(let i=-2;i<=2;i++)block(zinc,u-.067,y*(.47+i*.053),k,.051,.041,pitch*.814)
      }else block(steel,u+.082,y*.42,k-.213*pitch,.04,.158,.04)
    }
  }
  // Access is opposite the collector manifold.
  fins(a,x,y*.544,z-d*.5,l*.621,.449*y,-1,cast,8)
  block(seal,x,open,v,l*.683,y*.72,.071)
  block(seam,x,open,v+.043,l*.636,y*.689,.043,.018)
  if(near) {
    block(iron,x,open,v+.07,.063,y*.662,.029)
    block(steel,x-l*.087,open,v+.087,.078,y*.132,.049)
    block(caution,x+l*.172,open+.152*y,v+.067,.294,.093,.019)
    block(iron,x,y*.886,v+.122,l*.718,.096,.296,.011)
    block(a.light,x-.043*l,y*.886-.057,v+.212,l*.236,.036,.061)
    for(let i=0;i<3;i++)block(cast,q-.01,y*(.34+i*.112),z+.349*d,.169,.051,.286)
  }
  const rise=h-y
  const span=Math.min(.775*l,l-.493)
  if(cold) {
    // The snow hood rests on return legs over the heated intake.
    const w=d*.751
    casing(a,x,z,[[y,span,w,b*.735,band],[y+rise*.644,span,w,b*.735,zinc],
      [y+rise*.786,span-rise*.179,w-rise*.179,b*.657,insulator]],cast)
    const n=Math.max(2,Math.floor(w/1.637)), pitch=w/n
    for(let i=0;i<n;i++) {
      const v=z+pitch*(i+.5-n*.5)
      block(i===n-1?paint:insulator,x,y+rise*.884,v,span+.026,rise*.232,pitch-.037,.026)
      if(near)block(copper,x,y+rise*.863,v+pitch*.474,span*.894,rise*.117,.084)
    }
    if(near)for(const side of sides) {
      const u=x+side*span*.495
      block(iron,u,y+rise*.317,z,.083,.395*rise,w*.73)
      block(zinc,u+side*.036,y+rise*.246,z,.066,.051,w*.627)
    }
  } else if (hot) {
    const v=z+d*.231
    const r=Math.min(span*.423,d*.173)
    flue(a,x,y,v,r,rise,paint)
    const r2=Math.min(span*.329,d*.123)
    flue(a,x,y,z-.132*d,r2,rise*.713,seam)
    hatch(a,x,z-.352*d,y,span,.162*d,band,.131)
  } else {
    // A replaceable strainer cartridge and two independent rain seals.
    const length=d*.497, v=z-.157*d, yp=y+.863*rise
    casing(a,x,v,[[y,span,length,b*.76,cast],[yp-.082,span,length,b*.76,band],
      [yp,span-.164,length-.164,b*.71,band]],charcoal)
    const count=near?Math.max(8,Math.min(29,Math.round(length/.197))):4
    const pitch=length*.792/count
    for(let i=0;i<count;i++){
      const u=v+pitch*(i+.5-count*.5)
      block(i%5?zinc:seam,x,(yp+h)*.5,u,span*.834,h-yp,pitch*.562)
    }
    hatch(a,x,z+.267*d,y,span,.213*d,paint,.126)
  }
}

function irrigation(a:Shop,l:number,r:number,z:number,d:number,split:boolean,solo=false) {
  const {cold, hot, near, lod, block} = a
  if(!lod)return
  const n=Math.max(1,Math.round((r-l)/(near?4.813:10)))
  const pitch=(r-l)/n, width=Math.min(d*.243,2.273)
  const base=cold?.486:hot?.338:.401
  for(const side of solo?[1]:sides) {
    const v=solo?z:z+side*d*.197
    for(let i=0;i<n;i++){
      const q=l+(i+.5)*pitch
      if(split && i===Math.floor(n*.5) && n>2)continue
      if(!near){
        block(hot?cast:moss,q,base*.5,v,pitch-.202,base,width)
        continue
      }
      const m:Coating=hot?substrate:cold?blackwater:moss
      const h=base*.817, cut=Math.min(.187,width*.149)
      casing(a,q,v,[[0,pitch-.493,width-.147,cut,iron],[h,pitch-.261,width,cut,cast],
        [base,pitch-.261,width,cut,zinc]],m)
      const count=Math.max(3,Math.ceil(pitch/.712))
      for(let j=0;j<count;j++){
        const u=q+(pitch-.622)*((j+.5)/count-.5)
        const leaf=hot?moss:cold?a.insulator:j%2?substrate:metal.grit(0x44543a)
        block(leaf,u,base+.029,v,(pitch-.649)*.772/count,.096,width*.681)
      }
      for(const k of sides)block(steel,q,base+.012,v+width*.432*k,pitch-.632,.041,.063)
    }
  }
  if(near&&!solo) {
    const cut=Math.min(.489,d*.067)
    const path:[number,number][]=[[l+.069,-cut+z],[l+.069+cut,z],[r-.11-cut,z],[r-.11,z+cut]]
    tray(a,seal,0,path,.293,.081)
    tray(a,cast,.081,path,.186,.031)
  }
}
// The clipped roof hatch, collector field and wash header stay inside
// the measured plant footprint, including the copper end connections.
function field(a:Shop,order:Order,collector:boolean) {
  const {length,width,hot,cold,near,lod,h,block,g,at} = a
  const e=length*.438, w=width*.395
  const room=Math.min(e*.593,Math.max(2.936,e*(order==='split'?.296:.387)))
  const end=room-e, first=end+.37, last=e-.098, run=last-first
  const rear=-w+.13, front=w-.125, x=(first+last)*.5
  head(a,-e+room*.5,-w*.063,room,1.581*w,order)
  const pitch=collector?3.09:4.393
  const count=Math.max(1,Math.min(9,Math.round(run/pitch)))
  const offset=order==='tall'?.396:order==='nursery'?.59:cold?.683:hot?.49:.48
  const span=front-rear, mid=rear+span*(!collector&&order!=='nursery'?.5:offset)
  const layered=order==='saw'||order==='tall'||order==='paired'||order==='nursery'
  const slatted=!collector&&!cold
  const high=h*(collector?.827:.851)
  const low=h*(collector?cold?.368:.586:cold?.647:.732)
  const mount=(l:number,r:number,z:number,v:number,y:number,b:number,n:number,k:number)=>{
    const frame=rack(a,l,r,z,y,v,b,n)
    if(slatted)slats(frame,k)
    else cells(frame,k)
    if(lod&&collector&&cold&&k===0)scraper(frame,a.index)
  }
  if(hot&&collector) {
    // Compound return trough. Both planar banks face the same heated
    // return line. A dry mechanical scraper runs clear of its cradles.
    const n=layered&&w>4 ? 2 : 1
    const pitch=(span-.126*(n-1))/n
    for(let i=0;i<n;i++) {
      const b=rear+(pitch+.126)*i,v=b+pitch*.5
      const h=high-(i===0&&n>1?.083:0)
      const floor=Math.max(.591,h-Math.min(a.h*.373,pitch*.327))
      mount(first,last,b,v-.099,h,floor,count,2*i)
      mount(first,last,v+.099,b+pitch,floor,h,count,2*i+1)
      absorber(a,first,last,v,floor,(h-floor)/(pitch*.5-.099))
    }
  } else if(order==='split'&&!cold) {
    const c=x-run*.073, u=Math.max(1,Math.round(count*.41))
    mount(first,c-.226,rear,front,high,low,u,0)
    mount(c+.226,last,rear+.26,front-.081,low+.06,high,Math.max(1,count-u),1)
  } else if(layered||cold) {
    const aisle= Math.min(.442,span*.044)
    const alternate=order==='paired'||cold
    const pocket=collector&&span>6.6&&(order==='saw'||cold||order==='tall')
    const recess=pocket?Math.min(4.94,run*.286):0
    // The warm roof can leave the wash tank on the low side. At an ice
    // field this volume is on the high side to keep the return thawed.
    const x0=first+(cold?recess:0), x1=last-(!cold?recess:0)
    const stagger=!collector&&order==='nursery'?run*.159:0
    const start=first+(order==='tall'?.973:stagger)
    mount(x0,last-stagger,rear,mid-aisle,high*.953,low,
      Math.max(1,count-Number(cold&&pocket)),0)
    mount(start,x1,mid+aisle,front,alternate?low:high,alternate?high:low,
      Math.max(1,count-Number(!cold&&pocket)),1)
    if(pocket) {
      const d=cold?mid-aisle-rear:front-mid-aisle
      const u=cold?first+recess*.5:last-recess*.5
      const v=cold?rear+d*.5:front-d*.5
      recovery(a,u,v,recess*.882,d*.773)
    }
  } else {
    mount(first,last,rear,front,high,low,count,0)
  }
  if(!collector) {
    if(order==='nursery') {
      const aisle=Math.min(.442,span*.044)
      irrigation(a,first+.537,last-.514,(rear+mid-aisle)*.5,mid-aisle-rear,false,true)
      irrigation(a,first+.537,last-.514,(mid+aisle+front)*.5,front-mid-aisle,false,true)
    } else if(!hot&&!cold&&order==='split') {
      const c=x-run*.073
      irrigation(a,first+.624,c-.753,0,span,false)
      irrigation(a,c+.753,last-.603,0,span,false)
    } else irrigation(a,first+.527,last-.514,layered?mid:0,layered?span*.77:span,order==='shade')
  }
  if(!lod)return
  // Fluid service is fed from the overrun. An insulated conveyor rail
  // below its leading edge also takes the cycle by-pass stop.
  const z=front+.137
  const y=Math.min(.477,h*.179)
  const pipe=cold?a.insulator:hot?iron:copper
  g.pipe(pipe,at(end-.687,y,z),at(last-.064,y,z),.089,near?10:6)
  const n=near?Math.min(11,Math.max(2,Math.ceil(run/3.82))):2
  for(let i=0;i<n;i++){
    const u=first+.864+(run-1.742)*i/(n-1)
    const foot=near?.083:0
    block(iron,u,(y+foot)*.5,z,.152,y-foot,.143)
    if(!near)continue
    block(a.paint,u,.068,z,.314,.136,.344)
    g.pipe(zinc,at(u-.071,y,z),at(u+.071,y,z),.127,10)
  }
  if(!near)return
  const v=w*.672
  // Drop from the inspection hatch into the lead header below.
  a.tube(iron,[[end-.618,y,v],[end-.618,y,z],[end-.281,y,z]],.096,.138)
  block(cast,end-.618,.5*y,z,.196,y,.204,.016)
  const out=last-.022
  a.tube(pipe,[[out-.224,y,z],[out,y,z],[out,.026,z]],.063,.134)
  block(a.seam,out,.056,z,.226,.112,.23,.017)
  block(caution,out,.105,z,.169,.053,.164,.011)
}

export function garden(site:Drawing,frame:Plot,h:number,collector:boolean) {
  field(shop(site,frame,h),orders[site.lease.name]??(collector?'saw':'shade'),collector)
}
