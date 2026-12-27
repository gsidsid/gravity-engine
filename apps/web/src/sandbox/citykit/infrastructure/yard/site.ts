import { type V, type Axes, add, roll, Y, Z } from '../../../vessel/geometry.ts'
import { type Stock, upright, front, across, down, signs, socket, gasket, line } from '../stock.ts'
import {
  aft,bezel,bolt,braid,bronzePatina,clip,cubic,hinge,iron,
  pinhead,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, patch, rust, salt } from '../aging.ts'
import { membrane, hem, felt } from '../skins.ts'
import { manometer, tendon } from '../overhead/pressure.ts'
import { blower } from '../roofs/heat.ts'
import { works, truck, motor } from './fittings.ts'
import { stands,pins } from './mix.ts'
import { torch } from './torch.ts'
import { jackLeg, pivots, towerDrive } from './jobsiteMast.ts'

function light(a:Stock,p:V,b:Axes,r:number,round:boolean) {
  const {g,m,fine,cut}=a,n=fine?20:9
  const at=(u:number,v:number,d=0)=>spot(p,b,r*u,r*v,r*d)
  if(round){
    g.turn(iron,p,[[-1.49*r,0],[-1.44*r,.47*r],[-.937*r,.514*r],[-.41*r,.91*r],[-.171*r,r],[0,r],[0,.821*r],[-.293*r,.69*r]],n,b)
    g.band(m.glow,p,-.407*r,-.106*r,.799*r,0,.009,n,b)
    g.band(m.trim,p,-.142*r,.021*r,1.063*r,.878*r,.011,n,b)
    g.band(m.frame,p,-1.216*r,-.814*r,.631*r,.422*r,.009,n,b)
    if(fine) {
      for(let i=0;i<4;i++){
        const u=(-.831+i*.151)*r
        g.band(i===2?rust:zinc,p,u,u+.053*r,(.69+.117*i)*r,.491*r,.003,12,b)
      }
      for(let i=-2;i<=2;i++){
        const u=.321*i,v=Math.sqrt(1-u*u)*.986
        g.pipe(iron,at(u,-v,0),at(u,v,0),.012,7)
      }
      for(const s of signs)g.pipe(iron,at(-.939,.262*s,.017),at(.939,.262*s,.017),.014,7)
    }
  } else {
    stamp(a,m.frame,p,b,clip(3.22*r,2.033*r,.323*r),1.142*r,.019)
    stamp(a,m.trim,at(0,0,.071),b,clip(2.944*r,1.757*r,.21*r),.106*r,.008)
    stamp(a,m.glow,at(0,0,.094),b,clip(2.639*r,1.471*r,.133*r),.083*r,.007)
    g.box(m.inlay,at(0,1.027,-.039),[.964*r,3.201*r,.138*r],cut*.44,b)
    g.box(iron,at(0,0,-1.182),[.258*r,1.393*r,.814*r],cut*.63,b)
    if(fine) {
      for(const v of signs)g.box(iron,at(0,.325*v,.148),[.081*r,2.729*r,.051*r],.004,b)
      for(let i=-3;i<=3;i++){
        g.box(zinc,at(.409*i,0,.111),[.114*r,.073*r,1.537*r],.004,b)
        g.box(iron,at(.396*i,0,-1.14),[.292*r,.138*r,1.441*r],.004,b)
      }
      for(const s of signs)for(const j of signs)pinhead(a,at(1.395*s,.613*j,.071),b,.059*r)
    }
  }
}

