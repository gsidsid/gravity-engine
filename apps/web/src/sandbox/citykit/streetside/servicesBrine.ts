import { formedTube, metal } from '../../port/metalwork'
import { type V,Y,Z,X } from '../../vessel/geometry'
import { type Shop, bronze, chrome, frame, gasket, hands, iron, safety, zinc } from './servicesKit.ts'
import { bezel, stamp } from './servicesStamp.ts'

const clear=metal.satin(0xacc3c8),snow=metal.grit(0xe2e7e4),rime=metal.ceramic(0xc2d1d1)
const red=metal.enamel(0x9c542d),navy=metal.enamel(0x365765),brass=metal.satin(0x9b8d69)

// The brine rivulet sits over the lip. Its irregular edge curls
// down the face. Short translucent-looking ridges stay away from
// the heated centre and the moving edges of the receiving slot.
function pack(a:Shop,x:number,y:number,z:number,w:number,h:number,key:number){
  const rand=()=>{key=(Math.imul(1664525,key)+1013904223)>>>0;return key/4294967296}
  const n=8
  let last:V[]=[]
  for(let j=0;j<=n;j++){
    const u=x+w*(j/n-.5)
    const d=j===0||j===n?-.003:h*(.383+.61*rand())
    const fold:V[]=[[u,y-.003,z-.04],[u,y+d,z-.022-.013*rand()],
      [u,y+d*.308,z+.003*rand()],[u,y-d*(.46+.684*rand()),z+.005]]
    if(j)for(let k=0;k<3;k++){
      const m=k===2?clear:rand()>.32?snow:rime
      const n=k===2?Z:Y
      a.t.face([last[k],fold[k],fold[k+1]],m,n)
      a.t.face([last[k],fold[k+1],last[k+1]],m,n)
    }
    last=fold
  }
}

export function brineCabinet(a:Shop){
  const {box,t}=a
  const door=stamp(a,-.392,1.432,.595)
  door.wear(-.128,.786,.931,.089,739,13)
  door.wear(-.393,-.313,.411,.162,62,5)
  door.lip(.575,-.036,.024,1.315,.021,zinc,iron,true)
  door.lip(-.238,.221,.353,.041,.063,navy)
  const meter=stamp(a,-.199,1.608,.662)
  bezel(a,-.199,1.608,.6425,.363,.241,.049,zinc)
  for(let i=0;i<8;i++)meter.tab(-.111+.031*i,-.042,.012,i%3?.019:.032,.005,i===7?safety:rime)
  const stop=stamp(a,-.198,1.537,.6425)
  stop.lip(0,-.078,.31,.019,.033,frame)
  for(let i=-1;i<=1;i++){
    const x=-.194+.093*i
    box(iron,x,1.381,.645,.079,.096,.022)
    box(i===0?safety:i<0?brass:chrome,x,1.399,.67,.036,.008,.008)
  }
  const pan=stamp(a,.782,2.429,.6705)
  pan.wear(.005,-.031,.607,.103,180,7)
  for(const s of hands){
    const u=.742+s*.147
    for(const y of [1.346,1.78]){
      box(iron,u,y,.746,.141,.043,.058)
      box(zinc,u,y,.773,.092,.017,.017)
    }
    box(bronze,u,1.886,.719,.079,.046,.076)
    t.pipe(s===1?red:navy,[u,1.886,.751],[u,1.886,.78],.019,6)
    const q=-.377+s*.501
    pack(a,q,1.066,.73,.172,s===1?.034:.059,312+s)
  }
  pack(a,.982,2.5775,.67,.21,.043,192)
  stamp(a,.756,1.243,.771).wear(0,.017,.421,.041,84)
  stamp(a,-.057,.223,.7725).wear(-.367,.027,.991,.069,714,14)
}

