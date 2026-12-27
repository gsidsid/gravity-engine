import { type V, Y, add, mul } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, gasket, line } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, clip, cubic, ferrule, iron,
  pinhead, scuff, side, slip, spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, patch, rust, salt } from '../aging.ts'
import { manometer } from '../overhead/pressure.ts'
import { motor } from './fittings.ts'

const centre:V=[0,0,-.107]

/** The intake is open under the diffuser. The guard remains replaceable
 * without removing the delivery horn and its cam-lock coupling. */
function strainer(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?24:12
  const bottom=dust?.384:frost?.278:.319
  g.band(iron,centre,frost?.023:0,.061,bottom,bottom-.083,.008,n,upright)
  g.band(m.frame,centre,.271,.34,.314,.151,.012,n,upright)
  g.turn(bluing,centre,[[.126,.152],[.122,.199],[.152,.197],[.246,.152],[.322,.151],
    [.327,.125],[.239,.121],[.149,.154],[.126,.152]],n,upright)
  const count=frost?8:dust?16:12
  for(let j=0;j<count;j++){
    const phi=j*2*Math.PI/count
    const r:V=[Math.cos(phi),0,Math.sin(phi)]
    const point=(rad:number,y:number)=>add(add(centre,mul(r,rad)),[0,y,0])
    g.beam(dust&&j===3?rust:m.trim,point(bottom-.047,.038),point(.281,.317),.034,frost?.062:.039,cut*.28)
    if(fine&&j%2===0)bolt(a,point(bottom-.024,.061),table,.014)
  }
  if(dust) {
    for(let i=0;i<3;i++){
      const h=.081+.073*i,r=.355-.016*i
      g.band(i===1?rust:m.tread,centre,h,h+.026,r,r-.041,.004,n,upright)
    }
  }else if(frost) {
    for(const s of signs){
      const x=.312*s
      g.box(m.inlay,[x,.049,-.051],[.158,.098,.804],cut)
      g.beam(m.trim,[x,.046,.311],[x,.169,.432],.064,.143,cut*.61)
      g.box(m.frame,[x,.197,-.076],[.117,.249,.557],cut)
      if(fine) {
        const panel:V=[s*.377,.184,-.074]
        stamp(a,m.panel,panel,side(s),clip(.479,.131,.024),.036,.008)
        for(const j of signs)bolt(a,add(panel,[0,0,j*.19]),side(s),.022)
      }
    }
  }else{
    for(const y of [.112,.205])g.band(scuff,centre,y,y+.018,.293,.261,.003,n,upright)
  }
}

function outlet(a:Stock){
  const {g,m,fine,frost}=a,n=fine?24:12
  const p:V=[.143,.463,.428]
  g.turn(m.inlay,centre,[[.313,.139],[.328,.274],[.383,.324],[.539,.315],[.62,.267],[.662,.169],[.666,0]],n,upright)
  g.band(zinc,centre,.393,.434,.342,.302,.006,n,upright)
  g.pipe(m.inlay,[.076,.471,-.073],[.143,.463,.257],.134,n,.112)
  g.band(iron,p,-.191,.073,.127,.089,.009,n,front)
  g.band(m.trim,p,-.071,-.025,.161,.118,.007,n,front)
  g.band(bitumen,p,-.018,.011,.131,.11,.004,n,front)
  g.band(slip,p,.034,.055,.139,.117,.004,n,front)
  for(const s of signs){
    const b=side(s),pivot=add(p,[.136*s,0,-.009])
    g.box(m.frame,pivot,[.049,.106,.131],a.cut*.38)
    g.beam(frost?m.accent:bronzePatina,pivot,add(p,[.177*s,.111,-.218]),.047,.032,a.cut*.3)
    if(fine)bolt(a,add(pivot,[s*.025,0,0]),b,.029)
  }
  if(!fine)return
  for(let j=0;j<6;j++){
    const t=Math.PI*(j+.5)/3
    bolt(a,spot(p,front,.143*Math.cos(t),.143*Math.sin(t),-.025),front,.012)
  }
  for(let j=0;j<10;j++){
    const t=j*.628319
    const radial:V=[Math.cos(t),0,Math.sin(t)]
    if(radial[2]>.68&&radial[0]>0)continue
    const q=add([0,.419,-.107],mul(radial,.324))
    g.box(iron,q,[.066,.103,.054],.008,[radial,Y,[-radial[2],0,radial[0]]])
    bolt(a,add(q,[0,.052,0]),table,.018)
  }
}

/** A captive power lead winds over two horns. Both ends are terminated,
 * with the keyed plug clipped back into its storage saddle for lowering. */
function whip(a:Stock) {
  const {g,m,fine,frost,dust}=a
  const x=frost?-.317:-.224,y=dust?.689:frost?.941:.781,z=frost?.194:dust?.205:.189
  const h=frost?.204:.159,w=frost?.112:.091
  for(const s of signs){
    const q:V=[x,y+s*(h-.029),z]
    g.box(iron,add(q,[.097,0,-.058]),[.308,.052,.086],a.cut*.39)
    g.pipe(m.trim,add(q,[.013,0,-.068]),add(q,[-.081,0,.003]),.024,8)
    g.box(m.frame,add(q,[-.077,0,0]),[.036,.137,.06],a.cut*.46)
    if(fine)pinhead(a,add(q,[-.095,0,0]),side(-1),.017)
  }
  const turns=fine?4:3,steps=turns*(fine?21:10)
  const winding=Array.from({length:steps+1},(_,i):V=>{
    const u=i/steps,t=u*turns*Math.PI*2
    return [x+.087-.126*u,y+h*Math.cos(t),z+w*Math.sin(t)]
  })
  const start:V=frost?[-.213,1.211,-.026]:dust?[-.172,.739,-.013]:[-.15,1.065,.014]
  const end:V=[x-.012,y-.103,z+.132]
  braid(a,[...cubic(start,add(start,[0,.117,.151]),[x+.082,y+h,z-.128],winding[0],7).slice(0,-1),
    ...winding,...cubic(winding[steps],[x-.044,y+h,z+.228],[x-.027,y-.023,z+.142],end,8).slice(1)],.015,gasket,fine?7:5)
  g.band(iron,end,-.063,.055,.038,0,.006,8,upright)
  g.box(m.trim,add(end,[.024,-.055,-.074]),[.071,.046,.191],a.cut*.28)
  if(fine){
    ferrule(a,add(end,[0,.041,0]),Y,.022)
    ferrule(a,start,Y,.021)
  }
}

