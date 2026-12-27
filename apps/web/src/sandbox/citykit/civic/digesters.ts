import { formedTube, gland, metal, milled } from '../../port/metalwork'
import { type V, Y, add, roll, tau } from '../../vessel/geometry'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { blackened, bolt, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { fern, scatter, soil, spiral } from './botany.ts'
import { noise, rust, seep, stepWear } from './wear.ts'

const forge=metal.satin(0x464c4b)
const iron=metal.satin(0x57534e)
const oak=metal.grit(0x775740)
const char=metal.grit(0x4c3e32)
const tar=metal.carbon(0x272b29)
const water=metal.glass(0x384835)
const blue=metal.enamel(0x467383)
const alloy=metal.satin(0x788991)
const ceramic=metal.ceramic(0x8f9d9e)
const clinker=metal.grit(0x81533f)
const rusted=metal.enamel(0x995338)
const tea=metal.grit(0x413426)
const drain:V=[-.069,0,-.043]

// All centres are axle positions. The radius is measured from the crown.
const polar=(a:number,r:number,x=0):V=>[x,r*Math.cos(a),r*Math.sin(a)]
function crank(job:Job,at:V,r:number,angle:number) {
  const {g,m,fine}=job
  const end=add(at,polar(angle,r))
  g.band(forge,at,-.114,.043,.084,0,.011,12)
  g.band(m.trim,at,.029,.069,.051,0,.005,8)
  g.beam(m.accent,add(at,polar(angle,-r*.24)),end,.049,.061,.009)
  g.band(blackened,end,-.039,.109,.046,0,.008,10)
  g.turn(rubber,end,[[.059,.028],[.072,.044],[.096,.041],[.117,.036],
    [.163,.034],[.177,.041],[.189,.036],[.193,.025],[.193,0]],fine?12:8)
  if(fine)for(let j=0;j<5;j++)g.band(forge,end,.104+j*.014,.11+j*.014,.038,.031,0,8)
}

// Coopered hot bed. The staves flare at the bilge and draw back to two
// narrower heads. Open seams look into a continuous charred inner lining.
function cask(job:Job) {
  const {g,m,fine}=job
  const c:V=[-.124,.971,-.018]
  const n=fine?36:18
  const p=(x:number,a=0,r=0)=>add(c,polar(a,r,x))
  const radius=(x:number)=>.547-.224*x*x
  g.pipe(iron,p(-.962),p(1.043),.089,12)
  g.turn(char,c,[[-.711,0],[-.711,.396],[-.629,.433],[-.321,.507],
    [0,.523],[.321,.507],[.629,.433],[.711,.396],[.711,0]],n)
  for(let i=0;i<18;i++) {
    const a=tau*i/18
    // One station at each hoop and a thinner return to the lining.
    for(let j=0;j<6;j++) {
      const x=(j-3)*.235,y=x+.235
      const skin=tint(i%7===0?char:oak,.777+.332*noise(i+1.337))
      g.turn(skin,c,[[x,radius(x)-.053],[x,radius(x)],[y,radius(y)],[y,radius(y)-.053]],
        fine?3:1,undefined,a-.167,a+.167,true)
    }
  }
  for(const s of signs) {
    const x=c[0]+s*.828
    for(const u of [.237,.616]) {
      const r=radius(u)+.018
      g.band(u>.3?forge:m.panel,c,s*u-.049,s*u+.049,r,r-.053,.007,n)
      for(let j=0;j<(fine?9:3);j++) {
        const a=j*tau/(fine?9:3)+.211
        g.pipe(oxide,p(s*u,a,r-.018),p(s*u,a,r+.014),.017,6)
      }
      const a=1.014
      g.box(forge,p(s*u,a,r+.014),[.121,.072,.117],.014,roll(a))
      g.pipe(zinc,p(s*u,a-.135,r+.046),p(s*u,a+.121,r+.046),.014,7)
    }
    g.band(forge,c,s*.703-.037,s*.703+.037,.449,.386,.009,n)
    g.band(iron,c,s*.732-.036,s*.732+.036,.193,.082,.013,12)
    for(let j=0;j<6;j++) {
      const a=tau*j/6+.19
      g.beam(m.panel,p(s*.718,a,.121),p(s*.716,a+.087,.419),.066,.061,.005)
      if(fine)g.pipe(brass,p(s*.718,a,.165),p(s*.781,a,.165),.019,6)
    }
    for(const d of signs) {
      const z=d*.467
      const foot:V=[x,.112,z], axle:V=[x,.963,-.022]
      g.beam(tint(oak,.77+d*.124),foot,axle,.139,.151+.005*d,.013)
      g.beam(forge,foot,[x,.281,z*.814],.161,.181,.009)
      g.box(forge,[x,.131,z],[.273,.078,.222],.011)
      if(fine)for(const k of signs)fastener(g,[x+k*.104,.17,z+.058*d],.017,true)
    }
    g.beam(forge,[x,.374,-.353],[x,.381,.367],.083,.099)
    g.band(tar,[x,.971,-.018],-.083,.083,.151,.081,.017,12)
    g.band(oxide,[x,.971,-.018],-.094,.094,.107,.074,.008,12)
    slab(g,char,[x,.067,0],.306,.134,1.262,.042)
    if(fine) {
      for(const d of signs)g.pipe(iron,[x-.093,.38,d*.299],[x+.09,.38,d*.299],.032,6)
      seep(job,[x,.116,.631],.188,.071,4+s,rust)
    }
  }
  // Timber chute and removable settling screen over the drain.
  for(const d of signs)g.box(oak,[-.109,.098,d*.363],[1.877,.116,.138],.011)
  g.band(tar,drain,0,.193,.162,0,.024,13,vertical)
  slab(g,forge,[-.116,.168,.121],1.427,.099,1.044,.119)
  slab(g,soil,[-.126,.213,.147],1.323,.037,.926,.081)
  for(let j=0;j<9;j++) {
    const x=-.61+j*.123
    g.box(iron,[x,.236,.497],[.076,.04,.257],.007)
    if(j%2===0)fern(job,[x,.231,.312],.128,.092,spiral*j)
    if(fine)scatter(job,[x,.2315,.387],.104,1.11*j+.688,16)
  }
  milled(g,tar,[-.12,.979,.499],.414,.441,.114,.067,.022,3)
  milled(g,m.panel,[-.121,.979,.556],.381,.399,.077,.048,.013,3)
  milled(g,iron,[-.12,.972,.595],.301,.253,.023,.029,.006,2)
  stamp(g,'A21',[-.12,.981,.605],.081,chalk)
  for(const s of signs) {
    const x=-.12+.128*s
    g.pipe(oxide,[x-.066,1.152,.599],[x+.064,1.152,.599],.024,9)
    g.box(brass,[x,.799,.581],[.057,.122,.051],.009)
    formedTube(g,bolt,[[x-.019,.77,.58],[x-.019,.851,.639],[x+.019,.851,.639],[x+.019,.766,.579]],.008,.014,6)
    if(fine)seep(job,[x,.892,.6065],.043,.031,.711*s)
  }
  g.band(forge,c,.881,1.024,.176,0,.023,14)
  for(const s of signs)g.band(oxide,c,.955+s*.039,.971+s*.039,.183,.15,.005,16)
  crank(job,[.923,.971,-.018],.311,2.389)
  // Hot seepage is drawn off into a standpipe, independent of the shaft.
  const well:V=[-.664,0,.431]
  g.turn(oxide,well,[[.153,.083],[.319,.112],[.517,.098],[.61,.071],[.64,.036],[.641,0]],13,vertical)
  for(const y of [.308,.536])g.band(forge,well,y,y+.039,.123,.087,.007,14,vertical)
  formedTube(g,brass,[[-.693,.578,.429],[-.791,.573,.498],[-.934,.611,.394],[-.952,.582,.244]],.019,.047,7)
  g.band(iron,[-.664,.417,.529],-.031,.031,.066,0,.011,12,forward)
  g.band(chalk,[-.664,.417,.529],.019,.039,.052,0,.003,12,forward)
  g.pipe(m.accent,[-.674,.411,.568],[-.626,.446,.568],.005,5)
  for(const x of [-.952,.704]) {
    g.box(iron,[x,.539,.222],[.19,.187,.183],.023)
    g.box(m.panel,[x,.579,.316],[.15,.049,.023],.008)
    if(fine)for(const d of signs)fastener(g,[x+d*.061,.515,.3135],.018)
  }
  if(fine) {
    for(let j=0;j<17;j++) {
      const a=tau*(j+.5)/17
      g.pipe(zinc,p(-.703,a,.413),p(-.754,a,.413),.013,6)
    }
    stepWear(job,[-.954,.134,.508],.198,.087,1.667)
    for(let j=0;j<9;j++)g.box(oxide,[-.535+.119*j,.166,.647],[.069,.027,.016],.004)
  }
}

const brass=metal.turned(0x967351)


// Ice. A compact spherical digester runs between two stub shafts. The
// brine exchanger stays fixed behind the headstock. Both lines enter the
// rotating body through the left trunnion so nothing crosses the sweep.
function heatRecovery(job:Job) {
  const {g,m,fine}=job
  const c:V=[.157,.921,-.039]
  const n=fine?34:18
  const p=(x:number,a=0,r=0)=>add(c,polar(a,r,x))
  g.turn(blue,c,[[-.621,0],[-.597,.204],[-.449,.418],[-.21,.551],[0,.591],[.21,.551],
    [.449,.418],[.597,.204],[.621,0]],n)
  const radius=(x:number)=>Math.sqrt(.628**2-x*x)
  // A split shell exposes the compressible dark seal between lobes. Each
  // crescent has its own return into the main pressure vessel.
  for(const s of signs) {
    const xs=[.086,.188,.296,.386,.472,.527,.561].map(k=>k*s).sort((x,y)=>x-y)
    const profile: [number,number][]=[[xs[0],radius(xs[0])-.086]]
    for(const x of xs)profile.push([x,radius(x)])
    profile.push([xs[6],radius(xs[6])-.086])
    g.turn(m.panel,c,profile,n)
    g.band(alloy,c,s*.112-.022,s*.112+.022,.63,.584,.007,n)
    g.band(m.inlay,c,s*.526-.037,s*.526+.037,.393,.233,.017,n)
    g.band(m.frame,c,s*.581-.074,s*.581+.074,.249,.126,.024,n)
    g.band(blue,c,s*.64-.123,s*.64+.123,.149,0,.009,16)
    for(let j=0;j<9;j++) {
      const a=tau*j/9+.171
      g.box(m.frame,p(s*.516,a,.386),[.121,.036,.046],.01,roll(a))
      if(fine)g.pipe(zinc,p(s*.516,a,.392),p(s*.516,a,.421),.017,6)
    }
  }
  g.band(blackened,c,-.081,.081,.616,.537,.012,n)
  for(let j=0;j<17;j++) {
    const a=tau*j/17
    g.box(ceramic,p(0,a,.617),[.132,.039,.147],.011,roll(a))
    if(fine)g.box(blue,p(0,a,.634),[.086,.022,.059],.005,roll(a))
  }

  // Quarter-turn pressure door and scalloped dog ring at the equator.
  const d=add(c,[0,0,.55])
  g.turn(m.frame,d,[[-.06,.142],[-.038,.284],[.041,.321],[.079,.294],[.081,.193],[.067,0]],n,forward)
  g.band(m.trim,d,.074,.113,.263,.207,.009,n,forward)
  g.band(m.inlay,d,.062,.136,.189,0,.017,n,forward)
  g.band(m.glass,d,.129,.148,.139,0,.007,n,forward)
  for(let j=0;j<8;j++) {
    const a=tau*j/8
    const r=(u:number,z:number):V=>add(d,[Math.cos(a)*u,Math.sin(a)*u,z])
    g.beam(j===1?m.accent:alloy,r(.175,.113),r(.297,.083),.044,.053,.009)
    if(fine)fastener(g,r(.242,.119),.014)
  }
  stamp(g,'B1',add(d,[0,0,.147]),.093,m.signal)
  g.box(blue,add(d,[-.306,0,.008]),[.162,.292,.164],.034)
  g.pipe(m.trim,add(d,[-.323,-.185,.079]),add(d,[-.323,.185,.079]),.033,10)
  // Crank side cheek is a single cast yoke extending down to its skid.
  for(const s of signs) {
    const x=.157+s*.669
    g.loft(m.inlay,[[.076,.424,.103,.064],[.247,.33,.103,.058],[.712,.167,.068,.026],
      [.874,.149,.071,.039],[.961,.089,.061,.021]],[x,0,-.039],vertical)
    g.band(m.frame,[x,.921,-.039],-.087,.087,.184,0,.011,14)
    for(const z of [-.281,.202])g.beam(alloy,[x,.156,z],[x,.681,-.048],.078,.097+.007*z,.011)
  }
  crank(job,[.948,.921,-.039],.338,2.105)

  // Wet plenum, drain cover, and a replaceable counterflow cartridge.
  slab(g,m.frame,[-.091,.063,-.031],2.151,.126,1.097,.212)
  slab(g,blue,[-.067,.139,-.037],2.043,.098,1.029,.144)
  g.band(blackened,drain,.154,.201,.172,0,.012,15,vertical)
  for(let j=0;j<9;j++)g.box(alloy,[.148+(j-4)*.119,.186,.254],[.066,.026,.371],.009)
  const h:V=[-.856,0,-.139]
  g.turn(blue,h,[[.093,.266],[.324,.259],[.513,.226],[1.114,.205],[1.25,.231],
    [1.389,.172],[1.431,.127],[1.443,0]],n,vertical)
  for(const y of [.281,1.207])g.band(m.trim,h,y-.044,y+.046,.268,.211,.013,n,vertical)
  for(let i=0;i<11;i++) {
    const y=.472+.063*i
    g.band(i%3===0?alloy:m.frame,h,y,y+.044,.277,.183,.007,fine?20:10,vertical)
  }
  g.band(m.frame,h,1.391,1.521,.146,0,.019,12,vertical)
  g.band(m.accent,h,1.448,1.488,.152,.132,.006,12,vertical)
  for(const s of signs) {
    const z=-.169+s*.127
    formedTube(g,blue,[[-.851,1.294,z],[-.547,1.29,z],[-.544,.971,z],[-.483,.921,-.039]],.033,.079,10)
    if(fine)gland(g,[-.544,1.084,z],Y,.034,10)
  }
  g.box(m.panel,[-.852,.764,.171],[.413,.616,.179],.048)
  milled(g,m.frame,[-.852,.789,.261],.354,.398,.056,.044,.013,2)
  milled(g,m.glass,[-.852,.84,.29],.291,.169,.029,.016,.006,2)
  stamp(g,'C12',[-.862,.844,.303],.068,m.glow)
  for(let i=0;i<3;i++)g.pipe(i===1?m.accent:alloy,[-.938+.084*i,.68,.274],[-.938+.084*i,.68,.311],.028,8)
  cord(g,cable,[-.925,.501,.163],[-.94,.214,.429],[-.678,.341,.442],[-.72,.14,.269],.019,12)
  formedTube(g,alloy,[[-.853,.268,-.061],[-1.079,.296,.131],[-1.079,1.228,.131],[-.854,1.242,-.026]],.021,.089,8)
  for(const y of [.331,.922,1.086])g.band(m.inlay,[-1.079,0,.131],y,y+.074,.039,0,.008,9,vertical)
  // Finite bands follow the shell curvature. Axial spacing shows the
  // position of the heaters under the removable insulation.
  for(const s of signs) {
    const u=.307*s
    g.turn(alloy,c,[[u-.021,radius(u-.021)-.018],[u-.021,radius(u-.021)+.008],
      [u+.021,radius(u+.021)+.008],[u+.021,radius(u+.021)-.018]],n)
    for(let i=0;i<6;i++) {
      const a=tau*i/6+.174
      g.box(blue,p(u,a,radius(u)+.003),[.071,.039,.098],.006,roll(a))
      if(fine)g.pipe(m.trim,p(u,a,radius(u)+.011),p(u,a,radius(u)+.031),.013,6)
    }
  }
  if(fine) {
    for(const x of [-1.013,-.69])for(const y of [.534,.993])fastener(g,[x,y,.2605],.017)
    for(let j=0;j<6;j++)g.box(m.trim,[-.321+j*.127,.106,.514],[.084,.069,.033],.009)
    seep(job,[-.831,.577,.2605],.213,.091,.741)
  }
}


// Dry districts save the dust fraction for mulch. The screened barrel
// sits above the wet chamber, geared to turn the opposite way. A wind
// cowl and a sloped launder keep fines over the drain pan.
function separator(job:Job) {
  const {g,m,fine}=job
  const n=fine?22:12
  const high:V=[-.591,1.116,-.137],low:V=[.408,.761,-.137]
  function drum(c:V,w:number,r:number,screen:boolean) {
    const count=screen?10:7
    const at=(x:number,a=0,d=0)=>add(c,polar(a,d,x))
    const angle=tau/count
    const h=r*Math.cos(angle/2)
    g.turn(screen?tea:m.inlay,c,[[-w-.038,0],[-w-.038,.491*r],[-w,r-.025],[w,r-.025],
      [w+.037,.614*r],[w+.037,0]],count,undefined,0,tau,true)
    for(let j=0;j<count;j++) {
      const a=angle*(j+.5)
      if(screen) {
        g.box(oxide,at(0,a,h),[w*2,.035,.046],.004,roll(a))
        for(let k=0;k<(fine?8:4);k++) {
          const x=w*((k+.48)/(fine?4:2)-1)
          g.box(tint(brass,.76+.317*noise(j+k)),at(x,a,h-.003),[fine?.018:.032,.024,.21],0,roll(a))
        }
      } else {
        g.box(tint(j===3?m.inlay:clinker,.847+.253*noise(j)),at(0,a,h),[w*1.994,.044,.386],.011,roll(a))
        if(fine)for(const d of signs)g.box(oxide,at(.174*d,a,h+.021),[.107,.017,.244],.006,roll(a))
      }
    }
    for(const s of signs) {
      g.band(m.frame,c,s*w-.043,s*w+.043,r+.013,r-.101,.011,n)
      g.band(oxide,c,s*w-.017,s*w+.017,r+.025,r-.031,.005,n)
      g.band(forge,c,s*(w+.033)-.034,s*(w+.033)+.034,r*.534,0,.009,10)
      for(let j=0;j<6;j++)g.beam(rusted,at(w*s,tau*j/6,.157),at((w+.014)*s,tau*j/6+.101,r-.017),.04,.047)
    }
    const door:V=at(0,Math.PI*.5,h-.006)
    const dz=screen?.037:.048
    milled(g,forge,door,w*1.631,.339,dz*2,.047,.011,2)
    milled(g,screen?m.inlay:rusted,add(door,[0,0,dz]),1.457*w,.281,.046,.032,.008,2)
    stamp(g,screen?'C1':'C2',add(door,[0,0,dz+.022]),.086,chalk)
    for(const s of signs) {
      const u=add(door,[s*w*.562,0,dz+.028])
      g.pipe(brass,add(u,[0,-.112,0]),add(u,[0,.079,0]),.013,7)
      g.box(blackened,add(u,[0,-.089,.009]),[.061,.048,.033],.006)
      if(fine)fastener(g,add(u,[0,-.089,.025]),.01)
    }
  }
  drum(high,.326,.368,true)
  drum(low,.394,.458,false)
  g.pipe(iron,[-1.139,1.116,-.137],[-.047,1.116,-.137],.06,10)
  g.pipe(iron,[-.214,.761,-.137],[.964,.761,-.137],.078,10)
  const x=-.126
  for(const c of [high,low]) {
    const axis:V=[x,c[1],c[2]]
    g.band(brass,axis,-.042,.042,.161,0,.006,16)
    g.band(m.frame,axis,-.063,.063,.08,.037,.011,8)
    for(let j=0;j<12;j++) {
      const a=tau*(j+(c===high?.5:0))/12
      g.box(oxide,add(axis,polar(a,.173)),[.079,.044,.032],0,roll(a))
    }
  }
  for(const x of [-1.051,-.123,.891]) {
    const h=x<0?1.116:.761
    slab(g,m.frame,[x,.043,.004],.189,.086,1.101,.037)
    for(const s of signs) {
      const a:V=[x,.051,s*.44],b:V=[x,h,-.137]
      g.beam(rusted,a,b,.076,.072+.003*s,.011)
      g.pipe(oxide,[x,.126,s*.414],[x,h-.014,-.141],.026,8)
      g.box(beamStock,[x,.122,s*.413],[.121,.133,.172],.017)
    }
    g.band(forge,[x,h,-.137],-.065,.065,.121,.054,.012,12)
  }
  crank(job,[.976,.761,-.137],.337,2.172)

  // Deep, sloped chute catches light fractions under the screen.
  g.loft(m.inlay,[[-1.073,.039,.384,.018,.531],[-.891,.046,.352,.023,.416],
    [-.214,.039,.347,.031,.152],[.761,.03,.327,.021,.119]],[0,0,.03])
  for(const z of [-.233,.285])g.beam(oxide,[-1.077,.598,z],[-.096,.254,z],.074,.078,.009)
  slab(g,tar,[-.062,.07,.323],1.589,.092,.712,.12)
  g.band(forge,drain,.014,.157,.133,0,.012,11,vertical)
  slab(g,clinker,[.144,.104,.452],1.091,.184,.408,.058)
  slab(g,water,[.151,.189,.447],.989,.029,.329,.036)
  for(let j=0;j<6;j++) {
    const x=-.275+j*.169
    g.box(m.frame,[x,.209,.441],[.051,.037,.351],.009)
    if(fine)scatter(job,[x,.2035,.491],.084,1.36*j+.117,17,.922)
  }
  // Gearcase bracket spans both centres. An inspection gap exposes
  // the actual mesh and leaves room for a grease line at each bearing.
  g.box(m.inlay,[-.043,.954,-.134],[.074,.533,.211],.026)
  for(const y of [.761,1.116]) {
    g.band(iron,[-.034,y,-.137],-.063,.017,.102,0,.007,12)
    g.pipe(brass,[-.071,y,-.081],[-.071,y,.065],.019,8)
  }
  g.box(m.frame,[-.121,.847,.144],[.149,.117,.174],.012)
  cord(g,cable,[-.102,.867,.134],[-.018,.646,.223],[-.293,.517,.341],[-.131,.159,.393],.021,10)
  for(const x of [-1.049,-.123,.891]) {
    const z=x>.1?.171:.196
    g.beam(beamStock,[x,.327,-.354],[x,.333,.364],.05,.098,.009)
    g.band(oxide,[x,.332,.311],-.084,.086,.046,0,.006,8)
    g.pipe(beamStock,[x,.602,z-.13],[x,.116,.416],.022,8)
  }
  // Sheet wind cowl, open toward the small hatch.
  for(const x of [-1.059,-.112]) {
    g.beam(m.inlay,[x,.15,-.419],[x,1.499,-.534],.061,.057)
    g.beam(forge,[x,.611,-.453],[x,1.111,-.139],.059,.052)
  }
  g.box(rusted,[-.588,1.368,-.535],[1.053,.314,.039],.009)
  g.box(oxide,[-.587,1.522,-.397],[1.113,.031,.362],.007,roll(-.127))
  if(fine) {
    for(let i=0;i<14;i++)g.box(brass,[-1.071+.074*i,1.538,-.397],[.023,.017,.366],0,roll(-.127))
    g.box(forge,[-.648,.173,.483],[.354,.201,.069],.011)
    for(let j=0;j<5;j++)g.box(iron,[-.648,.112+j*.035,.527],[.321,.028,.081],.005)
    stepWear(job,[.111,.196,.625],.431,.026,1.918)
  }
}

const beamStock=metal.carbon(0x524443)
export function tumbler(job:Job) {
  if(job.ice)heatRecovery(job)
  else if(job.dry)separator(job)
  else cask(job)
}
