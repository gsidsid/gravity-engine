import { X, Z, type V } from '../../vessel/geometry'
import { type Bench, sides, steel, coal, tin, web, forward } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, buff, capHook, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { cone, denim, sail, textile, threads } from './thread.ts'
import { bins, sill } from './trade.ts'
import { wheel } from './editions.ts'
import { strand, cubic } from './tailor.ts'
import { cashbox } from './cashbox.ts'

// Weld seam tape onto cut insulated cloth. The tape liner winds onto the
// upper spindle and only the bonded strip emerges with the finished cloth.
export function tapeWelder(b:Bench){
  const {g,m,n,tube,fine}=b
  const x=-.679
  g.box(blueing,[x,.161,.869],[2.196,.123,.927],.026)
  g.box(m.inlay,[x,.536,.864],[2.081,.672,.84],.051)
  g.box(m.frame,[x,.549,1.269],[1.936,.531,.124],.021)
  for(const s of sides){
    const u=x+s*.713
    g.box(aged(m.panel,.864),[u,.556,1.339],[.442,.486,.093],.027)
    vent(b,[u,.496,1.384],.344,.231,iron,5)
    capHook(b,[u,.701,1.384],.172,.054)
    g.box(m.frame,[x+s*.496,1.523,.552],[.106,1.281,.193],.019)
    tube(steel,[[x+s*.496,1.359,.552],[x+s*.496,1.359,1.234],[x+s*.496,.939,1.234]],.047,.071)
    g.box(m.trim,[x+s*.496,1.078,1.237],[.134,.189,.123],.023)
    bolt(b,[x+s*.496,1.073,1.2985],.038)
  }
  sill(b,[x,.963,.883],2.426,1.113,m.trim)
  // A split nip and an independently replaceable heat shoe straddle
  // the edge of the coated fabric. A narrow reflective welt marks the seal.
  const seam=x+.166
  const cloth:[number,number][]=[[1.874,.671],[1.519,.751],[1.179,.818],[1.014,.898],[.979,1.036],[.974,1.417],[.962,1.469],[.918,1.494],[.611,1.527],[.452,1.497]]
  web(b,denim,x,.762,.018,cloth)
  web(b,aged(linen,1.146),seam,.081,.008,[[1.241,1.077],[1.071,1.076],[.985,1.127],[.985,1.423],[.971,1.477],[.921,1.505],[.612,1.538],[.456,1.508]])
  g.pipe(steel,[x-.561,1.889,.563],[x+.561,1.889,.563],.039,n)
  textile(b,[x,1.889,.563],.843,.153,denim)
  g.pipe(iron,[x-.504,1.064,1.231],[x+.506,1.064,1.231],.043,n)
  for(const s of sides)g.pipe(coal,[x+s*.065,1.064,1.231],[x+s*.375,1.064,1.231],.079,n)
  const tape:V=[seam,1.681,1.044]
  g.box(m.frame,[seam,1.586,.845],[.127,.861,.112],.016)
  g.box(m.inlay,[seam,1.789,.712],[.151,.219,.548],.029)
  g.pipe(nickel,[seam,1.681,.874],[seam,1.681,1.213],.056,n)
  g.band(buff,tape,-.067,.058,.23,.041,.008,n*2,forward)
  for(const s of sides)g.band(m.trim,tape,.071*s-.019,.071*s+.019,.248,.211,.004,n*2,forward)
  g.band(iron,tape,.084,.112,.084,0,.012,n,forward)
  bolt(b,[seam,1.681,1.156],.031)
  g.box(m.panel,[seam,1.324,1.011],[.237,.332,.251],.027)
  g.box(m.glass,[seam,1.308,1.13],[.198,.126,.041],.012)
  letters(b,'154',[seam,1.311,1.152],.054,m.glow)
  g.box(blueing,[seam,1.114,1.049],[.117,.111,.094],.009)
  g.box(brass,[seam,1.031,1.043],[.084,.103,.077],.008)
  // The left-hand magazine carries two replacement tape cartridges.
  g.box(m.frame,[-1.575,1.241,.746],[.532,.569,.601],.022)
  g.box(m.inlay,[-1.574,1.467,1.046],[.461,.091,.032],.009)
  letters(b,'SEAL',[-1.574,1.466,1.064],.065,m.signal)
  for(let j=0;j<2;j++){
    const u=-1.694+.241*j
    g.band(m.trim,[u,1.246,1.061],-.061,.034,.104,0,.007,n,forward)
    g.band(j?sail:denim,[u,1.246,1.061],.027,.184,.096,.036,.003,n,forward)
    g.pipe(iron,[u,1.246,1.083],[u,1.246,1.268],.039,n)
  }
  cashbox(b,[.182,.963,.933],'44')
  tube(m.trim,[[-1.611,1.431,.647],[-1.611,2.263,.647],[-.554,2.263,.647],[-.554,1.852,.647]],.041,.093)
  if(fine){
    for(const v of [-.121,.121])strand(b,aged(denim,1.513),cloth.slice(5).map(([h,z])=>[x+v,h,z+.009]),.003,7)
    boltSet(b,[-1.575,1.245,1.0465],.451,.463,.019)
    runoff(b,[-.047,.756,1.331],Z,.321,.267,aged(haze,.638),87,13)
    scuffs(b,[-1.808,.909,1.4515],X,Z,.661,.014,27,iron,12)
  }
}

