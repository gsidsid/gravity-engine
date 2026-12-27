import {metal} from '../../../port/metalwork'
import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {front,lateral,vertical,steel,shade,strand,bezier,sides,socketHead} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {lead,nickel,oak,pitch,ink,tag,gauge,handwheel,coil} from './hardware.ts'
import {black,bronze,iron,gum,vernier,sector,boltSet,gland,louvre,type Bench} from '../kiosk/fixtures.ts'
import {stack,ring,meter,bar,redoxide,wire,nacre,khaki,bakelite} from './surge.ts'

const electrolyte=metal.glass(0x4b604f), strip=metal.grit(0xb4ad91)

// Inspection coupons run between shaped contacts. The glaze failure trails
// are fine, lifted carbon residue on the ceramic, not painted symbols.
function trackingPan(b:Bench){
  const {g,m,fine,n}=b
  g.box(gum,[0,.023,.007],[.741,.046,.432],.009)
  g.box(m.frame,[0,.089,-.007],[.824,.117,.527],.019)
  g.box(lead,[-.006,.154,-.005],[.839,.037,.516],.008)
  g.box(iron,[-.142,.18,.008],[.517,.043,.423],.016)
  g.box(pitch,[-.142,.205,.008],[.473,.019,.381],.006)
  for(let j=0;j<3;j++){
    const z=-.112+j*.126
    g.box(j===2?khaki:nacre,[-.135,.229,z],[.366,.035,.113],.007)
    for(const s of sides){
      const x=-.135+s*.127
      g.box(bakelite,[x,.241,z],[.04,.041,.087],.006)
      g.beam(bronze,[x,.258,z],[-.135+s*.039,.249,z],.011,.021,.001)
      g.band(nickel,[x,.242,z],.008,.037,.012,0,.001,n,vertical)
      if(fine)socketHead(g,[x,.279,z],Y,.006)
    }
    if(fine)for(let k=0;k<3;k++){
      const t=z+.009*k
      scuff(g,[-.18,.2465,t],[-.087,.2465,t-.014],Y,.007,k,ink)
    }
  }
  // The carriage rides along the yoke. One burette supplies the wet test.
  for(const x of [-.369,.083]){
    g.band(steel,[x,0,-.067],.194,.611,.018,0,.002,n,vertical)
    g.band(black,[x,0,-.067],.192,.264,.031,0,.003,n,vertical)
    g.band(iron,[x,0,-.067],.469,.619,.032,0,.003,n,vertical)
  }
  bar(b,[-.143,.553,-.067],.513)
  g.box(m.panel,[-.096,.548,-.072],[.181,.082,.144],.017)
  const q:V=[-.136,.536,.015]
  g.turn(electrolyte,q,[[-.159,0],[-.158,.013],[-.123,.047],[.146,.049],[.153,.043],[.153,0]],n*2,vertical)
  g.band(lead,q,.145,.189,.053,0,.004,n,vertical)
  g.band(iron,q,-.197,-.133,.019,0,.002,n,vertical)
  g.band(bronze,q,-.251,-.188,.006,0,.001,n,vertical)
  for(const h of [-.097,.061]){
    ring(b,add(q,[0,h,0]),vertical,.05,.006,black)
    g.box(lead,add(q,[0,h,-.057]),[.077,.018,.034],.003)
  }
  g.box(m.frame,[.261,.338,-.119],[.249,.369,.226],.033)
  g.box(iron,[.261,.367,.007],[.254,.274,.051],.017)
  gauge(b,[.262,.377,.042],.104,.807)
  vernier(b,[.268,.272,.046],.037,.16)
  g.box(black,[.262,.188,.13],[.241,.069,.141],.011)
  louvre(b,[-.232,.091,.253],.211,.081,5)
  g.box(black,[.268,.092,.254],[.184,.073,.037],.006)
  for(let k=0;k<4;k++){
    const x=.211+k*.038
    g.box(k===3?redoxide:iron,[x,.097,.278],[.027,.038,.022],.003)
    if(fine)g.box(k?bronze:steel,[x,.106,.288],[.012,.003,.005])
  }
  b.tube(gum,[[.268,.477,-.132],[.269,.633,-.126],[.093,.646,-.099],[.083,.551,-.072]],.013,.041)
  gland(b,[.268,.523,-.132],Y,.013)
  for(const s of sides){
    const x=-.135+.127*s
    const p:V=[x,.269,-.109],q:V=[x+s*.071,.204,-.173]
    strand(g,bakelite,bezier(p,[x,.357,-.177],[x+s*.063,.355,-.213],q,17),.006,7)
  }
  tag(b,[.262,.185,.2],.181,.046,'WET TEST')
  handwheel(b,[.042,.086,.279],front,.067,.998,iron,false)
  g.band(nickel,[.042,.086,.23],-.021,.036,.021,0,.001,n,front)
  if(fine){
    boltSet(g,[.261,.367,.0325],.197,.213,.005)
    for(let i=0;i<9;i++){
      const y=.445+i*.024
      g.box(steel,[-.135,y,.063],[i%3?.016:.03,.002,.003])
    }
    weep(g,[-.067,.149,.2565],[.008,-.093,0],Z,.014,29)
  }
}

