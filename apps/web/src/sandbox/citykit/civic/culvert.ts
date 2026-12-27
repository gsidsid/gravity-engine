import { formedTube, metal } from '../../port/metalwork'
import { type V, add, unit } from '../../vessel/geometry'
import { type Job, forward, place, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, fold, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, shard, soil, spiral, stalk, wetStone } from './botany.ts'
import { outcrop } from './decay.ts'
import { noise, stepWear } from './wear.ts'
import { patina, peatStain, saltRime, stains, verdigris } from './mineral.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { strainer } from './watershed.ts'

const plate=metal.satin(0x656967)
const rail=metal.satin(0x464f50)
const steel=metal.satin(0x414445)
const bath=metal.glass(0x344844)
const bridge=metal.enamel(0x414f4a)
const timber=metal.grit(0x614934)
const oak=metal.grit(0x4b4033)
const moss=metal.grit(0x3b432e)
const shale=metal.grit(0x55534b)
const frost=metal.enamel(0x54656c)
const cold=metal.enamel(0x767f7c)
const heat=metal.satin(0x785742)
const ceramic=metal.grit(0x775640)
const dark=metal.grit(0x4d3d32)
const iron=metal.satin(0x5d5549)
const red=metal.enamel(0x8c523c)
const ore=metal.satin(0x73533e)
const stone=metal.grit(0x6d6253)
const wash=metal.glass(0x514638)
const grain=metal.grit(0x615140)

