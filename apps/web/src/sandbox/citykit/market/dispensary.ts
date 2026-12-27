// After-hours relief locker. Cartons in the pick tray are still sealed,
// with the hatch open to show clearance below the moving door.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, coal, sides, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { cutout, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar, webbing } from './salvage.ts'
import { cheek, shoe } from './machinery.ts'
import { reader, slip } from './cabinet.ts'
import { letters } from './signs.ts'
import { filter } from './service.ts'
import { arch, clothRoof } from './architecture.ts'

function kit(b:Bench,[x,y,z]:V,id:string,h=.134){
  const {g,m,fine}=b
  const wrap=aged(linen,id==='07'?.869:1.07)
  g.box(wrap,[x,y+h*.5,z],[.113,h,.179],.005)
  g.box(aged(m.inlay,.851),[x,y+h*.73,z],[.116,h*.134,.181])
  g.box(aged(wrap,.762),[x,y+h-.004,z-.007],[.115,.012,.171],.003)
  if(fine){
    label(b,[x,y+h*.411,z+.0895],.091,.044,id,linen,tar,true)
    g.box(ash,[x,y+h*.152,z+.089],[.069,.005,.003])
    g.box(tar,[x-.025,y+h*.907,z+.09],[.029,.004,.002])
  }
}

function tray(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(mill,[x,y+.131,z-.178],[.578,.432,.132],.018)
  g.box(coal,[x,y+.153,z-.11],[.496,.323,.051],.011)
  g.box(aged(iron,.677),[x,y-.045,z+.033],[.568,.102,.52],.011)
  g.box(aged(nickel,.863),[x,y+.008,z+.09],[.476,.027,.448],.006)
  g.box(blueing,[x,y+.032,z+.301],[.511,.074,.044],.009)
  for(const s of sides){
    const u=x+s*.263
    g.box(aged(m.trim,.693),[u,y+.132,z-.046],[.066,.423,.177],.011)
    g.box(ash,[u,y+.153,z+.039],[.05,.333,.071],.008)
    g.box(m.glow,[u,y+.132,z+.074],[.019,.219,.007])
    g.box(m.frame,[u,y+.018,z+.154],[.055,.078,.312],.009)
    if(fine)for(const t of sides)bolt(b,[u,y+.154+t*.146,z+.0745],.019)
  }
  kit(b,[x-.127,y+.021,z+.128],'07',.198)
  kit(b,[x+.006,y+.021,z+.16],'A2',.153)
  g.box(aged(m.panel,.842),[x,y+.364,z-.009],[.657,.137,.481],.031)
  plate(b,[x,y+.359,z+.233],.496,.101,.034,blueing,.014)
  letters(b,'PICK UP',[x,y+.36,z+.2515],.054,linen)
  if(fine){
    g.pipe(pewter,[x-.273,y+.299,z+.101],[x+.274,y+.299,z+.101],.031,12)
    boltSet(b,[x,y+.36,z+.25],.447,.064,.014)
    scuffs(b,[x-.21,y+.04,z+.323],X,Z,.401,.013,4,nickel,9)
    label(b,[x+.13,y+.031,z+.323],.147,.041,'04',linen,tar,true)
  }
}

function trace(b:Bench,[x,y,z]:V){
  const {g,m}=b
  g.box(m.glass,[x,y,z],[.243,.118,.017],.004)
  arch(b,m.signal,[[-.101,.013],[-.052,.013],[-.021,-.039],[.008,.038],[.027,.006],[.102,.006]].map(([u,v])=>[x+u,y+v]),z+.009,.008,.004)
}

