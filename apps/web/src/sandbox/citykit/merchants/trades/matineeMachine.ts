import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bench, bronze, ebony, ember, glass, gun, linen,
  milk, nickel, oak, oil, pair, pearl, seal, steel, up, warm } from './kit'
import { workLight } from './stockLight'

const graphite=metal.satin(0x292832),navy=metal.enamel(0x294359)
const ivory=metal.ceramic(0xb4afa2),clay=metal.satin(0xa74d31)
const felt=metal.cord(0x332733),blue=metal.optic(0x99d2ce)

// Carousel for lantern slides. Exposed teeth feed one transparency at a
// time through a sprung gate into the optical path above the light table.
function prism(b:Rig,x:number,z:number){
  const {t,box,at,rod,ice,fine}=b
  const u=x-.133,c=at(u,1.454,z+.132)
  box(navy,x,1.044,z,1.047,.349,.407,.026)
  box(steel,u,1.449,z-.074,.27,.609,.261)
  rod(gun,[u,1.454,z-.04],[u,1.454,z+.182],.189,17)
  const n=fine?29:15
  t.band(ice?nickel:bronze,c,-.057,.018,.37,.313,0,n,ahead)
  t.band(steel,c,-.035,.033,.32,.152,0,n,ahead)
  t.band(ivory,c,-.021,.047,.169,.104,0,n,ahead)
  rod(seal,[u,1.454,z+.173],[u,1.454,z+.215],.092,14)
  box(nickel,u,1.454,z+.213,.111,.019,.017)
  for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n
    const h=(r:number)=>at(u+r*Math.cos(a),1.454+r*Math.sin(a),z+.164)
    t.beam(j===3?ember:gun,h(.19),h(.308),.021,.014)
  }
  const v=x+.339
  box(ice?ivory:clay,v,1.282,z+.039,.241,.256,.283,.018)
  box(gun,v,1.341,z+.18,.196,.082,.023)
  box(ice?blue:warm,v,1.338,z+.19,.141,.057,.014)
  box(steel,v,1.406,z+.026,.187,.103,.056)
  rod(nickel,[v,1.049,z+.178],[v,1.049,z+.252],.084,15)
  if(fine)for(let j=0;j<5;j++)box(seal,x-.392+.137*j,.975,z+.201,.105,.019,.019)
}

// Riveted arc lamphouse in a service cradle. Louvered vent screens
// below the twin ceramic feedthroughs shield the hot carbon electrodes.
function lamphouse(b:Rig,x:number,z:number){
  const {t,rod,at,plate,box,fine,dry}=b
  box(steel,x,.994,z,.842,.241,.384)
  const u=x+.137
  plate(dry?clay:navy,u,1.36,z-.022,.742,.79,.394,.072)
  plate(graphite,u,1.38,z+.139,.672,.699,.108,.051)
  const c=at(u,1.392,z+.187)
  const n=fine?23:12
  t.band(bronze,c,-.021,.033,.272,.221,0,n,ahead)
  t.turn(gun,c,[[.03,.244],[.063,.226],[.037,.198],[.011,.157]],n,ahead)
  rod(glass,[u,1.392,z+.181],[u,1.392,z+.222],.188,n)
  rod(warm,[u,1.392,z+.217],[u,1.392,z+.23],.073,n)
  for(const k of pair){
    const a=u+.195*k
    rod(ivory,[a,1.749,z],[a,1.864,z],.057,11)
    rod(nickel,[a,1.856,z],[a,1.884,z],.031,9)
    box(steel,a,1.368,z+.226,.036,.242,.023)
    if(!fine)continue
    for(const s of pair)b.bolt(a,1.369+s*.093,z+.237,.011)
  }
  box(ebony,u,1.901,z,.609,.074,.164)
  box(dry?bronze:steel,x-.384,1.221,z-.006,.308,.563,.361,.027)
  for(let i=0;i<(fine?8:5);i++)box(seal,x-.384,1.239+i*(fine?.031:.051),z+.174,.253,.014,.022)
  box(ember,x-.455,1.089,z+.17,.066,.024,.018)
  rod(steel,[x-.335,1.1,z+.143],[x-.335,1.1,z+.233],.048)
}