// A sinuous rock-cut run holds a slow pocket on each bend. A hinged
// screen at the high side can be lifted independently of the root mat.
// Root crowns remain level along the run even where its width narrows.
function tributary(job:Job) {
  const {g,fine}=job
  const n=fine?24:12
  const bend=(z:number)=>.196*Math.sin(z*3.047+.412)*Math.max(0,1-Math.abs(z*.687)**3)
  type Row=[number,number,number,number,number,number]
  const rows=(r:number,h:number,y:number,offset:number)=>Array.from({length:n+1},(_,i):Row=>{
    const z=(h===.058?3.32:h===.07?3.283:3.266)*(i/n-.5)
    const k=Math.sin(Math.PI*i/n)
    return [z,r*(.862+.138*k)+offset*Math.cos(z*4.921),h,.025,bend(z),y-(z>.812?Math.min(1,(z-.812)/.2)*(h===.043?.032:0):0)]
  })
  g.loft(shale,rows(.621,.058,.058,.022),[0,0,0],forward)
  g.loft(soil,rows(.588,.07,.1175,.018),[0,0,0],forward)
  g.loft(bath,rows(.248,.043,.185,.057),[0,0,0],forward)
  for(const s of signs) {
    for(let j=0;j<10;j++) {
      const z=(j-4.5)*.303
      const a=j*1.831+s*3.118
      const x=bend(z)+s*.441
      const p:V=[x,.181,z]
      const stock=j%3===1?wetStone:j%3===2?moss:shale
      if(j%3===1)shard(job,p,.141+.057*noise(a),a,stock,1.248+.613*noise(a*2.811))
      else outcrop(job,p,.156+.029*noise(a),1.094+1.001*noise(a*2.811),a,stock)
      const at=add(p,[-.123*s,0,.761*(noise(a+.283)-.5)*.283])
      const h=.332+.371*noise(a+.273)
      if(j%3===1)reed(job,at,h,a,18,.331)
      else for(let i=0;i<3;i++) {
        const angle=-s*(1.181+.377*i)+.399*Math.cos(a)
        fern(job,at,.173+.107*noise(i+a-.375),h*(.711+.291*noise(i+a)),angle)
      }
      if(fine) {
        scatter(job,[x-s*.084,.1875,z],.113,a,14)
        shard(job,[bend(z)+.241*s,.222,z+.071],.077+.071*noise(a+1.72),a+1.511,wetStone,.442)
        if(j===3||j===7)stalk(job,at,h*.94,a,.027,false)
      }
    }
  }
  // A trough with a sprung stop-log. Square sockets let one worker
  // lever out the plank while the hinge pin takes the water load.
  for(const s of signs) {
    const x=.406*s
    slab(g,shale,[x,.083,.816],.38,.116,.369,.059)
    g.beam(timber,[x,.117,.808],[x+.093*s,.787,.819],.103,.123,.017)
    g.beam(steel,[x,.144,.608],[x+.076*s,.624,.806],.083,.076)
    g.box(bridge,[x+.057*s,.591,.816],[.149,.183,.146],.019)
    g.pipe(plate,[x+.059*s,.596,.869],[x+.059*s,.594,.963],.047,9)
    if(fine) {
      fastener(g,[x+.059*s,.594,.963],.024)
      for(const y of [.286,.643,.734]) {
        const u=x+(y-.117)*.139*s
        g.box(y>.7?plate:iron,[u,y,.818],[.123,.037,.157],.007)
        fastener(g,[u,y,.896],.011)
      }
      stains(job,[x+.057*s,.653,.889],.091,.123,.779+s)
      g.beam(lead,[s*.326,.281,.862],[s*.328,.486,.777],.021,.046,.006)
    }
  }
  g.box(oak,[0,.359,.803],[.909,.214,.094],.017)
  g.box(steel,[0,.426,.803],[.843,.041,.129],.009)
  g.pipe(iron,[-.538,.749,.812],[.538,.749,.812],.037,9)
  for(const s of signs) {
    g.pipe(oxide,[s*.152,.449,.832],[s*.151,.761,.812],.019,8)
    g.pipe(zinc,[s*.151-.039,.752,.812],[s*.151+.039,.752,.812],.062,10)
  }
  for(let j=0;j<9;j++) {
    const x=(j-4)*.084
    g.pipe(j===3?iron:rail,[x,.317,.839],[x,.522,.648],.013,7)
  }
  g.pipe(iron,[-.376,.522,.648],[.381,.522,.648],.027,8)
  tag(job,[.196,.367,.85],'C1',.164)
  stains(job,[-.107,.387,.85],.39,.119,1.251,verdigris)
  // Silt streaks are confined to each side of the clear front gate.
  for(const s of signs) {
    const x=s*.397
    g.box(oak,[x,.226,1.37],[.139,.169,.618],.017)
    g.box(iron,[x,.241,1.537],[.166,.207,.069],.009)
    if(fine) {
      fastener(g,[x,.344,1.537],.019,true)
      fastener(g,[x,.258,1.571],.017)
      stains(job,[x,.276,1.679],.091,.094,.791+s,peatStain)
      stains(job,[x,.29,1.5715],.106,.124,3.298+s)
      stepWear(job,[x,.3105,1.321],.071,.277,.624+s)
    }
  }
  // The intake and far grille sit on clear, accessible level collars.
  slab(g,steel,[0,.172,1.298],.814,.083,.599,.087)
  g.band(lead,[0,0,-1.318],.14,.249,.262,0,.013,13,vertical)
  strainer(job,[0,.246,-1.318],.221,true)
}
const lead=metal.satin(0x494d4b)

