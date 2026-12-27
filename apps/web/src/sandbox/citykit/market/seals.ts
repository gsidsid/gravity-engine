// Gaskets, seat washers and graphite gland packing. At the counter a
// cut ring can be checked against the gauge before it leaves the shop.
import { type V, type Coating, type Axes, X, Z, tau, add, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, forward, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, rust, scuffs, vent } from './fabrication.ts'
import { black, cutout, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { cashbox } from './cashbox.ts'
import { cubic, strand } from './tailor.ts'
import { dial } from './service.ts'
import { encoder, jack } from './radio.ts'

const gasket=metal.elastic(0x353130), cork=metal.grit(0x795941), packing=metal.cord(0x323333)
const bench=.903

function flange(b:Bench,c:V,r:number,frame:Axes,stock:Coating){
  const {g,n,fine}=b,[axis,a,d]=frame
  const p=(h:number,u:number,v:number)=>add(c,add(mul(axis,h),add(mul(a,u),mul(d,v))))
  g.band(aged(stock,.729),c,-.03,.039,r,.623*r,.007,n*2,frame)
  g.band(aged(nickel,.689),c,.023,.048,r*.941,.91*r,.003,n*2,frame)
  g.band(aged(brass,.779),c,.016,.061,r*.689,.603*r,.004,n*2,frame)
  for(let j=0;j<8;j++){
    const theta=j*tau/8,u=r*.804*Math.cos(theta),v=r*.804*Math.sin(theta)
    g.pipe(aged(iron,.68),p(.03,u,v),p(.058,u,v),.077*r,7)
    if(fine)bolt(b,p(.058,u,v),.101*r,axis)
  }
}

function bundles(b:Bench,[x,y,z]:V,w:number,qty:number){
  const {g,m,n,fine}=b
  const items=[gasket,aged(rust,.607),cork,packing]
  for(let i=0;i<qty;i++){
    const u=x+(i-(qty-1)*.5)*w/qty,r=.092+.014*((i+2)%4)
    const c:V=[u,y,z+.01*Math.sin(i*5)]
    const count=i%2===0?6:4
    g.band(items[i%4],c,-.003,.036*count,r,.58*r,.006,n*2,upright)
    for(let j=0;j<count;j++){
      g.band(aged(items[i%4],j===3?1.16:.93),c,.036*j,.036*j+.031,r+.007,.56*r,.004,n*2,upright)
    }
    if(fine){
      g.box(aged(m.trim,.711),[u,y+.086,c[2]+r],[.134,.081,.033],.006)
      label(b,[u,y+.087,c[2]+r+.0165],.101,.049,'D'+(18+i),linen,tar,true)
    }
  }
}

// Calibration card and spring dividers laid over the stock.
function cutter(b:Bench,[x,y,z]:V){
  const {g,n,m,fine}=b
  g.box(aged(cork,.719),[x,y+.019,z],[.824,.041,.618],.011)
  const c:V=[x-.071,y+.038,z-.022]
  g.band(gasket,c,-.001,.024,.249,.174,.004,n*3,upright)
  g.pipe(pewter,[x-.071,y+.037,z-.019],[x-.071,y+.119,z-.019],.031,11)
  g.beam(iron,[x-.209,y+.109,z-.071],[x+.261,y+.107,z+.113],.021,.039,.004)
  g.pipe(aged(m.inlay,.692),[x-.071,y+.105,z-.019],[x-.071,y+.182,z-.019],.053,11)
  g.box(ash,[x+.163,y+.107,z+.079],[.083,.067,.09],.009)
  g.pipe(aged(m.trim,.791),[x+.161,y+.032,z+.079],[x+.164,y+.175,z+.079],.019,8)
  if(fine){
    for(let i=-3;i<=4;i++)g.box(ash,[x+.329,y+.039,z+i*.047],[.091,.006,.009],.002)
    g.box(aged(linen,.777),[x-.294,y+.043,z+.208],[.159,.009,.131],.003)
    for(let i=0;i<4;i++)g.box(aged(tar,.844),[x-.294,y+.047,z+.167+i*.022],[i===1?.079:.107,.003,.004])
    scuffs(b,[x-.363,y+.02,z+.309],X,Z,.741,.011,41,oxide,17)
  }
}

function washers(b:Bench){
  const {g,m,n,fine,tube}=b
  // A turned stanchion bears the edge of the worktop. The other end
  // sits on an old parts chest, with the slide-out dies still exposed.
  const c:V=[-1.122,0,.094]
  g.band(aged(iron,.783),c,0,.098,.416,0,.021,n*2,upright)
  g.band(aged(m.panel,.689),c,.073,.79,.171,0,.027,n*2,upright)
  for(const v of [.124,.306,.641])g.band(aged(m.trim,.732),c,v,v+.051,.206,.153,.011,n,upright)
  g.box(mill,[-1.119,.784,.013],[.657,.107,.733],.013)
  g.box(ash,[.746,.094,-.067],[1.457,.188,.967],.016)
  bins(b,[.727,.176,-.101],1.321,.806,3,aged(m.panel,.691),2)
  sill(b,[.021,bench,.031],3.177,1.078,aged(m.inlay,.732))
  tube(aged(iron,.689),[[-1.481,.776,-.309],[-1.463,2.179,-.313],[-.734,2.161,-.313],[-.501,.793,-.319]],.047,.129)
  g.box(aged(blueing,.847),[-.977,1.609,-.37],[.767,1.281,.149],.024)
  g.box(aged(iron,.718),[-.429,1.472,-.318],[.119,.941,.139],.011)
  g.box(aged(m.panel,.679),[-.991,1.684,-.312],[.939,.789,.143],.047)
  signCase(b,[-.983,1.781,-.231],.731,.197,'DIE',mill,linen)
  g.beam(iron,[-.674,1.994,-.298],[1.236,1.543,-.293],.088,.091,.011)
  g.pipe(aged(m.trim,.721),[-.422,1.318,-.337],[.483,1.733,-.313],.029,n)
  g.pipe(aged(m.trim,.719),[-.41,1.047,-.332],[-.427,1.929,-.324],.023,n)
  for(let j=0;j<5;j++){
    const x=-.347+j*.329,r=.151-.011*j,h=1.921-j*.078
    g.pipe(aged(brass,.716),[x,h,-.324],[x,h-.006,-.104],.021,n)
    g.band(j%2===0?gasket:aged(cork,.81),[x,h+.008-r,-.174],-.044,.046,r,.761*r,.009,n*2,forward)
    if(fine)g.band(aged(iron,.706),[x,h+.008-r,-.174],.033,.059,r*.93,r*.81,.004,n*2,forward)
  }
  cutter(b,[-.996,bench,.153])
  bundles(b,[.017,bench,.173],.934,3)
  cashbox(b,[1.006,bench,.204],'5 2')
  if(fine){
    g.box(aged(mill,.782),[-.951,1.447,-.231],[.629,.129,.107],.011)
    label(b,[-.952,1.447,-.1775],.493,.097,'CUSTOM',linen,tar,true)
    harness(b,[-1.403,2.113,-.329],[-.419,1.402,-.317],.48,tar,2,.011)
  }
}

function pressure(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.043,2.898,1.071,.166,blueing)
  g.loft(aged(m.panel,.841),[[.129,.453,.566,.077],[.623,.477,.593,.067],[1.731,.397,.541,.091],[2.071,.329,.472,.119]],[-.891,0,-.067],upright)
  g.box(aged(m.inlay,.722),[-.897,1.123,.329],[1.033,1.461,.177],.087)
  for(const [j,h] of [.847,1.519].entries()){
    const c:V=[-.934,h,.419]
    g.band(black,c,-.053,.019,.282,0,.013,b.n*2,forward)
    flange(b,c,.273,forward,j?m.trim:m.panel)
    dial(b,[-.934,h,.434],.147)
    for(const s of sides)jack(b,[-.598,h+.076*s,.418],.047,s>0?rust:nickel)
  }
  tube(aged(m.trim,.708),[[-1.184,2.013,-.08],[-1.187,2.233,-.077],[-.596,2.227,-.068],[-.591,2.019,-.068]],.047,.089)
  g.box(aged(m.frame,.814),[.554,.483,-.078],[1.749,.697,.876],.043)
  sill(b,[.566,bench,.013],1.864,1.099,aged(m.trim,.807))
  signCase(b,[.598,.511,.367],1.091,.227,'SEAL',aged(m.inlay,.679),m.signal)
  bundles(b,[.281,bench,.361],.757,2)
  cashbox(b,[1.031,bench,.256],'27')
  g.box(aged(m.panel,.823),[.508,1.122,-.286],[1.484,.447,.352],.041)
  g.box(aged(iron,.821),[.559,1.161,-.117],[1.182,.237,.111],.019)
  flaps(b,[.319,1.168,-.059],.117,'0578')
  for(let i=0;i<4;i++)push(b,[.644+i*.127,1.161,-.062],.039,i===1?m.accent:ash)
  if(fine){
    const x=-.619
    strand(b,aged(m.inlay,.731),cubic([x,1.442,.434],[x+.473,1.37,.649],[x+.239,.909,.628],[x,.92,.438],19),.014,7)
    patch(b,[-1.419,1.142,-.161],[-1,0,0],.418,.656,haze)
    harness(b,[-.437,.673,-.431],[1.172,1.057,-.386],.34,tar,3,.019)
    runoff(b,[.282,.638,.36],Z,1.097,.239,oxide,78,13)
  }
}

