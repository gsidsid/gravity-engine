/** Roof isolators parked open. Keep the moving conductors clear of their
 * stationary contacts and the drive insulated from the earthed bed. */
import { type V, type Coating, add, along, sub } from '../../../vessel/geometry.ts'
import { type Stock, signs, upright, front, across, line, gasket, porcelain } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, chevrons, clip, cubic, ferrule, iron,
  number, pinhead, scuff, side, slip, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, rust, salt } from '../aging.ts'
import { curbs } from './curbs.ts'

const phases=[-.548,0,.548]

/** Single turned body under alternating skirts. The long leakage path on
 * the dry site belongs to the rear post, below the fixed blade. */
function post(a:Stock,p:V,q:V,r:number,count:number,body:Coating){
  const {g,fine}=a,b=along(p,q),l=Math.hypot(...sub(q,p)),n=fine?14:7
  const section:[number,number][]=[[0,.37*r],[.114*l,.48*r]]
  for(let i=0;i<count;i++){
    const pitch=.741*l/count,h=.127*l+i*pitch,w=i%2===0?r:.876*r
    section.push([h,.421*r],[h+.179*pitch,w])
    if(fine)section.push([h+.313*pitch,w],[h+.389*pitch,.93*w])
    section.push([h+.768*pitch,.446*r])
  }
  section.push([.904*l,.472*r],[l,.401*r])
  g.turn(body,p,section,n,b)
  for(const u of [.075,.93]){
    g.band(iron,p,(u-.067)*l,(u+.065)*l,.659*r,.321*r,.008,n,b)
    if(fine)g.band(u<.2?zinc:copperOxide,p,(u-.027)*l,(u+.036)*l,.732*r,.615*r,.005,n,b)
  }
}

function gang(a:Stock,z:number){
  const {g,m,fine,cut,dust}=a,n=fine?12:7
  const shaft:V=[0,.541,z]
  g.pipe(zinc,[-.828,.541,z],[.871,.541,z],.037,n)
  for(const s of signs) {
    const p:V=[s*.744,.541,z]
    g.box(m.inlay,add(p,[0,-.122,0]),[.126,.319,.184],cut)
    g.band(iron,p,-.081,.077,.116,.034,.012,n,across)
    if(fine)bearing(a,add(p,[s*.074,0,0]),side(s),.086,scuff,12)
  }
  g.box(m.frame,[.698,.327,z],[.242,.144,.425],cut)
  g.beam(m.tread,[.863,.544,z],[.862,.838,z+.262],.074,.071,cut*.33)
  g.pipe(m.accent,[.852,.834,z+.259],[.952,.834,z+.259],.036,n)
  for(const [i,x] of phases.entries()) {
    const root:V=[x-.136,.541,z],pin=add(root,[0,.137,dust?.072:-.096])
    const tip:V=[x-.132,dust?1.042:1.232,dust?.293:-.36]
    g.beam(iron,root,pin,.063,.057,cut*.33)
    g.pipe(dust?m.panel:m.trim,pin,tip,.023,n)
    g.beam(bluing,tip,[x-.096,dust?.968:1.235,dust?.415:-.498],.044,.053,cut*.47)
    if(!fine)continue
    g.band(iron,shaft,x-.18,x-.091,.072,.031,.007,n,across)
    for(const p of [pin,tip]){
      g.pipe(scuff,add(p,[-.047,0,0]),add(p,[.049,0,0]),.039,8)
      pinhead(a,add(p,[-.047,0,0]),side(-1),.027)
    }
    const p:V=[x,.356,.644]
    stamp(a,i===1?m.inlay:m.tread,p,front,clip(.236,.114,.012),.036,.006)
    number(a,'L'+(i+1),p,front,.061)
    for(const s of signs)pinhead(a,add(p,[s*.098,0,0]),front,.011)
  }
}

