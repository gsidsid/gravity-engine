import { formedTube, metal } from '../../port/metalwork'
import { cartFinish, lockerFinish, weirFinish } from './servicesRiverside.ts'
import { Y } from '../../vessel/geometry'
import { type Shop, bronze, chrome, ember, frame, gasket, hands, iron, paper,
  pilot, red, safety, zinc } from './servicesKit.ts'
import { badge, hatch, lamp, note, punches, scuffs, seal, station } from './servicesSurface.ts'

const aged=metal.satin(0x777764), enamel=metal.enamel(0x395f55)
const timber=metal.enamel(0x744638), steel=metal.carbon(0x596661)

export function conservator(a:Shop){
  const {t,box,bolt}=a
  const cabinet=station(a,-.952,1.149,.672)
  badge(cabinet,.307,.609,0,'HV-21',.325)
  note(cabinet,-.17,.382,0,'HIGH VOLTAGE',.523,.089,true)
  lamp(cabinet,.395,.399,0,.052,ember)
  seal(cabinet,-.368,-.218,0)
  for(const s of hands){
    cabinet.plate(zinc,s*.453,-.505,.009,.038,.301,.026)
    for(const j of hands)cabinet.screw(s*.453,-.505+j*.109,.022,.011)
  }
  const left=station(a,-1.553,1.142,-.026,'left')
  hatch(left,1.057,1.549,steel)
  punches(left,-.037,.449,.039,.715,.383,2,6,iron)
  left.plate(iron,-.014,-.447,.041,.676,.281,.041)
  left.plate(enamel,-.02,-.45,.062,.615,.233,.02)
  seal(left,.305,-.064,.039)
  for(const s of hands){
    left.plate(zinc,-.408,s*.444,.05,.073,.143,.033)
    left.screw(-.408,s*.444,.0665,.016)
  }
  // Sight glass and oil level on the end of the conservator. The
  // inner ring and upper index are readable from the service side.
  const end=station(a,1.382,2.122,-.147,'right')
  t.turn(aged,end.at(0,0,0),[[-.016,.219],[.032,.219],[.047,.197],[.047,.162],[-.01,.162]],24,[end.n,end.u,Y])
  end.plate(gasket,0,0,.008,.123,.285,.059)
  end.plate(paper,0,.009,.039,.071,.242,.014)
  end.plate(red,0,-.033,.05,.077,.019,.015)
  for(let j=0;j<8;j++)end.plate(iron,.022,.104-.028*j,.048,j%2?.021:.036,.003,.008)
  for(const s of hands)end.screw(s*.189,0,.047,.02)
  const right=station(a,1.53,1.041,-.126,'right')
  hatch(right,.882,1.313,enamel)
  punches(right,.037,-.379,.039,.594,.309,3,5,frame)
  for(const s of hands)right.plate(aged,s*.197,.21,.044,.069,.619,.043)
  // A second small-bore return clears the tank seam and both straps.
  formedTube(t,bronze,[[.833,2.123,.062],[.833,2.123,.223],[.833,1.84,.223]],.025,.067,9)
  for(const x of [.372,.833]){
    const z=x<.5?.349:.223
    t.pipe(gasket,[x,1.851,z],[x,1.93,z],.064,10)
    t.pipe(zinc,[x,1.914,z],[x,1.949,z],.058,8)
  }
  for(const x of [-1.381,-.606]){
    box(frame,x,.426,-.729,.183,.123,.093)
    t.pipe(chrome,[x,.426,-.761],[x,.426,-.803],.032,6)
  }
  // Lock rod on the rear of the isolator, with a lower gland.
  t.pipe(zinc,[-1.168,.348,-.729],[-1.168,1.818,-.729],.028,9)
  box(aged,-1.168,.394,-.711,.134,.144,.115)
  for(const x of [-.118,1.365]){
    box(iron,x,.301,.505,.114,.176,.103)
    bolt(x,.304,.5565,.023)
  }
  scuffs(station(a,0,0,.5985),-.233,.184,0,.733,622)
  scuffs(station(a,0,0,.672),-.911,.421,0,.753,742)
  weirFinish(a)
}

