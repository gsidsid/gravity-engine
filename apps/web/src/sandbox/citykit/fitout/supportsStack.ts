import { eaveSocket } from './eaveSocket'
import type { Workshop } from '../stackskin/workshop'
import { brass, felt, gun, hands, iron, nickel, oxide, seal, shell, steel } from './supportsKit.ts'

// Reuse the casting shop of the stack above us. These locations are
// also surveyed by the shop furnishing solver. All widths are limited
// by the original shoe and the entrance pair is split around the door.
export function stackPier(k:Workshop,x:number,end:boolean,h:number) {
  const {ice,copper,site,p,fine,block,cast,t,at,jacket}=k
  const s=Math.sign(x),hand=site.index%2?-s:s
  const a=end?1.657:ice?.925:copper?.363:.573
  const foot=ice?.878:.616,cap=h-(end?.683:ice?.579:.413)
  const marker=end?-.533*s:0
  const face=(ice?1.299:copper?1.154:1.203)*.5+.109
  const pin=(x:number,y:number,z:number,r:number)=>
    t.pipe(nickel,at(x,y,z-.032),at(x,y,z+.045),r,6)
  // Two-tier sole. The scuff band and studs are only needed on the
  // pedestrian mesh, the turned-back bearing is common to both levels.
  cast(p.frame,0,.118,2*a,1.531,0,foot,.127,fine?.076:0)
  if(ice){
    // Twin insulated ribs flank a recessed hot return. The ceramic
    // shoulders take roof load outside the ventilated service panel.
    const outer=end?1.061:.538
    block(shell,0,.088,a*1.553,1.12,foot-.163,cap+.116)
    for(const d of hands)block(jacket,d*outer,.152,end?.637:.387,1.238,foot-.073,cap+.047)
    block(iron,0,.153,a*1.746,1.369,cap-.199,cap+.073)
    cast(site.chalk,0,.167,1.918*a,1.597,cap,h+.062,.116,.052)
    if(!end)eaveSocket(k,x,foot,cap)
    if(!fine)return
    const q=end?.675*s:0
    block(steel,0,.144,1.832*a,1.396,foot-.071,foot+.104)
    block(iron,q,.678,.563,.253,2.923,4.178)
    block(felt,q,.811,.417,.089,3.045,4.027)
    for(let j=0;j<5;j++)
      block(j===1?brass:steel,q,.845,.395,.121,3.114+j*.192,3.18+j*.192)
    for(const d of hands){
      const u=d*outer
      block(shell,u,.751,.284,.153,1.065,1.712)
      pin(u,1.531,.824,.059)
      block(site.accent,u,.862,.218,.223,cap-.16,cap+.321)
    }
    if(end){
      // Recess the paired taps between the two heat jackets.
      for(const d of hands){
        const u=q+d*.158
        t.pipe(d<0?brass:steel,at(u,.925,.745),at(u,3.04,.745),.081,7)
      }
      block(p.frame,q,.724,.526,.274,1.733,1.862)
    }
  }else if(copper){
    // The freight gate uses rolled wide-flange sections. Paired at
    // the lobby, single between tenants. Keep daylight behind the web.
    const web=end?.233:.131, flange=end?.942:.53
    const eyes=end?[-.766,.766]:[0]
    for(const u of eyes){
      block(p.frame,u,.072,web,1.113,foot-.115,cap+.098)
      block(iron,u,-.439,flange-.02,.122,foot-.091,cap+.036)
      block(oxide,u,.616,flange,.147,foot-.064,cap+.051)
      block(p.rib,u,.111,flange+.087,1.321,cap-.298,cap+.026)
    }
    block(iron,0,.088,a*1.914,1.468,cap,h+.031)
    block(p.rib,0,.174,a*1.972,1.597,h-.167,h+.063)
    if(!fine)return
    const u=end?.496*s:hand*.209
    t.pipe(brass,at(u,.678,.368),at(u,cap-.115,.368),.071,8)
    for(const y of [foot+.112,2.752,cap-.601]){
      const width=end?.614:.347
      block(gun,u*.694,.347,width,.207,y,y+.127)
    }
    for(const u of eyes){
      block(gun,u,.114,flange+.091,1.384,foot-.053,foot+.103)
      for(const y of [foot+.165,cap-.416]){
        block(site.accent,u,.676,flange-.035,.139,y-.109,y+.113)
        if(end)for(const d of hands)pin(u+d*.336,y,.741,.057)
        else pin(u,y,.741,.061)
      }
    }
    if(end){
      block(k.ink,-marker,.717,.363,.151,1.462,2.513)
      block(p.frame,-marker,.798,.277,.114,1.699,2.404)
      pin(-marker,2.078,.847,.071)
    }
  }else{
    // Two upright concrete leaves carry a continuous transfer beam.
    // A separate roof leader at one edge terminates in the foot trap.
    const spread=end?.804:.257
    for(const d of hands)
      block(end?site.rock:site.cheek,spread*d,.11,end?1.046:.424,1.194,foot-.153,cap+.037)
    block(jacket,0,.089,a*1.743,1.311,cap-.229,cap+.156)
    cast(site.rock,0,.153,1.934*a,1.591,cap,h+.061,.156,.041)
    const drain=end?.731*s:hand*.327
    if(!fine){
      block(brass,drain,.746,.168,.193,foot-.011,cap+.053)
      return
    }
    block(steel,0,.108,a*1.853,1.422,foot-.073,foot+.073)
    block(seal,0,.091,a*1.703,1.364,cap-.151,cap-.057)
    t.pipe(brass,at(drain,foot-.062,.757),at(drain,cap+.094,.757),.088,8)
    for(const y of [1.173,2.878,cap-.341])block(steel,drain,.737,.266,.282,y-.043,y+.047)
    block(gun,drain,.743,.314,.292,foot-.013,foot+.429)
    pin(drain,foot+.224,.891,.072)
    for(const d of hands){
      const q=spread*d
      block(p.frame,q,.769,end?.551:.227,.314,cap-.468,cap+.243)
      pin(q,cap-.207,.916,.069)
    }
    if(end){
      block(site.accent,0,.713,.989,.266,.814,1.186)
      for(const d of hands)pin(d*.368,.996,.844,.062)
    }
  }
  // Surveyed blade on the sheltered side, below a folded water lip.
  block(p.dark,marker,face+.059,.284,.433,1.42,2.735)
  block(site.paper,marker,face+.263,.112,.047,1.769,2.591)
  block(steel,marker,face+.183,.336,.198,2.657,2.753)
  if(end)for(const d of hands){
    block(p.rib,a*.667*d,.852,.292,.148,.149,.447)
    pin(a*.667*d,.311,.931,.065)
  }
}