function publicAid(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.129,1.454,.876,.139,aged(ash,.852))
  g.box(aged(m.frame,.731),[0,1.074,-.284],[1.316,1.96,.441],.033)
  g.box(aged(m.panel,.844),[-.286,.491,-.057],[.747,.806,.39],.024)
  cutout(b,[-.282,.497,.138],.544,.602,'SERVICE',aged(iron,.817))
  tray(b,[-.28,.954,.117])
  for(let i=0;i<3;i++){
    const y=1.481+i*.168
    g.box(mill,[-.283,y,.026],[.662,.157,.313],.016)
    g.box(aged(m.inlay,.681),[-.283,y,.181],[.611,.137,.043],.008)
    g.box(pewter,[-.281,y+.003,.21],[.223,.046,.049],.007)
    label(b,[-.492,y,.2025],.092,.059,'0'+(i+1),linen,tar)
    if(fine){
      boltSet(b,[-.283,y,.2025],.562,.087,.014)
      scuffs(b,[-.357,y,.2345],X,Z,.16,.013,14+i)
    }
  }
  g.box(m.frame,[.346,1.061,-.021],[.572,1.712,.326],.017)
  g.box(aged(m.panel,.688),[.357,1.172,.146],[.541,1.402,.103],.016)
  reader(b,[.356,1.334,.1975],.407,'AID','04')
  slip(b,[.357,.927,.1975],.317)
  vent(b,[.352,.667,.1975],.376,.252,aged(iron,.726),6)
  for(const s of sides){
    const x=.661*s
    g.box(mill,[x,1.079,-.124],[.121,1.963,.542],.024)
    g.box(aged(m.inlay,.687),[x,1.212,.156],[.118,1.316,.077],.008)
    g.beam(m.frame,[x,1.738,.162],[x,2.12,.447],.059,.074)
    web(b,pewter,x,.126,.076,[[.188,.225],[.323,.156],[.624,.156]])
    if(fine)patch(b,[.7215*s,1.154,-.094],[s,0,0],.279,.857,aged(haze,.714))
  }
  g.box(iron,[0,2.016,-.058],[1.498,.22,.599],.021)
  g.box(blueing,[0,2.027,.252],[1.421,.174,.056],.011)
  letters(b,'NIGHT RELIEF',[-.051,2.031,.2816],.085,aged(linen,1.167))
  trace(b,[.528,2.029,.282])
  web(b,m.frame,0,1.666,.044,[[2.092,-.583],[2.224,.169],[2.2,.524],[2.163,.538]])
  if(fine){
    g.pipe(nickel,[-.819,2.164,.543],[.819,2.164,.543],.024,10)
    runoff(b,[.324,1.834,.1975],Z,.354,.199,aged(m.panel,.347),11,18)
    patch(b,[0,1.209,-.5045],[0,0,-1],1.081,.719,aged(m.frame,.649))
  }
}

function cocoon(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.137,1.013,.897,.183,blueing)
  g.loft(aged(m.inlay,.709),[[.132,.368,.39,.091,-.128],[.426,.341,.412,.116,-.139],[.965,.197,.347,.092,-.159]],undefined,upright)
  g.box(m.frame,[0,.493,.134],[.547,.42,.237],.06)
  vent(b,[0,.494,.2525],.413,.257,iron,6)
  g.box(aged(m.frame,.911),[0,1.353,-.277],[.865,1.133,.539],.081)
  tray(b,[0,.991,.17])
  // A two-cartridge cold vault stands above the hatch. One battery can
  // be replaced from above without opening the second heat exchanger.
  g.box(mill,[0,1.661,-.057],[.943,.503,.561],.041)
  g.box(aged(m.inlay,.661),[-.131,1.693,.183],[.641,.542,.178],.032)
  reader(b,[-.132,1.696,.272],.373,'INDEX','12')
  for(const i of [0,1]){
    const x=i?.254:-.211
    const y=i?2.107:2.278
    cheek(b,aged(m.panel,i?.767:.914),x,.423,[[1.506,-.491],[1.496,.146],[y-.188,.198],[y,.106],[y,-.412]])
    g.box(m.frame,[x,y-.028,-.161],[.399,.123,.511],.022)
    g.box(iron,[x,y+.031,-.152],[.351,.044,.436],.011)
    g.box(m.inlay,[x,y-.154,.155],[.369,.136,.142],.011)
    label(b,[x,y-.151,.226],.179,.063,'RX '+String(i+1),linen,tar,true)
    g.box(blueing,[.323,1.594+i*.201,.222],[.252,.177,.064],.011)
    g.box(m.glass,[.324,1.598+i*.201,.252],[.171,.119,.014],.008)
    letters(b,i?'08':'05',[.323,1.613+i*.201,.2605],.057,m.glow)
    g.box(m.signal,[.319,1.563+i*.201,.259],[.128,.008,.007])
  }
  for(const s of sides){
    const x=s*.417
    g.box(aged(m.panel,.827),[x,1.121,-.086],[.193,.679,.763],.063)
    g.box(m.inlay,[x,1.107,.266],[.133,.532,.118],.031)
    g.box(aged(m.frame,.731),[x,1.116,.324],[.069,.39,.041],.009)
    g.box(m.glow,[x,1.119,.343],[.019,.308,.011])
    if(fine){
      patch(b,[.5135*s,1.013,-.073],[s,0,0],.318,.279,aged(m.inlay,.691))
      g.pipe(iron,[s*.372,1.793,-.124],[s*.52,1.793,-.124],.13,n)
      g.pipe(aged(m.inlay,.831),[s*.513,1.793,-.124],[s*.551,1.793,-.124],.118,n)
      bolt(b,[s*.551,1.793,-.124],.063,[s,0,0])
    }
  }
  trace(b,[0,.792,.102])
  g.box(blueing,[0,.792,.027],[.451,.181,.159],.017)
}

