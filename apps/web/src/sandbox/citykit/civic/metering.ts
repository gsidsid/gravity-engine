import { formedTube, gland, metal, milled } from '../../port/metalwork'
import { type V, X, add, tau, tilt } from '../../vessel/geometry'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { blackened, cord, fastener, oxide, stamp, tint, zinc } from './joinery.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains, verdigris } from './mineral.ts'

const iron=metal.satin(0x515653)
const copper=metal.satin(0x927458)
const casing=metal.enamel(0x485f52)
const grease=metal.carbon(0x262c2c)
const cold=metal.enamel(0x416379)
const grey=metal.satin(0x6f7c81)
const brick=metal.enamel(0x894931)
const fired=metal.grit(0x7f543f)
const dark=metal.satin(0x3d4344)
const amber=metal.glass(0x4a3920)
const basalt=metal.grit(0x4d4a44)
const floor:V=[0,0,0]

// Fixed utility interface. The return enters from below, the last flange
// of the processed line seals on the rear connection plane at z = -.321.
function outlet({g,fine}:Job) {
  const p:V=[0,.717,-.321]
  const n=fine?18:10
  g.band(iron,p,0,.049,.106,.047,.007,n,forward)
  g.band(grease,p,.003,.129,.072,.031,.008,n,forward)
  g.band(copper,p,.054,.087,.081,.069,.005,n,forward)
  if(fine)for(let i=0;i<8;i++) {
    const a=tau*i/8
    const q:V=[.087*Math.cos(a),.717+.087*Math.sin(a),-.313]
    g.pipe(zinc,q,add(q,[0,0,.054]),.01,6)
  }
}

// Remanufactured orchard pump. The progressively taller casing is
// relieved around the impeller, ending in a tangent discharge neck.
// The three metering columns sit between feed and drain headers.
function centrifugal(job:Job) {
  const {g,m,fine}=job
  const n=fine?24:12
  slab(g,grease,[-.044,.042,-.013],1.423,.084,.513,.074)
  slab(g,casing,[-.399,.104,.021],.632,.083,.518,.047)
  const o:V=[-.394,.431,-.047]
  const at=(a:number,r:number,z:number):V=>add(o,[Math.cos(a)*r,Math.sin(a)*r,z])
  g.turn(casing,o,[[-.254,0],[-.236,.192],[-.144,.206],[-.112,.291],[.099,.294],
    [.177,.249],[.203,.229],[.206,0]],n,forward)
  for(let i=0;i<17;i++) {
    const a=tau*i/17-.954,b=tau*(i+.974)/17-.954
    const r=.289+i*.0037
    g.turn(tint(casing,.941+.074*Math.sin(i)),o,[[-.096,.224],[-.096,r],[.098,r],[.098,.221]],
      3,forward,a,b)
    if(fine&&i%2===1)g.beam(iron,at(a,.226,.146),at(a+.073,r,.043),.019,.031)
  }
  g.band(iron,o,.143,.181,.286,.243,.007,n,forward)
  g.band(copper,o,.178,.207,.237,.194,.006,n,forward)
  g.band(m.frame,o,.192,.271,.143,0,.015,n,forward)
  spigot(job,add(o,[0,0,.259]),.114,false)
  for(let i=0;i<10;i++) {
    const a=tau*i/10+.13
    g.beam(casing,at(a,.123,.241),at(a+.252,.217,.183),.027,.041,.004)
    if(fine)fastener(g,at(a,.264,.181),.017)
  }
  g.pipe(casing,[-.456,.531,-.074],[-.516,.792,-.177],.098,11)
  formedTube(g,iron,[[-.517,.674,-.152],[-.517,.757,-.213],[.634,.717,-.211],[.636,.132,-.142]],.071,.079,10)
  g.pipe(oxide,[-.267,.177,-.092],[.719,.174,-.046],.073,11)
  g.band(dark,floor,.042,.235,.092,0,.009,10,vertical)
  for(let i=0;i<3;i++) {
    const x=.047+.225*i
    const p:V=[x,0,.054]
    formedTube(g,copper,[[x,.172,-.066],[x,.174,.054],[x,.718,.054],[x,.727,-.206]],.044,.073,8)
    g.band(amber,p,.197,.478,.066,0,.007,13,vertical)
    for(const y of [.185,.433,.613])g.band(iron,p,y,y+.067,.077,.041,.008,12,vertical)
    g.band(casing,p,.485,.591,.091,0,.011,10,vertical)
    g.pipe(steel,[x,.536,.063],[x,.536,.181],.039,9)
    handwheel(job,[x,.536,.222],.091,5)
    dial(job,[x,.776,.049],.077)
    if(fine) {
      for(let j=0;j<7;j++)g.box(j===2?m.accent:zinc,[x+.006,.265+.023*j,.119],[.039-.011*(j%2),.009,.009])
      gland(g,[x,.724,-.051],[0,0,1],.045,10)
    }
  }
  g.box(iron,[.279,.136,.026],[.82,.166,.191],.026)
  for(let i=0;i<3;i++)tag(job,[.047+.225*i,.141,.124],'A'+(i+1),.171)
  if(fine) {
    for(const s of signs)fastener(g,[-.394+.241*s,.1455,.203],.021,true)
    stains(job,[.207,.201,.1215],.197,.131,.199,verdigris)
    gland(g,[-.234,.747,-.213],X,.074,14)
  }
}
const steel=metal.satin(0x797d77)


