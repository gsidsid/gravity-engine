import type { Drawing } from '../../../urban/estates/front'
import type { Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'

// The only remaining open desks are the regulated ticket desks. The
// working detail is in the pass-through tray and recessed card reader.
export function ticketDesk(b:Drawing,x:number,fine:boolean){
  const {member:put,frame,lining,trim,rib,glass,dark,lamp}=b
  const bright=metal.turned(0xb2b2a3),plastic=metal.elastic(0x202122)
  const w=4.654
  put(frame,x,.476,.896,w,.934,.882)
  put(bright,x,.954,.941,w+.048,.099,1.002)
  put(dark,x,.241,1.335,w-.032,.132,.064)
  put(lining,x,.623,1.338,w-.213,.402,.053)
  put(plastic,x,2.08,.688,w,2.154,.24)
  for(const a of [-1,1]){
    const q=x+a*1.142
    put(glass,q,2.154,.804,2.149,1.677,.135)
    put(lining,q,1.261,.886,2.212,.132,.228)
    put(rib,q,1.111,.852,1.486,.227,.164)
    put(plastic,q,1.022,1.184,.652,.063,.532)
    put(bright,q,1.051,1.164,.487,.023,.436)
    put( lamp,q,2.947,1.014,1.956,.073,.361)
    put(trim,x+a*2.24,1.573,.947,.156,3.102,.487)
    if(!fine)continue
    for(const e of [-1,1]){
      put(bright,q+e*.298,1.059,1.179,.039,.071,.473)
      put(rib,q+e*.862,2.855,.914,.266,.115,.089)
    }
    put(frame,q+.736,1.172,1.293,.269,.441,.323)
    put(plastic,q+.736,1.199,1.465,.224,.292,.072)
    put(lamp,q+.736,1.257,1.501,.162,.061,.016)
    put(bright,q+.736,1.12,1.508,.166,.029,.028)
  }
  put(lining,x,2.073,1.031,.219,2.19,.432)
  put(rib,x,3.145,.996,w+.018,.286,1.167)
  if(fine){
    // The perforated talk-through sits on the centre stile.
    const insert=(m:Coating,y:number,z:number,d:number,h:number)=>put(m,x,y,z,.135,h,d)
    insert(plastic,1.573,1.247,.049,.271)
    for(let j=-2;j<=2;j++)insert(bright,1.573+j*.041,1.271,.014,.017)
  }
}