function blade(a:Stock,x:number){
  const {g,m,fine,cut}=a,n=fine?12:7,base:V=[x,1.235,-.498],tip:V=[x,1.929,.221]
  for(const s of signs){
    const q:V=[x,1.235,.498*s]
    post(a,[x,.391,.498*s],q,.151,6,porcelain)
    g.box(m.frame,q,[.244,.137,.172],cut)
    g.box(bronzePatina,add(q,[0,.019,.132*s]),[.166,.054,.169],cut*.31)
    if(fine)for(const j of signs)bolt(a,add(q,[.047*j,.046,.148*s]),table,.022)
  }
  g.band(iron,base,-.151,.134,.102,0,.012,n,across)
  for(const s of signs){
    const d:V=[s*.052,0,0]
    g.beam(s===1?bronzePatina:copperOxide,add(base,d),add(tip,d),.087,.032,cut*.32)
    // Splayed spring fingers and the sacrificial arc horns on the fixed jaw.
    const jaw:V=[x+.078*s,1.27,.493]
    g.beam(bronzePatina,jaw,add(jaw,[.012*s,.133,-.024]),.055,.104,cut*.32)
    g.beam(slip,add(jaw,[.005*s,.118,-.023]),add(jaw,[.059*s,.184,-.035]),.029,.079,cut*.23)
    if(!fine)continue
    bearing(a,add(base,[s<0?-.149:.132,0,0]),side(s),.073,scuff,10)
    line(a,copperOxide,[jaw,[x+.135*s,1.351,.548],[x+.178*s,1.579,.526],[x+.206*s,1.617,.593]],.013,.041)
    braid(a,cubic(add(base,[.084*s,.012,-.102]),[x+.141*s,1.402,-.749],
      [x+.098*s,1.543,-.348],[x+.058*s,1.403,-.322]),.017,bitumen,6)
  }
  g.pipe(slip,add(tip,[-.086,0,0]),add(tip,[.085,0,0]),.057,n)
  for(const t of [.193,.784]){
    const p:V=[x,base[1]+.694*t,base[2]+.719*t]
    g.box(iron,p,[.168,.069,.079],cut*.35)
    if(fine)pinhead(a,add(p,[-.084,0,0]),side(-1),.023)
  }
  if(fine)g.band(m.accent,tip,-.029,.031,.061,.052,.003,n,across)
}

/** The moving shoe rises vertically toward the underside of a fixed bus.
 * Two parallel link bars share a pin on each side of the diamond. */
function pantograph(a:Stock,x:number){
  const {g,m,fine,cut}=a
  const fixed:V=[x,1.796,-.389],heel:V=[x,.968,.415],nose:V=[x,1.524,.237]
  post(a,[x,.424,-.506],fixed,.149,10,m.tread)
  post(a,[x,.397,.477],heel,.117,4,m.panel)
  g.box(bluing,fixed,[.239,.141,.377],cut)
  g.beam(bronzePatina,[x,1.849,-.661],[x,1.849,.365],.103,.153,cut*.51)
  g.box(iron,[x,1.778,.239],[.223,.061,.18],cut*.39)
  g.box(m.trim,[x,1.553,.237],[.246,.049,.167],cut*.29)
  g.box(m.inlay,heel,[.264,.093,.158],cut)
  for(const s of signs){
    const p:V=[x,1.246+.091*s,.326+.258*s]
    for(const j of signs){
      const d:V=[.071*j,0,0]
      const knee=add(p,[.089*j,0,0])
      g.beam(s>0?m.trim:rust,add(heel,d),knee,.038,.041,cut*.26)
      g.beam(bluing,add(nose,d),knee,.047,.037,cut*.21)
      if(fine)pinhead(a,add(p,[j*.114,0,0]),side(j),.024)
    }
    for(const q of [p,s<0?heel:nose])g.pipe(iron,add(q,[-.114,0,0]),add(q,[.114,0,0]),.046,fine?10:6)
    if(!fine)continue
    const q:V=[x+.075*s,1.849,-.39]
    bolt(a,add(q,[-.033*s,.0515,-.161]),table,.026)
    braid(a,cubic([x+.072*s,.959,.406],[x+.189*s,1.006,.048],[x+.136*s,1.079,.059],[x+.09*s,1.155,.068]),.016,copperOxide,6)
    g.box(zinc,[x+s*.118,1.851,-.36],[.041,.136,.171],.008)
  }
  if(fine) {
    g.box(m.panel,[x,1.929,-.404],[.298,.071,.408],.018)
    for(const j of signs)bolt(a,[x+.073*j,1.9645,-.381],table,.021)
    g.box(m.trim,[x,1.774,.244],[.162,.084,.049],.006)
  }
}

/** The drive and contacts are inside an insulated cabinet. Three vacuum
 * poles carry their upper terminals behind the lower cable elbows. */