// A treadle turns the quill winder. Each cone runs through its own
// eyelet overhead before crossing the tension bar to a fresh bobbin.
export function winder(b:Bench){
  const {g,m,n,fine}=b
  const x=-.794
  for(const u of [-1.824,.318]){
    g.box(mill,[u,.168,.929],[.162,.134,.884],.017)
    g.beam(iron,[u,.189,.604],[u,.95,.725],.083,.084)
    g.beam(aged(m.trim,.783),[u,.176,1.338],[u,.989,1.152],.077,.091)
    g.beam(blueing,[u,.321,.614],[u,.847,1.199],.057,.077)
  }
  g.box(ash,[x,.751,.856],[2.212,.121,.442],.017)
  sill(b,[x,.987,.882],2.439,1.149,aged(m.trim,.676))
  bins(b,[.019,.161,.911],.594,.744,3,aged(m.inlay,.957))
  g.box(iron,[-1.156,.293,.646],[1.287,.083,.077],.014)
  g.box(mill,[-1.191,.596,.701],[.176,.613,.219],.021)
  g.pipe(iron,[-1.191,.573,.681],[-1.191,.573,1.327],.047,n)
  wheel(b,[-1.191,.573,1.267],.374)
  web(b,aged(iron,.786),-.546,.274,.047,[[.145,1.393],[.256,.937],[.281,.603]])
  g.pipe(tin,[-.552,.242,.971],[-.923,.37,1.363],.018,n)
  for(const u of [-1.727,-.324]){
    g.box(m.frame,[u,1.196,.914],[.124,.419,.369],.021)
    g.pipe(steel,[u,.991,.517],[u,1.977,.517],.027,n)
    g.pipe(m.trim,[u,1.571,.499],[u,1.571,.878],.021,n)
    g.box(ash,[u,1.296,1.087],[.158,.18,.149],.021)
    bolt(b,[u,1.296,1.1615],.023)
  }
  g.pipe(iron,[-1.772,1.953,.518],[-.277,1.953,.518],.019,n)
  g.pipe(nickel,[-1.739,1.578,.863],[-.284,1.578,.863],.023,n)
  // A short chain runs between the flywheel axle and the bevel box.
  // The latter turns the drive through a quarter turn onto the quill shaft.
  g.box(aged(m.frame,.771),[-1.732,1.293,1.124],[.21,.232,.287],.022)
  for(const [a,h,r] of [[-1.732,1.293,.092],[-1.191,.573,.131]]){
    g.pipe(iron,[a,h,1.201],[a,h,1.544],r*.296,n)
    g.pipe(aged(brass,.731),[a,h,1.508],[a,h,1.558],r,n)
  }
  for(const s of sides)g.beam(coal,[-1.732+s*.071,1.293+s*.054,1.535],[-1.191+s*.101,.573+s*.077,1.535],.024,.029)
  g.pipe(pewter,[-1.876,1.293,1.087],[-.213,1.293,1.087],.037,n)
  for(let j=0;j<4;j++){
    const u=-1.497+j*.314
    const stock=threads[[2,3,4,1][j]]
    cone(b,[u,.987,.595],.138,.381,stock)
    const c:V=[u,1.293,1.087]
    for(const s of sides)g.band(brass,c,s*.136-.012,s*.136+.012,.124,.03,.004,n)
    g.band(stock,c,-.131,.131,.109-.01*j,.032,.008,n)
    g.band(pewter,[u,1.578,.863],-.06,.06,.051,.021,.006,n)
    strand(b,stock,[[u,1.331,.595],[u,1.939,.506],[u,1.969,.511],
      [u,1.964,.533],[u,1.59,.91],[u,1.328,1.141]],.004,6)
    if(fine){
      for(let k=-4;k<=4;k++)g.band(aged(stock,k%2?1.18:.751),c,k*.024-.004,k*.024+.004,.112-.01*j,.081-.01*j,0,n)
      label(b,[u,1.023,.73],.091,.054,'W'+(j+1),linen,tar,true)
    }
  }
  g.box(mill,[-1.076,.949,1.411],[1.503,.167,.185],.014)
  g.box(aged(oxide,.796),[-1.079,.948,1.499],[1.376,.131,.052],.008)
  letters(b,'QUILL',[-1.087,.958,1.529],.095,buff)
  mesh(b,[-1.081,.616,1.596],Z,1.486,.869,.189,aged(iron,.771))
  for(const s of sides)g.beam(iron,[-1.081+s*.683,.947,1.424],[-1.081+s*.683,.947,1.615],.038,.05)
  cashbox(b,[.068,.987,.951],'25')
  strand(b,coal,cubic([-.302,1.294,.982],[-.166,1.031,.841],[-.322,1.393,.667],[-.322,1.571,.498],fine?18:7),.011,7)
}
