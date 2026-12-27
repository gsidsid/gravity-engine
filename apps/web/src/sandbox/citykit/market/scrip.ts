// Fare and ration bond exchange. Physical counters accept work scrip,
// packed in brass sleeves, pneumatic envelopes or racks of fresh tokens.
import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, coal, sides, forward, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, brass, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { black, cutout, harness, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { signCase, sill } from './trade.ts'
import { bars, escrow, tinplate, tokens, vault } from './bonds.ts'
import { reader, slip } from './cabinet.ts'
import { encoder } from './radio.ts'
import { cubic, strand } from './tailor.ts'

const level=.989

function counter(b:Bench,[x,y,z]:V){
  const {g,m,n,fine}=b
  g.box(aged(m.frame,.754),[x,y+.067,z],[.669,.137,.451],.027)
  g.box(aged(m.panel,.713),[x,y+.139,z-.063],[.513,.161,.281],.019)
  const c:V=[x,y+.263,z-.057]
  g.band(aged(brass,.711),c,-.211,.211,.139,0,.019,n*2)
  for(let i=-4;i<=4;i++)g.band(aged(iron,.68),c,i*.043-.008,i*.043+.008,.144,.131,.004,n)
  for(const s of sides){
    const u=x+s*.251
    g.box(aged(iron,.781),[u,y+.201,z-.079],[.084,.256,.211],.019)
    g.pipe(tinplate,[u-.061,y+.266,z-.059],[u+.067,y+.266,z-.059],.049,n)
    bolt(b,[u+(s>0?.067:-.061),y+.266,z-.059],.027,[s,0,0])
  }
  g.beam(iron,[x+.312,y+.268,z-.062],[x+.316,y+.389,z+.049],.027,.037,.004)
  g.pipe(aged(m.inlay,.729),[x+.296,y+.388,z+.043],[x+.434,y+.387,z+.046],.026,10)
  slip(b,[x-.109,y+.072,z+.223],.276)
  push(b,[x+.193,y+.073,z+.226],.032,m.accent)
  if(fine)for(let i=0;i<4;i++){
    const a=.127+i*.434
    const u=x-.131+i*.083,v=y+.263+.138*Math.cos(a),d=z-.057+.138*Math.sin(a)
    g.box(aged(linen,.741),[u,v,d],[.061,.026,.027],.006)
  }
}

function teller(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.011,2.611,.936,.132,aged(iron,.781))
  vault(b,[-.564,.122,-.108],1.281,.751,.709,aged(m.frame,.711))
  g.box(aged(m.inlay,.728),[.661,.461,-.053],[1.146,.741,.741],.043)
  g.box(ash,[.676,.521,.332],[.91,.362,.147],.023)
  flaps(b,[.558,.521,.407],.169,'0173')
  push(b,[.993,.519,.404],.069,m.glow)
  sill(b,[0,level,.023],2.694,1.102,aged(m.inlay,.879))
  escrow(b,[.56,level,.232])
  counter(b,[-.213,level,.203])
  // Aperture in the security screen with a real intercom and a drop
  // flap below it. The drum returns a punched claim through the slot.
  for(const x of [-1.123,.061,1.109]){
    g.box(aged(m.frame,.666),[x,1.732,-.379],[.113,1.659,.164],.017)
    bolt(b,[x,1.224,-.297],.031)
  }
  bars(b,[.577,1.891,-.323],.917,1.164)
  g.box(blueing,[-.531,1.924,-.424],[1.131,1.018,.094],.019)
  g.band(aged(brass,.703),[-.524,1.936,-.369],-.037,.127,.388,0,.031,n*2,forward)
  g.band(aged(iron,.681),[-.524,1.937,-.317],-.031,.109,.319,.231,.011,n*2,forward)
  g.pipe(black,[-.524,1.934,-.29],[-.524,1.934,-.231],.266,n*2)
  mesh(b,[-.525,1.934,-.218],Z,.451,.433,.058,aged(nickel,.717))
  signCase(b,[.022,2.522,-.279],2.373,.214,'EXCHANGE',mill,linen)
  if(fine){
    g.box(aged(m.trim,.687),[-.998,1.128,.039],[.31,.287,.261],.027)
    reader(b,[-.995,1.146,.171],.227,'PAY','05')
    harness(b,[-1.137,2.386,-.361],[1.109,2.432,-.389],.239,tar,2,.014)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      bolt(b,[-.524+.346*Math.cos(a),1.936+.346*Math.sin(a),-.242],.023)
    }
  }
}

