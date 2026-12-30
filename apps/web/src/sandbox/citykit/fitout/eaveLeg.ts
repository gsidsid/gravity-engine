import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { clients } from '../../urban/estates/ledger'
import { bench, brass, gun, hands, iron, nickel, seal, steel } from './supportsKit'
import { type Station, station, drain, mesh, shoe, slag, tar, zinc } from './ballastKit'

// The opaque end return is a shaft. The side of the tenancy with the
// service meter carries its equipment. On the other side only the
// settlement joint and damp course are exposed. The bearing, glazing,
// hinged screens and the walking survey all stay where they were.
export function eaveLeg(g:Works,theme:PortTheme,index:number,hand:number,
  u:number,z:number,fine:boolean){
  const l=clients[index],service=hand===l.direction
  const dry=theme==='badlands',ice=theme==='ice'
  const x=hand*(u-.768)
  const t=bench(g.g,theme,l.name+' return',x,z,fine).t
  const p=station(t,[x,0,z],Z)
  const {fold,block}=p
  const leaf=dry?iron:ice?gauge:drain
  const h=ice?.728:dry?.415:.538
  // Replaceable cast toe, drained along its entire joint. Carry the
  // side channel down behind it so the outer edge is never floating.
  fold(leaf,0,1.217,[[.027,-.026],[.048,.122],[h-.051,.122],[h,-.018]],true)
  block(steel,.54*hand,.081,h-.147,4.991,-.022,.072)
  if(!service){
    fold(ice?nickel:shoe,-hand*.083,1.016,[[h+.082,-.021],[h+.091,.073],[h+.161,-.016]],true)
    if(fine){
      block(tar,.46*hand,.051,h+.224,4.819,-.014,.026)
      block(leaf,0,1.092,4.761,4.944,-.029,.076)
      for(const d of hands)p.nut(zinc,d*.453,h*.482,.122,.036)
    }
    return
  }
  if(dry)separator(p,l.use===0,hand,fine)
  else if(ice)valve(p,l.use===3,hand,fine)
  else leader(p,l.use===0,hand,fine)
}

const gauge=metal.satin(0x777f83),bronze=metal.satin(0x8a6c4a)
const ceramic=metal.ceramic(0xb1b7b1),clay=metal.grit(0x9a715a)
const oxide=metal.enamel(0x8b5139),green=metal.enamel(0x496255)

// A folded intake on the hot face away from occupied rooms. Residential
// shafts draw above the window line and let dust drop into a slim boot.
// Market returns instead have a full-height washable filter cassette
// and a pull-out collection pan. The outlet is always back into the wall.
function separator(p:Station,home:boolean,s:number,fine:boolean){
  const {fold,block,nut}=p
  const x=-s*.068,y=home?3.084:1.751,cap=home?4.713:3.724
  const w=home?.841:1.033
  block(shoe,x,w-.186,y-.121,cap+.181,-.037,.173)
  block(mesh,x,w-.046,y,cap,.151,.251)
  fold(home?clay:slag,x,w+.067,[[cap-.028,.127],[cap-.01,.423],[cap+.079,.428],[cap+.199,-.018]],true)
  if(home){
    // Offset folded throat and inspection cover sit on one datum.
    block(oxide,x,.386,.327,y+.112,-.019,.219)
    fold(iron,x,.446,[[.532,.171],[.691,.284],[1.298,.284],[1.432,.164]],true)
  }else{
    block(gauge,x,.514,cap+.113,4.976,-.019,.139)
    fold(oxide,x,.932,[[.431,-.021],[.531,.316],[1.491,.316],[y+.081,.084]],true)
    block(iron,x,.647,1.033,1.329,.307,.335)
    block(steel,x,.461,1.214,1.302,.324,.406)
  }
  // Actual blade depth and air gap are retained at approach distance.
  const n=home?6:8
  for(let i=0;i<n;i++){
    const a=y+.06+i*(cap-y-.073)/n
    fold(i===0?bronze:home?gauge:iron,x,w-.122,
      [[a,.243],[a+.011,.382],[a+.041,.387],[a+.142,.238]])
  }
  if(!fine)return
  for(const k of hands){
    const a=x+k*(w*.5-.035)
    block(slag,a,.076,y-.041,cap+.064,.123,.392)
    for(const b of [y+.093,cap-.124])nut(zinc,a,b,.392,.029)
  }
  fold(steel,x,w-.093,[[y-.094,.153],[y-.064,.393],[y+.022,.174]],true)
  if(home){
    block(steel,x,.279,.804,1.229,.279,.304)
    block(tar,x,.169,1.028,1.137,.299,.318)
    for(const k of hands){
      block(bronze,x,.438,2.174+k*.481,2.246+k*.481,-.028,.245)
      nut(iron,x+k*.089,.888,.304,.027)
    }
  }else{
    block(tar,x,.797,.654,.754,.308,.349)
    p.nosing(shoe,x,.739,.822,.33,.388,s>0?1:0)
    for(const k of hands)nut(steel,x+k*.393,1.266,.316,.046)
    block(slag,x,.567,4.153,4.236,.084,.184)
  }
}

