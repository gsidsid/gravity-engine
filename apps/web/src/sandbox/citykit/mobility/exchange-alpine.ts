// Tram shed return: rain-dark cast piers, sheet guards over the parking
// locks, a cable riser and a mismatched replacement ticket punch.
import { type Axes,type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,charcoal,dark,die,gun,ivory,mix,nickel,oxide,rect,
  rivet,screw,shade,side,steel,top } from './machining.ts'
import { meterBox,stamp } from './waybill.ts'
import { bleed,fretting } from './yardwear.ts'

const pillars=metal.grit(0x50504a), iron=metal.satin(0x424643), rail=metal.enamel(0x364844)
const wood=metal.grit(0x674c3a),treated=metal.grit(0x4b372c)

function riser(a:Yard) {
  const {g,m,fine,tube}=a
  g.loft(pillars,[[.067,.154,.165,.024,-.526],[.251,.145,.141,.016,-.517],
    [.366,.111,.112,.011,-.528],[.838,.107,.093,.009,-.504]],[0,0,0],[[0,1,0],[0,0,1],[1,0,0]])
  g.box(gun,[0,.762,-.511],[.208,.735,.169],fine?.012:.003)
  g.box(rail,[0,1.044,-.498],[.32,.437,.221],fine?.021:.01)
  g.loft(cast,[[-.635,.182,.027,.008,0,1.229],[-.189,.196,.018,.005,0,1.263]],[0,0,0],nose)
  const b:Axes=[[0,.18,Math.sqrt(1-.18*.18)],[1,0,0],[0,Math.sqrt(1-.18*.18),-.18]]
  meterBox(a,[0,1.011,-.284],b,'HIRE','07')
  g.box(dark,[0,.797,-.387],[.209,.137,.124],fine?.006:0)
  g.box(iron,[0,.8,-.318],[.166,.08,.039],fine?.009:0)
  g.box(steel,[0,.781,-.301],[.122,.015,.022])
  g.box(shade,[0,.777,-.289],[.095,.006,.009])
  if(!fine)return
  // The receipt is left in the slot. Its long fold catches the work light.
  g.loft(ivory,[[-.287,.023,.001,0,0,.779],[-.254,.023,.001,0,0,.781],
    [-.249,.023,.0012,0,0,.779],[-.226,.023,.0013,0,0,.749]],[-.017,0,0],nose)
  for(let i=0;i<5;i++)g.box(steel,[-.008,.782,-.274+i*.004],[.022,.003,.001])
  for(const s of pair){
    const x=s*.123
    g.pipe(iron,[x,.246,-.559],[x,.869,-.52],.023,16)
    tube(iron,[[s*.15,.233,-.58],[s*.18,.357,-.615],[s*.18,.873,-.587],
      [s*.18,1.181,-.464],[s*.148,1.217,-.409]],.014,.048)
    for(let j=0;j<4;j++)g.band(m.trim,[x,.366+.114*j,-.548+.006*j],-.012,.012,.028,.02,.001,16,top)
    g.beam(iron,[x,.611,-.533],[s*.319,.478,-.549],.033,.032,.004)
    screw(a,[s*.079,.791,-.299],nose,.011)
  }
  die(a,gun,[0,.57,-.395],nose,rect(.15,.171),.046,.005,2)
  for(let j=0;j<6;j++)g.box(j===0?m.trim:iron,[0,.516+j*.02,-.393],[.131,.008,.018],.002)
  g.box(steel,[0,.324,-.399],[.129,.063,.031],.002)
  stamp(a,[0,.324,-.3835],nose,'HV2',.023,dark)
  bleed(a,[.018,.302,-.3835],nose,.009,.016,76)
  g.box(cast,[0,.894,-.614],[.288,.096,.065],.006)
  die(a,shade,[0,.999,-.62],back,rect(.247,.084),.026,.011)
  stamp(a,[0,.999,-.62],back,'UNIT 07',.024,ivory)
  for(let i=0;i<4;i++) {
    const x=-.064+i*.046
    tube(wire,[[x,.881,-.627],[x,.773,-.687],
      [x-.036,.554,-.664],[x+.022,.442,-.645],[x,.276,-.573]],.009,.042)
    g.pipe(steel,[x,.844,-.648],[x,.874,-.634],.019,10)
  }
}

