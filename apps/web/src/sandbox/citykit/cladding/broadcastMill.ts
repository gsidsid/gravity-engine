import type { Wall } from '../../urban/stacks/frame'
import type { Coating, V, Axes } from '../../vessel/geometry'
import { Y } from '../../vessel/geometry'
import { type Shop, type Bay, lineShop, milled, shoe, iron, zinc, gasket } from './broadcastShop'
import { riser, serviceWalk, vanes } from './broadcastPlant'

// The lower part of Lagoon is the pump hall. Its replacement ends at
// the original glazing sill. Studio and office floors above stay locked
// to the shared pane survey, including the level of the transfer deck.
export const lagoon = (f: Wall) => f.site.index===10 && f.b.work && (f.front||f.back) &&
  f.lo===15 && f.head===88 && f.span>99 && f.site.lod>0

// A real fan well. The motor support spans the bell mouth, and individual
// blade roots meet the hub inside the ring, behind a separate safety rail.
function blower(s: Shop, box: Bay) {
  const {x0,x1,base,cap,depth}=box
  const {t,n,fine,point,bar,strip}=s
  const x=(x0+x1)*.5,y=(base+cap)*.5
  const centre=point(x,y,depth)
  const right: V=[n[2],0,-n[0]], axes: Axes=[n,right,Y]
  const r=Math.min((x1-x0)*.453,(cap-base)*.461)
  const count=fine?32:20
  t.turn(shoe,centre,[[0,r],[.712,r],[.838,r-.126],[.838,r-.323],[.695,r-.466],[0,r-.466]],count,axes)
  t.turn(zinc,centre,[[.805,r-.188],[.873,r-.188],[.896,r-.211],[.896,r-.258],[.817,r-.258]],count,axes)
  const neck=r*.227
  t.turn(iron,centre,[[.108,0],[.108,neck],[.974,neck],[1.034,neck-.06],[1.034,0]],fine?24:12,axes)
  const vanes=fine?11:8
  for(let i=0;i<vanes;i++){
    const a=Math.PI*2*i/vanes
    const at=(len: number,angle: number,d: number) =>
      point(x+len*Math.cos(a+angle),y+len*Math.sin(a+angle),depth-d)
    const v=4.62/vanes
    const rootA=at(neck-.042,0,.351), rootB=at(neck-.042,v,.598)
    const tipA=at(r-.578,-v*.127,.234), tipB=at(r-.578,v*.587,.537)
    t.face([rootA,tipA,tipB],milled,n)
    t.face([rootA,tipB,rootB],milled,n)
    if(fine)t.face([rootB,tipB,at(r-.579,v*.592,.466),at(neck-.04,v,.525)],iron,n)
  }
  // The exterior frame is fixed and the vane tips clear it by 170 mm.
  for(const k of [-1,1]){
    bar(zinc,[x+k*(r-.179),y,depth-.78],[x+k*(r-.369),y,depth-.94],.163,.171)
    bar(shoe,[x+k*(r-.365),y,depth-.94],[x+k*neck*.762,y,depth-.94],.139,.125)
  }
  t.turn(strip,centre,[[.983,neck*.551],[1.103,neck*.551],[1.146,neck*.551-.043],[1.146,0]],fine?16:9,axes)
  if(fine){
    for(let k=0;k<8;k++) {
      const a=k*Math.PI*.25
      s.keeper(x+neck*.743*Math.cos(a),y+neck*.743*Math.sin(a),depth-1.034,.042)
    }
    for (const h of [-.56,-.23,.23,.56])
      bar(zinc,[x0-.037,y+h*r,depth-1.237],[x1+.037,y+h*r,depth-1.237],.046,.062)
  }
}

// Split the broad substation here rather than repeating one grille over
// three storeys. The top row collects the flow from the lower intake.
function plenum(s: Shop,bay: Bay,i: number,back: boolean) {
  const {x0:a,x1:b,base:y,cap:h,depth:d}=bay
  const {block,hat,dry,cold,panel}=s
  const width=b-a,x=(a+b)*.5
  panel(gasket,a,b,y,h,d)
  const plant = i===(dry?1:3)
  if(plant && !back && !cold) {
    const end=a+Math.min((h-y)*1.03,width*.647)
    blower(s,{...bay,x1:end})
    hat(s.strip,end-.088,end+.183,y,h,.331,d,.051)
    vanes(s,{...bay,x0:end+.187},5,y,h,true)
  } else if(dry && i%2===0) {
    // Parallel dust settling hoppers with screened drains under a split
    // cover. The hoods have real folded feet and removable pairings.
    const w=width/3
    for(let j=0;j<3;j++){
      const x0=a+w*j,x1=x0+w
      vanes(s,{...bay,x0:x0+.064,x1:x1-.064},7,y+.54,h-.41)
      block(j===1?s.strip:shoe,x0+w*.5,y+.466,.431,w-.194,.413,.729)
      if(j>0)hat(zinc,x0-.091,x0+.091,y,h,.211,d,.049)
    }
    block(s.light,x,h-.342,.912,width,.214,1.552)
    // Center return is attached to the back by a separate cross member.
    block(iron,x,y+.501,d*.685,width,.312,d*.655)
  } else {
    vanes(s,bay,cold?13:Math.ceil((h-y)/1.111))
    if(cold){
      const dz=d*.241
      for(const v of [y+.974,h-.957])block(s.strip,x,v,dz,width,.193,dz*.934)
    }else if(!back){
      const vent=a+width*.184
      hat(s.rail,vent-.347,vent+.347,y,h,.221,d,.104)
    }
  }
}