function vacuum(a:Stock){
  const {g,m,cut,fine}=a,n=fine?16:8
  g.loft(m.inlay,[[.235,.481,.792,.079],[.342,.598,.863,.063],[.916,.558,.857,.077],[1.053,.454,.743,.064]],[0,0,-.019],upright)
  g.box(iron,[0,.419,.531],[1.626,.319,.152],cut)
  g.box(m.trim,[0,1.019,-.043],[1.716,.092,.972],cut)
  for(const [i,x] of phases.entries()){
    const p:V=[x,0,-.167]
    g.turn(m.panel,p,[[.974,.161],[1.125,.206],[1.551,.195],[1.721,.162],[1.782,.108],[1.782,0]],n,upright)
    g.band(m.frame,p,1.045,1.139,.235,.168,.016,n,upright)
    g.band(m.inlay,p,1.557,1.723,.219,.148,.013,n,upright)
    g.band(zinc,p,1.729,1.855,.098,0,.009,n,upright)
    g.box(m.frame,[x,1.827,-.277],[.154,.081,.433],cut*.57)
    post(a,[x,1.241,-.137],[x,1.197,.467],.134,4,m.trim)
    g.band(m.frame,[x,1.195,.424],-.044,.177,.103,0,.014,n,front)
    g.box(m.panel,[x,.752,.531],[.512,.407,.156],cut)
    if(!fine)continue
    for(let j=0;j<5;j++){
      const y=1.179+j*.077
      g.turn(j===3?m.trim:m.panel,p,[[y,.191],[y+.011,.223],[y+.033,.211],[y+.053,.185]],n,upright)
    }
    for(const s of signs)bolt(a,[x+.043*s,1.8675,-.397],table,.023)
    const q:V=[x,.758,.623]
    stamp(a,m.inlay,q,front,clip(.367,.267,.041),.038,.009)
    bezel(a,add(q,[0,.044,.016]),front,.264,.099,.019,.022,.01,m.trim,m.glass)
    stamp(a,m.accent,add(q,[-.061,.044,.014]),front,clip(.083,.032,.005),.009,.002)
    number(a,'L'+(i+1),add(q,[.076,-.063,0]),front,.058)
    for(const s of signs)pinhead(a,add(q,[-.126,.104*s,0]),front,.015)
    bleed(a,add(q,[-.127,.104,0]),front,.034,.138,m.inlay,salt)
    g.band(gasket,[x,1.195,.577],-.023,.036,.084,.058,.005,n,front)
    bolt(a,[x,1.195,.601],front,.051)
    line(a,bitumen,[[x,.404,-.52],[x,.437,-.632],[x,.917,-.653],[x,1.227,-.563],[x,1.354,-.312]],.033,.103)
    ferrule(a,[x,1.336,-.349],[0,.117,.249],.041)
  }
  g.box(m.frame,[.841,.637,.136],[.139,.349,.356],cut)
  g.pipe(m.accent,[.92,.718,.063],[.917,.537,.241],.038,n)
  if(fine){
    bearing(a,[.907,.718,.063],side(1),.078,zinc)
    tag(a,[.468,.408,.611],front,.251,'isolation')
    vents(a,[-.311,.409,.617],front,.654,.178,4,iron)
    for(const s of signs){
      const p:V=[.864*s,.63,-.184],b=side(s)
      stamp(a,m.panel,p,b,clip(.515,.428,.067),.037,.009)
      tag(a,spot(p,b,.042,.061,.004),b,.247,'warning')
      for(const j of signs)bolt(a,spot(p,b,.164*j,-.129),b,.022)
      bleed(a,spot(p,b,-.164,-.135),b,.067,.069,m.panel,carbon)
    }
    vents(a,[0,.741,-.618],aft,1.307,.267,5,m.frame)
  }
}

export function disconnect(a:Stock){
  const {g,m,cut,fine,dust}=a
  curbs(a,.642,.511,.227)
  if(a.frost)return vacuum(a)
  for(const s of signs){
    const z=.504*s
    g.box(iron,[0,.345,z],[1.734,.193,.251],cut)
    for(const x of phases)g.box(m.inlay,[x,.437,z],[.287,.067,.226],cut*.41)
    if(fine){
      for(const j of signs)bolt(a,[.803*j,.4415,z],table,.026)
      g.box(bluing,[0,.302,z],[1.757,.042,.262],.007)
    }
  }
  if(dust){
    g.loft(m.tread,[[.252,.427,.807,.084],[.311,.455,.837,.059],[.439,.35,.788,.041]],[0,0,-.038],upright)
    for(const x of phases)pantograph(a,x)
    gang(a,.093)
    if(fine)chevrons(a,[-.256,.446,.237],table,.396,.093,5)
  }else{
    for(const x of phases)blade(a,x)
    gang(a,-.074)
    g.box(m.panel,[-.06,.37,.169],[.782,.184,.493],cut)
    if(fine){
      const p:V=[-.056,.469,.171]
      stamp(a,tone(m.inlay,carbon,.28),p,table,clip(.706,.207,.024),.022,.005)
      tag(a,add(p,[0,.004,0]),table,.272,'warning')
      for(const j of signs)bolt(a,add(p,[.297*j,0,0]),table,.019)
    }
  }
}