export function shutterFinish(a:Shop){
  const {box}=a
  // The raised overlap on each rolling slat drains to two guides.
  // Hardware is above the heating element, clear of the open aperture.
  const lip=stamp(a,.339,0,.5945)
  for(let j=0;j<6;j++){
    const y=1.459+(j+.5)*.089
    lip.lip(0,y+.019,.811,.016,.027,j?zinc:brass)
    if(j>0)lip.wear(-.015,y+.002,.793,.029,j+719,6)
  }
  const guide=stamp(a,.338,1.592,.7035)
  for(const s of hands){
    guide.lip(s*.655,.031,.031,.962,.029,frame,gasket,true)
    guide.wear(s*.616,.356,.09,.26,162+s,3)
    pack(a,.309+s*.538,2.0965,.7645,.176,s<0?.036:.029,545+s)
    const cheek=stamp(a,.338+s*.502,1.243,.8065)
    cheek.wear(0,.019,.051,.087,841+s,2)
  }
  const drawer=stamp(a,.341,.795,.688)
  drawer.wear(.013,.143,.823,.063,973,8)
  drawer.lip(.023,-.143,.76,.023,.039,frame)
  drawer.lip(-.414,.006,.027,.267,.037,zinc,iron,true)
  drawer.lip(.407,.005,.027,.265,.037,zinc,iron,true)
  pack(a,.367,.25,.712,.136,.043,739)
  // A steep, shielded reading head sits above the winter keypad.
  // Keys have a dark perimeter and a stepped tactile centre.
  bezel(a,-.663,1.556,.697,.399,.271,.044,zinc)
  bezel(a,-.67,1.219,.697,.301,.254,.028,frame)
  const keyboard=stamp(a,-.67,1.219,.716)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const p=i*.082,q=j*.079
    if(!i&&!j)box(navy,-.67,1.219,.718,.019,.019,.011)
    else keyboard.lip(p,q+.006,.04,.012,.009,i>0&&j<0?red:iron)
  }
  const reader=stamp(a,-.661,1.529,.714)
  for(let j=0;j<3;j++)reader.tab(.089,.016+j*.026,.019+j*.013,.009,.006,rime)
  const ticket=stamp(a,-.673,.789,.6385)
  ticket.lip(0,-.126,.383,.028,.061,chrome)
  ticket.wear(.021,-.154,.278,.13,541,7)
  stamp(a,-.024,2.577,.772).wear(-.003,.022,1.807,.108,137,18)
  stamp(a,0,.125,.712).wear(.102,.094,1.197,.123,780,14)
}

export function fibreFinish(a:Shop){
  const {t,box}=a
  const carrier=stamp(a,-.319,0,.682)
  carrier.wear(0,1.712,.751,.057,419,11)
  carrier.wear(0,.94,.906,.064,74,13)
  const lip=stamp(a,-.319,1.153,.816)
  for(const s of hands){
    // Both short bails land outside the roller bearings. Retain an
    // unobstructed clear slot, even at the lip of the two guides.
    const q=-.319+s*.521
    formedTube(t,chrome,[[q,.998,.681],[q,.998,.767],[q,1.291,.767],[q,1.291,.681]],.014,.038,7)
    for(const y of [.998,1.291]){
      box(iron,q,y,.708,.058,.069,.073)
      t.pipe(brass,[q,y,.727],[q,y,.752],.024,9)
    }
    // Lapped clips bridge the cold, upper shoulder of the drum.
    const angle=s*.483
    const p=(r:number,y:number):V=>[-.319+r*Math.sin(angle),y,-.099+r*Math.cos(angle)]
    t.pipe(navy,p(.676,2.027),p(.739,2.027),.056,10)
    t.pipe(zinc,p(.707,2.027),p(.761,2.027),.031,6)
    lip.wear(s*.241,-.163,.191,.014,770+s,5)
  }
  // Additional access cap and compression return on the drive. Raised
  // footprints cut short of the serial plate and the defrost outlets.
  const dryer=stamp(a,.729,1.441,.4725)
  dryer.wear(0,-.088,.393,.032,190,7)
  const motor=stamp(a,.729,1.066,.395)
  motor.lip(.007,.549,.492,.036,.084,zinc)
  motor.wear(.026,.839,.367,.053,916)
  t.turn(iron,[.745,1.766,.395],[[-.013,0],[-.013,.109],[.027,.109],[.037,.092],[.037,0]],13,[Z,X,Y])
  t.pipe(chrome,[.745,1.766,.423],[.745,1.766,.453],.073,9)
  t.pipe(red,[.745,1.766,.443],[.745,1.766,.481],.032,6)
  for(const s of hands){
    box(iron,.745+s*.163,1.773,.398,.068,.113,.032)
    t.pipe(zinc,[.745+s*.163,1.773,.409],[.745+s*.163,1.773,.426],.02,6)
  }
  const guard=stamp(a,.733,.48,.5235)
  guard.wear(0,.007,.426,.03,664,8)
  pack(a,.889,.507,.5235,.132,.038,43)
  pack(a,.596,.507,.5235,.174,.024,53)
  stamp(a,-.037,.098,.713).wear(.003,.049,1.693,.122,498,17)
}
