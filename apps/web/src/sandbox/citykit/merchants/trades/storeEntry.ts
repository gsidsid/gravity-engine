import { indoors } from '../shelter'
import {
  type Rig, bronze, ebony, edge, flax, glass, grout, gun, jade, milk,
  nickel, oak, oil, oxide, pair, pearl, putty, seal, soot, steel, warm, zinc,
} from './kit'

// Swing and pocket hardware lives on the short return. The surveyed
// public opening is always clear. A compressed stack or a folded leaf
// stays at the edge of that opening, out of the transparent display.
function reader(b:Rig,x:number,wide:boolean) {
  const {p,box,plate,bolt,ice,fine}=b
  const z=p.depth
  plate(steel,x,1.251,z+.104,wide?.329:.183,wide?.233:.419,.113,.021)
  plate(gun,x,1.265,z+.16,wide?.286:.141,wide?.163:.297,.024,.013)
  if(wide){
    box(seal,x,1.288,z+.173,.204,.043,.019)
    box(ice?warm:pearl,x,1.233,z+.175,.074,.011,.012)
    bolt(x-.109,1.177,z+.16)
  }else{
    box(ice?warm:pearl,x,1.394,z+.175,.086,.012,.014)
    box(glass,x,1.317,z+.171,.116,.103,.017)
    if(fine)for(let i=-1;i<=1;i++)box(nickel,x+i*.033,1.212,z+.178,.019,.029,.015)
  }
}

function loading(b:Rig,u:number,out:number){
  const {p,box,plate,rod,bolt,fine,ice,dry,bead,field}=b
  const {depth:d,entry:e,door:x,use,hand}=p
  const hoist=use==='repair'
  for(const s of pair){
    const v=x+s*(e*.5-.082)
    box(steel,v,1.324,d-.031,.081,2.624,.224)
    box(gun,v,1.267,d+.072,.047,2.49,.062)
    box(dry?oxide:bead,v,.27,d+.091,.097,.456,.105)
    if(fine)for(const y of [.674,1.931])bolt(v,y,d+.103,.011)
  }
  if(hoist){
    // Rolled shutters and the bearing covers straddle the loading track.
    rod(gun,[x-e*.468,2.796,d+.051],[x+e*.468,2.796,d+.051],.171,16)
    for(const s of pair){
      const v=x+s*(e*.5-.117)
      plate(dry?oxide:steel,v,2.796,d+.089,.162,.456,.249,.045)
      bolt(v,2.794,d+.2135,.026)
    }
    box(steel,x,2.563,d+.092,e-.311,.148,.171)
    box(ice?nickel:zinc,x,2.501,d+.156,e-.369,.054,.116)
    box(milk,x+e*.116,2.518,d+.212,e*.384,.031,.023)
    box(steel,u,1.268,d+.091,.276,.468,.119)
    box(soot,u,1.274,d+.15,.192,.239,.027)
    for(const s of pair)rod(s<0?seal:oxide,[u,1.274+s*.055,d+.16],[u,1.274+s*.055,d+.201],.039,11)
  }else{
    // A two-way swipe escutcheon below the deadbolt and parcel catch.
    reader(b,u,true)
    box(field,x,2.791,d+.078,e-.183,.501,.086)
    box(ice?nickel:edge,x,2.477,d+.084,e-.196,.128,.163)
    box(seal,x,2.469,d+.159,e-.254,.067,.037)
    const a=out+hand*.231
    box(gun,a,2.531,d+.169,.203,.183,.061)
    box(pearl,a,2.5,d+.197,.086,.037,.016)
    if(fine)for(let i=-1;i<=1;i++)box(steel,x+i*.221,2.789,d+.124,.021,.389,.061)
  }
}

function market(b:Rig,u:number,out:number){
  const {box,rod,plate,p,bolt,ice,dry,fine,field,bead}=b
  const {entry:e,door:x,depth:d,hand,use}=p
  const cold=use==='grocer',edge=cold?nickel:ice?steel:bronze
  // Folded leaf stack with exposed hinges and a captive pull rail.
  for(const s of pair){
    const v=out+s*.056
    box(s<0?gun:edge,v,1.222,d-.076,.101,2.392,.282)
    box(cold?putty:jade,v,1.231,d+.063,.072,2.287,.064)
  }
  const a=out-hand*.036
  rod(edge,[a,.876,d+.163],[a,1.493,d+.163],.021,12)
  for(const y of [.911,1.456])rod(steel,[a,y,d+.09],[a,y,d+.168],.017,9)
  if(cold){
    box(steel,u,.275,d+.089,.438,.417,.102)
    plate(field,x,2.684,d+.09,e-.182,.387,.199,.026)
    box(seal,x,2.556,d+.191,e-.241,.117,.043)
    for(const s of pair)box(ice?zinc:nickel,x,2.556+s*.036,d+.209,e-.296,.013,.033)
    box(warm,x+hand*.233,2.817,d+.19,.412,.037,.031)
    if(fine)for(const s of pair)bolt(x+s*(e*.5-.14),2.793,d+.1895)
  }else{
    box(jade,u,1.757,d+.068,.281,2.439,.052)
    for(const s of pair){
      const y=1.225+s*.879
      rod(edge,[u,y-.099,d+.114],[u,y+.099,d+.114],.039,11)
      box(ice?nickel:bead,u+hand*.095,y,d+.084,.276,.087,.071)
    }
    box(steel,x,2.588,d+.054,e-.162,.112,.127)
    rod(edge,[x-e*.478,2.653,d+.109],[x+e*.478,2.653,d+.109],.037,12)
    for(const s of pair)box(dry?bronze:bead,x+s*.392,2.548,d+.105,.139,.181,.121)
    box(milk,x,2.546,d+.133,.527,.053,.055)
  }
}