function field(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.096,1.374,.863,.167,oxide)
  g.box(aged(m.panel,.514),[.117,.322,-.114],[.949,.379,.626],.038)
  g.box(blueing,[.173,.627,-.157],[.791,.433,.516],.021)
  g.box(iron,[.167,1.232,-.208],[.801,.948,.479],.027)
  tray(b,[.197,.923,.096])
  g.box(aged(m.inlay,.703),[.193,1.53,-.011],[.759,.341,.302],.017)
  trace(b,[.36,1.551,.142])
  slip(b,[-.006,1.591,.14],.217)
  label(b,[.351,1.422,.14],.324,.068,'FIELD',linen,tar,true)
  mesh(b,[.172,.619,.145],Z,.693,.383,.083,iron)
  g.box(aged(m.frame,.734),[-.432,.239,-.089],[.347,.205,.362],.037)
  filter(b,[-.43,.239,-.093],1.042,.176,aged(m.trim,.849),'AID')
  g.box(aged(m.panel,.648),[-.41,1.468,-.031],[.416,.57,.463],.033)
  reader(b,[-.407,1.472,.2],.339,'CARE','F8')
  for(const s of sides){
    const x=.658*s
    g.box(iron,[x,1.087,-.176],[.069,1.921,.075],.011)
    tube(pewter,[[x,.193,.102],[x,.933,.204],[x,1.862,.124],[x,1.965,-.386]],.038,.082)
    g.beam(aged(m.trim,.774),[x,1.621,.128],[x,2.011,.402],.032,.041)
    if(fine){
      g.box(mill,[x,1.096,.189],[.118,.287,.097],.009)
      bolt(b,[x,1.139,.2375],.028)
    }
  }
  g.box(mill,[0,1.828,-.126],[1.413,.174,.226],.009)
  clothRoof(b,(u,t)=>[(u-.5)*(1.588+.063*t),2.033+.038*t-.091*Math.sin(u*Math.PI)*Math.sin(t*Math.PI),-.469+.928*t],aged(haze,.728),webbing,tar,15)
  for(const z of [-.44,.421])g.pipe(iron,[-.779,z>0?2.056:2.022,z],[.779,z>0?2.056:2.022,z],.037,9)
  harness(b,[-.483,1.759,-.132],[.296,1.71,-.241],.197,oxide,3,.017)
  latch(b,[.417,.32,.199])
  capHook(b,[.061,.316,.199],.409,.114)
}

export function relief(b:Bench){
  if(b.theme==='alpine')publicAid(b)
  else if(b.theme==='ice')cocoon(b)
  else field(b)
}