/** Three lift systems share a delivery coupling. Alpine lowers vertically
 * on its eye, Ice rides heated runners and Badlands uses a grit basket. */
export function sump(a:Stock) {
  const {g,m,frost,dust,fine,cut}=a,n=fine?24:12,c=centre
  strainer(a)
  outlet(a)
  if(frost){
    g.loft(m.panel,[[.558,.184,.216,.057],[.754,.271,.281,.076],[1.116,.269,.283,.067],[1.243,.215,.206,.043]],c,upright)
    g.box(iron,[0,1.217,-.113],[.442,.115,.452],cut)
    const p:V=[0,.923,.184]
    bezel(a,p,front,.402,.387,.091,.048,.031,iron,m.inlay)
    if(fine){
      tag(a,add(p,[.014,-.074,-.01026]),front,.231,'pressure')
      g.box(m.trim,[0,.998,.182],[.281,.053,.039],.009)
      for(const s of signs) {
        const q:V=[.311*s,.929,-.106]
        stamp(a,m.frame,q,side(s),clip(.349,.393,.044),.069,.009)
        vents(a,add(q,[.016*s,0,0]),side(s),.268,.266,6,zinc)
      }
    }
    // The heat trace has two feeds for the runners and a rear junction.
    const block:V=[0,.932,-.404]
    stamp(a,m.inlay,block,aft,clip(.359,.402,.061),.086,.014)
    for(const s of signs){
      const x=.312*s
      line(a,bronzePatina,[[x,.21,-.327],[x,.422,-.362],[.139*s,.652,-.401],[.139*s,.913,-.402]],.022,.067)
      if(fine){
        ferrule(a,[x,.245,-.333],Y,.023)
        bolt(a,[s*.127,1.073,-.404],aft,.02)
        bleed(a,[s*.127,1.073,-.404],aft,.052,.131,m.inlay,salt)
      }
    }
    if(fine)tag(a,[.002,.914,-.408],aft,.201,'isolation')
    line(a,m.inlay,[[.138,1.219,-.113],[.138,1.466,-.113],[-.138,1.466,-.113],[-.138,1.222,-.113]],.034,.071)
  }else if(dust){
    g.band(bluing,c,.559,.917,.191,0,.018,n,upright)
    motor(a,[0,.855,-.107],side(-1),.173,.42,m.inlay)
    g.band(iron,c,.818,.993,.212,.089,.02,n,upright)
    g.pipe(zinc,[.111,.85,-.114],[.316,.851,-.114],.105,n)
    g.band(iron,[.281,.853,-.114],-.047,.112,.172,0,.009,n,across)
    g.band(m.trim,c,.959,1.012,.126,0,.009,n,upright)
    for(const s of signs){
      line(a,m.trim,[[.28*s,.311,-.198],[.341*s,.592,-.32],[.278*s,.988,-.348],[.211*s,1.178,-.127],[0,1.178,-.127]],.037,.097)
      g.pipe(m.frame,[.294*s,.849,-.357],[.294*s,.849,-.199],.045,9)
    }
    g.pipe(bitumen,[-.184,1.176,-.127],[.19,1.176,-.121],.048,n)
    if(fine){
      bearing(a,[.391,.853,-.114],side(1),.093,iron)
      patch(a,[.099,.774,.031],front,.156,.139)
    }
  }else{
    motor(a,add(c,[0,.594,0]),upright,.212,.522,m.panel)
    g.band(m.frame,c,1.023,1.166,.192,0,.014,n,upright)
    g.band(zinc,add(c,[0,1.207,0]),-.037,.037,.136,.083,.009,n,front)
    manometer(a,[0,.992,.167],front,.092)
    // A guide and captive magnetic float trip the motor at low water.
    const float:V=[.313,0,-.168]
    for(const y of [.511,1.064]) {
      g.box(m.frame,[.243,y,-.168],[.268,.051,.132],cut*.49)
      if(fine)bolt(a,[.377,y,-.168],side(1),.019)
    }
    g.pipe(slip,add(float,[0,.486,0]),add(float,[0,1.123,0]),.019,9)
    g.turn(m.accent,float,[[.61,.019],[.639,.065],[.677,.087],[.77,.087],[.803,.061],[.817,.019]],n,upright)
    g.band(iron,float,.689,.732,.093,.076,.004,n,upright)
    line(a,zinc,[[.331,.512,-.155],[.422,.537,-.165],[.416,1.056,-.169],[.318,1.067,-.168]],.018,.052)
    if(fine){
      line(a,bronzePatina,[[0,.991,.128],[.119,.993,.14],[.181,.696,.129],[.159,.541,.106]],.014,.042)
      ferrule(a,add(float,[0,1.105,0]),Y,.021)
      g.pipe(zinc,[0,1.042,-.248],[0,1.041,-.341],.063,8)
      tag(a,[0,1.042,-.344],aft,.102,'warning')
    }
  }
  whip(a)
}
