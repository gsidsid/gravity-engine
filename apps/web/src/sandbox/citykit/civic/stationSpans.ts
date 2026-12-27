// The same opening has been roofed by three different authorities. Piers
// register to the two existing 512 mm base plates at x = .047 ± 1.497.
import { metal } from '../../port/metalwork'
import { type V, unit } from '../../vessel/geometry'
import { type Yard, nose } from '../mobility/coachwork.ts'
import { gun, cast, steel, nickel, dark, back, side, rivet } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, signs, vertical } from './fabrication.ts'
import { bolt, cable, chalk, cord, fold, rubber, tint, zinc } from './joinery.ts'
import { copper, slate, salt, oldRed, verdigris, vents, ochre, plate } from './passengerHardware.ts'
import { noise, rust, seep, strike } from './wear.ts'

const cement=metal.grit(0x686658), washed=metal.grit(0x7e796c), damp=metal.grit(0x454740)
const tar=metal.grit(0x383b37), rain=metal.satin(0x485956), fired=metal.grit(0x774b38)
const ceramic=metal.ceramic(0x939d9e), resin=metal.enamel(0x43616a), cloth=metal.cord(0x7a644c)

// Remnant of a viaduct. Broad precast knees keep the leading edge free
// of supports. The shallow falls above drain into a box gutter at the rear.
export function concourse(job:Job,a:Yard) {
  const {g,m,fine}=job
  for(const s of signs) {
    const x=.047+s*1.497
    const foot:V=[x,0,-.561]
    g.loft(cement,[[.28,.361,.218,.054],[.771,.286,.182,.039],
      [2.107,.284,.183,.041],[2.788,.643,.29,.062,.098],[3.062,1.016,.34,.063,.227]],foot,vertical)
    g.loft(damp,[[.288,.386,.241,.059],[.498,.34,.214,.051]],foot,vertical)
    g.box(gun,[x,1.489,-.259],[.263,1.086,.071],.024)
    g.box(verdigris,[x,1.496,-.212],[.212,.989,.042],.019)
    g.box(steel,[x,1.863,-.199],[.213,.113,.037])
    if(s===1){
      stamp(a,[x,1.596,-.191],nose,'12',.111,chalk)
      vents(a,[x,1.245,-.191],nose,.161,.241,7)
    }
    // Split pressure line drops all the way to the covered drain.
    a.tube(rain,[[x,.077,-1.183],[x,2.314,-1.183],[x,2.751,-1.67],[x,3.231,-1.67]],.093,.18)
    for(const y of [.259,1.192,2.147]){
      g.box(cast,[x,y,-.957],[.105,.074,.476])
      g.band(steel,[x,y,-1.183],-.059,.061,.113,0,.011,10,vertical)
    }
    g.box(gun,[x,.091,-1.174],[.45,.128,.426],.038)
    if(fine){
      for(const y of [.661,2.031])for(const d of signs)
        g.pipe(damp,[x+.107*d,y,-.302],[x+.107*d,y,-.261],.021,7)
      seep(job,[x+.012,1.971,-.191],.119,.224,19+s,rust)
      seep(job,[x,1.827,-.191],.128,.133,6+s)
      strike(job,[x+.043,1.184,-.191],.058,.141,s)
    }
  }
  // Deep cambers, replaceable underside pans and cast-in drip grooves.
  const ctr:V=[-.181,0,-.113]
  g.loft(damp,[[2.957,1.351,2.674,.193],[3.127,1.685,2.948,.263,.018]],ctr,vertical)
  g.loft(cement,[[3.105,1.712,2.971,.272],[3.4,1.713,2.972,.273],
    [3.449,1.669,2.936,.251]],ctr,vertical)
  g.box(tar,[-.181,3.458,-.089],[5.531,.038,2.986],.011)
  for(let j=0;j<9;j++){
    const x=-.181+(j-4)*.603
    const stock=tint(j===6?rain:tar,.914+.166*noise(j))
    g.beam(stock,[x,3.478,-1.572],[x,3.557,1.388],.074,.591)
    g.beam(rain,[x+.279,3.521,-1.573],[x+.279,3.601,1.416],.047,.037)
    g.box(j===3?damp:rain,[x,2.956,.023],[.591,.042,2.208])
    g.box(tint(j===2?washed:cement,.887+.177*noise(j*.778)),[x,3.271,1.607],[.586,.263,.076])
    if(fine){
      for(const k of signs){
        const u=x+.193*k
        g.pipe(damp,[u,3.32,1.616],[u,3.32,1.651],.021,8)
        seep(job,[u,3.318,1.645],.107,.174,j+32*k,j===2?rust:damp)
      }
      seep(job,[x+.079,3.36,1.645],.253,.162,j+1.11)
    }
  }
  g.box(rain,[-.181,3.459,1.536],[5.588,.098,.226],.021)
  g.box(gun,[-.181,3.165,-1.765],[5.263,.251,.283],.037)
  for(const z of [-1.873,-1.653])
    g.box(rain,[-.181,3.379,z],[5.196,.276,.053])
  for(const s of signs){
    const x=-.181+s*2.893
    g.box(verdigris,[x,3.447,-.088],[.137,.128,2.851],.016)
    for(const z of [-1.183,.042,1.239])g.box(steel,[x,3.414,z],[.183,.209,.086])
    // Angle sections trap the trunking on the soffit.
    g.box(gun,[s*1.026,2.916,.125],[.267,.11,2.117],.022)
    g.box(m.glow,[s*1.026,2.859,.137],[.129,.022,2.003])
    for(let j=0;j<6;j++)g.box(steel,[s*1.026,2.872,-.759+j*.362],[.246,.079,.049])
  }
  // A rain-streaked enamel station board bolts directly to the parapet.
  g.box(gun,[-1.921,3.262,1.657],[1.47,.381,.097],.019)
  g.box(verdigris,[-1.918,3.266,1.706],[1.417,.342,.017])
  stamp(a,[-2.279,3.267,1.7145],nose,'B12',.21,chalk)
  g.box(zinc,[-1.934,3.257,1.716],[.012,.24,.007])
  stamp(a,[-1.574,3.261,1.7145],nose,'LOCAL',.099,chalk)
  g.box(gun,[1.928,3.64,-.839],[1.289,.361,.872],.046)
  vents(a,[1.928,3.65,-.403],nose,.997,.213,5)
  g.box(rain,[1.928,3.831,-.839],[1.347,.048,.903],.018)
  for(const x of [1.424,2.432])g.box(steel,[x,3.735,-.84],[.078,.283,.942])
  a.tube(cable,[[1.321,3.657,-.614],[.974,3.657,-.614],[.974,3.421,-.832]],.041,.113)
  if(fine){
    plate(a,[2.5725,3.675,-.871],side(1),.286,'HT 6',61)
    // A laminated repair over the three leading sheets. Broad black tar
    // returns and the steel cleats hold down both ends of the repair.
    for(const i of [0,1,2]) {
      const x=-2.002+.603*i
      g.beam(i===1?damp:rain,[x,3.597,.984],[x,3.576,.288],.021,.449)
      g.box(i===2?copper:zinc,[x,3.612,.859],[.467,.031,.057])
      g.box(gun,[x,3.593,.347],[.472,.023,.047])
      for(const s of signs)g.pipe(steel,[x+.171*s,3.558,.858],[x+.171*s,3.641,.858],.021,6)
    }
    for(const x of [-2.668,-1.229,-.817,.368,1.577,2.294]){
      g.box(steel,[x,3.236,-1.911],[.096,.326,.081],.013)
      g.box(rain,[x,3.341,-1.846],[.064,.229,.24])
      g.pipe(nickel,[x,3.169,-1.924],[x,3.169,-1.962],.019,6)
    }
    seep(job,[-2.095,3.199,1.7145],.311,.067,311,rust)
    for(const s of signs)for(const d of signs)rivet(a,[-1.918+.657*s,3.266+d*.127,1.7145],nose,.012)
  }
}