// Frost. The high steam main has a removable insulated jacket. The
// shut-off is behind the sprung door, above the frozen splash zone.
function valve(p:Station,freight:boolean,s:number,fine:boolean){
  const {block,fold,nut}=p
  const x=-s*.104,w=freight?.831:.664
  block(iron,x,w,.652,4.974,-.037,.231)
  block(ceramic,x,w-.081,2.593,4.911,.218,.287)
  block(gauge,x,w+.127,1.092,2.664,.187,.328)
  fold(steel,x,w+.188,[[2.617,.216],[2.629,.427],[2.763,.227]],true)
  block(gun,x-.162*s,.169,1.533,2.338,.303,.363)
  block(steel,x-.161*s,.072,1.692,2.169,.344,.411)
  if(!fine)return
  for(const y of [.946,3.211,4.577]){
    block(steel,x,w+.051,y-.048,y+.028,.171,y<1?.253:.316)
    for(const k of hands)nut(shoe,x+k*(w*.5-.052),y-.013,y<1?.253:.316,.024)
  }
  for(const k of hands)block(nickel,x+s*w*.48,.111,1.743+.471*k,1.94+.471*k,.303,.36)
  fold(gauge,x,w-.032,[[1.113,.313],[1.145,.414],[1.21,.321]],true)
  block(tar,x+.036*s,.123,2.189,2.341,.31,.349)
  nut(brass,x+.036*s,2.266,.349,.048)
}

// Range. A real leader enters a catchpot with an exposed removable
// basket. A raised heel protects the bottom joint from trolley strikes.
function leader(p:Station,home:boolean,s:number,fine:boolean){
  const {t,point,block,fold,nut}=p
  const x=-s*.109,r=home?.127:.169
  const line=(a:number,b:number)=>[point(x,a,.231),point(x,b,.231)] as const
  t.pipe(home?bronze:drain,...line(1.244,4.664),r,fine?12:8)
  block(shoe,x,.608,4.553,4.977,-.019,.462)
  fold(green,x,.726,[[.437,-.023],[.567,.418],[1.189,.418],[1.431,.224],[1.474,-.023]],true)
  for(const h of [1.693,4.079]){
    block(iron,x,.537,h-.054,h+.054,-.039,.207)
    if(fine)t.pipe(steel,...line(h-.06,h+.06),r+.023,10)
  }
  if(!fine)return
  block(seal,x,.563,.779,1.161,.396,.443)
  block(steel,x,.479,.821,1.116,.423,.472)
  for(const k of hands)nut(iron,x+k*.151,.949,.472,.038)
  p.nosing(bronze,x,.642,.782,.398,.486,s<0?1:0)
  fold(zinc,x,.661,[[4.77,.437],[4.817,.503],[4.857,.452]],true)
  for(const h of [1.685,4.075])for(const k of hands)nut(nickel,x+k*.226,h,.207,.033)
}
