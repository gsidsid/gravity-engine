/** Portable reel stands. +Z is the direction of pull and the jaw is fixed
 * to the line socket in the placement sheet, even on the flat-turntable
 * version where no transverse lead screw is required. */
import { type V,add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, line, gasket } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,clip,cubic,hinge,iron,
  pinhead,scuff,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,rust,salt,seam } from '../aging.ts'
import { wetWood } from '../skins.ts'
import { isolator } from '../overhead/pressure.ts'
import { motor } from './fittings.ts'
import { stands } from './mix.ts'

const end:V=[.39,.658,.744]
export function payout(a:Stock){
  stands(a,.69,.584,.191)
  if(a.frost)jacket(a)
  else if(a.dust)tableReel(a)
  else trestle(a)
  guide(a)
}

function guide(a:Stock) {
  const {g,m,fine,dust,cut,facets:n}=a
  if(!dust){
    g.band(slip,[0,.755,.698],-.765,.769,.027,0,.004,n,across)
    g.band(iron,[0,.565,.692],-.764,.767,.037,0,.004,n,across)
    if(fine) {
      // Coarse Acme worm, with a hidden land under the travelling block.
      const helix=Array.from({length:185},(_,i):V=>{
        const angle=i*Math.PI/4
        return [-.633+i*.005333,.565+.036*Math.sin(angle),.692+.036*Math.cos(angle)]
      })
      braid(a,helix,.007,scuff,5)
      g.band(zinc,[0,.565,.692],.517,.649,.044,0,.007,n,across)
    }
    for(const s of signs){
      const x=.69*s
      g.box(iron,[x,.659,.696],[.097,.304,.114],cut*.46)
      if(fine) {
        const b=side(s)
        for(const y of [.565,.755])bearing(a,[.765*s,y,y<.6?.692:.698],b,.045,m.trim)
      }
    }
  }else {
    const p:V=[.39,.417,.652]
    g.box(iron,p,[.258,.37,.12],cut*.67)
    g.box(m.inlay,[.39,.246,.616],[.463,.138,.209],cut*.54)
    g.box(iron,[.39,.763,.686],[.293,.074,.149],cut*.61)
    if(fine) {
      for(const j of signs){
        bolt(a,[.39+.173*j,.315,.616],table,.024)
        seam(a,[.3905+.1215*j,.325,.707],[.3905+.1215*j,.474,.707],.007)
      }
    }
  }
  g.box(m.frame,[.39,.549,.718],[.236,.089,.127],cut*.54)
  for(const s of signs){
    const x=.39+.083*s
    g.box(m.inlay,[x,.658,.696],[.057,.254,.141],cut*.47)
    g.band(zinc,[x,.663,.766],-.074,.075,.051,0,.009,n,upright)
    if(!fine)continue
    g.band(bluing,[x,.663,.766],-.026,.026,.053,.022,.004,n,upright)
    for(const j of signs)g.band(iron,[x,.663,.766],.063*j-.012,.063*j+.013,.061,.029,.006,n,upright)
    pinhead(a,[x,.785,.726],table,.019)
  }
  if(fine){
    g.pipe(m.trim,[.282,.606,.726],[.511,.606,.726],.022,n)
    bearing(a,[.508,.606,.726],side(1),.031,m.frame)
  }
}

function winding(a:Stock,p:V,r:number){
  const steps=a.fine?260:104,turns=13
  const rope:V[]=Array.from({length:steps+1},(_,j):V=>{
    const t=j/steps,z=(t-1)*turns*2*Math.PI+.753
    return [-.391+t*.781,p[1]+r*Math.cos(z),p[2]+r*Math.sin(z)]
  })
  const c=rope[steps]
  rope.push(...cubic(c,add(c,[.003,-.159,.17]),[.39,.658,.586],end,10).slice(1))
  braid(a,rope,.029,a.m.tread,a.fine?8:5)
}