// Cold district. Curved insulated cassettes go from one steel shoe to
// the other. The gasket remains visible through the break at each rib.
export function snowShed(job:Job,a:Yard) {
  const {g,m,fine}=job
  const n=fine?20:12
  const point=(u:number,z:number,r=1):V=>[.047+1.579*r*Math.sin(u),2.321+1.287*r*Math.cos(u),z]
  const row=(u:number,z:number,w:number,r:number)=>{
    const p=point(u,z,r)
    return {a:p,b:point(u,z+w,r),n:unit([1.287*Math.sin(u),1.579*Math.cos(u),0])}
  }
  for(const s of signs){
    const x=.047+s*1.497
    g.loft(slate,[[.256,.358,.22,.088],[.535,.329,.18,.061],
      [1.811,.251,.163,.037],[2.288,.428,.219,.068],[2.592,.568,.187,.059]],
      [x,0,-.561],vertical)
    g.box(gun,[x,2.359,-.151],[.386,.244,3.716],.042)
    g.box(resin,[x+.162*s,2.476,-.111],[.121,.189,3.624],.016)
    for(const d of signs) {
      const z=-.492+d*.258
      g.beam(steel,[x,1.346,z],[x,2.315,-.112+d*1.516],.134,.129,.014)
      g.band(nickel,[x,2.352,-.112+d*1.488],-.129,.127,.097,0,.008,10)
    }
    g.box(ceramic,[x,1.26,-.287],[.226,1.036,.147],.033)
    g.box(slate,[x,1.509,-.208],[.143,.462,.041],.018)
    g.box(m.signal,[x,1.617,-.186],[.029,.132,.012])
    // Thin wind returns and ceramic skirting guard the exit side.
    g.box(gun,[x,1.211,-1.871],[.195,2.372,.203],.029)
    g.box(m.glass,[x,1.201,-1.327],[.064,1.958,.914])
    g.box(resin,[x,.338,-1.354],[.114,.413,1.083],.014)
    g.box(steel,[x,.139,-1.861],[.307,.217,.331],.024)
    for(const h of [.51,1.241,2.149])
      g.box(salt,[x,h,-1.343],[.09,.054,1.022])
    g.pipe(copper,[x-.08*s,.119,-1.777],[x-.08*s,2.371,-1.777],.037,9)
    for(let j=0;j<4;j++){
      const y=.581+j*.47
      g.band(steel,[x-.08*s,y,-1.777],-.027,.032,.05,0,.004,9,vertical)
    }
  }
  const t=(i:number)=>Math.PI*(i/n-.5)
  for(let j=0;j<=6;j++){
    const z=-1.878+j*.568
    const rows=(v:number,w:number,r:number)=>Array.from({length:n+1},(_,i)=>row(t(i)*(r===1.013?.981:r===1.056?1:.993),v,w,r))
    if(j>0){
      const finish=j===3?resin:j===5?slate:tint(ceramic,.916+.099*noise(j))
      fold(g,finish,gun,rows(z-.553,.539,1.013),.102)
      if(fine)for(const s of signs){
        const p=point(s*1.327,z-.255,1.019)
        g.box(steel,p,[.084,.091,.386],.014)
      }
    }
    fold(g,j%3===0?slate:gun,steel,rows(z-.041,.082,1.056),.222)
    if(fine)fold(g,j===2?copper:zinc,gun,rows(z-.013,.026,1.068),.041)
  }
  // An air knife above the arch is fed by a pair of horizontal plenums.
  for(const s of signs){
    const x=.047+s*.761
    g.box(slate,[x,3.109,-.071],[.231,.213,3.494],.036)
    g.box(steel,[x,3.328,-.138],[.163,.285,.537],.023)
    g.box(m.glow,[x,3.008,-.13],[.123,.037,3.243])
    for(const z of [-1.497,-.719,.57,1.382])g.box(salt,[x,3.072,z],[.265,.199,.069])
    g.beam(gun,[.047+s*1.435,2.419,1.454],[x,3.056,1.483],.144,.193,.017)
  }
  g.box(slate,[.047,2.895,1.474],[2.106,.313,.376],.069)
  g.box(dark,[.047,2.892,1.663],[1.836,.218,.043],.014)
  for(let i=0;i<21;i++)g.box(i===5?ochre:steel,[.047+(i-10)*.084,2.894,1.682],[.034,.173,.063])
  g.box(gun,[.047,2.734,1.441],[1.891,.046,.089])
  for(let j=0;j<4;j++)g.box(dark,[.047,2.712,1.411+j*.02],[1.816,.01,.011])
  // The crew can identify the entrance from the rear service gallery.
  // The air curtain recirculates into a filter rack at the crown.
  g.box(gun,[.047,3.319,1.382],[.988,.531,.258],.041)
  g.box(slate,[.047,3.274,1.507],[1.016,.337,.046],.022)
  vents(a,[.047,3.287,1.53],nose,.828,.234,6)
  g.box(resin,[.047,3.471,1.532],[1.108,.079,.219],.016)
  for(const s of signs){
    g.beam(steel,[.047+s*.411,3.011,1.543],[.047+s*.673,3.396,1.503],.092,.076)
    g.box(ceramic,[.047+s*.723,3.061,1.572],[.213,.084,.104],.014)
  }
  g.box(gun,[.047,3.234,-1.831],[1.288,.457,.167],.056)
  stamp(a,[.047,3.236,-1.9145],back,'B12',.23,salt)
  for(const s of signs){
    const x=.047+s*.623
    g.pipe(cast,[x,3.252,-1.826],[x,3.484,-1.826],.067,9)
    if(fine)g.band(ochre,[x,3.355,-1.826],-.019,.027,.074,0,.005,9,vertical)
  }
}

