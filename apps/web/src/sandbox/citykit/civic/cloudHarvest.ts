import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint, zinc } from './joinery.ts'
import { fern, herb, reed, scatter, soil, spiral, stem } from './botany.ts'
import { noise } from './wear.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const ash=metal.grit(0x78553f)
const steel=metal.satin(0x555c5c)
const copper=metal.satin(0x886346)
const cold=metal.enamel(0x406273)
const porcelain=metal.ceramic(0x8ea09f)
const copperGreen=metal.satin(0x687c70)
const clay=metal.grit(0x824d37)
const rush=metal.cord(0x8d7354)
const hide=metal.cord(0x513e33)
const shale=metal.grit(0x5c5852)
const wet=metal.glass(0x324945)
const outlet:V=[-.729,0,0]

// A sail bends away from the orchard. Vertical strings hang from a
// sloping yard, with a heavier load line every sixth cord. Each curve
// shares its end knots with the stays or the collection sill.
function orchard(job:Job) {
  const {g,m,fine}=job
  const sail=(u:number,v:number):V=>[
    -.718+1.901*u+v*(u*.131-.178),
    .761+.115*u+v*(2.481-2.125*u)-.092*Math.sin(u*Math.PI)*v,
    -.147+.048*v-.292*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)]
  // The opening between two strands matters as much as the material.
  // Keep the same warp and weft at distance, trimming the wire sections
  // and the number of bends between the heavy cords instead.
  const vLines=42,hLines=23
  const rows=fine?9:6,columns=fine?12:9
  const gauge=fine?1:1.13
  for(let j=0;j<=vLines;j++) {
    const major=j%(vLines/6)===0
    const points=Array.from({length:rows+1},(_,i)=>sail(j/vLines,i/rows))
    stem(job,points,points.map(()=>gauge*(major?.016:.007)),major?oxide:m.panel,j+.74,fine?5:3)
  }
  for(let j=1;j<=hLines;j++) {
    const points=Array.from({length:columns+1},(_,i)=>sail(i/columns,j/(hLines+1)))
    stem(job,points,points.map(()=>gauge*(j%6===0?.012:.005)),j%6===0?copperGreen:steel,j+.67,fine?5:3)
  }
  const head=sail(0,1),foot=sail(1,0)
  g.beam(ash,[-.661,.101,-.184],[-.906,3.371,-.099],.133,.153,.017)
  g.beam(steel,[1.169,.141,-.177],sail(1,1),.091,.077,.009)
  for(let j=0;j<6;j++) {
    const a=sail(j/6,1),b=sail((j+1)/6,1)
    g.pipe(steel,a,b,.053-.002*j,10)
    g.pipe(copperGreen,a,sail((j+.136)/6,1),.068,10)
    if(fine) {
      g.pipe(oxide,add(a,[0,-.074,-.061]),add(a,[0,-.074,.072]),.017,7)
      g.pipe(copper,add(a,[0,-.014,.024]),add(a,[0,-.113,.038]),.014,6)
    }
  }
  // Capstan with two cheek plates. The feed cable returns to a clevis
  // on the outside of the rear anchor, behind the ferns.
  const reel:V=[-1.106,.735,-.103]
  slab(g,shale,[-.927,.081,-.034],.819,.162,.953,.076)
  g.box(steel,[-1.112,.403,-.121],[.231,.604,.236],.026)
  g.band(steel,reel,-.12,.207,.156,0,.009,14,forward)
  for(const z of [-.079,.151])g.band(m.panel,reel,z,z+.037,.207,.092,.009,16,forward)
  if(fine)for(let j=0;j<7;j++)g.band(cable,reel,-.04+.026*j,-.019+.026*j,.172,.139,.004,13,forward)
  else g.band(cable,reel,-.04,.137,.172,.139,0,12,forward)
  handwheel(job,add(reel,[0,0,.383]),.191)
  cord(g,cable,[-1.267,.704,-.079],[-1.233,1.513,-.061],[-1.086,2.982,-.154],head,.019,14)
  for(let j=0;j<5;j++) {
    const t=.17+j*.191,x=-.661-.245*t,y=.101+3.27*t
    g.box(iron,[x,y,-.184+.085*t],[.173,.089,.193],.014)
    g.pipe(zinc,[x,y,-.228],[x,y,.015],.029,7)
    if(fine)fastener(g,[x,y,.015],.019)
  }
  g.beam(oxide,[-.815,.124,.298],[-.759,1.374,-.154],.064,.079)
  g.pipe(iron,[-1.198,.13,-.371],head,.026,8)
  g.pipe(copperGreen,add(head,[0,-.059,0]),add(head,[0,.184,0]),.041,9)
  slab(g,iron,[1.118,.078,-.117],.421,.156,.762,.061)
  g.beam(ash,[.999,.136,.084],foot,.084,.118,.007)
  for(const s of signs) {
    const z=s*.122
    g.beam(copper,add(sail(0,0),[0,-.042,z]),add(foot,[0,-.042,z]),.097,.029,.006)
  }
  g.beam(iron,add(sail(0,0),[0,-.082,0]),add(foot,[0,-.082,0]),.061,.257)
  if(fine) {
    // The heavy cords terminate in forked adjusters astride the trough.
    // The split pins pass through both folded sides of the copper sill.
    for(let j=1;j<6;j++) {
      const u=j/6
      const p=sail(u,0),eye=add(p,[0,-.043,.002])
      const q=sail(u,1/9)
      const rise=(t:number):V=>p.map((x,i)=>x+(q[i]-x)*t) as V
      g.pipe(iron,eye,rise(.463),.023,8)
      g.pipe(zinc,rise(.179),rise(.383),.032,6)
      g.pipe(oxide,add(eye,[0,0,-.153]),add(eye,[0,0,.152]),.018,7)
      for(const d of signs)g.pipe(copperGreen,add(eye,[0,0,d*.126]),add(eye,[0,0,d*.144]),.037,9)
      fastener(g,add(eye,[0,0,.152]),.019)
    }
    // A few beads still cling at the drooping intersections. Place each
    // bead on a real warp station so it remains attached at raking angles.
    for(let j=0;j<18;j++) {
      const wire=2*j+3
      if(wire%(vLines/6)===0)continue
      const p=sail(wire/vLines,(1+j%4)/rows)
      const r=.007+.009*noise(3.816+j)
      g.turn(wet,p,[[-2*r,0],[-1.39*r,r],[-.77*r,r],[.21*r,.29*r],[.26*r,0]],6,vertical)
    }
  }
  g.pipe(steel,[-.682,.702,-.153],[-.684,.274,.086],.081,10)
  g.band(m.panel,outlet,.127,.48,.159,0,.014,14,vertical)
  spigot(job,[-.729,.319,.149],.119,false)
  // Timber soak below the screen. The weeping edge is broken by straps.
  g.loft(ash,[[-.577,.114,.257,.057],[.098,.149,.339,.037],[1.218,.139,.267,.046]],[0,.184,.086])
  slab(g,soil,[.297,.297,.113],1.626,.103,.471,.071)
  for(let j=0;j<7;j++) {
    const x=-.432+j*.239
    fern(job,[x,.341,.167],.226,.183+.148*noise(j),j*spiral)
    if(fine) {
      herb(job,[x,.337,.112],.118+.079*noise(j),j+.343,12)
      scatter(job,[x,.3485,.117],.072,j+.412,9)
    }
    if(j%2===0)g.box(m.frame,[x,.216,.323],[.081,.293,.144],.009)
  }
  // Short rain chains split the discharge across three root beds.
  for(const s of [-.371,.233,.857]) {
    const y=.78+(s+.718)*.059
    g.pipe(copper,[s,y-.032,-.108],[s,y-.107,.106],.033,9)
    g.pipe(steel,[s,y-.079,.071],[s,.37,.147],.012,6)
    for(let j=0;j<4;j++) {
      const h=y-.181-j*.061
      const z=.071+.076*(y-.079-h)/(y-.449)
      g.turn(copperGreen,[s,h,z],[[0,.011],[.041,.049],[.047,.041],[.012,.009]],8,vertical)
    }
    g.box(iron,[s,.197,.423],[.089,.233,.069],.013)
    g.pipe(oxide,[s,.222,.357],[s,.222,.481],.026,7)
  }
  for(const s of signs) {
    const a:V=[-.088+s*.619,1.064,-.364]
    const b=add(sail(s>.1?.807:.109,1),[0,-.023,.007])
    cord(g,cable,b,a,[-.411,.987,-.443],[.307,.217,-.169],.013,13)
  }
  if(fine) {
    for(let i=0;i<6;i++) {
      const p=sail(.119+i*.131,.009)
      g.pipe(zinc,add(p,[0,-.099,-.041]),add(p,[0,.048,-.043]),.016,7)
      g.pipe(oxide,add(p,[0,-.091,.141]),add(p,[0,-.081,-.041]),.016,7)
    }
    for(const x of [-.432,.047,.524,.938]) {
      g.pipe(copper,[x,.26,.321],[x,.263,.463],.024,7)
      fastener(g,[x,.263,.463],.017)
    }
  }
  tag(job,[-1.103,.377,-.002],'A01',.2)
}
const iron=metal.satin(0x4d5050)