// Planetarium star ball. An asymmetric yoke cradles the declination head.
// Three rows of apertures share a shaft with the external control wheel.
function planetarium(b:Rig,x:number,z:number){
  const {t,rod,at,box,ice,fine}=b
  const y=1.548,n=fine?21:13
  box(gun,x,.976,z,.838,.224,.429,.023)
  box(steel,x,1.091,z,.865,.059,.386)
  rod(nickel,[x,1.108,z],[x,1.174,z],.187,n)
  box(ice?navy:ebony,x,1.188,z,.759,.109,.203)
  const centre=at(x,y,z)
  t.turn(ice?steel:bronze,centre,[[-.247,0],[-.217,.201],[-.117,.237],[.064,.246],
    [.17,.21],[.235,.138],[.25,0]],n,up)
  for(const s of pair){
    const u=x+.345*s
    box(gun,u,1.377,z,.089,.49,.114)
    rod(nickel,[x+.171*s,y,z],[u+.059*s,y,z],.049,10)
    rod(steel,[u,y,z-.09],[u,y,z+.102],.089,12)
    rod(ice?ivory:oak,[u,y,z+.091],[u,y,z+.133],.058,11)
  }
  for(let j=-1;j<=1;j++){
    const v=y+j*.137
    const k=fine?2:1
    for(let i=-k;i<=k;i++){
      const a=i*.514+(j===0?.063:-.119),r=.257-.021*Math.abs(j)
      const h=(a0:number):[number,number,number]=>[x+Math.sin(a)*a0,v,z+Math.cos(a)*a0]
      rod(graphite,h(.164),h(r),.048,9,.043)
      rod(j===0&&i===0?pearl:glass,h(r-.009),h(r+.009),.032,10)
    }
  }
  if(fine)for(let j=-1;j<=1;j++)box(j===0?blue:nickel,x+j*.061,.946,z+.211,.044,.02,.017)
}

function dubbing(b:Rig,x:number,z:number){
  const {box,rod,plate,ice,t,at,fine}=b
  const frame=ice?steel:ebony
  box(frame,x,.975,z,1.153,.208,.417,.018)
  box(gun,x,1.22,z-.099,1.132,.369,.243)
  for(const s of pair){
    const u=x+.298*s
    plate(steel,u,1.277,z+.023,.482,.213,.036,.022)
    plate(seal,u,1.273,z+.042,.441,.176,.019,.018)
    box(ice?pearl:warm,u,1.276,z+.053,.386,.144,.015)
    t.beam(gun,at(u,1.207,z+.06),at(u+s*.061,1.333,z+.063),.008,.007)
    if(fine)for(let j=-3;j<=3;j++)box(gun,u+j*.049,1.321,z+.061,.007,.018,.004)
  }
  for(let j=0;j<8;j++){
    const u=x+.124*(j-3.5)
    box(steel,u,1.087,z+.084,.092,.043,.253)
    box(seal,u,1.112,z+.089,.028,.017,.196)
    box(j===2||j===4?clay:linen,u,1.139,z+.026*((j*5)%7),.069,.047,.04)
    rod(j===7?ember:nickel,[u,.987,z+.164],[u,.987,z+.243],.032,10)
  }
  box(graphite,x,1.428,z-.098,.889,.087,.219)
  box(felt,x,1.503,z-.087,.689,.091,.209)
  box(steel,x,1.498,z+.001,.526,.069,.058)
  box(ice?blue:milk,x,1.509,z+.032,.171,.018,.014)
}

// Production follow spot on its yoke with two shutter blades and a
// focusing lens. The lamp inside the gallery is shuttered.
function followspot(b:Rig,x:number,z:number){
  const {t,rod,box,at,ice,fine}=b
  const n=fine?22:12
  const y=1.569,c=at(x,y,z)
  rod(steel,[x,.856,z],[x,.958,z],.217,n,.163)
  rod(gun,[x,.944,z],[x,1.18,z],.061,13)
  box(nickel,x,1.176,z,.796,.091,.115)
  for(const s of pair){
    const u=x+s*.348
    box(steel,u,1.407,z,.076,.5,.142)
    rod(bronze,[x+s*.211,y,z],[u+s*.112,y,z],.068)
    box(oil,x+s*.257,y,z+.188,.114,.328,.064)
  }
  t.turn(ebony,c,[[-.222,0],[-.222,.201],[-.166,.242],[.027,.255],[.111,.196],[.14,0]],n,ahead)
  t.band(ice?nickel:bronze,c,.082,.174,.222,.167,0,n,ahead)
  t.turn(glass,c,[[.118,.191],[.179,.163],[.203,.091],[.222,0]],n,ahead)
  for(const s of pair){
    box(gun,x,y+s*.229,z+.183,.451,.115,.051)
    if(fine)box(nickel,x,y+s*.24,z+.214,.273,.021,.026)
  }
}

const devices={prism,lamphouse,planetarium,dubbing,followspot}
export function demonstration(b:Rig,x:number,z:number,device:keyof typeof devices){
  const start=b.t.pos.length/3
  bench(b,x,z,1.371,.876,.47,b.ice?steel:b.dry?oak:ebony)
  devices[device](b,x,z)
  workLight(b,start,x,2.634,b.p.depth+.19,.711)
}