function packet(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(blueing,[0,.081,-.046],[2.621,.162,1.079],.031)
  g.box(aged(m.panel,.873),[-.417,.517,-.088],[1.777,.811,.884],.067)
  sill(b,[-.378,level,.02],1.926,1.044,aged(m.trim,.806))
  signCase(b,[-.434,.527,.381],1.077,.231,'NOTE',aged(m.inlay,.742),m.signal)
  escrow(b,[-.891,level,.243])
  const x=.897
  g.loft(aged(m.inlay,.712),[[.127,.429,.373,.149],[1.03,.523,.423,.137],[1.339,.367,.317,.119]],[x,0,-.017],upright)
  g.box(mill,[x,.816,.417],[.569,.723,.137],.031)
  reader(b,[x,.883,.486],.447,'PACK','78')
  g.band(aged(m.trim,.827),[x,1.186,-.028],-.017,.164,.351,0,.011,n*2,upright)
  g.band(aged(m.glass,.728),[x,1.312,-.028],-.011,.789,.277,0,.017,n*2,upright)
  for(let i=0;i<7;i++){
    const a=i*tau/7,u=x+.27*Math.cos(a),z=-.028+.27*Math.sin(a)
    g.pipe(pewter,[u,1.323,z],[u,2.11,z],.019,9)
  }
  g.band(aged(iron,.718),[x,2.063,-.028],-.039,.139,.332,0,.021,n*2,upright)
  g.band(aged(m.panel,.863),[x,2.101,-.028],-.011,.259,.309,0,.027,n*2,upright)
  tube(aged(m.trim,.754),[[x,2.22,-.287],[x,2.268,-.477],[-.211,2.263,-.477],[-.202,1.339,-.454]],.071,.094)
  g.box(aged(m.frame,.769),[-.142,1.301,-.179],[.59,.673,.631],.029)
  g.box(aged(m.panel,.762),[-.132,1.397,.128],[.451,.246,.117],.017)
  flaps(b,[-.132,1.412,.188],.111,'039')
  slip(b,[-.142,1.164,.131],.389)
  if(fine){
    g.box(aged(m.frame,.872),[x,1.658,.237],[.294,.173,.066],.013)
    label(b,[x,1.668,.27],.231,.097,'080',linen,tar,true)
    for(const v of [1.447,1.881])g.band(aged(nickel,.813),[x,v,-.028],-.034,.023,.299,.268,.006,n*2,upright)
    harness(b,[-.342,1.517,-.46],[.743,.961,-.359],.349,tar,2,.019)
    vent(b,[-.731,.223,.354],.743,.127,m.inlay,3)
  }
}

function mint(b:Bench){
  const {g,m,fine,n}=b
  for(const x of [-1.114,-.234,.916]){
    shoe(b,x,-.019,.381,.987,.141,aged(mill,.796))
    cheek(b,aged(m.panel,.682),x,.231,[[.122,-.436],[.142,.419],[.953,.27],[.917,-.168]])
  }
  g.box(aged(iron,.784),[-.039,.539,-.119],[2.267,.299,.243],.013)
  sill(b,[.011,level,.014],2.611,1.018,aged(m.trim,.736))
  const x=-.687
  g.box(aged(m.frame,.742),[x,1.103,-.039],[.896,.247,.706],.031)
  g.box(ash,[x,1.492,-.301],[.441,.949,.223],.027)
  g.box(aged(oxide,.929),[x,1.796,-.113],[.573,.307,.697],.041)
  g.band(aged(iron,.748),[x,0,.081],1.419,1.951,.167,0,.021,n*2,upright)
  g.band(nickel,[x,0,.081],1.287,1.581,.091,0,.011,n,upright)
  g.band(aged(brass,.746),[x,0,.081],1.221,1.342,.129,0,.011,n,upright)
  g.pipe(iron,[x-.423,1.819,-.081],[x+.426,1.819,-.081],.054,n)
  g.beam(aged(m.trim,.813),[x+.384,1.817,-.083],[x+.387,2.193,.189],.036,.071,.007)
  g.pipe(aged(m.inlay,.689),[x+.344,2.191,.186],[x+.541,2.192,.187],.043,n)
  g.box(mill,[.524,1.084,.074],[1.104,.211,.719],.027)
  for(let i=0;i<5;i++){
    const u=.138+i*.19,h=.261+i*.067
    g.pipe(aged(m.trim,.634),[u,1.172,-.128],[u,1.17+h,-.128],.064,n)
    g.pipe(aged(iron,.694),[u,1.147+h,-.128],[u,1.193+h,-.128],.073,10)
    tokens(b,[u,1.187,.162],h*.571,i%3)
    if(fine)label(b,[u,1.083,.4335],.134,.067,''+(i+1)*10,linen,tar,true)
  }
  web(b,aged(brass,.628),-.799,.104,.011,[[1.221,.144],[1.213,.231],[1.159,.359],[1.063,.413],[1.031,.463]])
  g.box(mill,[-.644,.593,.163],[.961,.443,.254],.019)
  signCase(b,[-.637,.617,.324],.751,.21,'CAST',aged(m.inlay,.721),linen)
  if(fine){
    cutout(b,[.308,.553,.041],.603,.493,'W12',aged(m.panel,.737))
    g.box(ash,[.314,.564,.039],[.711,.412,.173],.011)
    plate(b,[-.687,1.812,.24],.417,.159,.034,mill,.021)
    encoder(b,[-.833,1.811,.257],.047,.82)
    label(b,[-.611,1.812,.257],.161,.064,'S2',linen,tar,true)
    strand(b,coal,cubic([-.694,1.617,-.309],[-.276,.811,-.516],[-.341,.611,-.218],[.323,.414,-.07],17),.021)
    scuffs(b,[-.463,level,.381],X,Y,.367,.051,16,oxide,11)
    runoff(b,[-.789,1.161,.314],Z,.397,.123,oxide,13,12)
  }
}

export function scrip(b:Bench){
  if(b.theme==='alpine')teller(b)
  else if(b.theme==='ice')packet(b)
  else mint(b)
}