// Freeze-thaw collector. Thin wires replace cloth in the three radiant
// jaws. Air crosses them twice before striking the slotted heat sinks.
// Each bank isolates at its own valve when the mesh has to be de-iced.
function defrost(job:Job) {
  const {g,m,fine}=job
  const n=fine?18:10
  slab(g,blackened,[.111,.087,-.041],2.473,.174,.931,.133)
  slab(g,cold,[.083,.222,-.104],2.423,.196,.791,.128)
  g.pipe(m.frame,[1.107,.336,-.131],[1.169,3.177,-.276],.119,n,.083)
  g.pipe(alloy,[1.009,.264,-.391],[1.011,2.992,-.36],.053,10)
  for(let j=0;j<3;j++) {
    const x=.718-.658*j,h=3.239-j*.394
    const y=.616+.176*j
    g.loft(cold,[[.239,.267,.166,.029],[.521,.219,.199,.038],[y+.048,.102,.116,.044,-.049]],[x,0,-.174],vertical)
    g.box(steel,[x,(h+y)*.5,-.338],[.156,h-y+.151,.111],.022)
    g.box(m.panel,[x,y,-.061],[.569,.181,.567],.046)
    g.box(cold,[x,h,-.058],[.613,.194,.576],.036)
    g.box(alloy,[x,h+.093,-.064],[.543,.047,.53],.011)
    g.box(m.glow,[x,h-.076,.224],[.491,.024,.023])
    for(const s of signs) {
      const u=x+s*.213
      formedTube(g,steel,[[u,.229,-.257],[u,y,-.261],[u,h,-.193],[u,h,.156],[u,y,.157]],.031,.084,8)
      for(const v of [y+.176,h-.176])g.band(cold,[u,0,.157],v-.046,v+.046,.052,.019,.008,10,vertical)
      for(let i=0;i<7;i++) {
        // Stagger the wire centres to form a deep chevron in plan.
        const shift=.0265*(i+1)
        const z=.162-shift*1.533
        g.pipe(i%3===0?alloy:copperGreen,[x+s*shift,y,z],[x+s*shift,h,z],i%3===0?.012:.006,6)
      }
    }
    const rows=22
    for(let i=0;i<rows;i++) {
      const v=y+(h-y)*(.5+i)/rows
      g.box(i%4===0?m.inlay:porcelain,[x,v,-.234],[.493,.038,.171],fine?.006:0)
      for(const s of signs)g.pipe(i%3===1?cold:iron,[x,v,.162],[x+s*.243,v-.039,-.231],.013,fine?6:4)
      if(i%6===2)g.box(steel,[x,v-.042,.157],[.474,.034,.053],fine?.004:0)
    }
    g.box(m.frame,[x,y-.101,.183],[.231,.216,.109],.026)
    spigot(job,[x,y-.12,.236],.084,j!==2)
    // A separate insulated return for each thaw bank curves into the
    // sump below the valve. Leave the central plug accessible from +Z.
    const a:V=[x+.083,y-.128,.176],b:V=[x+.189,.295,.191]
    cord(g,cable,a,add(a,[.194,.019,.073]),add(b,[.023,.119,.11]),b,.018,fine?11:5,fine?7:4)
    if(fine) {
      g.pipe(alloy,add(a,[-.019,0,0]),add(a,[.071,.007,.023]),.037,7)
      g.pipe(cold,add(b,[0,-.014,0]),add(b,[0,.064,.042]),.036,8)
      for(let i=0;i<3;i++)g.box(i===j?m.glow:porcelain,[x+.137+i*.03,h,.229],[.018,.039,.011])
      for(let k=0;k<7;k++)g.box(rubber,[x-.2+.066*k,h+.113,-.127],[.024,.026,.193])
      stains(job,[x,y+.064,.2225],.241,.073,j+.337,saltRime)
    }
    if(j===0)g.beam(m.frame,[x,h-.021,-.227],[1.21,h-.114,-.257],.131,.114)
  }
  // Condensate tank and flexible insulated line from the high bank.
  const c:V=[-1.079,0,-.029]
  g.turn(m.frame,c,[[.051,0],[.051,.283],[.223,.253],[.913,.242],[1.187,.213],[1.346,.167],[1.411,.108],[1.419,0]],n,vertical)
  for(const y of [.195,.644,1.117])g.band(porcelain,c,y,y+.103,y<1?.269:.232,.171,.011,n,vertical)
  g.band(cold,c,1.289,1.466,.131,0,.013,n,vertical)
  g.box(cold,[-1.06,.912,.205],[.346,.343,.148],.041)
  dial(job,[-1.061,1.112,.253],.081)
  handwheel(job,[-1.061,.86,.356],.128)
  formedTube(g,alloy,[[-1.079,1.357,-.04],[-1.074,1.648,-.098],[-.617,1.692,-.331]],.041,.141,9)
  g.pipe(m.frame,[-1.073,.244,.016],[-.729,.247,.018],.079,9)
  spigot(job,[-.729,.219,.278],.132,false)
  tag(job,[.142,.226,.29],'B11',.221)
  for(let j=0;j<4;j++) {
    const x=-.361+.401*j
    g.box(steel,[x,.272,.324],[.382,.173,.243],.026)
    g.box(soil,[x,.352,.339],[.306,.053,.17],.013)
    reed(job,[x,.371,.341],.314+.149*noise(j),j+.234,15,.316)
    if(fine) {
      scatter(job,[x,.3785,.347],.071,j+1.199,11)
      herb(job,[x-.071,.366,.324],.129,j+.819,11)
      stains(job,[x,.33,.4455],.267,.113,j+.719,saltRime)
    }
  }
  if(fine)patina(job,c,.631,.247,.311,.252,n,0,2.821,1.38,saltRime)
}
const alloy=metal.satin(0x82908d)