function trestle(a:Stock){
  const {g,m,fine,cut}=a,n=fine?32:12,p:V=[0,.882,-.09]
  g.band(iron,p,-.818,.818,.086,0,.011,n,across)
  g.band(carbon,p,-.419,.433,.394,0,.027,n,across)
  for(const s of signs) {
    const b=side(s),x=.688*s
    const seat:V=[x,.882,-.09]
    for(const j of signs) {
      g.beam(m.frame,[x,.211,.503*j],add(seat,[.043*j,0,0]),.116,.127,cut*.63)
      if(fine){
        g.box(m.trim,[x,.255,.494*j],[.189,.071,.147],.008)
        const p:V=[.758*s,.323,.459*j]
        stamp(a,iron,p,b,clip(.201,.174,[.019,.017,.051,.041]),.104,.009)
        bolt(a,p,b,.023)
      }
    }
    stamp(a,m.inlay,[.799*s,.842,-.091],b,clip(.414,.31,[.027,.027,.091,.091]),.222,.013)
    g.band(m.tread,p,.407,.523,.191,0,.022,n,b)
    g.band(m.frame,p,.435,.511,.628,.548,.019,n,b)
    g.band(wetWood,p,.426,.479,.572,.098,.006,n,b)
    if(fine){
      for(let k=0;k<11;k++){
        const t=k*2*Math.PI/11
        g.beam(k===4?bluing:iron,spot(p,b,.141*Math.cos(t),.141*Math.sin(t),.481),
          spot(p,b,.554*Math.cos(t),.554*Math.sin(t),.483),.034,.042,.006)
        bolt(a,spot(p,b,.583*Math.cos(t),.583*Math.sin(t),.511),b,.018)
      }
      g.band(iron,p,.491,.524,.21,.098,.009,n,b)
      g.box(bluing,[x,.989,-.093],[.202,.069,.267],.009)
      for(const j of signs)bolt(a,[x,1.0235,-.093+.09*j],table,.025)
      bearing(a,add(seat,[.13*s,0,0]),b,.117,zinc)
      bolt(a,add(seat,[.111*s,-.116,.14]),b,.021)
      bolt(a,add(seat,[.111*s,-.116,-.14]),b,.021)
      bleed(a,add(seat,[.111*s,-.044,.098]),b,.041,.126,m.inlay,carbon)
    }
    g.beam(iron,[x,.26,.502],[x,.753,.721],.081,.088,cut*.47)
  }
  winding(a,p,.408)
  // Foot-released ratchet on the winding end, kept clear of the crank.
  const c:V=[.841,.882,-.09]
  g.band(iron,c,-.046,.039,.121,0,.019,n,across)
  g.beam(m.panel,c,[.855,.618,.114],.064,.083,cut)
  g.band(gasket,[.851,.613,.117],-.041,.196,.047,0,.009,10,across)
  if(fine){
    bearing(a,[1.04,.613,.117],side(1),.042,iron)
    g.band(zinc,p,.52,.565,.22,.071,.007,n,across)
    for(let k=0;k<18;k++){
      const t=k*Math.PI/9
      g.pipe(iron,spot(p,across,.2*Math.cos(t),.2*Math.sin(t),.545),
        spot(p,across,.25*Math.cos(t+.055),.25*Math.sin(t+.055),.545),.021,7)
    }
    g.beam(bluing,[.554,.912,-.306],[.627,.702,-.382],.063,.082,.008)
    g.pipe(iron,[.619,.767,-.354],[.685,.314,-.453],.022,n)
    g.box(m.tread,[.73,.314,-.455],[.199,.048,.124],.009)
  }
}

