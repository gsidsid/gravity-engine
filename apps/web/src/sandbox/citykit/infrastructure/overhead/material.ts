/** Segments over the transfer hall. Running gear reaches a common host beam.
 * Goods hang below the rail and the contactor lowers onto a waiting tram. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, socket, front, across, upright, gasket, bronze, rubber, line } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,clip,cubic,iron,number,pinhead,
  scuff,side,slip,spot,stamp,tag,tone,underside,vents,zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt } from '../aging.ts'
import { motor, spring } from '../yard/fittings.ts'
import { tendon } from './pressure.ts'
import { bushing } from './power.ts'
import { hang, plate } from './build.ts'
import { conveyor } from './conveyor.ts'

function traveller(a:Stock){
  const {g,m,fine,cut,frost,dust}=a,n=fine?20:8
  for(const s of signs) {
    const x=1.036*s
    plate(a,x,0,.443,.424)
    if(fine) {
      g.box(iron,[x,4.369,0],[.051,.174,.177],.005)
      g.box(m.trim,[x,4.421,.173],[.189,.191,.046],.006)
      bolt(a,[x,4.421,.196],front,.026)
    }
  }
  g.box(iron,[0,4.449,0],[2.591,.067,.331],cut*.47)
  g.box(m.frame,[0,4.338,0],[2.597,.228,.061],cut*.42)
  g.box(m.tread,[0,4.194,0],[2.6,.076,.367],cut*.46)
  for(const s of signs){
    const b=s>0?front:aft
    for(const j of signs){
      // The tread runs on the top of the 367 mm flange. The retaining
      // lip must sit outboard of its edge and inboard of the side plate.
      const p:V=[.258*j,4.309,0]
      g.band(slip,p,.051,.183,.077,0,cut*.32,n,b)
      g.band(iron,p,.133,.232,.045,0,.004,n,b)
      if(fine) {
        g.turn(zinc,p,[[.179,.071],[.184,.075],[.187,.082],[.188,.091],[.189,.092],[.19,.043]],n,b)
        bearing(a,spot(p,b,0,0,.255),b,.072,m.frame,12)
      }
    }
    const cheek:V=[0,4.162,.257*s]
    stamp(a,frost?m.panel:dust?m.tread:m.inlay,cheek,b,clip(.77,.483,[.119,.119,.064,.021]),.066,.011)
    if(frost) {
      // A heated collector hood travels with the bin. Coil loops feed
      // the lid from two points inside the telescoping guide tracks.
      g.box(m.inlay,[0,4.128,.281*s],[.746,.234,.115],cut)
      g.box(iron,[0,4.218,.307*s],[.316,.164,.12],cut)
      line(a,bluing,[[.182*s,4.109,.299*s],[.183*s,3.858,.364*s],
        [.104*s,3.691,.261*s],[.108*s,3.452,.114*s]],.032,.064)
    }else if(dust) {
      g.beam(iron,[-.423,3.977,.246*s],[.419,3.977,.246*s],.084,.105,cut*.42)
      for(const j of signs) {
        g.beam(m.trim,[j*.254,4.259,.273*s],[j*.371,3.983,.264*s],.065,.048,cut*.39)
        g.band(iron,[.37*j,3.979,0],.186,.316,.072,0,cut*.38,10,b)
        if(fine)bolt(a,[.37*j,3.979,.316*s],b,.041)
      }
    }else{
      for(const j of signs) {
        g.box(m.trim,[j*.204,3.94,.17*s],[.092,.131,.237],cut*.31)
        if(fine)pinhead(a,[j*.204,3.94,.2885*s],b,.029)
      }
    }
    if(fine) {
      bolt(a,spot(cheek,b,-.142,-.159),b,.031)
      bolt(a,spot(cheek,b,.142,-.159),b,.031)
      bleed(a,spot(cheek,b,.24,.093),b,.072,.161,m.inlay,bitumen)
      if(!frost)g.box(iron,[0,4.243,.268*s],[.249,.121,.037],.008)
      vents(a,[0,4.243,(frost?.388:.304)*s],b,.197,.073,3,m.trim)
    }
  }
  g.box(m.frame,[0,3.993,0],[.613,.161,.412],cut)
  motor(a,[.225,4.024,-.203],aft,.117,.386,m.inlay)
  if(frost){
    // Indexed insulated bin, held upright by two sliding guides.
    for(const s of signs){
      g.box(iron,[.236*s,3.749,0],[.09,.487,.142],cut*.4)
      g.box(m.trim,[.236*s,3.613,0],[.147,.282,.269],cut)
      g.beam(m.frame,[.561*s,3.517,.107],[.267*s,3.787,.063],.081,.073,cut*.62)
      g.box(m.frame,[.394*s,3.511,.065],[.422,.074,.314],cut*.43)
      g.box(m.tread,[.636*s,2.987,0],[.077,.532,.582],cut)
      stamp(a,m.panel,[.689*s,2.981,0],side(s),clip(.538,.44,[.079,.079,.032,.032]),.049,.011)
      if(fine) {
        vents(a,[.705*s,2.994,0],side(s),.409,.214,5,m.trim)
        bolt(a,[.235*s,3.629,.1345],front,.037)
        g.box(iron,[-.217*s,2.852,.443*s],[.241,.137,.053],.016)
        g.pipe(slip,[-.132*s,2.856,.478*s],[-.299*s,2.856,.478*s],.017,8)
      }
    }
    g.loft(m.inlay,[[2.571,.319,.494,.081],[2.728,.422,.634,.117],[3.291,.426,.641,.122],[3.509,.324,.575,.049]],[0,0,0],upright)
    for(const s of signs){
      const q:V=[0,3.027,s*.448],b=s===1?front:aft
      bezel(a,q,b,1.042,.571,.096,.078,.032,m.frame,m.panel)
      g.box(m.frame,[0,3.403,.341*s],[1.185,.081,.174],cut)
      g.box(zinc,[0,2.688,.406*s],[.932,.072,.073],cut*.49)
      if(fine){
        const plane=spot(q,b,0,0,-.01472)
        tag(a,spot(plane,b,-.247,.094,.004),b,.309,'isolation')
        number(a,'C12',spot(plane,b,.237,-.094),b,.144,m.inlay)
        bleed(a,spot(plane,b,-.391,.229),b,.073,.371,m.panel,salt)
        for(const j of signs){
          g.box(m.trim,[j*.383,3.373,s*.446],[.071,.139,.041],.009)
          bolt(a,[j*.383,3.362,s*.4665],b,.018)
        }
      }
    }
    g.box(m.frame,[0,2.603,0],[1.052,.099,.661],cut)
  }else if(dust) {
    // Braided slings cradle six salvage tubes. Tie sleeves are replaceable.
    for(const j of [-1,0,1])for(const i of [0,1]){
      const p:V=[0,2.729+.229*i,.234*j]
      const L=.81+.043*j-.021*i
      g.band(j===1&&i===1?rust:j===0?iron:scuff,p,-L,L,.113,.091,.006,n,across)
      if(fine)for(const s of signs)g.band(bitumen,p,-.127,-.09,.096,0,.003,n,side(s))
    }
    for(const s of signs) {
      const x=.559*s
      for(const j of signs) {
        const p:V=[x,3.162,.377*j]
        tendon(a,p,[.197*s,3.932,.151*j],.02)
        g.pipe(m.trim,p,[x,3.061,.377*j],.051,n)
      }
      g.box(m.frame,[x,2.584,0],[.141,.072,.814],cut*.51)
      for(const j of signs){
        g.box(iron,[x,2.839,.378*j],[.129,.558,.067],cut*.47)
        g.box(bluing,[x,3.131,.376*j],[.172,.126,.143],cut*.57)
        if(fine)bolt(a,[x,3.14,.4475*j],j>0?front:aft,.029)
      }
      g.box(m.tread,[x,3.106,0],[.132,.078,.747],cut)
      // Locator blocks chock all three pipes across each bearer. A pair
      // of steel tension bands clamps the bundle ahead of the lift frame.
      for(const j of signs){
        g.box(rubber,[x,2.635,.117*j],[.119,.074,.085],cut*.43)
        g.box(rubber,[x,3.055,.117*j],[.117,.061,.091],cut*.37)
        g.box(m.trim,[s*.31,2.846,j*.347],[.059,.254,.019])
        g.box(m.trim,[s*.31,2.844+j*.229,0],[.061,.018,.473])
        const z=j*.234
        const start=j>0?0:Math.PI
        for(const k of signs){
          const angle=start+(j===k?-Math.PI/2:0)
          g.turn(m.trim,[s*.31,k>0?2.958:2.729,z],[[-.03,.108],[-.03,.122],[.03,.122],[.03,.108]],fine?6:3,
            [across[0],across[2],[0,-1,0]],angle,angle+Math.PI/2)
        }
      }
      if(fine){
        for(const j of signs)bolt(a,[x,2.548,.287*j],underside,.024)
        patch(a,[x,2.891,.4115],front,.093,.193,rust)
        stamp(a,bluing,[.31*s,2.833,.372],front,clip(.109,.139,.025),.042,.005)
        pinhead(a,[.31*s,2.85,.372],front,.026)
        g.beam(iron,[.31*s,2.826,.388],[.31*s,2.716,.42],.04,.033,.005)
      }
    }
  }else{
    // Baled linen from the mill sits inside an open returnable cage.
    for(const s of signs){
      const x=.586*s
      for(const j of signs){
        const p:V=[x,3.296,.358*j]
        g.pipe(m.trim,p,[.197*s,3.925,.169*j],.032,fine?12:6)
        g.pipe(zinc,p,[x,2.598,.358*j],.027,n)
        g.band(iron,p,-.069,.047,.061,0,cut*.31,fine?12:6,upright)
        if(fine)bolt(a,[x,3.278,.416*j],j>0?front:aft,.023)
      }
      for(const y of [2.647,3.281])g.box(iron,[x,y,0],[.064,.059,.752],cut*.44)
      for(const q of signs){
        g.box(m.frame,[0,q===1?3.289:2.643,.358*s],[1.199,.073,.061],cut*.39)
      }
      for(let i=0;i<7;i++)g.pipe(iron,[(i-3)*.142,2.653,.356*s],[(i-3)*.142,3.287,.356*s],.012,6)
      // Sliding end gate, with a kick plate, toggle and a low diagonal
      // stay so a loose bale cannot slide through the short ends.
      g.beam(m.frame,[x,2.672,-.344],[x,3.26,.344],.041,.046,cut*.33)
      g.box(m.panel,[x,2.742,0],[.051,.177,.708],cut*.31)
      g.box(iron,[x,3.126,0],[.047,.045,.716],cut*.28)
      g.box(m.frame,[0,2.766,.371*s],[1.182,.122,.032],cut*.32)
      if(fine){
        const b=side(s)
        stamp(a,iron,[.64*s,3.133,.269],b,clip(.117,.186,.023),.054,.011)
        g.pipe(zinc,[.653*s,3.16,.296],[.653*s,3.16,.149],.024,8)
        bolt(a,[.64*s,3.096,.303],b,.018)
        tag(a,[.616*s,2.747,.042],b,.341,'lift')
        bleed(a,[.6115*s,2.782,.247],b,.038,.098,m.panel)
      }
      const p:V=[.264*s,2.875,.032*s]
      g.loft(s<0?m.tread:tone(m.inlay,carbon,.41),[[-.192,.218,.163,.047],[-.114,.273,.221,.063],[.228,.267,.234,.041],[.327,.18,.143,.049]],p,upright)
      for(const j of signs)g.box(gasket,add(p,[.119*j,.066,0]),[.053,.531,.561],cut)
    }
    g.box(m.panel,[0,2.641,0],[1.141,.102,.707],cut)
    if(fine){
      stamp(a,iron,[.221,2.927,.393],front,clip(.439,.197,.029),.052,.009)
      number(a,'R312',[.221,2.927,.393],front,.122)
    }
  }
  if(fine)braid(a,cubic([.208,4.05,-.472],[-.047,3.701,-.514],[-.361,3.893,-.407],[-.164,4.021,-.223]),.019,gasket)
}

/** Downward tram collector. Only the two copper shoes are live. Flexible
 * feeders pass around the moving joints rather than through the arms. */
