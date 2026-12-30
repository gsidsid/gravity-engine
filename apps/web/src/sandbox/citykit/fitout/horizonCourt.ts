import type { V } from '../../vessel/geometry'
import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type Edge, horizonEdge, airGap, clamp, joint, lead } from './horizonEdge'

// Apricot Court's upper hotel has a side-loaded suspended blind frame.
// Use the actual mullion pitch so the rails do not cross the guest rooms.
function carriage(e:Edge,l:number,r:number,y:number,reach:number,lower:boolean){
  const {box,blade,fine,edge,alloy,paint}=e
  const c=(l+r)*.5
  box(airGap,c,y-.082,.089,r-l+.161,.423,.442)
  const nose=reach*(lower?.809:1)
  blade(l,r,y+.019,.154,nose,lower?paint:alloy,.174)
  for(const sign of [-1,1]) {
    const x=sign===1?r-.497:l+.573
    box(lead,x,y-.305,nose*.405,.174,.268,nose-.081)
    if(fine) {
      box(clamp,x,y-.337,nose*.838,.236,.153,.172)
      e.strut(paint,[x,y-.911,.092],[x,y-.349,nose*.733],.09,.129)
      box(lead,x,y-.913,.147,.246,.251,.33)
    }
  }
  if(!fine)return
  const w=r-l
  box(joint,c,y-.249,nose-.008,w-.571,.06,.049)
  box(edge,c,y-.152,nose-.01,w*.718,.06,.041)
}

// The folded parapet drains to the rear. A pair of davits runs on the
// reinforced fascia; the roof walk and the fan room stay unobstructed.
function cope(e:Edge,w:number,y:number,suspended:boolean) {
  const {box,strut,blade,edge,paint,cover,fine}=e
  box(joint,w*.5,y-.499,.142,w-.041,.781,.526)
  box(cover,w*.5,y-.579,.422,w-.175,.416,.273)
  const eaves=w*.319
  for(const [a,b] of [[.044,eaves-.063],[eaves+.063,w-.092]])
    blade(a,b,y-.18,.08,1.128,edge,.085)
  if(fine){
    const n=Math.ceil(w/4.9)
    for(let i=0;i<n;i++) {
      const x=(i+.5)*w/n
      box(i===n-1?e.alloy:paint,x,y-.574,.566,w/n-.083,.323,.134)
      box(clamp,x-w/n*.382,y-.589,.641,.174,.281,.074)
    }
  }
  if(!suspended)return
  const x=w*.73, top=y+1.141
  box(airGap,x,y-.083,.352,4.138,.27,.992)
  for(const a of [x-1.231,x+1.231]) {
    box(paint,a,y+.368,.626,.261,1.646,.341)
    strut(lead,[a,top-.101,.568],[a,top+.346,1.984],.217,.24)
    box(edge,a,y+.914,.628,.38,.161,.51)
    if(fine){
      strut(clamp,[a,y+.239,.686],[a,top+.24,1.757],.092,.125)
      const {at,g}=e
      g.g.pipe(airGap,at(a-.229,top+.271,1.849),at(a+.227,top+.271,1.849),.235,10)
      box(cover,a,y+.268,.611,.521,.551,.539,.074)
    }
  }
  box(lead,x,y+.425,.634,2.463,.256,.202)
}

// Narrow weathered bearing strips against the clay-coloured spines.
// At every second lift the sheathing breaks at a visible slip joint.
function stile(e:Edge,x:number,z:number,sill:number,high:number,rise:number) {
  const {box,fine,edge,paint,cover}=e
  box(airGap,x,(sill+high)*.5,(z+.227)*.5,.529,high-sill,.227-z)
  const n=Math.max(1,Math.round((high-sill)/(2*rise)))
  for(let i=0;i<n;i++){
    const a=sill+i*(high-sill)/n, b=a+(high-sill)/n
    box(i===0?paint:cover,x,(a+b)*.5,.287,.371,b-a-.098,.252)
    if(!fine)continue
    box(edge,x-.159,(a+b)*.5,.418,.077,b-a-.188,.089)
    box(lead,x,a+.216,.423,.464,.209,.137)
    box(clamp,x+.088,a+.215,.495,.138,.128,.051)
  }
}

export function horizonCourt(b:Site,origin:V,n:V,w:number,l:number,r:number,low:number,
  rise:number,count:number,pitch:number,back:number,top:number) {
  const e=horizonEdge(b.g,b.ice?'ice':b.dry?'badlands':'alpine',b.fine?2:1,origin,n)
  const {box,edge,alloy,cover,paint,fine}=e
  const hotel=origin[1]===52, street=n[2]>.99
  const span=r-l,bay=span/pitch
  const finish=metal.grit(e.hot?0x714c3d:e.frost?0x657179:0x625e55)
  const a=low+.131, high=low+rise*count-.08
  for(let j=0;j<=pitch;j++){
    const x=l+j*bay
    if(j===0||j===pitch){
      const bearing=x+(j===pitch?.16:-.16)
      box(paint,bearing,(a+high)*.5,.088,.44,high-a,.298)
      if(fine)box(edge,bearing,(a+high)*.5,.247,.089,high-a-.185,.096)
    } else stile(e,x,back-.037,a,high,rise)
  }
  for(let i=1;i<count;i++) {
    const y=low+i*rise
    if(!hotel&&i<2)continue
    const visor=hotel?(street?i===2:i===1||i===3):i===count-1||i===3
    if(!visor&&!fine)continue
    for(let j=0;j<pitch;j++){
      const x=l+bay*j
      if(visor&&(street||hotel||j!==pitch-1)){
        const depth=e.frost?1.157:e.hot?1.879:1.439
        carriage(e,x+.179,x+bay-.212,y,depth,!hotel)
      } else if(fine) {
        const mid=x+bay*.5
        box(airGap,mid,y-.011,-.072,bay-.184,.313,.482)
        box(j===pitch-1?finish:cover,mid,y+.013,.173,bay-.349,.189,.094)
        if(hotel)box(alloy,mid,y+.117,.212,bay-.49,.052,.149)
      }
    }
  }
  if(!hotel)return
  cope(e,w,top,street)
  const service=l*.492
  e.access(service,low+rise*.627,.003,Math.min(l-.332,2.439),rise*.821)
  if(fine) {
    const x=l*.31
    box(lead,x,low+rise*2.392,.124,.211,rise*2.448,.293)
    for(const k of [1.327,2.616,3.426]) {
      box(joint,x,low+rise*k,.222,.331,.273,.204)
      box(clamp,x,low+rise*k,.337,.197,.099,.075)
    }
    box(paint,service,low+rise*1.121,.216,l*.806,.387,.541)
  }
}