function jacket(a:Stock){
  const {g,m,fine,cut}=a,n=fine?28:12,p:V=[0,.841,-.129]
  // Tunnel-shell heater with a front roller throat. The insulated return
  // forms the back wall. Both drum bearings lift out through side hatches.
  g.box(m.frame,[0,.277,-.061],[1.641,.163,1.217],cut)
  g.box(m.inlay,[0,.789,-.654],[1.479,1.04,.16],cut)
  g.loft(m.panel,[[1.243,.432,.77,.077,-.177],[1.33,.583,.866,.122,-.126],
    [1.471,.532,.823,.11,-.122],[1.538,.399,.68,.121,-.155]],[0,0,0],upright)
  g.band(iron,p,-.859,.875,.078,0,.008,n,across)
  g.band(bluing,p,-.445,.445,.271,0,.016,n,across)
  for(const s of signs){
    const b=side(s),q:V=[.817*s,.86,-.081]
    g.band(zinc,p,.429,.498,.412,.029,.01,n,b)
    g.band(m.tread,p,.475,.521,.438,.383,.009,n,b)
    stamp(a,m.inlay,q,b,clip(1.149,1.154,[.077,.119,.219,.139]),.251,.024)
    stamp(a,m.panel,spot(q,b,0,.031,.043),b,clip(.947,.983,[.137,.127,.186,.073]),.107,.022)
    g.band(iron,p,.84,.899,.293,0,.016,n,b)
    g.band(zinc,p,.881,.923,.211,.126,.009,n,b)
    g.box(m.frame,[.697*s,.647,.512],[.124,.359,.14],cut)
    g.beam(iron,[.697*s,.545,.457],[.69*s,.692,.727],.123,.097,cut*.38)
    if(fine) {
      for(let j=0;j<8;j++){
        const t=Math.PI*j*.25
        bolt(a,spot(p,b,.251*Math.cos(t),.251*Math.sin(t),.899),b,.021)
      }
      for(const j of signs) {
        hinge(a,spot(q,b,.43*j,.132,.039),b,.227)
        pinhead(a,spot(q,b,.356*j,-.359,.043),b,.024)
      }
      const h=spot(q,b,0,-.373,.049)
      vents(a,h,b,.458,.101,3,m.frame)
      bleed(a,spot(q,b,-.356,-.359,.043),b,.056,.103,m.panel,salt)
      g.box(zinc,[.667*s,1.426,-.074],[.083,.189,.947],.018)
      const at:V=[.623*s,1.56,-.115]
      line(a,iron,[add(at,[0,-.127,-.21]),add(at,[0,.015,-.174]),
        add(at,[0,.015,.174]),add(at,[0,-.127,.21])],.034,.077)
    }
  }
  winding(a,p,.286)
  g.band(m.inlay,p,.823,.955,.146,0,.016,n,side(-1))
  isolator(a,[.877,.841,-.129],side(1),.159,iron)
  g.box(m.frame,[0,1.164,.269],[1.378,.291,.264],cut)
  g.box(gasket,[0,.436,.364],[1.32,.191,.253],cut*.7)
  if(fine){
    g.pipe(zinc,[-.611,.506,.499],[.611,.506,.499],.039,n)
    for(let k=-1;k<=1;k++) {
      const q:V=[.415*k,1.166,.422]
      stamp(a,m.trim,q,front,clip(.391,.207,[.041,.018,.034,.026]),.044,.014)
      if(k!==1)vents(a,add(q,[0,.011,.006]),front,.294,.118,4,bluing)
      else {
        bezel(a,add(q,[-.034,.021,.011]),front,.196,.082,.019,.022,.01,m.frame,m.glass)
        pinhead(a,add(q,[.118,.022,0]),front,.021,m.signal)
      }
    }
    const top:V=[.036,1.554,-.173]
    stamp(a,m.frame,top,table,clip(.818,.507,[.049,.041,.081,.018]),.061,.009)
    stamp(a,m.trim,add(top,[0,.008,0]),table,clip(.698,.399,.034),.027,.006)
    for(const s of signs) {
      const p=add(top,[.244*s,.012,0])
      vents(a,p,table,.112,.281,6,iron)
      for(const j of signs)bolt(a,spot(top,table,.369*s,.191*j),table,.017)
    }
    tag(a,add(top,[0,.012,.038]),table,.174,'isolation')
    const rear:V=[-.164,.915,-.743]
    stamp(a,m.inlay,rear,aft,clip(.887,.637,[.064,.118,.066,.033]),.083,.016)
    vents(a,spot(rear,aft,.038,.041,.012),aft,.603,.337,7,iron)
    for(const s of signs)bolt(a,spot(rear,aft,.339*s,-.231),aft,.027)
    line(a,gasket,[[.367,1.207,-.659],[.543,1.104,-.776],[.562,.521,-.749],[.557,.486,-.671]],.028,.097)
    g.band(iron,[.557,.411,-.684],-.093,.084,.066,0,.009,n,upright)
  }
}

