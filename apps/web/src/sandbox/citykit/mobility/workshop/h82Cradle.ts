import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { signal } from '../../../motorpool/shop'
import { sheet } from '../motor/die'
import { end, flank, insert, pin, shell, top } from '../heavy/form'
import { cast, flint, paint, silver } from './marqueShell'
import { chalk, coal, scrub, type } from './shop'
import { cartridge } from './h82Spool'

// Forged skid, keyed saddles and two externally accessible cam shafts.
// One set of hard points accepts every service cartridge. There is no
// hidden box behind the web. The side bays remain open to daylight.
const oxide=paint(0x935634,.392),safety=paint(0xc39446,.443)
const dark=metal.grit(0x424243),chain=metal.satin(0x83827a)

function saddle(b:Car,s:number,z:number,forward:boolean){
  const {t,mid,fine}=b
  const f=flank(s),seat=forward?.598:.631
  const p=(x:number,y:number,u=0):V=>[s*x,y,z+u]
  const heel=p(1.038,1.269),hub=p(.714,1.735)
  const cheek=forward?flint:cast
  // Forked transfer irons take the suspended mass into the chassis
  // channels. Their stepped lower ends straddle a lateral lock shaft.
  t.beam(cheek,heel,hub,.135,.183,mid?.018:0)
  t.beam(iron,p(.461,1.128),p(seat,1.589),.094,.158,mid?.011:0)
  t.pipe(steel,p(.619,1.73),p(.926,1.73),.119,fine?22:mid?12:6)
  t.pipe(coal,p(.896,1.73),p(.955,1.73),.092,fine?16:mid?10:6)
  t.box(cast,p(1.026,1.189),[.148,.238,.269],mid?.016:0)
  t.beam(iron,p(1.035,1.196,-.277),p(.807,1.538),.076,.07)
  t.beam(iron,p(1.035,1.196,.277),p(.807,1.538),.076,.07)
  if(!mid)return
  const c=p(.966,1.73)
  insert(b,safety,c,f,.126,.089,.008,.043,.004)
  insert(b,iron,p(1.123,1.184),f,.202,.153,.012,.064,.004)
  t.pipe(steel,p(1.104,1.194),p(1.153,1.194),.057,12)
  t.pipe(dark,p(1.133,1.194),p(1.165,1.194),.041,10)
  t.beam(safety,p(1.149,1.193,-.011),p(1.149,1.173,.226),.046,.027,.007)
  if(!fine)return
  for(const u of [-.081,.081])for(const y of [1.132,1.235])pin(b,p(1.123,y,u),f,.01,silver)
  for(const u of [-.033,.033])pin(b,p(.966,1.732,u),f,.009,steel)
  t.beam(chain,p(1.054,1.324),p(.835,1.623),.031,.078,.004)
  t.pipe(flint,p(.867,1.693,-.117),p(.866,1.691,.111),.029,10)
  t.pipe(iron,p(1.122,1.166,.211),p(1.165,1.167,.211),.027,8)
}

function sill(b:Car,s:number){
  const {t,mid,fine}=b,f=flank(s)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  // Outboard C section and a narrow unpainted rubbing surface.
  t.beam(iron,p(1.019,1.165,-2.981),p(1.019,1.165,.526),.146,.124,mid?.014:0)
  t.beam(b.ink,p(1.068,1.217,-2.966),p(1.068,1.217,.482),.055,.076)
  for(const z of [-2.373,-.236])saddle(b,s,z,z> -1)
  for(const z of [-2.811,.305]){
    t.box(flint,p(1.091,1.179,z),[.071,.076,.158],mid?.008:0)
    const cap=(x:number,w:number,h:number)=>[p(x,1.182-h,z-w),p(x,1.182-h,z+w),
      p(x,1.182+h,z+w),p(x,1.182+h,z-w)]
    const lens=cap(1.138,.052,.013),rim=cap(1.121,.062,.022)
    b.rig.skin(0xe9a34b,lens,[s,0,0],signal)
    const out:V[]=[[0,-1,0],[0,0,1],[0,1,0],[0,0,-1]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,safety,lens[i],lens[j],rim[j],rim[i],out[i])
    }
    if(fine)t.box(steel,p(1.112,1.216,z),[.052,.012,.154],.002)
  }
  if(!mid)return
  t.box(steel,p(1.091,1.179,-.872),[.071,.076,.158],.008)
  insert(b,safety,p(1.13,1.182,-.872),f,.119,.04,.009,.037)
  insert(b,cast,p(1.12,1.188,-1.551),f,.682,.133,.012,.067,.006)
  type(b,p(1.12,1.188,-1.551),f,'SWL   06T',.537,.071,chalk)
  if(fine){
    for(const z of [-1.865,-1.237])pin(b,p(1.12,1.188,z),f,.009,steel)
    for(const z of [-2.648,-.955,.104])scrub(b,p(1.106,1.219,z),f,.244,.026,173+Math.round(z*10))
  }
}