// A twin fan collector channels night fog into two strainers. The ribs
// gather near the heel of each fan so droplets converge before the dry
// wind can strip them. The outer tie cord closes through a clay shackle.
function fans(job:Job) {
  const {g,m,fine}=job
  const n=fine?18:10
  g.turn(clay,[0,0,0],[[0,0],[0,.524],[.139,.551],[.394,.471],[.637,.371],[.723,.231],[.728,0]],n,vertical)
  g.band(m.inlay,[0,0,0],.162,.246,.561,.477,.012,n,vertical)
  g.pipe(iron,[.005,.432,-.158],[.037,2.024,-.326],.109,10,.063)
  for(const y of [.923,1.498,1.827])g.band(copper,[.021,0,-.181-y*.074],y,y+.087,.112,.046,.009,9,vertical)
  for(const s of signs) {
    const point=(t:number,v:number):V=>{
      const x=s*(.141+.141*t+v*(.057+.953*t)+.156*Math.sin(Math.PI*v)*(t-.5))
      const h=s<0?1.773-.793*t+.246*Math.sin(Math.PI*t):1.969+.306*Math.sin(Math.PI*t)+.417*t
      const z=.011-.199*t+s*.172*v+v*.194*Math.sin(t*Math.PI)+.106*Math.sin(v*Math.PI)
      return [x,.806+.038*t+v*h,z]
    }
    const lines=23
    const ribs=fine?9:6,spans=fine?8:6
    for(let j=0;j<=lines;j++) {
      const t=j/lines
      const edge=j===0||j===lines
      const n=edge?9:ribs
      const points=Array.from({length:n+1},(_,k)=>point(t,k/n))
      const r=edge?.039:(j%3===1?.016:.009)*(fine?1:1.15)
      stem(job,points,points.map((_,k)=>r*(.911+.117*k/n)),edge?oxide:j%3===1?rush:hide,j+.37,edge||fine?6:3)
      if(edge) {
        const cap=point(t,1)
        g.pipe(steel,point(t,.912),cap,.049,9)
        g.pipe(m.panel,cap,add(cap,[.009*s,.073,.004]),.042,9,.033)
      }
    }
    for(let j=0;j<24;j++) {
      const v=.17+.83*j/24
      const points=Array.from({length:spans+1},(_,i)=>point(i/spans,v))
      stem(job,points,points.map(()=>(j%6===2?.017:.008)*(fine?1:1.13)),j%6===2?oxide:hide,j*1.391,fine?5:3)
    }
    const edge=Array.from({length:14},(_,i)=>point(i/13,1))
    stem(job,edge,edge.map(()=>.047),copper,4.183+s,8)
    const ring:V=[s*.233,0,-.073]
    g.turn(oxide,ring,[[.416,.123],[.711,.131],[.891,.223],[.923,.201],[.827,.136],[.816,0]],n,vertical)
    g.band(iron,ring,.823,.862,.216,.137,.008,n,vertical)
    g.band(wet,ring,.816,.839,.167,0,0,n,vertical)
    g.pipe(iron,point(1,.718),[s*.026,1.402,-.239],.031,8)
    g.pipe(brass,point(0,.697),[s*.033,1.914,-.304],.024,7)
    cord(g,cable,point(1,.969),[s*1.316,1.943,-.256],[s*1.246,1.199,-.283],[s*1.177,.231,-.191],.016,13)
    slab(g,shale,[s*.982,.083,-.028],.659,.166,.838,.146)
    g.box(iron,[s*1.173,.214,-.194],[.161,.216,.223],.021)
    g.beam(oxide,[s*1.201,.134,-.166],[s*.413,.386,-.031],.087,.096)
    if(fine) {
      for(let k=0;k<7;k++) {
        const a=point(1,.958-k*.012)
        const b=point(1,.947-k*.012)
        g.pipe(k%2===0?rush:hide,a,b,.048,8)
      }
      for(let j=0;j<6;j++) {
        const p=point(.096+.16*j,1)
        g.pipe(iron,add(p,[0,0,-.052]),add(p,[0,0,.051]),.016,7)
      }
      // Stitched bindings carry the cross cords into the two perimeter
      // spars. Skip the upper section where the stay is already lashed.
      for(const t of [0,1])for(let j=2;j<22;j+=6) {
        const v=.17+.83*j/24
        const p=point(t,v)
        g.pipe(hide,point(t,v-.019),point(t,v+.021),.047,8)
        g.pipe(rush,point(t,v-.008),point(t,v+.007),.051,8)
        g.pipe(brass,add(p,[0,0,-.054]),add(p,[0,0,.057]),.014,7)
      }
    }
  }
  g.band(iron,outlet,.123,.457,.161,0,.021,n,vertical)
  g.pipe(m.panel,[-.729,.31,0],[-.27,.313,.024],.074,8)
  spigot(job,[-.729,.338,.148],.128,false)
  // Grit trap over the broad reservoir shoulder. Two splayed braces
  // resist overturning without crossing the fabric or the service wheel.
  for(const s of signs) {
    g.beam(m.inlay,[s*.927,.122,-.316],[s*.102,1.362,-.227],.074,.071+.009*s,.009)
    g.pipe(steel,[s*.927,.151,-.317],[s*1.221,.176,.139],.063,8)
    g.box(copper,[s*1.179,.28,-.206],[.2,.158,.231],.027)
    g.pipe(iron,[s*1.17,.187,-.259],[s*1.201,.504,-.227],.037,8)
    g.band(m.inlay,[s*1.182,0,-.236],.273,.369,.066,0,.012,11,vertical)
    if(fine) {
      // Winding drum behind the clay pots. The two cheeks prevent the
      // stay from walking off its grooves as the fans turn in gusts.
      const hub:V=[s*1.173,.337,-.213]
      g.pipe(iron,add(hub,[0,0,-.167]),add(hub,[0,0,.152]),.039,8)
      for(const d of signs)g.band(oxide,hub,d*.079-.009,d*.079+.011,.101,.034,.004,12,forward)
      for(let j=0;j<5;j++) {
        const z=-.068+.028*j
        g.band(j===3?rush:hide,hub,z,z+.023,.075,.032,.004,9,forward)
      }
      fastener(g,add(hub,[0,0,.152]),.021)
    }
    formedTube(g,oxide,[[s*.181,.797,-.037],[s*.329,.704,.192],[s*.281,.405,.371]],.029,.091,9)
  }
  g.band(iron,[0,0,0],.615,.684,.393,.179,.009,n,vertical)
  g.band(copper,[0,0,0],.382,.421,.478,.414,.007,n,vertical)
  g.box(m.inlay,[.001,.467,.412],[.227,.417,.113],.027)
  g.box(steel,[0,.352,.478],[.263,.133,.051],.009)
  for(let j=0;j<5;j++)g.box(oxide,[0,.466+.036*j,.464],[.157,.018,.038],.004)
  if(fine) {
    patina(job,[0,0,0],.589,.394,.435,.455,n,.021,2.313,1.337)
    for(let i=0;i<13;i++) {
      const a=tau*i/13
      g.pipe(hoop,radial(a,.518,.229),radial(a+.055,.388,.615),.018,6)
    }
  }
  tag(job,[0,.361,.509],'C11',.234)
  for(const x of [-1.091,.774,1.137]) {
    const c:V=[x,0,.193]
    g.turn(tint(clay,.839+.194*noise(x)),c,[[.137,0],[.149,.113],[.276,.18],[.364,.162],[.392,.117],[.316,0]],n,vertical)
    g.band(soil,c,.322,.376,.144,0,.007,n,vertical)
    herb(job,add(c,[0,.37,0]),.179+.066*noise(x),x+1.371,15,1.88)
    if(fine)scatter(job,add(c,[0,.376,0]),.117,x,16)
  }
}
const hoop=metal.satin(0x4e514e)
const brass=metal.satin(0x90745a)

export function mist(job:Job) {
  if(job.ice)defrost(job)
  else if(job.dry)fans(job)
  else orchard(job)
}