function catalogue(b:Rig,u:number,out:number,w:number){
  const {box,rod,plate,p,bolt,fine,field,ice}=b
  const {entry:e,door:x,depth:d,hand,use}=p
  const press=use==='press',edge=press?bronze:nickel
  const center=u-hand*.063
  // The brass return bar sits proud of the pilaster, at hand height.
  const a=out+hand*.022
  box(press?oak:gun,a,1.427,d+.032,.133,2.801,.137)
  box(edge,a,.222,d+.089,.14,.319,.096)
  rod(edge,[a,.667,d+.168],[a,press?1.656:1.332,d+.168],.025,12)
  for(const y of [.713,press?1.613:1.291])rod(edge,[a,y,d+.088],[a,y,d+.173],.016,10)
  box(press?ebony:zinc,center,1.598,d+.073,w-.193,1.733,.069)
  box(glass,center,1.628,d+.108,w-.261,1.576,.023)
  if(press){
    // Flush timber archive shutter and the cast return slot.
    box(oak,x,2.595,d+.093,e-.078,.158,.125)
    box(bronze,x,2.539,d+.139,e-.119,.052,.086)
    box(warm,x,2.533,d+.18,.758,.024,.019)
    for(const y of [.941,1.948,2.344])box(oak,center,y,d+.12,w-.211,.045,.061)
    plate(bronze,center,1.132,d+.126,w-.331,.202,.067,.033)
    box(ebony,center,1.159,d+.155,w-.422,.048,.036)
    bolt(center+.261,1.074,d+.1595,.009)
  }else{
    // Three calibrated lites and a narrow side release without a
    // duplicate key panel on the opposite side of the shop.
    for(const s of pair)box(edge,center+s*.151,1.627,d+.121,.028,1.685,.041)
    box(ice?gun:field,x,2.899,d+.061,e-.193,.398,.093)
    box(soot,x,2.527,d+.087,e-.324,.181,.132)
    box(pearl,x,2.521,d+.152,.232,.061,.036)
    const station=out-hand*.204
    if(fine)box(steel,station,1.166,d+.091,.099,.642,.091)
    reader(b,station,false)
  }
}

function curtain(b:Rig,u:number,out:number){
  const {p,box,rod,field,bead,ice,fine}=b
  const {depth:d,door:x,use,hand,entry:e}=p
  if(use==='audio'){
    // Dense sound-trap jamb, compression weather strip and transom baffles.
    for(const s of pair){
      const a=x+s*(e*.5-.094)
      box(oil,a,1.316,d-.117,.116,2.591,.351)
      box(seal,a,1.235,d+.063,.048,2.374,.042)
    }
    for(let i=-1;i<=1;i++)box(i===1?bronze:ebony,x,2.761+i*.141,d+.095,e-.117,.099,.118)
    box(bronze,u,1.271,d+.083,.113,1.844,.098)
    box(soot,u,1.451,d+.14,.169,.377,.054)
    box(warm,u,1.534,d+.16,.119,.023,.038)
    if(fine)for(let i=0;i<4;i++)box(oil,u,1.338+i*.032,d+.166,.136,.013,.021)
  }else{
    // Pulled back, tied into the return. The runner, the buckled strap
    // and a short hanging end remain visible from the street.
    const metal=ice?nickel:bronze
    rod(metal,[x-e*.478,2.595,d+.086],[x+e*.478,2.595,d+.086],.044,12)
    for(const s of pair){
      const a=x+s*(e*.5-.117)
      box(steel,a,2.628,d+.078,.105,.196,.162)
      box(milk,a,2.551,d+.161,.051,.031,.022)
    }
    for(let i=0;i<4;i++){
      const a=out-hand*(.105*i-.023)
      box(i===3?flax:field,a,1.469,d+.076+i*.012,.091,2.328-i*.043,.124)
    }
    box(bead,u+hand*.104,1.087,d+.164,.492,.124,.062)
    box(metal,u+hand*.056,1.078,d+.188,.094,.091,.037)
    if(fine)box(oil,u+hand*.095,.934,d+.19,.051,.257,.023)
  }
}

export function storeEntry(b:Rig){
  const {p,box,field,wall,fine,ice,dry}=b
  const {door:x,depth:d,entry:e,use,hand}=p
  const out=x-hand*e*.5
  const w=Math.abs(hand===1?out:p.w-out),u=out-w*hand*.5
  const freight=use==='dispatch'||use==='repair'
  const casing=use==='audio'?ebony:use==='press'?oak:use==='florist'?jade:
    use==='instrument'?putty:use==='cloth'?flax:field
  box(wall,u,1.623,d-.17,w+.032,3.232,.408)
  box(casing,u,1.546,d+.029,w-.031,2.957,.088)
  box(freight?steel:casing,x,2.85,d-.097,e+.141,.79,.323)
  // Both the recessed mat and the front nosing sit underneath the
  // transom. End the dry range before the exposed jamb fittings.
  indoors(b.g,()=>{
    box(grout,x,.023,d-.55,e-.16,.022,.673)
    box(ice?nickel:edge,x,.026,d-.056,e-.097,.029,.378)
    if(fine){
      const count=ice?10:dry?6:5
      for(let j=0;j<count;j++)box(seal,x,.034,d-.882+(j+.5)*.645/count,e-.209,.009,.293/count)
      if(freight){
        for(const s of pair)box(gun,x+s*.341,.041,d-.045,.138,.009,.316)
      }else for(const s of pair)box(soot,x,.041,d-.044+s*.122,e-.214,.009,.025)
    }
  })
  if(freight)loading(b,u,out)
  else if(use==='grocer'||use==='florist')market(b,u,out)
  else if(use==='instrument'||use==='press')catalogue(b,u,out,w)
  else curtain(b,u,out)
}