function graphite(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(aged(oxide,.851),[0,.068,-.006],[3.069,.136,1.121],.023)
  for(const x of [-1.257,-.179,.974]){
    cheek(b,aged(m.panel,.671),x,.327,[[.129,-.398],[.124,.437],[.834,.206],[.841,-.243]])
    g.box(mill,[x,.184,.029],[.418,.149,.968],.009)
  }
  g.box(ash,[.012,.569,-.014],[2.709,.256,.26],.027)
  sill(b,[.019,bench,.042],2.941,.991,aged(m.trim,.78))
  cutter(b,[-.379,bench,.191])
  cashbox(b,[-1.102,bench,.261],'4 3')
  jobs(b,[-.822,bench,-.294],1.114,['45','47','52'],.679)
  const x=.788,z=.013
  const c:V=[x,0,z]
  g.band(aged(iron,.729),c,.899,1.212,.469,0,.041,n*2,upright)
  g.band(aged(linen,.672),c,1.178,1.287,.404,0,.027,n*2,upright)
  g.band(gasket,c,1.254,1.381,.358,.237,.021,n*2,upright)
  flange(b,[x,1.297,z],.261,upright,aged(m.panel,.731))
  g.pipe(mill,[x,1.237,z],[x,1.634,z],.098,n)
  g.box(aged(m.inlay,.77),[1.243,1.337,-.109],[.153,.909,.277],.017)
  g.box(aged(iron,.824),[1.013,1.671,-.036],[.721,.207,.339],.021)
  g.box(ash,[.828,1.657,.12],[.268,.161,.093],.019)
  encoder(b,[.827,1.667,.166],.062,.713)
  g.box(aged(m.frame,.718),[.813,1.056,.458],[.673,.239,.141],.023)
  flaps(b,[.703,1.074,.528],.119,'182')
  push(b,[1.028,1.061,.529],.054,m.accent)
  tube(aged(m.trim,.717),[[.856,1.681,-.152],[.862,1.987,-.199],[1.391,1.989,-.216],[1.393,.756,-.231]],.039,.073)
  signCase(b,[.802,.552,.137],.866,.221,'RING',aged(m.inlay,.717),linen)
  if(fine){
    mesh(b,[1.389,1.388,-.029],X,.649,.917,.139,aged(mill,.921))
    boltSet(b,[1.243,1.264,.0295],.093,.517,.021)
    label(b,[1.182,1.662,.1335],.244,.076,'CUT',linen,tar,true)
    cutout(b,[-.706,.526,.109],.616,.352,'R12',aged(m.inlay,.734))
    vent(b,[.604,.438,.119],.673,.119,aged(m.frame,.743),3)
  }
}

export function seals(b:Bench){
  if(b.theme==='alpine')washers(b)
  else if(b.theme==='ice')pressure(b)
  else graphite(b)
}