// Sealed induction chamber with a heated control collar and a continuous
// paper recorder. The paper is still engaged on both rollers.
function chamber(b:Bench){
  const {g,m,n,fine}=b,c:V=[-.117,0,-.007]
  g.box(gum,[-.041,.026,-.024],[.656,.052,.423],.017)
  g.loft(m.inlay,[[.05,.379,.231,.061],[.113,.412,.253,.071],
    [.226,.374,.221,.046]],[0,0,0],vertical)
  g.band(lead,c,.193,.258,.214,0,.009,n*2,vertical)
  g.band(steel,c,.232,.264,.203,0,.004,n*2,vertical)
  stack(b,add(c,[0,.264,0]),vertical,.102,.309,3,nacre)
  sector(g,m.panel,c,[[.253,.153],[.269,.193],[.531,.193],[.586,.167],[.586,.153]],n*2,vertical,-.285,3.421)
  g.turn(iron,c,[[.543,0],[.543,.134],[.56,.203],[.609,.206],[.623,.177],[.623,0]],n*2,vertical)
  g.band(black,c,.59,.612,.216,.195,.003,n*2,vertical)
  g.band(m.panel,c,.614,.648,.11,0,.004,n*2,vertical)
  g.band(lead,c,.64,.681,.067,0,.004,n*2,vertical)
  b.tube(gum,[[-.11,.671,0],[-.032,.741,-.112],[.176,.661,-.176],[.258,.549,-.124]],.016,.042)
  const box:V=[.249,.37,-.039]
  g.box(lead,box,[.248,.355,.274],.019)
  g.box(m.panel,add(box,[0,.016,.141]),[.224,.262,.033],.011)
  for(const h of [-.071,.086]){
    const p=add(box,[0,h,.175])
    g.band(iron,p,-.102,.102,.028,0,.004,n,lateral)
    g.band(black,p,-.077,.077,.031,0,.002,n,lateral)
  }
  const o:V=add(box,[0,.008,.205])
  g.box(strip,o,[.131,.158,.003],.001)
  meter(b,[.252,.129,.202],.275,8)
  g.box(lead,[-.156,.131,.239],[.314,.094,.049],.008)
  for(const s of sides){
    const x=c[0]+.167*s
    g.band(iron,[x,.251,.053],-.01,.341,.016,0,.003,n,vertical)
    for(const y of [.286,.559])g.band(black,[x,y,.053],-.014,.013,.023,0,.001,6,vertical)
    if(fine)coil(b,[x,.259,.053],vertical,.017,.056,.149,9,.003)
  }
  gland(b,[-.115,.666,-.001],Y,.014)
  gland(b,[.258,.546,-.117],Y,.014)
  louvre(b,[.247,.479,.119],.157,.051,3)
  tag(b,[-.158,.136,.2635],.261,.063,'COLD LEAK')
  if(fine){
    const path=Array.from({length:27},(_,i):V=>add(o,[.026*Math.sin(9.85*i/26)+.0048*Math.cos(.983*i)-.0073*i/26,
      .13*(i/26-.5),.0015]))
    strand(g,redoxide,path,.00114,5)
    for(let i=0;i<9;i++){
      const x=.194+i*.014
      g.box(ink,[x,.444,o[2]+.0015],[.002,.009,.001])
    }
    for(let k=0;k<12;k++){
      const a=tau*k/12
      socketHead(g,add(c,[.147*Math.sin(a),.623,.147*Math.cos(a)]),Y,.008)
    }
  }
}