function bearer(s: Shop,l: number,r: number,lo: number,high: number,m: Coating){
  const w=r-l
  const n=Math.max(2,Math.round((high-lo)/7.313))
  for(let i=0;i<n;i++){
    const y=lo+(high-lo)*i/n,h=lo+(high-lo)*(i+1)/n
    s.panel(m,l,r,y,h-.123)
    s.panel(iron,l,r,h-.123,h)
  }
  // Recess a plumb expansion seam where the wall meets a large tower.
  // A narrow flat cheek carries only the real control joints above.
  if(w<2.001)return
  const x=(l+r)*.5
  s.hat(s.skin,x-.463,x+.463,lo+.524,high-.489,-.268,.051,.123,true)
}

function intake(s: Shop,l: number,r: number,lo: number,high: number,m: Coating,back: boolean) {
  const width=r-l, count=back?4:5, span=width/count
  const split=lo+14.29, access=split+4.217
  const rates=[0,.974,2.126,3.041,3.982,5]
  const index=(j: number)=>back?l+j*span:l+rates[j]*span
  let a=l
  for(let i=0;i<count;i++) {
    const b=index(i+1)
    const start=a+.559, end=b-.527
    bearer(s,a,start,lo,high,m)
    bearer(s,end,b,lo,high,m)
    s.panel(shoe,start,end,lo,lo+.894)
    const main=s.well(start,end,lo+.894,split-.273,.418,1.917)
    plenum(s,main,i,back)
    s.panel(m,start,end,split-.273,split)
    const floor=s.well(start,end,split,access,.178,2.014)
    serviceWalk(s,floor,i===1||i===count-1,i%2===1)
    s.panel(s.skin,start,end,access,access+.491)
    const top=s.well(start,end,access+.491,high-.945,.37,1.438)
    const {x0,x1,base,cap,depth}=top
    const y=base+(cap-base)*.693
    s.panel(iron,x0,x1,base,cap,depth)
    if(i===1||i===count-1){
      const x=(x0+x1)*.5,span=x1-x0
      const sectors=s.cold?3:s.dry?2:4
      for(let k=0;k<sectors;k++){
        const a=x0+k*span/sectors,b=a+span/sectors
        const m=s.dry&&k===0?s.strip:k%2?zinc:s.light
        s.hat(m,a+.126,b-.126,base+.319,cap-.231,.428,depth,.236,true)
        if(!s.fine)continue
        for(const u of [a+.635,b-.635])s.keeper(u,base+.731,.428,.077)
      }
      s.block(shoe,x,y,.392,span-.47,.471,.338)
      if(s.fine)s.block(s.strip,x,y-.073,.24,span-.739,.139,.098)
    } else {
      vanes(s,top,s.cold?11:9,base,cap,!s.cold&&i===2)
    }
    s.panel(m,start,end,high-.945,high)
    a=b
  }
}

function sluice(s: Shop,l: number,r: number,lo: number,high: number,paint: Coating) {
  const x0=l+1.019,x1=l+(r-l)*.326,x2=x1+.833,x3=r-1.169
  bearer(s,l,x0,lo,high,paint)
  bearer(s,x1,x2,lo,high,paint)
  bearer(s,x3,r,lo,high,paint)
  const low=lo+1.359,h=high-1.369
  s.panel(s.skin,x0,x1,lo,low)
  s.panel(paint,x0,x1,h,high)
  riser(s,s.well(x0,x1,low,h,.231,1.56),[21.73,29.097,34.611,39.924,52.238,65.351,79.122],true)
  let bottom=lo
  const heights=[33.611,49.082,63.904,high]
  for(let i=0;i<heights.length;i++){
    const top=heights[i]
    s.panel(paint,x2,x3,bottom,bottom+.773)
    s.panel(s.skin,x2,x3,top-.421,top)
    const wing=s.well(x2,x3,bottom+.773,top-.421,.267,1.283)
    const {x0:a,x1:b,depth:d,base,cap}=wing
    s.panel(iron,a,b,base,cap,d)
    if(i===0||i===2) {
      vanes(s,wing,s.cold?7:11)
    }else{
      const x=(a+b)*.5
      for (const k of [-1,1]){
        const l=k<0?a:x, r=k<0?x:b
        s.hat(k<0?zinc:s.skin,l+.067,r-.067,base+.097,cap-.096,.282,d,.167,true)
        const mid=(l+r)*.5
        s.block(k<0?s.strip:shoe,mid,base+1.612,.247,(r-l)*.684,.349,.192)
        if(s.fine)s.block(s.lamp,mid,base+1.624,.151,(r-l)*.287,.076,.083)
      }
    }
    bottom=top
  }
}

export function liquidBank(f: Wall,left: number,right: number,sill: number,m: Coating) {
  if(!lagoon(f))return false
  const {site,span,normal,point,head,lo}=f
  const s=lineShop(site.g,point,normal,site.theme,site.lod)
  if(left>9)sluice(s,0,left,lo,head,m)
  else bearer(s,0,left,lo,head,m)
  if(span-right>9)sluice(s,right,span,lo,head,m)
  else bearer(s,right,span,lo,head,m)
  intake(s,left,right,lo,sill,site.rock,f.back)
  return true
}