/** The front axle stays loaded while the two wide outriggers carry wind. */
function tower(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?16:8
  truck(a,.603,.249,.237,.147)
  g.box(m.frame,[0,.311,0],[1.033,.194,1.229],cut)
  for(const s of signs){
    const x=1.013*s
    g.beam(iron,[.201*s,.332,-.229],[x,.221,-.754],.113,.109,cut*.58)
    g.band(gasket,[x,0,-.754],0,.071,.161,0,.008,n,upright)
    g.pipe(slip,[x,.048,-.754],[x,.363,-.754],.049,n)
    g.band(m.inlay,[x,0,-.754],.146,.325,.093,.043,.011,n,upright)
    jackLeg(a,s)
    if(fine){
      g.box(iron,[.369*s,.222,.244],[.104,.123,.321],.013)
    }
  }
  const h=frost?3.907:dust?4.559:4.174
  g.loft(m.inlay,[[.381,.557,.487,.081],[.563,.591,.465,.073],[.877,.554,.461,.11],[.966,.462,.416,.071]],[0,0,0],upright)
  g.box(m.frame,[0,.983,0],[.692,.133,.771],cut)
  const p:V=[0,.701,.597]
  bezel(a,p,front,.713,.366,.032,.089,.031,iron,m.panel)
  if(fine) {
    vents(a,[.071,.682,.602],front,.361,.191,5,m.frame)
    tag(a,[-.224,.731,.58674],front,.187,'isolation')
  }
  if(frost){
    g.loft(m.panel,[[.931,.282,.294,.087],[1.31,.258,.249,.106],[2.796,.137,.144,.041],[2.871,.131,.123,.037]],[0,0,0],upright)
    g.band(iron,[0,0,0],2.782,2.979,.209,0,.019,n,upright)
    g.band(m.trim,[0,0,0],2.959,h,.096,0,.013,n,upright)
    if(fine)for(let j=0;j<9;j++)g.band(j===6?zinc:m.tread,[0,0,0],2.967+.077*j,3.027+.077*j,.144,.083,.008,n,upright)
    else g.band(m.tread,[0,0,0],2.974,3.642,.142,0,.012,n,upright)
  }else if(dust){
    g.band(iron,[0,0,0],.951,2.742,.127,0,.014,n,upright)
    g.band(m.trim,[0,0,0],2.603,h,.076,0,.014,n,upright)
    g.band(m.frame,[0,0,0],2.631,2.803,.158,0,.021,n,upright)
    for(const s of signs)tendon(a,[.984*s,.237,-.739],[.059*s,3.603,0],.018,bitumen)
  }else{
    for(const s of signs) {
      g.box(iron,[.144*s,2.127,0],[.077,2.347,.169],cut*.41)
      for(let j=0;j<6;j++) {
        const x=(j%2===0?-1:1)*.142
        g.beam(m.trim,[x,.986+j*.37,(.035+.011*(j%2))*s],[-x,1.339+j*.37,(.035+.011*(j%2))*s],.043,.034,cut*.42)
      }
    }
    g.box(m.panel,[0,3.237,0],[.432,.218,.287],cut)
    g.box(m.trim,[0,3.661,0],[.147,1.134,.161],cut)
    motor(a,[.201,1.453,0],side(1),.156,.294,m.inlay)
    g.band(iron,[.087,1.453,0],-.117,.142,.208,0,.019,n,across)
  }
  g.band(zinc,[0,h,0],-.247,.047,.173,0,.013,n,upright)
  g.box(m.frame,[0,h,.011],[dust?1.843:1.619,.131,.179],cut)
  towerDrive(a,h)
  pivots(a,h)
  const count=dust?4:frost?1:2
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*(dust?.471:.779),p:V=[x,h-.041,frost?.417:.352]
    const axes=roll(dust?.322+Math.abs(x)*.311:frost?.386:.578)
    g.beam(iron,[x,h,.057],add(p,[0,.078,-.127]),.173,.147,cut)
    light(a,p,[axes[2],axes[0],axes[1]],dust?.213:frost?.401:.218,dust)
    g.pipe(m.trim,[x,h+.057,-.022],[x,h+.202,-.083],.039,n)
    const tap:V=[(i-(count-1)*.5)*.089,h-.144,-.231]
    braid(a,cubic([x,h+.177,-.076],[x-.052,h+.344,-.221],[tap[0],h-.117,-.493],tap,fine?12:6),.019,gasket,fine?8:5)
    if(fine)g.band(iron,tap,-.043,.068,.034,0,.006,10,aft)
  }
}

/** Generator with an alternator between the prime mover and the breaker.
 * The remote dust set carries its own oil cooler and elevated precleaner. */