// A bank of horizontal heated injection cartridges. The left-hand
// isolators unseat individually, leaving the other two loops in service.
function dosing(job:Job) {
  const {g,m,fine}=job
  const n=fine?16:9
  slab(g,m.frame,[.04,.061,-.021],1.427,.122,.516,.067)
  g.loft(cold,[[.069,.226,.163,.044],[.33,.176,.137,.03],[.713,.144,.154,.037,-.052],
    [.862,.209,.146,.059]],[.536,0,-.009],vertical)
  g.loft(grey,[[-.623,.089,.111,.033,.023],[-.47,.19,.141,.061],[.314,.224,.116,.051],[.594,.157,.136,.041]],[0,.444,-.163])
  g.band(iron,floor,.067,.183,.093,0,.016,11,vertical)
  g.pipe(cold,[.544,.717,-.191],[0,.717,-.197],.073,10)
  for(let j=0;j<3;j++) {
    const y=.226+j*.243
    const o:V=[0,y,.021]
    const end=-.357-j*.081
    g.turn(m.frame,o,[[end-.123,0],[end-.123,.081],[end-.044,.105],[.33,.101],[.387,.078],[.443,.081],[.443,0]],n)
    g.band(m.panel,o,end+.091,.232,.109,.076,.012,n)
    for(let k=0;k<6;k++) {
      const x=.217+.022*k
      g.band(k===2?m.inlay:grey,o,x,x+.014,.118,.084,.003,n)
    }
    g.band(cold,o,end-.066,end+.108,.113,0,.014,n)
    g.box(m.frame,[end,y,.138],[.193,.161,.129],.031)
    g.band(m.trim,[end,y,.201],-.016,.037,.079,0,.007,12,forward)
    g.band(m.tread,[end,y,.227],.004,.076,.067,0,.007,9,forward)
    g.box(j===1?m.accent:porcelain,[end,y,.303],[.101,.018,.014],.004,tilt(j*.743+.254))
    g.box(m.glass,[-.053,y,.134],[.387,.093,.029],.013)
    stamp(g,'B'+(j+1),[-.177,y,.148],.054,m.signal)
    for(let i=0;i<7;i++)g.box(i<=j+2?m.glow:grey,[-.086+.029*i,y,.149],[.014,.041,.009])
    if(fine) {
      for(let k=0;k<4;k++) {
        const a=tau*k/4+.79
        fastener(g,[end+.076*Math.sin(a),y+.06*Math.cos(a),.2025],.01)
      }
      g.band(blackened,o,end+.129,end+.149,.113,.089,.005,n)
    }
  }
  // A delivery line rises into each metering head behind the control knob.
  for(let j=0;j<3;j++) {
    const x=-.36-j*.081,y=.226+j*.243
    const z=-.197+j*.056
    formedTube(g,grey,[[x,y,.003],[x-.129,y,z],[x-.128,.136,z]],.026,.056,8)
    g.pipe(iron,[x-.128,.067,z],[x-.128,.161,z],.044,10)
  }
  g.box(cold,[-.588,.157,-.084],[.233,.139,.181],.023)
  g.box(m.inlay,[-.012,.088,.221],[1.181,.091,.068],.011)
  if(fine)for(let j=0;j<11;j++)g.box(blackened,[-.526+j*.103,.093,.256],[.067,.041,.017])
  milled(g,m.panel,[.526,.473,.177],.333,.679,.156,.061,.021,3)
  g.box(cold,[.526,.353,.255],[.274,.296,.033],.021)
  dial(job,[.523,.624,.261],.111)
  for(let j=0;j<6;j++)g.box(steel,[.528,.253+.035*j,.273],[.197,.017,.021])
  slab(g,m.frame,[.493,.851,-.071],.441,.116,.411,.071)
  formedTube(g,m.trim,[[.522,.783,.014],[.532,.854,-.157],[-.39,.851,-.153],[-.412,.714,-.061]],.031,.077,9)
  if(fine) {
    stains(job,[.416,.781,.255],.074,.221,1.239,saltRime)
    for(let i=0;i<7;i++)g.box(cold,[.351+.046*i,.906,-.076],[.023,.023,.196])
  }
}
const porcelain=metal.ceramic(0x98a5ac)