// Grade code beside the parcel sign and a numbered tag on every latch.
// Slots use a central key rather than ten redundant electronic readers.
export function pigeonholes(a:Shop){
  const {box,t,bolt}=a
  const face=station(a,0,0,.6165)
  const heading=station(a,0,0,.8075)
  badge(heading,-.073,2.132,0,'QR-17',.403)
  lamp(heading,-1.381,2.142,0,.056,pilot)
  for(let k=0;k<2;k++)for(let j=0;j<5;j++){
    const x=.659+(k-.5)*.797,y=1.135+(j-2)*.3606
    const n=2*(4-j)+k+1
    note(face,x-.112,y+.039,0,String(n),.155,.099)
    face.plate(iron,x-.013,y-.107,.003,.516,.029,.019)
    face.plate(n===5?bronze:zinc,x-.021,y-.091,.014,.464,.019,.017)
    face.plate(gasket,x+.179,y+.009,.049,.032,.052,.011)
    for(const s of hands)bolt(x-.307,y+s*.073,.627,.011)
  }
  const reader=station(a,-.554,1.404,.511)
  note(reader,0,-.166,0,'TAP',.173,.052)
  for(const s of hands)reader.screw(s*.127,.021,.0145,.01)
  box(iron,-.551,1.479,.529,.176,.012,.021)
  const flap=station(a,-.847,.642,.4085)
  badge(flap,.181,-.178,0,'R-03',.32)
  seal(flap,-.309,.118,0)
  const end=station(a,1.5165,1.111,-.048,'right')
  hatch(end,1.058,1.735,enamel)
  punches(end,0,-.629,.039,.853,.291,3,5,iron)
  end.plate(zinc,.004,.256,.041,.767,.047,.02)
  end.plate(iron,.003,.62,.046,.516,.191,.042)
  end.plate(aged,.018,.621,.068,.451,.068,.031)
  const low=station(a,-1.478,.669,-.176,'left')
  hatch(low,.897,.699,timber)
  punches(low,0,.004,.039,.664,.367,2,5,steel)
  for(const s of hands){
    const x=.612+s*.589
    box(zinc,x,1.09,-.739,.066,1.317,.047)
    box(frame,x,1.013,-.765,.092,.163,.042)
    t.pipe(aged,[x,1.026,-.775],[x,1.026,-.813],.022,7)
    box(iron,-.801+s*.397,1.624,-.747,.069,.604,.042)
  }
  box(iron,-1.497,.206,.597,.197,.132,.213)
  t.pipe(chrome,[-1.514,.205,.602],[-1.514,.307,.602],.079,10)
  scuffs(station(a,0,0,.7375),-.85,1.087,0,1.047,716)
  scuffs(station(a,0,0,.663),.762,.099,0,1.397,121)
  lockerFinish(a)
}

export function sortingTrim(a:Shop){
  const {box,t,bolt}=a
  for(const s of hands){
    const x=s*.79,side=s<0?'left':'right'
    const drum=station(a,s*1.5215,.832,-.049,side)
    hatch(drum,.934,.719,s<0?enamel:timber)
    punches(drum,-.043,-.17,.039,.571,.173,2,3,iron)
    drum.plate(gasket,0,.109,.043,.453,.139,.027)
    drum.plate(aged,.003,.142,.058,.396,.076,.037)
    seal(drum,.304,.1,.039)
    const flap=station(a,x,.63,.594)
    seal(flap,.347,.027,0)
    badge(flap,-.218,-.028,0,s<0?'G-9':'M-5',.257)
    note(station(a,x,1.047,.6195),0,0,0,s<0?'RINSE':'EMPTY',.346,.056)
    lamp(station(a,x,1.595,.6345),-s*.377,.004,0,.044,s<0?pilot:ember)
    // Recessed roller channel at the back with two clamp blocks.
    const rear=station(a,x,.85,-.8215,'back')
    punches(rear,0,-.324,0,.693,.229,2,4,steel)
    for(const k of hands){
      rear.plate(zinc,k*.324,.249,0,.082,.324,.04)
      rear.screw(k*.324,.376,.02,.019)
      box(iron,x+k*.397,.72,.623,.051,.084,.079)
      bolt(x+k*.397,.721,.6625,.011)
      t.pipe(aged,[x+k*.573,.243,.478],[x+k*.573,.243,.571],.041,7)
    }
    scuffs(station(a,x,0,.6345+.1065),0,1.234,0,.672,s>0?148:651)
    scuffs(station(a,x,0,.594),.068,.449,0,.594,s>0?539:74)
  }
  box(iron,0,1.438,.647,.131,.158,.072)
  box(safety,0,1.452,.683,.091,.041,.026)
  box(steel,0,.481,.664,.063,.134,.079)
  bolt(0,.477,.7035,.019)
  cartFinish(a)
}