function collector(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?18:8
  for(const s of signs) {
    const x=.646*s
    if(frost){
      plate(a,x,0,.601,.537)
      g.beam(m.frame,[x,4.493,0],[.371*s,4.271,0],.171,.281,cut)
    }else if(dust){
      const ring:V=[x,4.6,0]
      g.band(m.tread,ring,-.098,0,.219,0,.011,n,upright)
      g.band(m.trim,ring,-.141,-.062,.157,0,.009,n,upright)
      bushing(a,[x,4.499,0],[.486*s,4.138,0],.133,4,m.trim)
      g.band(iron,[.491*s,4.096,0],-.343,.338,.092,0,.009,n,front)
      if(fine)for(const j of signs)bolt(a,[x+.179*j,4.502,0],underside,.019)
    }else{
      plate(a,x,0,.482,1.098)
      for(const j of signs) {
        const p:V=[x,4.486,.271*j]
        bushing(a,p,[x,4.117,.271*j],.119,4,copperOxide)
        if(fine)g.box(zinc,[x,4.151,.271*j],[.137,.079,.143],.008)
      }
      g.box(m.frame,[x,4.091,0],[.241,.122,.899],cut)
    }
    const t:V=[.366*s,3.042,0]
    stamp(a,iron,add(t,[0,-.024,0]),underside,clip(.237,1.229,[.052,.052,.092,.092]),.121,.009)
    g.box(gasket,t,[.152,.092,1.136],cut*.3)
    g.box(bronze,add(t,[0,-.044,0]),[.107,.043,1.168],cut*.41)
    g.box(slip,add(t,[0,-.066,0]),[.077,.01,1.084],.003)
    if(fine)for(const j of signs){
      bolt(a,add(t,[.092,-.024,.49*j]),underside,.013)
      g.box(bluing,add(t,[.023*j,-.07,0]),[.006,.005,.903],.001)
      g.box(m.frame,[.367*s,3.161,.284*j],[.216,.162,.112],.021)
      pinhead(a,[.367*s,3.174,.34*j],j>0?front:aft,.035)
    }
  }
  if(frost) {
    // The polar carriage overhangs both pickup strips. A common trace
    // manifold feeds the two piston jackets below their cold-weather hood.
    g.loft(m.inlay,[[3.783,.287,.302,.081],[3.973,.42,.791,.097],[4.191,.462,.874,.119],[4.367,.392,.747,.072]],[0,0,0],upright)
    g.box(iron,[0,4.319,0],[1.502,.114,.862],cut)
    g.loft(m.panel,[[3.152,.262,.538,.063],[3.24,.411,.537,.09],[3.417,.371,.381,.067]],[0,0,0],upright)
  }else if(dust){
    // Exposed rewind drum behind the rear knuckle. The broad end of the
    // graphite shoe can be withdrawn from the left without removing the yoke.
    g.band(iron,[-.513,4.021,0],-.499,.473,.122,0,.017,n,front)
    g.band(m.tread,[-.512,4.053,0],-.193,.187,.237,0,.019,n,front)
    motor(a,[-.51,4.012,-.323],aft,.18,.258,m.inlay)
    g.box(m.trim,[-.527,3.899,.097],[.157,.334,.341],cut)
    g.band(iron,[-.101,3.199,0],-.393,.41,.076,0,.007,n,front)
  }
  for(const s of signs){
    const z=.239*s,b=s>0?front:aft
    if(dust)g.beam(iron,[-.537,4.047,z],[.581,4.103,z],.122,.106,cut*.48)
    else g.box(m.inlay,[0,4.065,z],[1.699,.154,.195],cut)
    g.box(m.tread,[0,3.172,z],[.956,.144,.159],cut)
    if(frost) {
      const shield:V=[0,4.122,.479*s]
      stamp(a,m.panel,shield,b,clip(1.397,.361,[.107,.047,.022,.057]),.117,.017)
      const nozzle=spot(shield,b,-.419,.013,.042)
      stamp(a,m.frame,nozzle,b,clip(.304,.247,.049),.064,.011)
      const p:V=[0,3.722,z]
      g.band(m.panel,p,-.139,.393,.194,0,.023,n,upright)
      g.band(m.frame,p,-.193,-.053,.208,.122,.012,n,upright)
      g.band(slip,p,-.531,-.127,.098,0,.012,n,upright)
      g.band(iron,p,-.479,-.388,.136,.052,.012,n,upright)
      for(const j of signs) {
        const x=.298*j
        g.pipe(m.trim,[x,4.039,z],[x,3.201,z],.04,n)
        g.band(m.inlay,[x,3.693,z],-.294,.234,.066,.03,.011,n,upright)
      }
      if(fine){
        vents(a,spot(shield,b,.209,.012,.021),b,.583,.176,4,m.inlay)
        bearing(a,nozzle,b,.092,iron)
        for(const j of signs)pinhead(a,spot(shield,b,.622*j,.047),b,.023)
        bleed(a,spot(shield,b,-.61,.044),b,.039,.103,m.panel,salt)
        for(let j=0;j<7;j++){
          const u=-.381+.033*j
          g.band(rubber,p,u,u+.022,.134,.093,.003,n,upright)
        }
        g.box(zinc,[0,3.872,.427*s],[.21,.198,.096],cut)
        bolt(a,[0,3.869,.475*s],b,.037)
      }
    } else if(dust) {
      // Single swept knuckle carries twin graphite runners.
      const toe:V=[-.132,3.187,z],elbow:V=[.861,3.527,z],head:V=[-.532,4.061,z]
      g.beam(iron,toe,elbow,.089,.129,cut*.66)
      g.beam(m.trim,elbow,head,.137,.112,cut*.61)
      for(const p of [toe,elbow,head]) {
        g.band(m.inlay,p,-.112,.107,.122,0,.014,n,b)
        if(fine)bearing(a,spot(p,b,0,0,.101),b,.079,scuff)
      }
      spring(a,[.741,3.509,z],[.381,4.043,z],.068,9,bluing)
      if(fine) {
        const v=.363*s
        g.pipe(zinc,[-.531,4.061,v],[.386,3.601,v],.026,8)
        g.pipe(zinc,[.386,3.601,v],[-.144,3.187,v],.024,8)
        g.pipe(iron,[.386,3.601,v],[.386,3.721,z],.041,8)
      }
    } else {
      // Opposite dogleg arms with a pair of tension springs.
      for(const j of signs) {
        const knee:V=[.704*j,3.58,z],foot:V=[.279*j,3.175,z],top:V=[.239*j,4.047,z]
        g.beam(m.panel,foot,knee,.107,.088,cut*.6)
        g.beam(m.trim,top,knee,.122,.121,cut*.6)
        for(const p of [knee,foot,top]){
          g.band(iron,p,-.092,.108,.087,0,.01,n,b)
          if(fine)bearing(a,spot(p,b,0,0,.104),b,.052,zinc)
        }
        spring(a,[.641*j,3.581,z],[.162*j,3.571,z],.047,7,m.inlay)
      }
      g.pipe(iron,[-.198,3.573,z],[.184,3.573,z],.043,n)
    }
    if(dust) {
      const q:V=[.229*s,3.171,.31*s]
      g.box(iron,q,[.115,.148,.137],cut*.44)
      const lead:V=[-.46,3.99,.289*s]
      braid(a,cubic(lead,[-.761,3.63,.432*s],[-.067,3.497,.517*s],q),.034,gasket)
      if(fine) {
        g.pipe(bronzePatina,[.216*s,3.173,.294*s],[.363*s,3.137,.221*s],.029,n)
        if(s===1)bearing(a,[-.509,4.027,.461],front,.09,zinc)
      }
    }else if(frost) {
      const p:V=[.57*s,3.91,.214*s]
      g.box(iron,p,[.219,.167,.163],cut*.56)
      braid(a,cubic(p,[.831*s,3.843,.427*s],[.732*s,3.372,.317*s],[.369*s,3.212,.228*s]),.043,bitumen)
      if(fine)g.pipe(zinc,[.579*s,3.912,.129*s],[.551*s,3.913,.301*s],.063,9)
    }else if(fine) {
      const p:V=[.611*s,4.09,.369*s],q:V=[.356*s,3.138,.378*s]
      g.box(iron,q,[.131,.11,.135],.018)
      braid(a,cubic(p,add(p,[.268*s,-.327,.286*s]),add(q,[.329*s,.138,.281*s]),q),.031,gasket)
      braid(a,cubic(add(p,[.061*s,0,0]),add(p,[.351*s,-.311,.315*s]),add(q,[.389*s,.129,.321*s]),add(q,[.046*s,0,0])),.019,bronzePatina)
      bolt(a,[.354*s,3.14,.4455*s],b,.031)
      for(const j of signs)bolt(a,[.77*j,4.061,.3365*s],b,.026)
    }
  }
  g.box(m.inlay,[0,3.171,0],[.193,.117,.684],cut)
}


export const material=[
  hang('parcel-traveller',[2.6,1.23,2.53],[[-1.036,0],[1.036,0]],'Extend the trolley beam across a transfer hall. Reserve the floor directly below the transported goods.',[0,.345,.345,.146],traveller,
    signs.map(s=>socket(s<0?'west-rail':'east-rail',[1.3*s,4.194,0],[s,0,0]))),
  hang('tram-contactor',[1.98,1.28,2.967],[[-.646,0],[.646,0]],'Centre the copper skids above a parked tram. Align the two roof strips 732 mm apart.',[.642,.821,.821,.213],collector,
    signs.map(s=>socket(s<0?'neutral':'live',[.366*s,2.971,0],[0,-1,0]))),
  hang('delivery-conveyor',[3.422,1.73,3.221],signs.flatMap(s=>signs.map((j):[number,number]=>[1.091*s,.456*j])),'Place consecutive 3.422 m sections on an elevated goods line. Fit the host transition rollers at each seam.',[0,.187,.51,.141],conveyor,
    signs.map(s=>socket(s<0?'roller-in':'roller-out',[1.711*s,3.38,.456],[s,0,0]))),
]
