import { formedTube, metal } from '../../port/metalwork'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { braid, bronze, cartridge, chalk, claret, handle, indicator, iron,
  nickel, ochre, ticket, vertical } from './toolHireBench'

const silt=metal.grit(0x815339),sage=metal.enamel(0x4f5e4c)

// Selco. Twin-stage dewatering pump on a welded trolley. The main tank
// is strapped across the bottom. The inlet and outlet filters sit behind
// separate hand valves, clear of the oversized flywheel and belt drive.
export function pump(b:Bay){
  const {x,base,at,w,lod,fine,t,across,box,pan,bolt,view}=b
  const y=base+.091,u=x-.338,v=y+.921
  const n=fine?18:lod?11:7
  shelf(b,y)
  box(iron,x,y+.1,.094,w-.217,.093,.212)
  for(const s of pair){
    const a=x+s*.695
    t.pipe(seal,at(a,y+.119,.128),at(a,y+.119,.256),.124,n)
    t.pipe(edge,at(a,y+.119,.247),at(a,y+.119,.287),.069,n)
    box(iron,a,y+.201,.113,.076,.222,.106)
    bolt(a,y+.119,.287,.021)
  }
  t.turn(silt,at(x,y+.36,.154),[[-.878,0],[-.878,.05],[-.799,.12],[-.741,.146],
    [.716,.146],[.764,.131],[.827,.063],[.827,0]],n,across)
  for(const s of pair){
    const a=x+.541*s
    t.pipe(nickel,at(a-.039,y+.36,.154),at(a+.039,y+.36,.154),.153,n)
    box(zinc,a,y+.529,.13,.112,.119,.23)
  }
  box(iron,x,y+.569,.116,w-.282,.081,.252)
  ticket(b,x+.065,y+.358,.299)
  const drive=x+.277
  pan(sage,drive,v-.097,.113,.597,.469,.244,.046)
  box(soot,drive+.073,v-.067,.24,.301,.319,.039)
  pan(ochre,drive+.121,v+.168,.13,.298,.157,.227,.039)
  pan(iron,u,v,.111,.553,.694,.222,.077)
  const power=at(u,v,0),r=fine?29:lod?17:10
  t.band(claret,power,.191,.266,.354,.253,0,r,view)
  t.pipe(iron,at(u,v,.171),at(u,v,.288),.11,n)
  t.pipe(bronze,at(u,v,.276),at(u,v,.319),.073,6)
  for(let j=0;j<5;j++){
    const p=j*2*Math.PI/5+.34
    t.beam(zinc,at(u+.074*Math.cos(p),v+.074*Math.sin(p),.245),
      at(u+.293*Math.cos(p),v+.293*Math.sin(p),.245),.057,.071)
  }
  if(lod){
    for(let j=-2;j<=2;j++)box(zinc,drive+.077,v-.068+j*.056,.257,.236,.023,.019)
    for(const s of pair){
      box(silt,u+.209*s,v,.088,.102,.609,.103)
      bolt(drive+.061*s+.116,v+.167,.2435,.015)
    }
  }
  const z=y+1.415
  const plate=x+.347
  box(iron,plate,z+.037,.047,.779,.322,.127)
  pan(claret,plate,z+.035,.148,.723,.265,.113,.029)
  indicator(b,plate-.132,z+.032,.2045,true)
  indicator(b,plate+.143,z+.032,.2045,false)
  const a=x+.705
  formedTube(t,braid,[at(x+.536,v-.034,.157),at(a,v-.034,.157),at(a,v+.217,.157),
    at(x+.464,v+.217,.157),at(x+.464,z,.157)],.032,.077,lod?9:6)
  const head=y+1.691
  box(iron,x-.302,head-.09,.038,.997,.463,.101)
  for(const s of pair){
    const h=u+.182*s
    box(iron,h,head-.225,.104,.198,.127,.182)
    t.turn(s===1?nickel:bronze,at(h,head,.171),[[-.27,0],[-.27,.073],[-.232,.119],
      [.014,.119],[.034,.104],[.034,0]],n,vertical)
    t.pipe(ochre,at(h,head+.013,.171),at(h,head+.142,.171),.064,8)
    t.pipe(iron,at(h-.115,head+.129,.171),at(h+.115,head+.129,.171),.031,n)
    if(lod){
      t.pipe(zinc,at(h,head-.067,.171),at(h,head-.032,.171),.131,n)
      box(soot,h,head-.156,.279,.109,.056,.028)
      box(chalk,h,head-.152,.294,.078,.028,.01)
    }
  }
  t.pipe(bronze,at(u-.45,head+.04,.165),at(x+.549,head+.04,.165),.038,n)
  t.pipe(bronze,at(x+.526,z+.147,.165),at(x+.526,head+.043,.165),.041,n)
  t.pipe(iron,at(u,head+.044,.168),at(u,v+.309,.168),.039,n)
  b.wear(plate,z-.069,.2045,.44,.014,5,.879)
}