// In the quarry districts the reference discs sit in a pinned yoke and the
// mineral scale is brushed into a removable weigh pan before the next stroke.
function dust(b:Bench){
  const {g,n,m,fine}=b
  g.box(gum,[.017,.017,-.033],[.702,.034,.429],.009)
  g.loft(m.tread,[[.028,.397,.252,.033],[.079,.427,.276,.049],
    [.101,.407,.252,.033]],[0,0,-.008],vertical)
  g.box(iron,[.029,.113,-.017],[.674,.033,.361],.008)
  const q:V=[-.119,.379,.003]
  for(const s of sides){
    const x=q[0]+.231*s
    g.loft(m.inlay,[[.092,.041,.163,.028],[.167,.043,.118,.029],
      [.383,.034,.049,.026]],[x,0,0],vertical)
    g.band(black,[x,.379,.003],-.049,.049,.071,0,.004,n,lateral)
    g.band(steel,[x,.379,.003],-.069,.069,.036,0,.003,n,lateral)
  }
  stack(b,add(q,[-.176,0,0]),lateral,.187,.357,3,khaki)
  g.band(lead,q,-.267,.273,.028,0,.002,n,lateral)
  handwheel(b,add(q,[-.281,0,0]),lateral,.092,.929,bronze,false)
  const bind:V=[.282,.129,.066]
  g.band(lead,bind,-.017,.073,.089,0,.003,n*2,vertical)
  g.turn(m.panel,bind,[[.057,0],[.057,.066],[.072,.079],[.124,.128],
    [.141,.127],[.14,.114],[.084,.057],[.084,0]],n*2,vertical)
  g.band(ink,bind,.081,.094,.065,0,.006,n,vertical)
  g.box(lead,[.239,.275,-.108],[.232,.304,.146],.013)
  gauge(b,[.254,.336,-.019],.087,.571)
  b.tube(wire,[[.23,.4,-.112],[.221,.581,-.119],[.047,.586,-.043],[-.021,.49,.014]],.012,.034)
  g.box(black,[-.111,.141,.066],[.303,.038,.204],.014)
  g.box(lead,[-.115,.159,.072],[.269,.013,.17],.003)
  g.box(iron,[-.114,.156,.165],[.278,.055,.019],.003)
  tag(b,[-.114,.156,.1745],.241,.042,'BRUSH')
  g.band(oak,[0,.157,.21],-.199,-.011,.014,0,.002,n,lateral)
  g.box(bakelite,[-.208,.159,.21],[.056,.026,.044],.004)
  for(let j=0;j<12;j++)g.beam(khaki,[-.232,.153,.198+j*.002],[-.296,.137,.195+j*.003],.004,.003)
  for(const x of [-.216,-.034]){
    g.box(lead,[x,.133,.205],[.014,.066,.086],.005)
    if(fine)socketHead(g,[x,.166,.233],Y,.004)
  }
  tag(b,[-.058,.06,.258],.237,.052,'DUST LOSS')
  if(fine){
    for(let i=0;i<21;i++){
      const t=i*2.491,d=.011*Math.sqrt(i+.07)
      g.band(shade(m.tread,.72+.32*Math.cos(i)),add(bind,[d*Math.cos(t),.093,d*Math.sin(t)]),
        -.003-.000091*i,.006+.00217*Math.sin(i*9.17),.0045,0,.001,5,vertical)
    }
    coil(b,[.23,.117,-.116],vertical,.012,.321,.361,4,.0026)
    for(const s of sides)socketHead(g,[q[0]+.294*s,q[1],q[2]],[s,0,0],.013)
  }
}

export function tracking(b:Bench){
  if(b.theme==='alpine')trackingPan(b)
  else if(b.theme==='ice')chamber(b)
  else dust(b)
}
