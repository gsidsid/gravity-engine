import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { captive, formedTube, metal, milled } from '../../port/metalwork'
import { X, Y, Z, type V, type Coating } from '../../vessel/geometry'
import { signature } from '../merchants/lettering'
import { finishes } from '../merchants/paint'
import { bankMerchant } from '../merchants/shops'
import { bankingRoom, type BankingHouse } from './survey'
import { drawer } from './cabinet'

const joint=metal.elastic(0x151b1b), dark=metal.carbon(0x222724), steel=metal.satin(0x656663)
const glass=metal.glass(0x263739), bronze=metal.turned(0xc29761), tin=metal.turned(0xbfc6bb)
const warm=metal.optic(0xc38139),mist=metal.optic(0x73c8bf),cream=metal.ceramic(0xd9d5bf)
const stone=[0x534f47,0x57534b,0x5e574b,0x5a554c].map(c=>metal.grit(c))
const pair=[-1,1] as const

// Same landlord footprint, two construction contracts. The outboard
// teller stays accessible at night when both vestibule leaves are shut.
export function bankingHall(g:Works,theme:PortTheme,f:BankingHouse,lod:number){
  const {owner,side:s,center,front,desk,w}=bankingRoom(f)
  const d=f===35,near=lod>1,cold=theme==='ice',sand=theme==='badlands'
  const m=bankMerchant(theme,owner)
  const {wall,bead,field,leaf}=finishes(m)
  const t=g.g,z=front-2.85,pole=d?bronze:tin,shine=d?warm:mist
  const pt=(u:number,y:number,a:number):V=>[center+s*u,y,z+a]
  // Specify depth by the finished plane. All cassettes fit inside 2.85 m.
  function tile(c:Coating,u:number,y:number,a:number,b:number,h:number,l:number,r=0){
    const p=pt(u,y,a-l*.5)
    if(r&&near)milled(t,c,p,b,h,l,r,Math.min(.009,r*.39,l*.26),3)
    else t.box(c,p,[b,h,l])
  }
  const door=-1.315
  tile(dark,0,2.48,.185,w-.088,4.935,.224)
  tile(field,-1.146,1.739,.345,5.986,3.427,.216)
  tile(joint,door,1.432,.499,3.208,2.851,.178)
  for(const q of pair){
    const a=door+q*.639,b=door+q*1.411
    tile(d?bead:steel,a,1.398,.648,1.267,2.786,.181,.018)
    tile(glass,a,1.473,.686,1.157,2.477,.062,.018)
    tile(cold?wall:joint,a,.145,.697,1.204,.231,.096,.017)
    tile(pole,door+q*.043,1.377,.728,.058,2.745,.088)
    tile(d?wall:bead,b,1.425,.788,.236,2.846,.469,.035)
    tile(shine,b,2.048,.793,.039,.681,.016)
    if(near){
      // Horizontal frit marks break reflections on the sliding pair.
      for(const y of [.994,1.013,1.061,1.078])
        tile(y>1.02?leaf:bead,a,y,.688,1.114,.009,.003)
      tile(joint,b,1.183,.826,.149,.28,.052,.032)
      tile(glass,b,1.194,.842,.116,.203,.021,.019)
      tile(shine,b,1.246,.846,.059,.009,.006)
      for(const y of [.22,2.621])captive(t,pt(b,y,.788),.038,false)
      for(let i=0;i<5;i++)
        tile(joint,a+(i-2)*.064,.144,.699,.028,.081,.006)
    }
  }
  // A 24 mm entry threshold followed by a 1:18 nosing on the public side.
  const sill=()=>{
    tile(steel,door,.012,.807,2.99,.024,.65)
    t.face([pt(door-1.495,.024,.807),pt(door+1.495,.024,.807),
      pt(door+1.495,0,1.239),pt(door-1.495,0,1.239)],pole,[0,1,.05556])
  }
  if(cold)g.heatedFloor(sill)
  else sill()
  tile(joint,door,2.931,1.006,3.377,.288,.851,.033)
  tile(d?bronze:tin,door,3.035,1.013,3.241,.035,.016)
  tile(shine,door,2.858,1.019,2.871,.057,.027)
  if(near){
    tile(dark,door,2.829,.883,.366,.19,.277,.037)
    for(const q of pair){
      tile(steel,door+q*1.076,2.774,.822,.246,.044,.053)
      for(const y of [2.928,2.979])captive(t,pt(door+q*1.528,y,1.006),.023,false)
    }
  }
  // Armoured mullion, night vault and anti-tamper return. The space
  // between the teller stance and the lobby is kept free of supports.
  tile(dark,2.428,1.748,.78,4.284,3.494,.648)
  tile(d?field:wall,.734,1.699,1.107,.771,3.394,.987,.058)
  tile(joint,.736,1.811,1.184,.358,.921,.093,.038)
  tile(d?bead:cream,.736,1.79,1.229,.292,.767,.087,.023)
  tile(dark,.736,1.751,1.253,.211,.338,.038,.027)
  tile(glass,.736,1.768,1.271,.125,.094,.022,.012)
  tile(shine,.736,1.636,1.259,.12,.022,.013)
  tile(d?wall:field,2.692,2.899,1.017,2.827,.737,.388,.079)
  for(let i=0;i<(near?11:4);i++)
    tile(i%5===0?bead:steel,2.692,2.653+i*(near?.05:.161),1.065,2.643,near?.027:.083,.058)
  drawer(g,m,desk,z,lod)
  if(near){
    for(let i=0;i<8;i++)
      tile(joint,.736,1.965+i*.014,1.233,.166,.007,.008)
    for(const a of [.451,1.021])for(const y of [.256,3.174])captive(t,pt(a,y,1.107),.042,false)
  }
  // Full-height side cheeks. The stone storefront has brass anti-stain
  // shoes. The steel one uses a vitreous inner edge and return clips.
  for(const q of pair){
    const a=q*(w*.5-.37)
    tile(d?stone[0]:field,a,2.237,1.347,.571,4.47,1.213,.031)
    tile(d?bronze:steel,a,.186,1.412,.607,.348,1.023,.022)
    tile(d?bead:leaf,a+q*.182,2.357,1.379,.084,3.947,.067)
    if(near){
      for(let i=0;i<7;i++)
        tile(d?joint:bead,a-q*.068,.72+i*.498,1.353,.324,.012,.013)
      for(const y of [.124,.26])captive(t,pt(a,y,1.412),.039,false)
    }
  }
  if(d){
    // Darley. Cut stone jamb, full soffit coffers, a circular die sunk
    // into the teller lintel. Name let into the stone to face the street.
    tile(joint,-3.747,2.124,1.025,1.368,4.164,.934)
    for(let i=0;i<6;i++){
      const y=.366+i*.692
      tile(stone[(i*3)%4],-3.747,y,1.243,1.341,.68,.316,.023)
      if(near)for(let j=0;j<7;j++)
        tile(stone[(i+j)%4],-4.289+j*.18,y,1.296,.12,.651,.077,.029)
    }
    tile(stone[1],4.342,1.741,1.273,.688,3.442,.836,.016)
    tile(bead,0,3.414,2.214,w-.144,.231,2.117,.047)
    tile(dark,0,4.091,1.857,w-.217,1.129,1.743)
    tile(stone[1],-1.609,4.096,1.982,6.84,1.098,.172,.016)
    tile(stone[3],.461+3,4.105,1.991,2.979,1.097,.203,.016)
    tile(wall,1.887,4.096,1.866,.208,1.067,.029)
    tile(bronze,0,4.683,2.139,w-.179,.089,2.071)
    tile(joint,0,4.773,2.061,w-.271,.099,1.991)
    signature(g,m,pt(-1.478,4.108,2.029),4.89,.752,.058,lod,'name',Z,metal.ceramic(0xe8ba7d))
    const seal=pt(3.334,4.1,1.989)
    t.turn(bronze,seal,[[-.068,.66],[.021,.66],[.061,.603],[.061,.533],[.037,.522]],near?48:20,[Z,X,Y])
    t.turn(field,seal,[[.012,.556],[.03,.549],[.03,0]],near?44:20,[Z,X,Y])
    signature(g,m,pt(3.334,4.1,2.056),.753,.809,.044,lod,'seal',Z,warm)
    if(near)for(let i=0;i<13;i++){
      const a=(i-6)*.778
      tile(dark,a,3.306,2.051,.711,.046,1.223)
      tile(i===4||i===10?warm:wall,a,3.274,1.874,.504,.025,.589)
      if(i<4||i>7)captive(t,pt(a,3.411,2.214),.041,false)
    }
  }else{
    // Lorca. The name belongs to the tall, backlit glass return. The
    // open top is an array of transverse pressed stainless sun blades.
    tile(field,-3.748,2.29,1.136,1.376,4.522,1.087,.056)
    tile(tin,-3.741,2.621,1.468,1.241,3.554,.426,.092)
    tile(mist,-3.741,2.621,1.506,1.138,3.449,.05,.065)
    signature(g,m,pt(-3.741,3.336,1.562),.887,.981,.065,lod,'seal',Z,dark)
    for(let i=0;i<6;i++)tile(field,-3.741,1.295+.162*i,1.518,1.075,.051,.023)
    tile(field,4.178,1.728,1.236,.329,3.451,.611,.024)
    tile(dark,.323,3.913,1.106,7.958,1.092,.99)
    tile(cream,.371,3.864,1.294,7.214,.964,.243,.047)
    signature(g,m,pt(-.422,3.849,1.343),4.39,.683,.061,lod,'name',Z,metal.enamel(0x104444))
    tile(field,.729,4.58,2.503,7.432,.263,2.382,.052)
    tile(bead,0,4.721,.748,w-.185,.303,.669)
    tile(mist,.74,4.52,2.527,7.021,.047,.039)
    const n=sand?15:cold?8:11
    for(let i=0;i<n;i++){
      const u=.749+(i/(n-1)-.5)*6.998
      tile(i%3===1?bead:steel,u,4.815,2.475,.094,.227,2.021)
      if(near)tile(tin,u,4.931,2.48,.164,.026,2.033)
    }
    for(const u of [-2.742,4.061]){
      tile(tin,u,4.286,2.336,.17,.337,1.431)
      if(near)formedTube(t,steel,[pt(u,4.136,2.286),pt(u,3.985,2.286),pt(u,3.985,1.263)],.033,.11,10)
    }
  }
}