// A field recovery set with two jacks at different extensions. Removable
// extension pads sit in the lower rack, with a hand pump and hose above.
export function recovery(b:Bay){
  const {x,base,w,lod,fine,at,box,t,pan,bolt}=b
  const y=base+.109
  const n=fine?16:lod?10:7
  shelf(b,y)
  const u=x-.121
  box(iron,u,y+.081,.12,.976,.173,.253)
  for(const s of pair){
    const q=u+.251*s,h=s===1?.863:1.051
    pan(zinc,q,y+.188,.172,.413,.147,.255,.029)
    t.turn(s===1?sage:claret,at(q,y,.165),[[.236,0],[.236,.144],[.283,.138],
      [h-.372,.138],[h-.324,.11],[h-.324,0]],n,vertical)
    t.pipe(iron,at(q,y+h-.398,.165),at(q,y+h-.266,.165),.12,n)
    t.pipe(edge,at(q,y+h-.317,.165),at(q,y+h-.083,.165),.074,n)
    t.pipe(nickel,at(q,y+h-.111,.165),at(q,y+h-.042,.165),.089,n)
    t.pipe(iron,at(q,y+h-.071,.165),at(q,y+h,.165),.136,n)
    box(iron,q+.127,y+.329,.113,.153,.147,.141)
    t.pipe(bronze,at(q+.153,y+.336,.173),at(q+.153,y+.336,.223),.044,6)
    if(lod){
      box(iron,q,y+.435,.295,.131,.078,.021)
      box(chalk,q,y+.441,.305,.084,.036,.007)
      for(const side of pair)bolt(q+.146*side,y+.192,.2995,.014)
      if(fine)for(let j=-2;j<=2;j++)box(zinc,q+j*.031,y+h-.046,.297,.014,.046,.018)
    }
  }
  const a=x+.508
  box(silt,a,y+.281,.129,.263,.558,.269)
  for(let j=0;j<3;j++)pan(iron,a,y+.58+.061*j,.14,.244,.054,.248,.017)
  box(zinc,a,y+.661,.082,.097,.278,.146)
  const v=y+1.212
  shelf(b,v)
  pan(sage,x-.174,v+.094,.129,.891,.196,.261,.029)
  pan(iron,x-.189,v+.233,.166,.684,.184,.217,.036)
  t.pipe(bronze,at(x-.473,v+.27,.119),at(x-.473,v+.493,.119),.046,n)
  t.pipe(nickel,at(x-.474,v+.428,.113),at(x+.144,v+.603,.113),.028,n)
  t.pipe(braid,at(x-.041,v+.551,.113),at(x+.163,v+.609,.113),.047,n)
  formedTube(t,braid,[at(x+.08,v+.253,.236),at(x+.217,v+.253,.236),
    at(x+.217,v+.092,.236),at(x+.061,v+.092,.236)],.027,.067,n)
  ticket(b,x-.374,v+.107,.2595)
  cartridge(b,x+.484,v,.158,.595,ochre)
  if(lod){
    ticket(b,a,y+.371,.2635)
    handle(b,x-.162,v+.307,.213,.134,.118,zinc)
    box(soot,x,v-.051,.301,w-.269,.016,.021)
  }
}
