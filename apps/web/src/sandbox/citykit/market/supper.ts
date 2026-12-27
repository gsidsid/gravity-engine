import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, bench, sides, upright, web, coal, steel, tin } from './craft.ts'
import { aged, ash, blueing, bolt, brass, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { haze, linen, mill, oxide, pewter, runoff, scale, tar } from './salvage.ts'
import { pad, sewn, strand } from './tailor.ts'
import { letters } from './signs.ts'
import { loaf, urn } from './bakery.ts'
import { sealCup } from './mugs.ts'
export { sealCup }

const glaze=metal.ceramic(0x534841), broth=metal.enamel(0x684020), noodle=metal.grit(0xbf965f)
const egg=metal.grit(0xcbb89a), soy=metal.grit(0xa2825a),yolk=metal.enamel(0xac581e), leek=metal.grit(0x537249)
const steelBlue=metal.satin(0x49575c), salt=metal.grit(0xd1c6b0), nori=metal.grit(0x263129)
const bamboo=metal.grit(0x937853), duck=metal.grit(0x804026), rice=metal.grit(0xc4b694)
const crock=metal.ceramic(0x8f8a79), paper=metal.grit(0xa69675)
const wax=metal.grit(0x534134), spice=metal.grit(0x903b28), charcoal=metal.grit(0x42271d)

export function serving(b:Bench,c:V){
  const {g,n,fine}=b,[x,y,z]=c
  const k=n*2
  g.turn(glaze,c,[[0,0],[0,.054],[.007,.055],[.011,.049],[.018,.061],[.046,.083],
    [.071,.094],[.082,.098],[.087,.098],[.088,.094],[.084,.092],[.073,.089],[.056,.081],[.029,.066],[.021,0]],k,upright)
  g.band(aged(crock,.816),c,.075,.078,.0968,.094,0,k,upright)
  g.band(broth,c,.057,.0757,.091,0,.002,k,upright)
  // A nest of noodles rises through the broth. The lower arcs are
  // submerged and connect every strand back to the visible surface.
  for(let j=0;j<(fine?9:4);j++){
    const curve=Array.from({length:fine?18:9},(_,i):V=>{
      const t=i/(fine?17:8),a=(.331+j*.286)+t*1.5*Math.PI
      const r=.029+j*.0037+.0043*Math.cos(3*a+j*.326)
      return [x+.013+r*Math.cos(a),y+.0756+.0041*Math.sin(a*2+j*.317),z+.007+r*Math.sin(a)]
    })
    strand(b,aged(noodle,.901+.166*noise(j+12.91)),curve,.0023,6)
  }
  const half:V=[x-.039,y+.075,z-.022]
  sewn(b,soy,half,[[-.009,.023,.017],[0,.027,.021],[.008,.031,.023],[.013,.032,.024]],upright,k)
  sewn(b,egg,half,[[.011,.031,.023],[.0138,.031,.023],[.0146,.028,.02]],upright,k,undefined,true)
  pad(b,yolk,[x-.039,y+.0895,z-.017],[.004,.014,.013],upright,n)
  if(fine)for(let i=0;i<36;i++){
    const t=i*2.391,r=.043+.039*noise(i*13.74)
    const p:V=[x+r*Math.sin(t),y,z+r*Math.cos(t)]
    const h=.0759+.00026*noise(i*.443)
    g.band(aged(yolk,.676+.253*noise(i+.61)),p,.0746+.0009*noise(i*.327),h,.0015+.00236*noise(i+.116),0,0,7,upright)
  }
  for(let j=0;j<3;j++){
    const a=.056+j*.009
    pad(b,aged(duck,.811+.139*j),[x+a*.61,y+.076+.002*j,z-.042+.017*j],[.009,.015,.024],upright,fine?13:7)
  }
  if(fine)for(let j=0;j<16;j++){
    const u=x-.024+.053*noise(8*j+3.003),v=z+.011+.046*noise(3.71*j+1)
    const h=.0731+.002*noise(j+.377),r=.0032+.0021*noise(j)
    g.band(aged(leek,.869+.318*noise(j*3.19)),[u,y,v],h,h+.006+.001*noise(j+.095),r,r*.637,0,8,upright)
  }
  spoon(b,c)
}

// The back of the pressed spoon sits in the broth. The flared stem
// clears the lip and the grip has a thicker turned-over end.
export function spoon(b:Bench,[x,y,z]:V){
  const {g,n,fine}=b
  const c:V=[x-.028,y+.076,z+.029]
  sewn(b,pewter,c,[[-.008,.006,.011],[-.006,.011,.019],[.002,.016,.024],[.004,.016,.024],
    [.004,.014,.022],[.002,.014,.021],[-.005,.007,.012]],upright,n,undefined,true)
  const stem:V=[x-.046,y+.079,z+.027],shoulder:V=[x-.096,y+.111,z+.037]
  const tip:V=[x-.156,y+.14,z+.041]
  g.beam(pewter,stem,shoulder,.004,.011,.001)
  g.beam(aged(iron,.791),shoulder,tip,.006,.016,.002)
  pad(b,aged(iron,.791),tip,[.0034,.007,.009],upright,n,5)
  if(fine)g.pipe(nickel,[x-.103,y+.116,z+.038],[x-.149,y+.139,z+.04],.002,6)
}

function wedge(b:Bench,[x,y,z]:V,i:number){
  const {g,fine}=b
  g.loft(rice,[[0,.023,.041,.009],[.009,.026,.044,.008],[.027,.025,.037,.008],
    [.059,.022,.014,.009],[.065,.014,.009,.005]],[x,y,z],upright)
  web(b,nori,x,.033,.003,[[y+.036,z-.024],[y+.009,z-.026],[y+.003,z-.023],
    [y+.003,z+.022],[y+.009,z+.027],[y+.037,z+.024]])
  pad(b,aged(spice,.737),[x,y+.064,z],[.005,.008,.009],upright,8,5)
  if(fine)for(let j=0;j<26;j++){
    const h=.025+.034*noise(j*9.15+i),w=.034-(h-.026)*.65
    const q=(noise(j+174.2)-.5)*w*2
    const depth=.025-.1*(h-.027)
    g.pipe(aged(salt,.836+.193*noise(j*.936)),[x+q,y+h,z+depth-.004],[x+q+.003,y+h+.002,z+depth+.001],.0017,6)
  }
}

export function canteen(b:Bench,c:V){
  const {g,m,fine,n,tube}=b,[x,y,z]=c
  g.turn(steelBlue,c,[[0,0],[0,.044],[.006,.049],[.013,.048],[.019,.047],[.182,.047],
    [.194,.043],[.201,.029],[.214,.029],[.214,0]],n*2,upright)
  g.band(iron,c,.013,.023,.049,.044,.002,n*2,upright)
  g.band(coal,c,.205,.223,.035,0,.003,n,upright)
  g.band(mill,c,.219,.276,.045,0,.004,n*2,upright)
  g.band(nickel,c,.224,.23,.046,.042,.001,n*2,upright)
  g.band(haze,c,.267,.282,.044,0,.003,n,upright)
  g.band(aged(m.inlay,.604),c,.064,.159,.0479,.046,.001,n*2,upright)
  tube(iron,[[x+.037,y+.207,z],[x+.072,y+.207,z],[x+.072,y+.068,z],[x+.038,y+.068,z]],.006,.016)
  g.pipe(coal,[x+.072,y+.093,z],[x+.072,y+.174,z],.009,n)
  if(fine){
    for(let j=0;j<12;j++){
      const a=j*tau/12
      const p=(h:number):V=>[x+.044*Math.cos(a),y+h,z+.044*Math.sin(a)]
      g.pipe(aged(mill,1.109),p(.233),p(.262),.002,6)
    }
    g.box(ash,[x,y+.11,z+.044],[.064,.071,.01],.003)
    label(b,[x,y+.109,z+.049],.058,.039,'TM6',linen,tar,true)
    runoff(b,[x,y+.14,z+.049],Z,.046,.034,mill,74,8)
  }
}

function alpine(b:Bench){
  const {g,n,fine,tube}=b
  g.box(coal,[0,.004,0],[.427,.008,.263],.003)
  g.loft(steelBlue,[[.006,.119,.199,.019],[.013,.151,.23,.027],[.019,.161,.237,.031],[.024,.161,.236,.031]],
    [0,0,0],upright)
  g.box(aged(mill,.941),[0,.025,0],[.421,.009,.268],.004)
  for(const s of sides){
    g.box(pewter,[s*.217,.026,0],[.014,.017,.266],.004)
    g.box(pewter,[0,.025,s*.141],[.412,.016,.013],.004)
    tube(iron,[[s*.224,.019,-.084],[s*.265,.019,-.084],[s*.265,.019,.084],[s*.224,.019,.084]],.006,.021)
  }
  serving(b,[-.097,.029,-.021])
  canteen(b,[.151,.029,-.063])
  g.box(crock,[.054,.036,-.032],[.108,.016,.158],.007)
  for(const s of sides){
    wedge(b,[.052,.043,-.039+s*.033],s)
    g.box(oxide,[-.024+.076*s,.034,.105],[.019,.013,.049],.004)
    g.pipe(bamboo,[-.174,.043,.107+s*.006],[.073,.044,.098+s*.011],.003,7,.004)
  }
  if(fine){
    // A thermal chit trapped under the bottle. A spent paper sleeve is
    // tucked behind it with the tear pointing towards the right.
    g.box(paper,[.153,.03,.047],[.078,.003,.11],.001)
    for(let j=0;j<7;j++)g.box(j===2?oxide:ash,[.147,.0317,.026+j*.009],[j%2?.037:.049,.001,.002])
    g.box(aged(wax,.767),[-.063,.031,.075],[.153,.005,.026],.002)
    for(let j=0;j<11;j++)g.pipe(aged(tar,1.143),[-.139,.032,.066+j*.002],[-.118,.033,.066+j*.002],.0008,5)
    scuffs(b,[-.161,.033,.141],X,Y,.315,.003,34,steel,21)
    for(let j=0;j<17;j++){
      const x=-.114+noise(17*j+.291)*.244
      g.pipe(j%3?aged(soy,.774):nori,[x,.028,.084],[x+.003,.031,.084+.009*noise(j)],.0017,6)
    }
  }
  g.band(iron,[.159,.029,.064],0,.031,.033,0,.004,n,upright)
  g.band(aged(soy,.742),[.159,.029,.064],.029,.033,.028,0,0,n,upright)
}

function ice(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(coal,[0,.012,.013],[.443,.024,.286],.011)
  g.box(blueing,[0,.033,.007],[.488,.041,.309],.016)
  g.box(aged(m.panel,.779),[0,.061,.007],[.473,.033,.289],.014)
  for(const s of sides){
    const x=.161*s
    g.box(iron,[x,.074,-.138],[.118,.079,.071],.016)
    g.pipe(tin,[x-.049,.085,-.151],[x+.049,.085,-.151],.023,n)
    g.box(m.inlay,[s*.219,.082,.014],[.028,.033,.254],.009)
    g.box(mill,[x,.039,.155],[.083,.048,.028],.008)
    g.box(pewter,[x,.045,.168],[.047,.024,.013],.004)
  }
  // Protected heater circuit on the inside of the open lid. The right
  // retaining clip is bent open, with the two pins in separate bosses.
  plate(b,[0,.201,-.158],.471,.27,.056,aged(m.panel,.827),.024)
  plate(b,[0,.205,-.133],.431,.237,.018,blueing,.012)
  g.box(iron,[0,.199,-.123],[.397,.204,.018],.009)
  for(let j=0;j<9;j++){
    const y=.124+j*.018
    const a:V=[-.173,y,-.113],c:V=[.172,y,-.113]
    g.pipe(j===4?m.glow:m.inlay,a,c,.0037,8)
    const x=j%2?-.176:.176
    if(j<8)g.pipe(nickel,[x,y-.002,-.114],[x,y+.02,-.114],.003,7)
  }
  label(b,[.031,.297,-.124],.214,.038,'HEAT 40',tar,linen,true)
  for(const s of sides){
    const x=.192*s
    g.box(mill,[x,.211,-.112],[.024,.189,.021],.005)
    for(const t of sides)bolt(b,[x,.212+t*.076,-.1015],.013)
  }
  g.box(iron,[-.082,.084,.01],[.259,.017,.236],.007)
  // Half-open seal with folded foil and its tab against the heater.
  g.band(mill,[-.087,.092,.015],-.001,.066,.099,0,.004,n*2,upright)
  g.band(tin,[-.087,.092,.015],.061,.07,.101,.091,.002,n*2,upright)
  g.band(aged(duck,.641),[-.087,.092,.015],.065,.067,.093,0,0,n*2,upright)
  web(b,nickel,-.087,.127,.0025,[[.159,-.064],[.169,-.039],[.211,-.046],[.253,-.083],[.267,-.066]])
  g.box(aged(iron,.759),[-.089,.263,-.068],[.041,.017,.024],.006)
  for(let j=0;j<(fine?14:7);j++){
    const a=2.391*j,r=.027+.044*noise(j*11.47)
    pad(b,j%3?aged(egg,.669):leek,[-.087+r*Math.cos(a),.16,.015+r*Math.sin(a)],
      [.009,.008,.012],upright,7,5)
  }
  if(fine){
    // A low stainless folding spoon bears on the inner rim, away from
    // the live heater. Hinge boss and handle remain above the soup.
    pad(b,iron,[-.139,.16,.041],[.007,.021,.014],upright,n)
    g.beam(pewter,[-.145,.163,.053],[-.213,.197,.129],.004,.013,.001)
    g.pipe(tin,[-.177,.172,.091],[-.177,.186,.091],.007,n)
  }
  sealCup(b,[.141,.077,-.044])
  const x=.122
  g.box(aged(skin,.743),[x,.095,.084],[.157,.039,.098],.011)
  g.box(brass,[x,.114,.083],[.147,.017,.094],.005)
  g.box(aged(paper,.928),[x,.121,.081],[.069,.011,.093],.004)
  g.box(haze,[0,.047,.16],[.157,.068,.021],.008)
  g.box(m.glass,[0,.046,.17],[.138,.051,.012],.005)
  letters(b,'18M',[0,.047,.177],.029,m.signal)
  if(fine){
    tube(pewter,[[.238,.066,.063],[.259,.066,.063],[.259,.066,-.089],[.223,.066,-.089]],.005,.014)
    scuffs(b,[-.076,.029,.1615],X,Z,.168,.006,47,nickel,8)
  }
}
const skin=metal.grit(0x68543e)

export function skewer(b:Bench,[x,y,z]:V){
  const {g,fine}=b
  g.pipe(iron,[x,y,z-.124],[x,y,z+.132],.0027,7)
  g.pipe(aged(bamboo,.668),[x,y,z+.096],[x,y,z+.147],.007,8)
  for(let j=0;j<6;j++){
    const v=z-.089+j*.031
    const p:V=[x+.004*noise(j+1.027),y,v]
    const d=noise(j*6.311+x),w=.016+.009*d,h=.014+.008*noise(j+5+x)
    const taper=(d-.5)*.008
    if(j%3===2){
      pad(b,aged(spice,.848+.158*d),p,[.016,.014,.024],upright,fine?11:7,6)
      g.pipe(leek,[x-w*.526,y+.006,v],[x-w*1.111,y+.016,v+.003],.003,6)
    }else{
      g.loft(aged(duck,.709+.296*d),[
        [-h,.009,w*.79,.007],[-h*.578,.017,w,.005],[h*.421,.016,w*.947,.007,.002,taper],
        [h,.013,w*.746,.004,.004,taper*1.281],
      ],p,upright)
      if(fine){
        for(const s of sides)g.pipe(charcoal,[p[0]-w*.64,y+h-.003,v+s*.004],[p[0]+w*.697,y+h-.001,v+.002+s*.006],.0027,6)
      }
    }
  }
}

function dry(b:Bench){
  const {g,n,fine}=b
  // Rolled cloth with the leather cutlery pockets still on one side.
  g.box(aged(wax,.656),[0,.004,0],[.484,.008,.337],.003)
  for(let j=-7;j<=7;j++)g.box(aged(canvas,.863+.249*noise(j)),[j*.032,.009,0],[.031,.008,.327],.003)
  for(const s of sides)g.pipe(oxide,[-.238,.011,s*.159],[.235,.011,s*.159],.007,n)
  for(let j=0;j<2;j++){
    const x=.201-j*.057
    const frame:[V,V,V]=[Z,X,Y]
    g.band(aged(wax,.942+.182*j),[x,.033,0],-.149,.149,.024,.018,.001,n,frame)
    g.band(aged(canvas,.843),[x,.033,0],-.145,.148,.019,.009,.001,n,frame)
    g.pipe(iron,[x,.033,-.128],[x,.033,.174],.011,n)
    g.pipe(tar,[x,.033,.164],[x,.033,.18],.014,n)
    for(const s of sides){
      g.band(mill,[x,.033,s*.097],-.012,.012,.026,.021,.002,n,frame)
      if(fine)g.box(ash,[x,.059,s*.097],[.022,.007,.023],.002)
    }
  }
  g.box(aged(paper,.859),[-.086,.014,.006],[.236,.006,.228],.002)
  web(b,aged(paper,.917),-.084,.221,.003,[[.029,-.126],[.016,-.114],[.017,-.083]])
  g.box(aged(wax,.891),[.17,.017,-.023],[.112,.015,.074],.005)
  g.box(mill,[.17,.038,-.023],[.017,.052,.073],.005)
  loaf(b,[-.081,.016,.007],.107,1.884)
  skewer(b,[-.112,.088,.011])
  skewer(b,[-.055,.089,.009])
  urn(b,[.068,.012,-.089],.143,.043,aged(iron,.758),'S2')
  sealCup(b,[.068,.012,.063])
  if(fine){
    for(let j=0;j<25;j++){
      const x=-.16+noise(j*5.64)*.181, z=.082+.036*noise(j+.22)
      g.pipe(j%2?soy:aged(spice,.611),[x,.014,z],[x+.004,.018,z-.006*noise(j)],.002,5)
    }
    scuffs(b,[-.124,.018,.159],X,Y,.191,.003,8,scale,9)
  }
}

const canvas=metal.grit(0x756042)
export const nightMeal=asset('daily-life','daily-life-shift-supper',[.554,.383,.343],{
  use:'Place a half-finished shift meal on a canteen table with room to open the thermal lid or spread the utensil roll.',
  clearance:[.094,.164,.38,.24],
  sockets:[{name:'tray-sole',at:[0,0,0],normal:[0,-1,0]}],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else dry(b)
})