function tableReel(a:Stock){
  const {g,m,fine,cut}=a,n=fine?32:14,p:V=[-.051,0,-.092]
  // Low turntable, with a rotary brake shoe on the rim and spring pin in
  // the top hub. The cable leaves in +Z without crossing a drum flange.
  g.box(m.frame,[-.047,.237,-.056],[1.424,.139,1.079],cut)
  g.band(iron,p,.287,.431,.388,0,.024,n,upright)
  g.band(m.inlay,p,.363,.448,.558,.131,.019,n,upright)
  g.band(iron,p,.461,.551,.608,0,.017,n,upright)
  g.band(m.tread,p,.394,.5,.637,.569,.011,n,upright)
  g.band(carbon,p,.524,1.174,.429,0,.021,n,upright)
  g.band(m.inlay,p,1.127,1.193,.613,.545,.011,n,upright)
  g.band(m.trim,p,1.153,1.248,.198,0,.021,n,upright)
  for(let j=0;j<7;j++){
    const t=(j+.21)*Math.PI*2/7
    const at=(r:number,h:number)=>spot(p,upright,r*Math.sin(t),r*Math.cos(t),h)
    g.beam(j===5?rust:m.trim,at(.137,1.202),at(.586,1.166),.06,.091,cut*.39)
    if(fine)bolt(a,at(.502,1.201),table,.024)
  }
  const steps=fine?180:66
  const rope=Array.from({length:steps+1},(_,j):V=>{
    const t=j/steps,theta=(t-1)*Math.PI*14
    return [p[0]+.441*Math.cos(theta),1.078-.42*t,p[2]+.441*Math.sin(theta)]
  })
  braid(a,[...rope,[.39,.658,.418],end],.029,bitumen,fine?9:5)
  g.band(zinc,p,1.21,1.392,.086,0,.009,n,upright)
  g.band(iron,p,1.286,1.349,.121,0,.006,6,upright)
  g.pipe(slip,[-.277,1.361,-.092],[.171,1.361,-.092],.027,n)
  for(const s of signs)g.band(m.tread,p,1.36+.026*s,1.384+.026*s,.077,.034,.003,n,upright)
  // Vertical reduction motor with open cooling fins behind a three-sided
  // impact rail. Brake arm reaches in only at the bottom steel track.
  g.box(iron,[.727,.349,-.117],[.374,.317,.416],cut)
  g.box(m.inlay,[.664,.381,-.111],[.31,.183,.582],cut)
  motor(a,[.785,.484,-.136],table,.178,.704,m.trim)
  line(a,bluing,[[.994,.228,-.393],[.991,1.212,-.393],[.991,1.212,.162],[.991,.212,.162]],.041,.163)
  g.box(iron,[.865,.242,-.116],[.239,.159,.741],cut)
  g.box(bluing,[.558,.479,.232],[.156,.162,.329],cut*.76)
  g.beam(m.frame,[.531,.445,.213],[.807,.473,.393],.118,.074,cut*.53)
  if(fine){
    g.box(m.inlay,[.817,.518,.401],[.264,.138,.15],.017)
    g.pipe(iron,[.871,.548,.374],[.947,.751,.395],.021,n)
    g.pipe(gasket,[.944,.724,.391],[.986,.854,.398],.046,n)
    bearing(a,[.809,.509,.476],front,.052,m.trim)
    for(const x of [-.688,.503]){
      const p:V=[x,.28,-.593]
      g.box(iron,p,[.206,.192,.183],.013)
      bolt(a,add(p,[0,.096,0]),table,.029)
    }
    g.box(m.inlay,[.705,.598,-.344],[.213,.266,.153],.014)
    vents(a,[.713,.601,-.431],aft,.138,.172,4,zinc)
    braid(a,cubic([.695,.507,-.365],[.781,.532,-.562],[.752,.191,-.621],[.522,.264,-.574]),.029,bitumen)
  }
}

