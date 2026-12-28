import { Y,Z,X } from '../../vessel/geometry'
import { type Shop, pair,shoe,steel,paint,amber,clamp,alloy } from './goodsParts'

// The same single-space casting is instanced once per stall. Flexible
// tabs sit below the bumper and the charging lead stays behind the stop.
export function wheelStop(a:Shop,powered:boolean){
  const {box,t,fine}=a
  t.loft(shoe,[
    [0,.099,.842,.038],[.035,.133,.858,.042],
    [.067,.134,.859,.042],[.162,.077,.803,.039],
  ],[0,0,.697],[Y,Z,X])
  for(const s of pair){
    const x=s*.568
    box(amber,x,.152,.698,.291,.035,.17)
    box(paint,x,.077,.825,.285,.046,.026)
    if(fine){
      box(clamp,x,.167,.702,.108,.017,.098)
      t.pipe(steel,[x,.171,.699],[x,.19,.699],.034,6)
      for(const i of [-1,0,1])box(alloy,s*(.244+i*.052),.16,.692,.026,.014,.087)
    }
  }
  if(powered)charge(a)
}

function charge(a:Shop){
  const {box,t,tube,plate,rim,body,fine,dry,ice}=a
  const x=-1.332,z=.38
  box(plate,x,.118,z,.589,.236,.532,.058)
  box(clamp,x,.728,z,.318,1.067,.369,.019)
  box(body,x,1.221,z,.568,.692,.434,.041)
  box(shoe,x,1.253,z+.219,.424,.461,.053)
  box(rim,x,1.341,z+.242,.317,.141,.044)
  box(ice?paint:amber,x,1.371,z+.268,.189,.028,.021)
  const top=ice?1.683:1.581
  box(plate,x,top-.076,z+.051,.596,.152,.596,.029)
  if(dry)for(const s of pair)box(rim,x+s*.267,1.271,z+.236,.044,.52,.217)
  if(!fine)return
  for(const k of pair){
    box(clamp,x+k*.101,1.144,z+.245,.155,.106,.039)
    t.pipe(k<0?steel:plate,[x+k*.101,1.144,z+.26],[x+k*.101,1.144,z+.301],.041,10)
    box(steel,x+k*.197,.241,z+.15,.063,.027,.062)
  }
  for(const y of [.382,.629,.781])box(steel,x,y,z,.356,.051,.397)
  box(steel,x+.302,1.126,z,.092,.113,.189)
  box(rim,x+.367,.968,z,.085,.39,.137,.014)
  tube(shoe,[[x+.374,.892,z],[x+.364,.552,z-.049],[x+.287,.45,z-.07],
    [x+.251,.452,z-.07],[x+.125,.571,z-.054]],.025)
  for(let j=0;j<4;j++)box(alloy,x-.124+j*.081,1.049,z+.239,.043,.021,.044)
  if(ice)for(let j=0;j<5;j++)box(clamp,x-.162+j*.081,1.572,z+.346,.052,.033,.027)
}