function generator(a:Stock){
  const {g,m,fine,cut,frost,dust}=a,n=fine?20:10
  stands(a,.881,.401,.178)
  g.box(m.tread,[0,.273,0],[2.071,.164,1.037],cut)
  g.box(iron,[0,.351,0],[2.102,.071,1.058],cut*.48)
  const face:V=[.718,.756,.518]
  g.box(m.inlay,[.738,.709,.193],[.513,.682,.616],cut)
  bezel(a,face,front,.466,.504,.029,.051,.022,m.frame,m.panel)
  for(const s of signs){
    const x=.114*s
    const p=add(face,[x,-.126,0])
    g.band(iron,p,-.048,.059,.074,0,.006,n,front)
    g.band(bitumen,p,.046,.089,.062,.041,.006,n,front)
    if(fine) {
      g.band(bluing,p,.051,.073,.066,.053,.002,n,front)
      for(const j of signs)g.pipe(bronzePatina,add(p,[j*.017,0,.031]),add(p,[j*.017,0,.082]),.009,8)
      pinhead(a,add(face,[.184*s,-.038,-.01012]),front,.013)
    }
  }
  if(fine){
    manometer(a,add(face,[-.076,.106,.017]),front,.079)
    tag(a,add(face,[.098,.094,-.00612]),front,.178,'isolation')
    hinge(a,add(face,[-.254,.047,-.021]),front,.224)
  }
  const door:V=[1.038,.733,.172]
  bezel(a,door,side(1),.534,.518,.042,.073,.041,m.frame,dust?bluing:frost?m.panel:m.trim)
  if(fine){
    const land=spot(door,side(1),0,0,-.01886)
    vents(a,spot(land,side(1),.01,-.058,.013),side(1),.341,.238,6,frost?zinc:iron)
    hinge(a,spot(land,side(1),-.216,-.022,.005),side(1),.237)
    bleed(a,spot(land,side(1),.171,.194),side(1),.092,.267,dust?bluing:m.trim,dust?rust:carbon)
    bolt(a,spot(land,side(1),.175,.192),side(1),.021)
    tag(a,spot(land,side(1),-.061,.146,.004),side(1),.191,'warning')
    for(const x of [-.914,-.316,.14,.931])bolt(a,[x,.272,.5185],front,.019)
    patch(a,[-.673,.273,.5185],front,.282,.102)
    line(a,iron,[[.83,.683,-.072],[1.054,.663,-.271],[1.051,.389,-.267],[.862,.342,-.243]],.028,.093)
  }
  if(frost) {
    g.loft(m.panel,[[-1.029,.337,.339,.109],[-.889,.447,.477,.137],[.317,.469,.463,.107],[.512,.312,.421,.076]],[0,.781,0],across)
    g.box(m.inlay,[.718,.703,-.294],[.471,.683,.472],cut)
    for(const s of signs){
      const b=s===1?front:aft
      const p:V=[-.176,.781,.502*s]
      bezel(a,p,b,1.173,.563,.073,.094,.041,m.frame,m.trim)
      for(let j=0;j<7;j++){
        const x=-.622+.148*j
        g.box(m.inlay,[x,.771,.533*s],[.111,.432,.107],cut)
        if(fine)vents(a,[x,.771,.599*s],b,.087,.341,9,iron)
      }
    }
    g.loft(zinc,[[1.177,.372,.573,.066],[1.282,.429,.611,.073],[1.362,.353,.588,.052]],[-.221,0,0],upright)
    for(const s of signs)g.box(iron,[-.221,1.316,.199*s],[.923,.111,.059],cut*.52)
    if(fine){
      patch(a,[-.213,1.362,0],table,.371,.197,salt)
      vents(a,[-1.04,.771,0],side(-1),.494,.488,9,m.frame)
    }
  }else{
    const c:V=[-.447,.718,-.04]
    motor(a,[-.162,.733,-.153],side(1),.259,.734,m.inlay)
    g.box(iron,[.176,.494,-.151],[.423,.279,.318],cut)
    g.box(m.frame,c,[.731,.731,.646],cut)
    for(let j=0;j<(dust?4:3);j++){
      const x=-.697+j*(dust?.164:.207)
      const p:V=[x,1.07,-.036]
      g.band(j===1?bluing:iron,p,-.132,.127,dust?.079:.099,0,.009,n,upright)
      g.box(j===1?zinc:m.inlay,add(p,[0,.163,-.071]),[.149,.122,.479],cut*.72)
      line(a,j===1?rust:bluing,[[x,1.121,.067],[x,1.064,.373],[x,.847,.374]],.041,.092)
      if(fine){
        for(const s of signs)bolt(a,[x,1.294,-.081+.13*s],table,.019)
        braid(a,cubic([x,1.167,.141],[x,.948,.266],[x,.861,.223],[x,.787,.297]),.019,bitumen)
      }
    }
    g.band(bluing,[-.418,.864,.362],-.358,.511,.065,0,.009,n,across)
    g.box(iron,[.102,.657,.242],[.32,.417,.347],cut)
    if(dust){
      g.band(iron,[-.478,.641,.331],-.139,.122,.247,0,.016,n,front)
      g.band(m.trim,[-.478,.641,.331],-.024,.159,.284,.214,.021,n,front)
      for(let j=0;j<7;j++){
        const t=j*Math.PI*2/7
        g.beam(bluing,[-.478+.086*Math.cos(t),.641+.086*Math.sin(t),.483],[-.478+.226*Math.cos(t),.641+.226*Math.sin(t),.477],.054,.042,cut*.36)
      }
      g.band(iron,[-.478,.641,.331],.081,.177,.103,0,.007,n,front)
      line(a,iron,[[-.679,.712,-.302],[-.899,.976,-.324],[-.898,1.667,-.298]],.068,.109)
      g.turn(m.trim,[-.898,1.667,-.298],[[-.309,.066],[-.186,.143],[-.021,.136],[0,.181],[.038,.171],[.048,0]],n,upright)
      for(const s of signs) {
        g.pipe(iron,[.739,.381,.443*s],[.739,1.44,.443*s],.029,n)
        g.pipe(zinc,[-.721,.363,.446*s],[-.721,1.478,.446*s],.026,n)
      }
      const cover=(u:number,v:number):V=>[-.764+1.693*u,1.494-.044*u-.117*Math.sin(Math.PI*v)+.018*Math.sin(34*u)*Math.sin(v*Math.PI),-.487+.974*v]
      membrane(a,cover,Y,fine?24:8,fine?8:4,.019,felt)
      for(const s of [0,1])hem(a,k=>cover(k,s),9,.026,iron)
    }else{
      g.box(m.inlay,[-.887,.769,-.022],[.167,.793,.871],cut)
      blower(a,[-.936,.793,-.021],side(-1),.334,1)
      for(const s of signs)line(a,iron,[[-.917,.374,.459*s],[-.917,1.427,.459*s],[.913,1.427,.459*s],[.913,.366,.459*s]],.044,.177)
      for(const x of [-.103,.482])g.box(m.trim,[x,1.042,-.23],[.066,.32,.248],cut*.51)
      g.box(m.frame,[.208,1.262,-.229],[.767,.191,.399],cut)
      g.band(m.trim,[.386,1.372,-.218],-.109,.066,.097,0,.01,n,upright)
      if(fine) {
        g.box(m.inlay,[0,.641,.417],[.387,.319,.063],.012)
        vents(a,[0,.641,.46],front,.276,.229,6,iron)
        patch(a,[.229,1.357,-.177],table,.204,.162)
        braid(a,cubic([.931,.779,-.066],[1.093,1.251,-.196],[.761,.854,-.417],[.453,.771,-.317]),.031,gasket)
      }
    }
  }
}

export const site=[
  works('floodlight-mast',[2.37,1.85,4.87],'Deploy the wide wind jacks on firm ground and aim the head toward the excavation.',[.42,.841,1.203,.779],tower,
    signs.map(s=>socket(s<0?'west-jack':'east-jack',[1.013*s,0,-.754],down))),
  works('cutting-cart',[.91,.84,1.66],'Secure upright near a fabrication booth. Keep both regulator dials and the parked torch accessible.',[.476,.397,.871,.427],torch,
    signs.map(s=>socket(s<0?'left-foot':'right-foot',[.251*s,0,.219],down))),
  works('generator-set',[2.36,1.26,1.73],'Connect the two panel couplers from a dry front aisle. Preserve the side intake and exhaust path.',[.74,.629,.94,1.133],generator,
    [...pins(.881,.401),...signs.map(s=>socket(s<0?'site-bus':'lights',[.718+.114*s,.63,.607],Z))]),
]