// Replenishment line with the freeze exchanger offset to the east.
// Open slots below the lifting plates let the operator see ice plugs.
// A single high root shelf breaks the wind over the opposite return.
function heated(job:Job) {
  const {g,m,fine}=job
  slab(g,lead,[.114,.054,-.011],1.437,.108,3.369,.116)
  slab(g,steel,[.091,.112,.017],1.319,.051,3.209,.097)
  slab(g,bath,[.041,.144,.024],.673,.039,2.988,.078)
  g.pipe(oxide,[.423,.194,-1.482],[.423,.194,1.557],.083,9)
  g.pipe(rail,[-.284,.164,-1.504],[-.284,.164,1.599],.063,9)
  for(let j=0;j<6;j++) {
    const z=(j-2.5)*.473
    const raised=j===0||j===5
    const y=raised?.439:.293
    const x=.622
    g.loft(j===2?rail:frost,[[.071,.207,.158,.041],[.196,.224,.209,.047],
      [y,.218,.191,.042],[y+.117,.176,.106,.026,-.009,.041]],[x,0,z],vertical)
    g.box(plate,[.611,.279,z+.009],[.402,.067,.441],.017)
    for(let i=0;i<6;i++) {
      const u=z+.058*(i-2.5)
      g.beam(i===4?heat:steel,[.512,y+.031,u],[.746,y+.127,u],.029,.023)
    }
    if(fine)for(const d of signs)fastener(g,[.685,y+.117,z+.133*d],.014,true)
    if(raised)continue
    // The spill plates key into both longitudinal stringers.
    g.box(steel,[.065,.199,z-.024],[.713,.077,.153],.019)
    for(let i=0;i<6;i++)g.box(i===1?oxide:plate,[.095*(i-2.5),.231,z-.022],[.049,.024,.171],.009)
  }
  // Diaphragm guard with paired bent coolant risers at the inlet.
  formedTube(g,lead,[[.609,.439,-1.161],[.538,.891,-1.202],[.528,.972,-.91],
    [.532,.97,.91],[.584,.774,1.083],[.636,.426,1.117]],.052,.121,11)
  formedTube(g,oxide,[[.688,.398,-1.174],[.666,.823,-1.119],[.624,.795,.899],
    [.641,.448,1.212]],.039,.089,9)
  for(let j=0;j<6;j++) {
    const z=(j-2.5)*.324
    g.box(j===2?blue:shell,[.543,.719,z],[.104,.462,.309],.043)
    g.box(iron,[.523,.909,z],[.147,.057,.241],.009)
    g.pipe(zinc,[.429,.686,z],[.676,.689,z],.036,7)
    if(fine) {
      for(let i=0;i<5;i++)g.box(blackened,[.492,.641+.043*i,z],[.026,.019,.183])
      g.box(m.glow,[.489,.843,z],[.017,.017,.111])
    }
  }
  g.box(plate,[.588,.694,1.173],[.403,.321,.163],.026)
  spigot(job,[.547,.639,1.267],.099)
  dial(job,[.638,.802,1.281],.074)
  stains(job,[.484,.768,1.2545],.117,.121,.349,saltRime)
  for(let i=0;i<3;i++) {
    const z=(i-1)*.883
    const h=i===1?.401:.277
    const x=i===1?-.602:-.561
    slab(g,frame,[x,.081,z],.392,.157,.761,.093)
    slab(g,cold,[x,.111+h*.5,z],.431,h,.812,.097)
    slab(g,blackened,[x,h+.091,z],.446,.149,.819,.071)
    slab(g,peat,[x,h+.153,z],.34,.081,.711,.076)
    for(let k=0;k<3;k++) {
      const p:V=[x+.027*Math.sin(i+k),h+.183,z+.192*(k-1)]
      reed(job,p,.231+.172*noise(i*spiral+k),k*1.621,17,.281)
      if(fine)scatter(job,[x,h+.1935,p[2]],.097,i*5.7+k,13)
    }
    // A removable pressure plate, toe skids and trace-heater access.
    const section=place(job,[x,0,z],-Math.PI/2)
    const face=section.g
    const y=h+.091
    const base=h*.5+.072
    face.box(rail,[.011,base,.218],[.544,h-.087,.038],.017)
    face.box(i===2?shell:frost,[.011,base,.233],[.485,h-.112,.036],.012)
    for(const s of signs) {
      const u=.241*s
      face.box(lead,[u,y-.116,.222],[.039,.279,.047],.008)
      face.pipe(plate,[u,.137,.217],[u,.137,.263],.023,7)
      if(fine) {
        fastener(face,[u,.137,.263],.014)
        fastener(face,[u,y-.031,.2455],.013)
      }
    }
    if(fine) {
      for(let j=0;j<5;j++) {
        const u=.037*j-.172
        face.box(blackened,[u,base,.251],[.019,h-.19,.009],.003)
      }
      const u=.118
      tag(section,[u,base,.251],'A'+(i+1),.127)
      stains(section,[.016,y+.051,.223],.416,.114,i+.492,saltRime)
      stains(section,[.018,h+.001,.251],.291,h-.167,i+.37)
      stepWear(job,[x,h+.1935,z],.112,.293,.63+i)
    }
  }
  g.pipe(heat,[-.504,.187,-1.463],[-.519,.189,1.496],.049,11)
  g.box(lead,[-.511,.194,1.443],[.237,.181,.228],.034)
  spigot(job,[-.507,.193,1.553],.068)
  formedTube(g,plate,[[-.61,.176,1.419],[-.681,.176,1.416],[-.681,.297,1.399],
    [-.69,.309,1.168]],.023,.043,8)
  if(fine) {
    for(const y of [.163,.292])for(const s of signs)fastener(g,[-.578+.171*(s+1)*.411,y,1.286],.012)
    stains(job,[-.527,.312,1.289],.21,.147,2.74,saltRime)
  }
  slab(g,rail,[0,.156,1.29],.836,.106,.699,.111)
  strainer(job,[0,.158,-1.318],.216)
  if(fine)cord(g,cable,[.516,.689,1.127],[.272,.515,1.179],[.368,.514,1.444],[.513,.186,1.321],.021)
}
const frame=metal.carbon(0x32393a)
const peat=metal.grit(0x39352d)
const shell=metal.enamel(0x546365)
const blue=metal.enamel(0x3f535c)