// Dust-laden recirculate is settled through a replaceable ceramic pot
// before the three-way metering head. The dry side uses external loops
// so the elbows can be knocked free of sediment.
function settler(job:Job) {
  const {g,m,fine}=job
  const n=fine?19:10
  const c:V=[-.467,0,-.043]
  g.turn(fired,c,[[0,0],[0,.203],[.094,.241],[.314,.252],[.541,.237],[.676,.22],
    [.762,.127],[.827,.091],[.833,0]],n,vertical)
  for(const h of [.109,.397,.591]) {
    const r=.277-h*.049
    g.band(dark,c,h,h+.052,r,r-.067,.009,n,vertical)
    for(let k=0;k<5;k++) {
      const a=tau*(k+.114)/5
      g.pipe(oxide,add(c,[Math.sin(a)*(r-.011),h+.026,Math.cos(a)*(r-.011)]),
        add(c,[Math.sin(a)*(r+.019),h+.026,Math.cos(a)*(r+.019)]),.016,6)
    }
  }
  g.band(iron,c,.748,.824,.139,0,.012,13,vertical)
  g.band(m.accent,c,.814,.876,.093,0,.017,8,vertical)
  g.box(steel,[-.457,.316,.181],[.257,.174,.122],.017)
  spigot(job,[-.457,.311,.238],.094,false)
  dial(job,[-.436,.536,.197],.082)
  formedTube(g,copper,[[-.443,.787,-.058],[-.441,.752,-.266],[.263,.728,-.232],[.267,.439,-.177]],.044,.096,9)
  slab(g,basalt,[.281,.067,.003],.954,.134,.501,.111)
  g.pipe(iron,[-.444,.184,-.109],[.584,.196,-.132],.081,9)
  const u:V=[.264,.512,.012]
  const p=(a:number,r:number,z:number):V=>add(u,[Math.cos(a)*r,Math.sin(a)*r,z])
  g.band(m.inlay,u,-.198,.093,.217,0,.031,12,forward)
  g.band(iron,u,.079,.162,.183,0,.016,n,forward)
  handwheel(job,add(u,[0,0,.247]),.154,6)
  for(let i=0;i<3;i++) {
    const a=-.087+i*tau/3
    const b=a+.131
    const q=p(b,.294,.054)
    const h=p(a-.581,.391,-.073)
    g.pipe(brick,p(a,.089,0),p(b,.322,.017),.091,9)
    g.pipe(copper,p(b,.303,-.088),q,.077,11)
    g.band(iron,q,-.024,.076,.106,0,.013,n,forward)
    g.band(bronze,q,.064,.143,.071,0,.011,8,forward)
    g.box(iron,add(q,[0,0,.149]),[.164,.046,.048],.009,tilt(a+.191))
    g.box(m.accent,add(q,[0,0,.174]),[.116,.014,.009],0,tilt(a+.191))
    cord(g,blackened,q,add(h,[.033,-.034,-.091]),p(a-.87,.417,-.118),p(a-1.46,.161,-.111),.038,11,8)
    if(fine) {
      for(let k=0;k<5;k++) {
        const d=tau*k/5
        fastener(g,add(q,[.084*Math.cos(d),.084*Math.sin(d),.076]),.012)
      }
      g.band(blackened,q,.109,.134,.082,.049,.003,9,forward)
    }
  }
  // Removable sediment pot is tensioned between flanges. The stop collar
  // is just below the cap, clear of the supply union.
  for(const s of signs) {
    const x=-.467+s*.201,z=.13
    g.pipe(iron,[x,.123,z],[x,.64,z],.017,8)
    for(const y of [.142,.407,.615])g.pipe(steel,[x,y-.032,z],[x,y+.029,z],.027,6)
  }
  g.box(iron,[.279,.092,.238],[.739,.087,.042],.009)
  for(let j=0;j<3;j++)tag(job,[.049+j*.227,.094,.263],'C'+(j+1),.161)
  g.band(blackened,c,.846,.887,.067,0,.007,9,vertical)
  formedTube(g,copper,[[-.561,.687,.077],[-.633,.742,.119],[-.637,.202,.21],[-.52,.177,.066]],.014,.046,8)
  g.beam(steel,[.53,.114,-.081],[.483,.479,-.16],.086,.104)
  if(fine) {
    patina(job,c,.573,.233,.456,.243,n,.024,2.51,.811,saltRime)
    patina(job,c,.378,.247,.178,.245,n,1.483,1.856,3.817)
    for(const x of [-.087,.377,.639])fastener(g,[x,.134,.166],.022,true)
  }
}
const bronze=metal.satin(0x997453)

export function manifold(job:Job) {
  if(job.ice)dosing(job)
  else if(job.dry)settler(job)
  else centrifugal(job)
  outlet(job)
}