function winch(b:Car,s:number){
  const {mid,t,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  t.beam(iron,p(.83,1.111,.531),p(.835,1.874,.536),.098,.117,mid?.014:0)
  t.beam(cast,p(.881,1.17,.104),p(.839,1.722,.538),.091,.087)
  // Keep the silhouette of the drum beyond the last handoff. The
  // elevated fairlead is still visible over the battery box there.
  const f=flank(s)
  t.turn(oxide,p(.863,1.81,.536),[[-.061,0],[-.061,.143],[.117,.142],[.143,.122],[.146,0]],fine?18:mid?12:8,f)
  if(!mid)return
  t.pipe(steel,p(.973,1.81,.536),p(1.043,1.81,.536),.072,fine?16:10)
  if(!fine)return
  for(let j=0;j<6;j++){
    const a=j*tau/6
    pin(b,p(1.009,1.81+.102*Math.cos(a),.536+.102*Math.sin(a)),f,.009,silver)
  }
  t.pipe(coal,p(.854,1.754,.507),p(.924,1.253,.465),.041,10)
  t.pipe(flint,p(.93,1.369,.474),p(.952,1.197,.464),.044,12)
}

// Steel rope leaves the top of the winch, bears down on a grooved
// roller on the forward trunnion and returns to the fixed rear heel.
// Both stays run outside the insulation and below the cartridge label.
const rope=metal.satin(0xb4ac99),bushing=metal.turned(0x908776)
function stay(b:Car,s:number){
  const {t,mid,fine}=b,f=flank(s)
  const p=(x:number,y:number,z:number):V=>[x*s,y,z]
  const feed=p(.921,1.952,.531),guide=p(.921,1.952,-.228)
  const eye=p(1.048,1.365,-2.334)
  const point=(u:number):V=>[guide[0]+u*(eye[0]-guide[0]),guide[1]+u*(eye[1]-guide[1]),
    guide[2]+u*(eye[2]-guide[2])]
  const n=fine?10:mid?7:5
  t.pipe(rope,feed,guide,.016,n)
  t.pipe(rope,point(-.004),eye,.016,n)
  t.box(flint,p(.86,1.848,-.233),[.135,.136,.129],mid?.012:0)
  t.pipe(steel,p(.839,1.871,-.227),p(.978,1.871,-.227),.073,n*2)
  t.box(steel,p(1.047,1.316,-2.346),[.093,.147,.126],mid?.016:0)
  if(!mid)return
  // The two flange pairs constrain the rope. A short neck and zinc
  // ferrule protect the strands where the rear fork takes the load.
  t.turn(iron,p(.863,1.81,.536),[[.026,.136],[.029,.16],[.036,.162],[.042,.135]],fine?24:14,f)
  t.turn(steel,p(.863,1.81,.536),[[.072,.133],[.078,.161],[.088,.161],[.092,.136]],fine?24:14,f)
  t.pipe(bushing,p(.941,1.871,-.227),p(.957,1.871,-.227),.089,n*2)
  t.pipe(iron,p(.89,1.871,-.227),p(.903,1.871,-.227),.088,n*2)
  t.pipe(flint,p(.968,1.871,-.227),p(.996,1.871,-.227),.039,n)
  t.pipe(bushing,point(.866),point(.956),.024,n,.031)
  t.pipe(iron,point(.933),point(.999),.044,n)
  t.pipe(iron,p(.985,1.365,-2.334),p(1.114,1.365,-2.334),.048,n*2)
  t.pipe(safety,p(1.11,1.365,-2.334),p(1.127,1.365,-2.334),.032,8)
  // The stowed messenger wire runs in clips under the port stay.
  // Its breakaway is reached from above the battery boarding step.
  if(s<0){
    t.pipe(dark,p(1.036,1.308,-2.291),p(1.024,1.297,-.241),.022,n)
    for(const z of [-2.041,-.576]){
      t.beam(cast,p(1.036,1.215,z),p(1.032,1.314,z),.056,.072)
      t.pipe(steel,p(1.03,1.304,z-.032),p(1.03,1.304,z+.032),.03,n)
    }
  }
  if(!fine)return
  for(const [a,c] of [[.869,.884],[.912,.928]])t.pipe(silver,point(a),point(c),.033,12)
  t.pipe(steel,point(.059),point(.109),.021,10)
  t.pipe(oxide,point(.071),point(.091),.023,10)
  t.pipe(steel,p(.932,1.872,-.227),p(1.018,1.872,-.227),.022,8)
  pin(b,p(1.127,1.365,-2.334),f,.013,flint)
  for(let i=0;i<3;i++){
    const x=.91+i*.011
    t.turn(chain,p(x,1.81,.536),[[-.006,.139],[0,.146],[.006,.139]],24,f)
  }
}

export function cradle(b:Car){
  const {t,mid,fine}=b
  for(const s of sides){
    const x=s*.453
    shell(b,iron,[[-3.013,.114,.868,1.168,.044,.022,x],[-2.778,.143,.943,1.168,.029,.024,x],
      [.473,.133,.946,1.164,.031,.02,x],[.695,.116,.961,1.141,.036,.019,x]])
    sill(b,s)
    winch(b,s)
    stay(b,s)
  }
  for(const z of [-2.892,-2.373,-.236,.416]){
    t.box(coal,[0,1.111,z],[2.122,.141,.213],mid?.013:0)
    if(mid){
      t.box(flint,[0,1.172,z],[1.854,.043,.167],.009)
      if(fine)for(const s of sides)pin(b,[s*.845,1.1935,z],top,.013,steel)
    }
  }
  // Head stop and protective backing mesh sit well forward of the
  // bore. The cartridge itself is hollow, not a dark end texture.
  t.beam(iron,[-.831,1.782,.578],[.819,1.782,.578],.115,.124,mid?.023:0)
  if(mid){
    t.box(cast,[0,1.604,.609],[1.012,.441,.089],.029)
    for(const x of [-.37,-.216,-.062,.092,.246,.4])
      t.beam(iron,[x,1.46,.564],[x,1.737,.564],.048,.038)
    insert(b,seal,[0,1.381,.529],end(-1),.856,.086,.019,.097)
  }
  cartridge(b)
}