export function alpineExchange(a:Yard) {
  const {g,m,fine}=a
  riser(a)
  g.beam(iron,[-.779,.496,-.543],[.779,.496,-.543],.119,.086,fine?.009:0)
  for(const s of pair) {
    const x=.455*s,out=.769*s
    // Each latch has a sloping independent rain cover. The gutter is
    // behind the bay, so the collector never crosses the roll-out path.
    g.loft(iron,[[-.681,.326,.024,.006,0,.877],[-.213,.312,.017,.005,0,.959]],
      [x,0,0],nose)
    g.beam(rail,[out,.076,-.604],[out,.874,-.553],.095,.121,fine?.012:.004)
    g.beam(iron,[out,.669,-.562],[x+s*.248,.949,-.221],.039,.053,fine?.005:0)
    g.beam(steel,[x-s*.211,.542,-.562],[x-s*.276,.929,-.28],.04,.038,fine?.005:0)
    g.box(gun,[x,.857,-.319],[.452,.106,.071],fine?.011:0)
    g.box(m.signal,[x,.835,-.284],[.203,.009,.019])
    for(const d of pair)g.box(steel,[x+.193*d,.918,-.322],[.032,.086,.036],fine?.004:0)
    if(!fine)continue
    for(let j=0;j<8;j++){
      const u=x-.271+j*.077
      const slat=mix(wood,treated,(j%5)*.19)
      g.beam(slat,[u,.904,-.678],[u,.981,-.209],.024,.071,.004)
      for(const k of [0,1])rivet(a,[u,.919+.066*k,-.655+.409*k],top,.0054)
    }
    g.pipe(cast,[x-.308,.89,-.684],[x+.308,.89,-.684],.029,14)
    a.tube(charcoal,[[out,.885,-.687],[out,.805,-.704],[out,.261,-.686],
      [out,.073,-.567]],.021,.057)
    g.pipe(m.trim,[out,.784,-.696],[out,.842,-.695],.026,12)
    // Number plate and tab louvers above the open loading gate.
    die(a,rail,[x,.87,-.278],nose,rect(.343,.059),.013,.006,2)
    stamp(a,[x,.87,-.278],nose,s<0?'GATE 1':'GATE 2',.031,ivory)
    fretting(a,[x,.888,-.278],nose,.172,.004,7,740)
    for(const k of pair){
      rivet(a,[x+.154*k,.873,-.278],nose,.0051)
      g.box(steel,[x+.196*k,.86,-.283],[.016,.069,.016],.002)
      a.tube(wire,[[x+.138*k,.895,-.353],[x+.149*k,.796,-.391],
        [x+.163*k,.739,-.362],[x+.081*k,.701,-.325]],.007,.026)
    }
    const b=side(s),f:V=[s*.824,.371,-.546]
    die(a,shade,f,b,rect(.092,.239),.028,.009,3)
    die(a,mix(iron,oxide,.23),at(f,b,0,0,.004),b,rect(.078,.221),.017,.006,2)
    for(const k of pair)screw(a,at(f,b,0,k*.095,.004),b,.013)
    bleed(a,at(f,b,0,.093,.004),b,.156,.02,77)
    g.box(m.trim,[out,.222,-.525],[.108,.019,.127],.003)
    g.box(rail,[x,.496,-.61],[.314,.236,.088],.016)
    for(let j=0;j<4;j++)g.box(nickel,[x,.448+j*.03,-.655],[.237,.012,.018],.002)
    for(const k of pair)screw(a,[x+.128*k,.58,-.654],back,.013)
  }
}