// An arid runoff channel is wrapped around a salvaged flume. Offset
// stepped gabions on the west make a sheltered pocket above the clay
// invert. A small grit trap and a sluice feed the collection end.
function flume(job:Job) {
  const {g,fine}=job
  slab(g,dark,[-.146,.044,-.058],.791,.088,3.317,.132)
  g.pipe(lead,[-.026,.151,-1.548],[-.026,.151,1.502],.128,11)
  // The interior follows a circular bed over the full run. Its actual
  // sectional return lets the rim read below eye level from either side.
  const n=fine?16:8
  for(let j=0;j<6;j++) {
    const z=(j-2.5)*.461
    const profile=Array.from({length:n+1},(_,i)=>{
      const a=(i/n-.5)*2.312
      const x=.369*Math.sin(a)
      const y=.513-.369*Math.cos(a)
      return {a:[x,y,z-.226] as V,b:[x,y,z+.226] as V,n:unit([-Math.sin(a),Math.cos(a),0])}
    })
    fold(g,j===2?red:ceramic,dark,profile,.073)
    if(j===0)continue
    const seam=z-.231
    g.turn(oxide,[0,.513,seam],[[-.036,.432],[-.032,.468],[.029,.468],[.039,.433]],
      n,forward,Math.PI+.394,Math.PI*2-.394)
    for(const s of signs) {
      g.box(ore,[s*.359,.361,seam],[.089,.102,.123],.019)
      if(fine)fastener(g,[s*.359,.411,seam],.019,true)
    }
  }
  slab(g,wash,[0,.166,-.069],.357,.046,2.278,.041)
  for(let j=0;j<7;j++) {
    const z=(j-3)*.427
    const h=.26+(.664*Math.max(.213,Math.sin(j*.624+.057)))
    const x=-.532-.07*Math.cos(j*.814)
    slab(g,mortar,[x,h*.468,z],.452,.911*h,.404,.069)
    g.pipe(iron,[x,.071,z],[x,h,z],.094,8)
    for(let k=0;k<3;k++) {
      const y=h*(.172+.307*k)
      const colour=tint(k===1?ceramic:grain,.864+.21*noise(j*.331+k))
      g.box(colour,[x-.049,y,z],[.387,.294*h,.409],.021)
      if(!fine)continue
      const outer=place(job,[x,0,z],-Math.PI/2)
      const height=.236*h
      const skew=.014*Math.cos(k*1.928+j)
      for(const d of signs) {
        const wire=d*.146
        outer.g.pipe(k===1?iron:rail,[wire,y-height*.52,.253],[skew,y+height*.51,.251],.006,6)
        outer.g.pipe(iron,[wire,y+height*.514,.253],[skew,y-height*.491,.251],.005,6)
        fastener(outer.g,[wire,y,.261],.011)
      }
      stains(outer,[.014,y+.108*h,.2425],.31,.197*h,4.469*j+1.247*k,k===2?peatStain:saltRime)
      for(const d of signs)g.pipe(steel,[x-.243,y-.126*h,z+.136*d],[x-.261,y+.143*h,z+.136*d],.011,6)
      g.box(iron,[x-.246,y,z],[.031,.021,.447],.006)
    }
    if(j%3===2) {
      slab(g,loam,[x,h+.011,z],.344,.081,.321,.041)
      herb(job,[x,h+.033,z],.132,j*.946,17,1.079)
    } else {
      outcrop(job,[x,h-.067,z],.178,1.062,spiral*j,stone)
      if(fine) {
        for(let i=0;i<7;i++) {
          const u=.178*Math.sin(i*1.17)
          const v=.149*Math.cos(i*1.17)
          shard(job,[x+u,h*.92,z+v],.043+.026*noise(i*1.73+j),j*.919+i,stone,.983)
        }
      }
    }
    if(j%2===1)continue
    const p:V=[.523,0,z]
    g.band(mortar,p,0,.116,.289,0,.017,9,vertical)
    g.band(ceramic,p,.089,.281,.237,0,.026,10,vertical)
    g.band(oxide,p,.146,.186,.253,.211,.006,9,vertical)
    g.band(loam,p,.264,.299,.191,0,0,11,vertical)
    for(let i=0;i<3;i++)herb(job,[.528+.069*Math.cos(i*spiral),.288,z+.067*Math.sin(i*spiral)],
      .157+.041*noise(i+j),i+.724*j,19,1.417)
    if(fine) {
      scatter(job,[.523,.299,z],.14,j*.173,24)
      patina(job,p,.245,.237,.123,.237,10,.169,4.25,j*.731,saltRime)
    }
    g.pipe(heat,[.532,.119,z],[.263,.214,z+.071],.041,8)
  }
  for(let k=0;k<3;k++) {
    const z=-1.253+k*.924
    g.pipe(heat,[-.507,.173,z],[.561,.174,z],.071,9)
  }
  g.box(iron,[0,.127,1.306],[.911,.141,.546],.036)
  g.box(rail,[0,.166,-1.371],[.756,.176,.467],.044)
  strainer(job,[0,.238,-1.318],.189,true)
  // Ball valve in a cast heel, with fill and inspection stems.
  g.box(iron,[-.526,.261,1.469],[.28,.309,.114],.026)
  g.band(ore,[-.531,0,1.502],.21,.523,.083,0,.017,9,vertical)
  spigot(job,[-.529,.294,1.533],.079)
  handwheel(job,[-.531,.461,1.609],.133,6)
  formedTube(g,iron,[[-.535,.456,1.476],[-.511,.494,1.187],[-.311,.494,1.078],[-.288,.241,1.066]],.031,.076,9)
  if(fine) {
    for(const s of signs)fastener(g,[-.526+s*.099,.176,1.526],.016)
    stains(job,[-.527,.352,1.526],.207,.138,2.981,peatStain)
    tag(job,[-.174,.136,1.578],'B2',.154)
  }
  if(fine)for(let i=0;i<15;i++) {
    const z=.117*(i-7)
    shard(job,[.133*Math.cos(z*17),.184,z],.062,i*.63,i%3===1?shale:dark,.517)
  }
}
const mortar=metal.grit(0x514238)

export function rill(job:Job) {
  const {g,fine}=job
  if(job.ice)heated(job)
  else if(job.dry)flume(job)
  else tributary(job)
  slab(g,blackened,[0,.176,1.258],.641,.067,.406,.041)
  const n=fine?13:7
  for(let i=0;i<n;i++) {
    const x=.557*((i+.5)/n-.5)
    g.box(i===3?oxide:zinc,[x,.2095,1.258],[.265/n,.024,.347],.004)
  }
  if(fine) {
    for(const x of signs)fastener(g,[x*.291,.2095,1.396],.016,true)
    stepWear(job,[0,.2215,1.23],.013,.117,.319)
  }
}