// The dry line was built below an aggregate conveyor. Lapped belts hang
// between two catenaries on unequal towers. The tensioner is on the dry
// side, above the relay, and can travel without striking the louvres.
export function windBreak(job:Job,a:Yard) {
  const {g,m,fine}=job
  for(const s of signs) {
    const x=.047+s*1.497
    g.loft(fired,[[.257,.361,.241,.061],[.876,.278,.173,.048],
      [2.138,.206,.128,.043],[2.81,.264,.157,.041,-.064]],
      [x,0,-.561],vertical)
    g.box(copper,[x,1.714,-.343],[.292,.786,.089],.023)
    g.box(steel,[x,2.68,-.546],[.412,.341,.506],.044)
    for(const d of signs){
      g.beam(gun,[x+s*.113,1.74,-.456],[x+.131*s,2.769,d*1.442-.065],.116,.097)
      g.pipe(copper,[x,.254,-.491+d*.253],[x+s*.123,2.833,-.517+d*.231],.054,9)
    }
    g.pipe(cast,[x,2.758,-1.62],[x,2.757,1.384],.09,10)
    for(const h of [.707,1.211,2.211])g.box(steel,[x,h,-.546],[.373,.063,.626],.009)
  }
  const mast=(z:number):V=>[2.932,3.798,z]
  for(const d of signs){
    const z=-.123+1.421*d, cap=mast(z)
    const p:V=d>0?[2.973,.04,.589]:[2.964,.04,-1.566]
    g.box(fired,[p[0],.184,p[2]],[.454,.317,.471],.042)
    g.beam(oldRed,p,cap,.183,.164,.013)
    g.pipe(gun,[1.617,2.665,-.533],cap,.073,9)
    g.band(cast,cap,-.097,.095,.113,0,.009,11,nose)
    g.band(copper,cap,-.109,.104,.076,0,.007,10,nose)
    g.pipe(steel,[-1.994,3.599,z],[-1.461,2.757,-.423],.059,9)
    a.tube(steel,[[1.571,2.735,z],[1.914,2.739,z],[2.933,3.716,z]],.042,.123)
    // Paired castellated wire clamps on the two valley saddles.
    for(const x of [-.697,.609])g.box(gun,[x,2.98,z],[.096,.249,.131],.015)
  }
  g.pipe(steel,[2.932,3.798,-1.628],[2.932,3.798,1.447],.078,12)
  g.pipe(copper,[-1.994,3.604,-1.61],[-1.994,3.604,1.441],.079,11)
  g.beam(gun,[2.945,2.491,-1.511],[2.934,2.49,1.063],.132,.097)
  for(let j=0;j<10;j++){
    const y=1.623+.206*j
    const z0=-1.436-.033*j,z1=.851+.045*j
    g.beam(tint(j===4?oldRed:copper,.869+.219*noise(j)),[2.974,y,z0],[2.968,y,z1],.156,.081)
    if(fine)g.pipe(dark,[2.983,y-.081,z0],[2.983,y-.081,z1],.017,7)
  }
  // Smooth-bottomed channel with fabric pulled tight at both outer edges.
  const run=(u:number,z:number):V=>[-1.994+4.926*u,3.611+.19*u-2.984*u*(1-u),z]
  const n=fine?16:9
  for(let j=0;j<9;j++){
    const z=-1.553+j*.318
    const rows=Array.from({length:n+1},(_,k)=>{
      const u=k/n
      const f=(v:number):V=>{
        const p=run(u,v)
        p[1]-=.062*Math.sin(u*Math.PI)*Math.sin((v+1.553)*Math.PI/.318)**2
        return p
      }
      return {a:f(z),b:f(z+.309),n:unit([2.794-5.968*u,4.926,0])}
    })
    fold(g,tint(j===3?fired:j===6?copper:cloth,.881+.167*noise(j)),tar,rows,.032)
    if(fine||j===0||j===8)for(let i=0;i<n;i++){
      const p=run(i/n,z+.007),q=run((i+1)/n,z+.007)
      g.pipe(j===8?copper:rubber,p,q,.022,7)
    }
    for(const x of [-1.991,2.927]) {
      const y=x<0?3.61:3.799
      g.band(gun,[x,y,z+.139],-.036,.031,.091,0,.006,9,nose)
    }
  }
  for(const x of [-.671,.576]){
    g.box(cast,[x,2.961,-.115],[.111,.168,2.923],.016)
    g.box(steel,[x,2.867,.097],[.067,.137,.119],.008)
    for(const s of signs)g.pipe(gun,[s*1.471,2.752,-.112],[x,2.928,-.115],.048,8)
  }
  g.box(dark,[.047,2.807,.102],[2.54,.122,.211],.017)
  g.box(m.glow,[.047,2.763,.214],[2.297,.043,.021])
  for(const s of signs)g.box(steel,[.047+s*1.224,2.816,.096],[.177,.157,.304])
  // The damaged left ticket awning shares the saddle with a wire stay.
  a.tube(cable,[[-2.472,3.587,.078],[-2.472,3.661,.083],[-1.987,3.661,.092],[-1.976,3.588,.092]],.039,.057)
  for(const d of signs)g.pipe(copper,[-2.48,3.637,.081],[-3.184,3.13,.066+d*.464],.021,7)
  for(const d of signs) {
    const z=-.123+d*1.42
    a.tube(gun,[[2.947,3.773,z],[2.503,3.404,z],[1.54,2.759,z]],.039,.173)
    g.beam(copper,[2.939,.186,d<0?-1.568:.59],[2.974,2.636,-.342],.071,.086)
    g.box(gun,[2.946,.335,d<0?-1.562:.606],[.21,.108,.387],.017)
    g.pipe(zinc,[2.769,.303,d<0?-1.577:.612],[3.052,.303,d<0?-1.577:.612],.026,8)
  }
  // The winch shroud sits on the front upright of the windward mast.
  const v:V=[2.684,3.186,1.114]
  g.beam(gun,[2.933,3.231,1.195],v,.177,.191)
  g.band(cast,v,-.31,.113,.167,0,.023,12,nose)
  g.band(oldRed,v,.103,.172,.192,0,.016,13,nose)
  g.band(nickel,v,.167,.188,.104,0,.011,10,nose)
  for(let i=0;i<6;i++)g.band(cable,v,-.203+i*.041,-.165+i*.041,.192,0,.009,10,nose)
  g.pipe(cable,[2.511,3.211,1.09],[2.879,3.765,1.093],.02,7)
  if(fine) {
    cord(g,cable,[2.691,3.089,.901],[2.419,2.322,.83],[2.862,2.611,.346],[2.947,2.478,.321],.023)
    g.pipe(bolt,[2.688,3.186,1.295],[2.688,3.186,1.341],.036,6)
    seep(job,[1.529,1.998,-.2985],.183,.292,37,rust)
  }
}
