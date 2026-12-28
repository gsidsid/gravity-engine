import type { Drawing } from '../../urban/estates/front'
import { brass, felt, gun, iron, nickel, seal, steel } from './supportsKit.ts'

// Middle-distance gallery. Leave the measured glass whole so its room
// chart and the machinery behind it keep their original coordinates.
// Split only the physical sill and stop at the actual shop bay spacing.
export function galleryFrame(b:Drawing,s:number,start:number,width:number,n:number){
  const {member:box,hot,cold,works,lining,frame,trim,rib,shell}=b
  const centre=s*(start+width*.5)
  const step=width/n
  const z=cold?.583:hot?.391:.466
  box(rib,centre,.421,.347,width,.806,.761)
  box(frame,centre,4.677,.239,width-.012,.818,.556)
  box(lining,centre,4.125,.543,width-.052,.45,1.112)
  box(cold?frame:hot?trim:steel,centre,4.256,1.098,width-.073,.124,.112)
  box(cold?seal:iron,centre,.731,.703,width+.037,.161,.152)
  for(let i=0;i<=n;i++){
    const x=s*(start+i*step)
    const strong=i===0||i===n||i%3===1
    const w=strong?.266:.168
    const d=strong?z*2:z*1.31
    box(i%2?frame:rib,x,2.54,d*.48,w,5.046,d)
    box(cold?shell:hot?lining:trim,x,2.498,d*.968,w-.054,4.337,.155)
    if(strong){
      box(hot?iron:steel,x,.633,d*.663,w+.033,.403,d*.913)
      box(frame,x,4.68,d*.587,w+.043,.617,d*1.167)
    }
    if(i===n)continue
    const q=x+s*step*.5
    const opening=step-.361
    if(opening<=.28)continue
    const exhibit=works&&i===Math.floor(n/2)&&step>=2.995&&width>=5.9
    // The exhibit drawer still slides out on its own stock runners.
    if(!exhibit)box(cold?rib:hot?lining:steel,q,.797,.768,opening,.13,.639)
    if(cold){
      box(felt,q,.409,.748,opening*.832,.241,.146)
      box(rib,q,.428,.825,opening*.754,.059,.106)
      box(steel,q,3.961,.846,opening,.198,.759)
    }else if(hot){
      box(iron,q,3.712,.778,opening,.137,1.199)
      box(i%2?frame:lining,q,3.673,1.362,opening-.029,.126,.139)
      for(const k of [-1,1])box(frame,q+k*opening*.396,3.855,.838,.114,.288,.742)
      if(strong)box(brass,x,4.474,.898,.11,1.131,.136)
    }else{
      box(gun,q,.631,.767,opening*.902,.081,.174)
      box(nickel,q,3.966,.724,opening,.182,.859)
      if(!works)box(lining,q,4.757,.534,opening,.383,.102)
    }
  }
}

