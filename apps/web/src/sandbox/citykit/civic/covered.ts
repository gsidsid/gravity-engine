import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, cross, mul, sub, tau, unit, X, Y, Z } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { screw, top } from '../mobility/machining.ts'
import { chip, fretting, rust } from '../mobility/yardwear.ts'
import { type Job, forward, place, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, fold, oxide, tint } from './joinery.ts'
import { apron, drain } from './hardscape.ts'
import { handwheel, spigot } from './millwork.ts'
import { legend, serial } from './shiftPlates.ts'
import { noise, scar, stepWear } from './wear.ts'
import { oldCoat, peatStain, saltRime, stains } from './mineral.ts'

const cast=metal.grit(0x5b5751)
const steel=metal.satin(0x606865)
const aluminum=metal.satin(0x787a75)
const iron=metal.satin(0x414546)
const lead=metal.satin(0x515552)
const plate=metal.satin(0x3d4545)
const pitch=metal.carbon(0x36383a)
const copper=metal.satin(0x755746)
const bronze=metal.satin(0x6e624c)
const old=metal.grit(0x655543)
const timber=metal.grit(0x574533)
const light=metal.glass(0x3d4c46)
const tar=metal.grit(0x393631)
const slate=metal.grit(0x545353)
const cladding=metal.enamel(0x44534b)
const primer=metal.enamel(0x714235)
const grit=metal.grit(0x474744)

// Strip lighting has two retained end caps, aged wire guard and a ballast
// on the dark side. Two small lugs suspend it from the local truss.
function fixture(job:Job,at:V,w:number) {
  const {g,fine,m}=job
  const q=(x:number,y:number,z:number)=>add(at,[x,y,z])
  g.box(lead,at,[w,.126,.159],.021)
  g.box(blackened,q(0,-.046,0),[w+.042,.084,.193],.011)
  g.pipe(m.glow,q(-w*.477,-.084,0),q(w*.477,-.084,0),.038,fine?10:6)
  for(const s of signs) {
    const u=.463*w*s
    g.box(iron,q(u,-.076,0),[.071,.114,.17],.017)
    g.pipe(steel,q(u,.059,0),q(u,.239,0),.019,7)
    if(fine) {
      fastener(g,q(u,-.048,.0965),.012)
      g.pipe(steel,q(u,-.084,-.06),q(u,-.151,-.06),.011,6)
    }
  }
  if(fine) {
    for(const s of signs)g.pipe(iron,q(-w*.459,-.117,.069*s),q(w*.471,-.117,.069*s),.007,6)
    const n=Math.ceil(w/.118)
    for(let j=1;j<n;j++) {
      const x=w*.922*(j/n-.5)
      formedTube(g,steel,[q(x,-.06,-.077),q(x,-.138,-.066),q(x,-.138,.067),q(x,-.056,.077)],.005,.027,6)
    }
    g.box(iron,q(-.199*w,.04,.016),[.294*w,.083,.076],.013)
    cord(g,cable,q(-.232*w,.067,.045),q(-.178*w,.124,.174),q(-.112*w,.111,.176),q(-.023*w,.056,.021),.011,10)
  }
}

// Service hatches face the outside of the wall. Their replacement strips,
// drain land and isolation label stay attached to the same removable door.
function hatch(job:Job,p:V,w:number,h:number,id:string) {
  const {g,fine,m}=job
  const y=yard(job.w,job.theme,fine)
  const q=(u:number,t:number,z:number)=>add(p,[u*w,t*h,z])
  milled(g,iron,p,w,h,.084,.057,.017)
  milled(g,pitch,q(.003,0,.041),.926*w,.911*h,.046,.037,.009)
  milled(g,job.ice?steel:cladding,q(.001,.009,.059),.859*w,.859*h,.037,.033,.006)
  g.box(oxide,q(-.369,0,.083),[.037,.277*h,.031],.007)
  for(const k of signs)g.box(lead,q(.411,.244*k,.079),[.069,.114*h,.046],.011)
  legend(job,q(-.041,.247,.083),id,.529*w,.184*h)
  for(let j=0;j<5;j++)g.box(j===1?lead:pitch,q(.008,-.198+.057*j,.079),[.481*w,.03*h,.024],.004)
  g.box(m.glow,q(-.141,.101,.078),[w*.131,.019,.014])
  if(!fine)return
  for(const k of signs) {
    fastener(g,q(.281,-.318*k,.0775),.014)
    fastener(g,q(-.283,-.318*k,.0775),.014)
    rust(y,q(.264,-.292*k,.0775),forward,.044,.063,417+k)
  }
  stains(job,q(.067,-.113,.0775),w*.317,h*.201,1.63,job.ice?saltRime:peatStain)
  fretting(y,q(-.124,-.376,.0775),forward,.42*w,.039,12,173)
}

// Rainwater from each north-light is collected at the bottom of the
// sawtooth. The reclaimed workshop beams bear only on the uphill side.
// The opposite long edge can open directly into a market frontage.
function northLight(job:Job) {
  const {g,fine,m}=job
  const y=yard(job.w,job.theme,fine)
  apron(job,3.54,5.73,.307)
  // The grout is recessed a nominal 2 mm. At coarse detail a flag joint
  // crosses the approach datum, so retain its flush transition strip.
  g.box(tar,[0,.0297,.011],[2.224,.0166,4.92])
  if(!fine)g.box(lead,[0,.031,2.361],[.006,.018,.204])
  drain(job,-1.218,.071,4.476,true)
  drain(job,1.127,.043,4.023,true)
  // A split in an old paving flag has been drilled at each end and
  // plated with a shallow anti-slip stitching bar.
  g.box(iron,[-.678,.038,.948],[.331,.009,.362],.004)
  for(let i=0;i<6;i++)g.box(i===1?oxide:steel,[-.678,.042,.831+.046*i],[.294,.004,.017])
  for(const d of signs) {
    g.box(plate,[d*1.108,.045,.019],[.036,.019,4.441],.004)
    if(fine)for(let j=0;j<7;j++) {
      const z=j*.617-1.852
      const x=d*(.391+.221*noise(d+j))
      scar(job,[x,.04,z],X,Z,.162,.198,2.671*j+d,tar)
      stepWear(job,[x-.174,.04,z+.099],.053,.117,j*.746+d)
    }
  }
  for(let j=0;j<4;j++) {
    const z=-2.297+j*1.517
    const at:V=[1.451,0,z]
    const above=(x:number)=>2.815+.039*x
    // The cast heel spreads under an external U-chord. Hollow behind
    // the face plate is a dry compartment for the vertical rain pipe.
    slab(g,grit,[1.437,.144,z],.588,.241,.634,.117)
    g.loft(cast,[[.171,.277,.204,.047],[.337,.256,.193,.063],
      [.594,.198,.149,.051],[1.617,.171,.124,.035,-.017,.039],
      [2.218,.188,.169,.047,0,.031],[2.806,.244,.274,.073,0,-.031]],at,vertical)
    for(const d of signs) {
      g.beam(iron,[1.389,.311,z+d*.177],[1.454,2.404,z+d*.136],.083,.106,.009)
      g.beam(lead,[1.371,2.331,z+.137*d],[.62,2.805,z+.073*d],.124,.063,.013)
      g.beam(iron,[1.406,.241,z+d*.168],[1.571,.741,z+d*.138],.081,.114,.009)
    }
    g.box(iron,[1.434,.288,z],[.491,.083,.443],.016)
    g.box(steel,[1.464,1.976,z],[.476,.166,.458],.031)
    g.box(plate,[1.441,2.338,z],[.487,.168,.413],.029)
    g.pipe(lead,[1.243,2.343,z-.231],[1.249,2.346,z+.231],.044,9)
    g.box(iron,[1.31,.961,z],[.193,.627,.279],.023)
    g.box(cladding,[1.265,.974,z],[.149,.491,.317],.041)
    const face=place(job,[1.196,0,z],-Math.PI/2)
    legend(face,[0,1.119,.0125],'N 0'+(j+2),.246,.091)
    for(let i=0;i<4;i++)face.g.box(blackened,[0,.803+.046*i,.008],[.171,.026,.034],.007)
    if(fine) {
      const heel=place(job,[1.437,0,z],-Math.PI/2)
      stains(heel,[0,.224,.294],.287,.171,j*1.829,peatStain)
      fastener(g,[1.249,2.346,z+.231],.021)
      stains(job,[1.374,2.392,z+.2065],.223,.09,3.797*j)
      for(const d of signs) {
        fastener(face.g,[.098*d,.972,.0055],.011)
        chip(y,[1.294,1.949,z+.229],forward,.041,.053,74+j+d)
      }
    }
    const end=place(job,at,Math.PI/2)
    hatch(end,[0,1.125,.159],.456,.631,'RISER '+(j+1))
    if(fine) {
      for(const d of signs) {
        fastener(g,[1.437+d*.161,.3295,z+.124],.021,true)
        fastener(g,[1.466+d*.173,1.939,z+.229],.019)
      }
      stains(job,[1.451,2.016,z+.229],.337,.093,.873+j)
      stains(job,[1.437,.219,z+.317],.274,.161,j+.173,peatStain)
      rust(y,[1.429,.289,z+.2215],forward,.121,.046,152+j)
    }
    g.pipe(oxide,[1.589,.189,z-.114],[1.623,2.91,z-.132],.043,9)
    g.pipe(iron,[1.621,2.774,z-.134],[1.667,2.977,z-.128],.081,9)
    g.beam(plate,[-1.637,above(-1.637),z],[1.534,above(1.534),z],.243,.193,.019)
    g.beam(steel,[-1.556,above(-1.556)-.136,z],[1.479,above(1.479)-.136,z],.063,.243,.009)
    g.beam(blackened,[-1.671,above(-1.671)+.133,z],[1.621,above(1.621)+.133,z],.069,.222,.008)
    for(let k=0;k<4;k++) {
      const x=-1.228+.661*k
      g.box(k===2?primer:iron,[x,above(x),z],[.103,.32,.237],.013)
      if(fine) {
        for(const d of signs)fastener(g,[x,above(x)+d*.096,z+.1185],.014)
        stains(job,[x,above(x)+.083,z+.1185],.054,.133,k+.467*j)
      }
    }
    if(j===3)break
    const bay=place(job,[0,0,z])
    const upper=(u:number,t:number)=>2.926+u*.039+t*.298
    // Riveted seam strips run uphill with the corrugations. The
    // clerestory lip at the high end covers the glass rebate below.
    const count=fine?18:8
    for(let k=0;k<count;k++) {
      const x=3.247*((k+.5)/count-.5)
      const p=(v:number,t:number):V=>[x+v,upper(x+v,t),t]
      const w=3.238/count
      const stock=tint(k%6===1?cladding:k%5===2?lead:steel,.751+.211*noise(3*k+j))
      const rows=[[-.5,0],[-.369,.037],[-.261,.043],[-.177,.011],[.312,.009],[.441,.037],[.5,.028]].map(([u,h])=>{
        const delta:V=[0,h,0]
        return {a:add(p(u*w,-.017),delta),b:add(p(u*w,1.489),delta),n:unit([-.039,1,-.298])}
      })
      fold(bay.g,stock,pitch,rows,.029)
      if(fine&&k%2) {
        for(let i=0;i<3;i++) {
          const t=.069+i*.643
          fastener(bay.g,[x,upper(x,t)+.011,t],.012,true)
        }
      }
    }
    for(const d of signs) {
      const x=d*1.578
      bay.g.beam(timber,[x,upper(x,-.03)-.038,-.048],[x,upper(x,1.546)-.062,1.548],.157,.153,.013)
      bay.g.beam(plate,[x,above(x),.037],[x,above(x),1.479],.109,.126,.013)
      bay.g.beam(oxide,[x,above(x),.707],[x,upper(x,1.382)-.056,1.399],.046,.039)
      if(fine) {
        const face=place(bay,[x,0,0],d*Math.PI/2)
        for(let k=0;k<5;k++)fastener(face.g,[-d*(.166+k*.269),above(x),.063],.013)
      }
    }
    bay.g.beam(lead,[-1.649,upper(-1.649,1.48),1.482],[1.635,upper(1.635,1.48),1.482],.108,.156,.014)
    bay.g.beam(iron,[-1.652,above(-1.652)+.148,1.501],[1.631,above(1.631)+.148,1.5],.079,.183,.013)
    for(let i=0;i<7;i++) {
      const x=(i-3)*.433
      bay.g.box(j===1&&i===2?timber:light,[x,above(x)+.334,1.49],[.421,.357,.053],.009)
      bay.g.box(iron,[x-.214,above(x)+.323,1.493],[.039,.477,.113],.009)
      if(fine) {
        bay.g.box(steel,[x,above(x)+.291,1.518],[.409,.027,.022],.003)
        stains(bay,[x,above(x)+.491,1.5165],.319,.231,i+4.97*j,peatStain)
      }
    }
    bay.g.pipe(iron,[1.542,2.511,-.023],[1.537,2.617,1.538],.062,11)
    // The inner buttress face is a public leaning rail, with lapped
    // boards below it. A narrow hanging drip tray catches the runoff.
    const inside=place(bay,[1.34,0,.7585],-Math.PI/2)
    const rail=inside.g
    rail.box(iron,[0,.469,-.041],[1.334,.109,.197],.013)
    rail.box(plate,[0,.827,-.068],[1.311,.101,.153],.017)
    for(let i=0;i<6;i++) {
      const u=(i-2.5)*.193
      const r=.117+.226*noise(i+j*.26)
      rail.box(i===j?cladding:tint(timber,.834+.25*r),[u,.638,.024],[.182,.532,.086],.013)
      if(fine) {
        fastener(rail,[u,.799,.067],.012)
        fastener(rail,[u,.483,.067],.014)
        stains(inside,[u,.766,.067],.137,r,i*3.139+j,peatStain)
      }
    }
    rail.box(old,[.014,.937,.047],[1.234,.076,.226],.021)
    rail.pipe(iron,[-.724,.921,.156],[.724,.921,.156],.037,9)
    rail.pipe(copper,[-.719,.294,.027],[.723,.294,.027],.039,9)
    for(const k of signs) {
      rail.box(iron,[k*.438,.866,.122],[.054,.15,.153],.019)
      rail.beam(plate,[.546*k,.943,-.011],[.556*k,.471,.123],.039,.073,.009)
    }
    if(j===1) {
      rail.box(iron,[.031,1.512,-.187],[1.414,.671,.167],.027)
      rail.box(cladding,[.027,1.491,-.104],[1.276,.574,.047],.018)
      legend(inside,[.019,1.523,-.069],'MILL  APPROACH',1.031,.219)
      if(fine) {
        serial(inside,[.009,1.312,-.0805],'SERVICE ROUTE    13',.047)
        stains(inside,[-.293,1.419,-.0805],.412,.136,.643)
      }
    }
    // Hangers at the accessible edge carry a second insulated race.
    cord(bay.g,cable,[-1.524,2.737,.061],[-1.483,2.426,.611],
      [-1.459,2.491,1.159],[-1.481,2.743,1.473],.027,13)
    bay.g.box(iron,[-1.484,2.758,.746],[.133,.117,1.504],.014)
    const shadow=place(bay,[0,0,.611])
    shadow.g.beam(iron,[-1.565,2.751,0],[1.512,2.876,0],.094,.143,.009)
    fixture(shadow,[-.153,2.62,0],1.485)
    if(fine) {

      cord(shadow.g,cable,[.34,2.68,.021],[.566,2.831,.241],[.918,2.722,.263],[1.478,2.539,.121],.021,14)
    }
  }
  for(const d of signs) {
    const end=place(job,[0,0,d>0?2.254:-2.297],d>0?0:Math.PI)
    const pad=end.g
    pad.box(iron,[.097,2.517,.067],[1.227,.224,.137],.036)
    legend(end,[.114,2.521,.143],d>0?'DOCKS   03':'MILLS   21',1.087,.161)
    for(const k of signs)pad.pipe(steel,[.439*k,2.607,.047],[.439*k,2.777,.023],.019,7)
    if(fine) {
      for(const k of signs)fastener(pad,[.097+.553*k,2.516,.1355],.017)
      pad.box(m.glow,[.108,2.409,.048],[.887,.023,.057])
    }
  }
}

const iceSheet=metal.enamel(0x687776)
const white=metal.ceramic(0x84857f)
const frost=metal.glass(0x31454f)
const blue=metal.enamel(0x485f6a)
const blueIron=metal.satin(0x495356)
const nickel=metal.satin(0x747f80)
const land=metal.grit(0x646968)
const warning=metal.enamel(0x9a6943)
const datum=1.622

// Curved, closed cold formed sheets. Varying the start and end angles
// leaves real rebates for the sealed window lights along the haunch.
function vault(job:Job,z:number,span:number,r:number,t:number,panel:typeof iron,
  lo=-Math.PI/2,hi=Math.PI/2,density=24) {
  const n=Math.max(2,Math.ceil((hi-lo)*density/Math.PI*(job.fine?1:.59)))
  const rows=Array.from({length:n+1},(_,j)=>{
    const a=lo+(hi-lo)*j/n
    const p=(u:number):V=>[r*Math.sin(a),datum+r*Math.cos(a),z+u*span*.5]
    return {a:p(-1),b:p(1),n:unit([Math.sin(a),Math.cos(a),0])}
  })
  fold(job.g,panel,blueIron,rows,t)
}

// Twin return ducts feed a continuous radiant shelf. The pressure rings
// can be uncoupled in the centre bay without disassembling either end.
// All three sealed roof skins are inset between the bolted frames.
function snowLock(job:Job) {
  const {g,fine,m}=job
  const y=yard(job.w,job.theme,fine)
  slab(g,plate,[0,.013,0],3.447,.026,5.631,.256)
  slab(g,iron,[0,.025,.003],3.367,.018,5.399,.171)
  for(let i=0;i<9;i++) {
    const z=.568*(i-4)
    g.box(i===6?nickel:tint(land,.847+.139*noise(1.33*i)),[0,.034,z],[2.586,.012,.559],.003)
    if(fine) {
      for(const s of signs) {
        const x=s*.776
        g.box(blueIron,[x,.04,z],[.523,.007,.079])
        g.box(i===4?warning:steel,[x,.044,z],[.317,.006,.029])
        for(const t of signs)screw(job,[x+t*.217,.0435,z],top,.016)
        stepWear(job,[x*.511,.04,z-.183],.436,.193,3.83*s+i)
      }
    }
  }
  for(const s of signs) {
    const x=s*1.487
    const inward=place(job,[x,0,0],-s*Math.PI/2)
    const out=place(job,[x,0,0],s*Math.PI/2)
    const u=out.g
    const core=inward.g
    slab(g,grit,[x,.148,0],.456,.241,5.137,.173)
    g.box(iron,[x,.747,.021],[.177,1.364,4.971],.019)
    g.box(blue,[x,1.554,0],[.209,.171,4.961],.023)
    g.box(plate,[x,.824,-.006],[.248,.121,5.014],.013)
    drain(job,x*.758,.033,4.796,true)
    core.pipe(aluminum,[-2.389,.942,.266],[2.39,.942,.266],.041,10)
    core.box(plate,[.011,.262,.197],[4.827,.153,.146],.027)
    core.box(m.glow,[.047,.233,.267],[4.556,.027,.023],.004)
    for(let j=0;j<3;j++) {
      const t=(j-1)*1.587
      const view=j!==(s>0?0:1)
      u.box(j===0?blueIron:iceSheet,[t,.537,.087],[1.446,.604,.147],.051)
      u.box(plate,[t,1.214,.131],[1.351,.613,.118],.067)
      core.box(blueIron,[t,1.234,.077],[1.436,.593,.127],.047)
      if(view) {
        u.box(frost,[t,1.207,.187],[1.199,.469,.057],.019)
        core.box(frost,[t,1.218,.156],[1.274,.477,.046],.017)
        for(const k of signs) {
          u.box(nickel,[t+.187*k,1.197,.203],[.047,.603,.081],.013)
          core.box(iron,[t+.564*k,1.212,.166],[.041,.561,.063],.014)
        }
        for(let i=0;i<5;i++)u.box(i===1?copper:blueIron,[t,.661-i*.061,.158],[1.042,.027,.042],.006)
        if(fine) {
          stains(out,[t+.237,1.381,.2155],.458,.291,t*3.364+s,saltRime)
          stains(out,[t,.712,.1605],.812,.286,4.358*j+s)
          for(const k of signs) {
            u.pipe(copper,[t+.581*k,.484,.19],[t+.581*k,.759,.19],.036,9)
            u.pipe(nickel,[t+.581*k,.526,.193],[t+.581*k,.561,.193],.043,7)
          }
        }
      } else {
        hatch(out,[t,1.221,.186],1.184,.624,'FROST  07')
        hatch(inward,[t,1.235,.141],1.161,.584,'CALLOUT  4')
        g.pipe(copper,[x,.429,-t*s],[1.686*s,.429,-t*s],.154,13)
        for(const k of signs) {
          const q=t+.43*k
          spigot(out,[q,.539,.171],.091)
          u.box(iron,[q,.726,.172],[.341,.089,.079],.017)
        }
      }
      core.box(plate,[t,.931,.168],[.127,.116,.224],.023)
      core.box(steel,[t,.936,.269],[.084,.097,.103],.013)
    }
    formedTube(core,aluminum,[[-2.433,.712,.103],[-2.419,.941,.262],[-2.196,.942,.266]],.039,.097,9)
    formedTube(core,aluminum,[[2.211,.941,.269],[2.435,.936,.263],[2.431,.711,.103]],.039,.089,9)
    // Two accessible heater lines each have their own unions and seals.
    for(const h of [.323,1.563]) {
      u.pipe(h<1?oxide:iron,[-2.514,h,.188],[2.518,h,.188],.049,11)
      for(const t of [-2.124,-.417,1.838]) {
        u.pipe(nickel,[t-.053,h,.188],[t+.051,h,.188],.069,10)
        u.box(steel,[t,h,.167],[.149,.161,.101],.026)
      }
    }
  }
  for(let i=0;i<3;i++) {
    const z=(i-1)*1.587
    vault(job,z,1.483,1.581,.142,i===1?iceSheet:white,-.931,.931)
    vault(job,z,1.476,1.584,.147,blue,-1.574,-1.176)
    vault(job,z,1.477,1.584,.147,blue,1.176,1.574)
    for(const s of signs) {
      const a=1.055*s
      vault(job,z,1.511,1.538,.049,s===-1&&i===0?plate:frost,a-.173,a+.173)
      for(const d of signs) {
        const t=a+.127*d
        vault(job,z,1.486,1.614,.211,blueIron,t-.029,t+.029)
      }
      for(const u of [.381,.487]) {
        const x=1.58*s*Math.sin(u),h=datum+1.58*Math.cos(u)
        g.pipe(steel,[x,h,z-.768],[x,h,z+.768],.037,9)
      }
    }
    if(fine) {
      const n=Math.ceil(1.862*24/Math.PI)
      const half=.931/n
      const r=1.581*Math.cos(half)
      for(const j of [2,5,10,12]) {
        const a=-.931+(j+.5)*2*half
        const normal:V=[Math.sin(a),Math.cos(a),0]
        const side:V=[Math.cos(a),-Math.sin(a),0]
        const anchor=add([0,datum,z],mul(normal,r))
        const q=add(anchor,[0,0,-.392])
        stains(job,q,.137,.822,1.818*j+i,j===2?saltRime:oldCoat,side,Z,normal)
        if(i===1&&j===2) {
          g.box(blueIron,anchor,[.121,.031,.677],.009,[side,normal,Z])
          for(const k of signs)g.box(nickel,add(anchor,[0,0,k*.179]),[.154,.041,.034],.004,[side,normal,Z])
        }
      }
    }
    // Flat top service spine with a protected cable loop and removable
    // pressure hatch. Underneath, a narrow acoustic baffle carries light.
    g.box(iron,[0,3.192,z],[.762,.176,1.509],.037)
    g.box(i===2?blue:white,[0,3.281,z],[.593,.074,1.307],.027)
    for(let k=0;k<7;k++)g.box(i===2?pitch:blueIron,[-.053,3.316,z+(k-3)*.137],[.337,.041,.066],.011)
    g.box(plate,[0,2.914,z],[.933,.241,.237],.036)
    fixture(job,[0,2.685,z],.849)
    if(fine) {
      for(const s of signs) {
        fastener(g,[.241,3.318,z+.497*s],.023,true)
        chip(y,[.254*s,3.318,z+.183],top,.038,.141,i*431+s)
      }
      stepWear(job,[0,3.318,z-.307],.294,.561,i*2.137)
    }
  }
  for(let j=0;j<4;j++) {
    const z=(j-1.5)*1.587
    const edge=j===0||j===3
    for(const s of signs) {
      const x=1.482*s
      g.box(blueIron,[x,.839,z],[.414,1.631,.203],.039)
      g.box(steel,[x,.339,z],[.484,.591,.334],.041)
      g.box(blue,[x,.731,z],[.463,.191,.246],.034)
      g.box(white,[x,1.59,z],[.439,.213,.224],.031)
      for(const k of [.413,.902,1.417]) {
        const foot=place(job,[x,0,z],s*Math.PI/2)
        foot.g.box(iron,[0,k,.181],[.239,.161,.079],.017)
        if(fine)fastener(foot.g,[0,k,.2205],.028)
      }
    }
    vault(job,z,.228,1.678,.316,edge?blueIron:enamelRing)
    vault(job,z+.049,.069,1.704,.146,nickel,-1.531,1.531)
    for(let k=-5;k<=5;k++) {
      const a=k*.254
      const x=1.623*Math.sin(a)
      const h=datum+1.623*Math.cos(a)
      g.pipe(iron,[x,h,z-.146],[x,h,z+.142],.053,8)
      if(fine&&edge)fastener(g,[x,h,z+.142],.033)
    }
  }
  for(const s of signs) {
    const door=place(job,[0,0,s*2.381],s>0?0:Math.PI)
    const u=door.g
    vault(door,.137,.291,1.636,.208,iceSheet,-1.387,1.387)
    vault(door,.272,.121,1.591,.116,iron,-1.224,1.224)
    u.box(blue,[0,2.819,.147],[1.513,.367,.323],.081)
    legend(door,[0,2.833,.316],s>0?'UNDERPASS  07':'SOUTH  07',1.257,.223)
    for(const d of signs) {
      const x=1.481*d
      u.box(iron,[x,1.291,.161],[.318,1.311,.183],.049)
      u.box(blue,[x,1.233,.259],[.214,.851,.077],.019)
      u.box(m.glow,[x,1.174,.303],[.036,.59,.031],.007)
      u.box(plate,[x,.646,.193],[.367,.169,.261],.021)
      u.box(warning,[x,.676,.322],[.313,.029,.026],.009)
      if(fine) {
        for(const k of signs)fastener(u,[x+.079*k,1.593,.2975],.014)
        stains(door,[x,1.146,.2975],.114,.271,d+1.25,saltRime)
      }
    }
  }
}
const enamelRing=metal.enamel(0x52676d)

const sail=metal.cord(0x584b3e)
const spall=metal.grit(0x695946)
const rip=metal.cord(0x483b31)
const twine=metal.cord(0x8a7553)
const liner=metal.elastic(0x342f29)
const clay=metal.grit(0x724f3f)
const red=metal.enamel(0x7c4933)
const ore=metal.satin(0x764d36)
const sand=metal.grit(0x796953)

// A continuous sewn piping follows every knot of the canopy. Share
// adjacent rings so even a tight change in slope has no exposed cap.
function piping(job:Job,path:V[],r:number,stock:typeof twine) {
  const {g,fine}=job
  const n=fine?7:5
  for(const [i,p] of path.entries()) {
    const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)]
    const axis=unit(sub(b,a))
    const across=unit(cross(axis,Y))
    const up=cross(across,axis)
    const start=g.pos.length/3
    for(let j=0;j<n;j++) {
      const theta=tau*j/n
      const normal=add(mul(up,Math.cos(theta)),mul(across,Math.sin(theta)))
      const x=g.vertex(add(p,mul(normal,r)),normal,stock)
      if(i>0) {
        const y=start+(j+1)%n
        g.idx.push(x-n,x,y,x-n,y,y-n)
      }
    }
  }
}

// Three coarse industrial awnings are pulled against alternating high
// and low pivots. The bias of each panel tracks the loaded diagonal and
// the seam tape overlaps downhill. The valley at the centre catches dust.
function saddle(job:Job,bay:number) {
  const {fine,g}=job
  const z0=(bay-1.5)*1.621
  const nx=fine?22:10,nz=fine?19:8
  const loaded=(u:number,v:number)=>{
    const low=(1-u)*(1-v)+u*v
    const twist=bay%2?1-low:low
    const slack=.128*Math.sin(Math.PI*u)+.071*Math.sin(Math.PI*v)
    const ripple=.017*Math.sin(9.811*u+bay)*Math.sin(v*15.113)*Math.sin(Math.PI*u)
    return 2.676+.676*twist-slack+ripple
  }
  const at=(u:number,v:number,h=0):V=>[3.084*(u-.5),loaded(u,v)+h,z0+.016+1.589*v]
  const normal=(u:number,v:number):V=>unit([
    (loaded(u-.001,v)-loaded(u+.001,v))/.006168,1,
    (loaded(u,v-.001)-loaded(u,v+.001))/.003178])
  const low=(u:number,v:number)=>add(at(u,v),mul(normal(u,v),-.022))
  for(let i=0;i<nx;i++) {
    const a=i/nx,b=(i+1)/nx
    const c=i%7===2&&bay===1?rip:sail
    const stock=tint(c,.823+.117*Math.cos(i*.753+bay))
    for(let j=0;j<nz;j++) {
      const f=j/nz,k=(j+1)/nz
      const n=normal((a+b)/2,(f+k)/2)
      const p=at(a,f),q=at(b,f),r=at(b,k),s=at(a,k)
      const m=i>nx*.6&&i<nx*.77&&j>nz*.41&&j<nz*.74&&bay===2?old:stock
      const c1=tint(m,.907+.087*noise(i*1.678+j+bay*.629))
      g.face([p,q,r],c1,n,[normal(a,f),normal(b,f),normal(b,k)])
      g.face([p,r,s],c1,n,[normal(a,f),normal(b,k),normal(a,k)])
      const u=low(a,f),v=low(b,f),w=low(b,k),x=low(a,k)
      g.face([u,v,w],liner,mul(n,-1))
      g.face([u,w,x],liner,mul(n,-1))
      if(!j)g.face([p,q,v,u],rip,[0,0,-1])
      if(j===nz-1)g.face([s,r,w,x],rip,Z)
      if(!i)g.face([p,s,x,u],rip,[-1,0,0])
      if(i===nx-1)g.face([q,r,w,v],rip,X)
    }
  }
  for(let i=0;i<=nx;i++) {
    if(i!==nx&&i%5!==0)continue
    const x=i/nx
    const a=at(x,0)
    const b=at(x,1)
    if(i===0||i===nx)g.pipe(ore,a,b,.026,8)
    const path=Array.from({length:nz+1},(_,j)=>at(x,j/nz,.001))
    piping(job,path,i===0||i===nx?.019:.009,i%2?twine:rip)
  }
  for(let i=0;i<2;i++) {
    const p=at(0,i),q=at(1,i)
    const move:V=[0,0,i===0?-.016:.016]
    const shared=i>0||bay===0
    if(shared)g.pipe(copper,add(p,move),add(q,move),.033,9)
    const path=Array.from({length:nx+1},(_,j)=>at(j/nx,i))
    piping(job,path,.013,plate)
    for(let j=1;j<=nx;j++) {
      const t=j/nx
      const atEdge=at(t,i)
      if(shared&&fine&&j%2===1) {
        const base:V=[atEdge[0],loaded(0,i)*(1-t)+loaded(1,i)*t,atEdge[2]+move[2]]
        const atCenter=add(atEdge,move)
        g.pipe(iron,atCenter,base,.011,6)
        g.band(copper,atCenter,-.048,.048,.037,.016,.006,9,forward)
      }
    }
  }
  if(fine) {
    for(let j=0;j<14;j++) {
      const v=.189+.041*j
      const u=.263+.069*Math.sin(v*8.32)
      const p=at(u,v,-.002),q=at(u+.018,v+.014,.004)
      g.pipe(j%3?twine:old,p,q,.004,5)
    }
  }
}

// A salvaged foundry canopy also baffles street-level crosswind. Half
// shields stand on the upwind side, with their lifting clamps exposed.
// Emergency shutoff is at the two western anchors.
function shadeBay(job:Job) {
  const {g,fine,m}=job
  const y=yard(job.w,job.theme,fine)
  slab(g,slate,[0,.013,0],3.489,.026,5.436,.273)
  slab(g,grit,[0,.025,.004],3.253,.013,5.213,.133)
  g.box(tar,[0,.029,.006],[2.144,.017,5.072])
  g.box(bronze,[0,.031,0],[.004,.018,5.112])
  for(let j=0;j<7;j++) {
    const z=(j-3)*.731
    for(const d of signs) {
      const x=d*.561
      const stock=tint(j===4&&d<0?spall:sand,.876+.124*noise(j*.914+d))
      g.box(stock,[x,.033,z],[1.117,.014,.719],.004)
      g.box(plate,[1.031*d,.043,z],[.023,.012,.708],.004)
      if(fine) {
        stepWear(job,[x*.817,.04,z-.224],.443,.367,1.73*j+d)
        fretting(y,[x*.953,.04,z+.308],top,.833,.061,13,179+j+d)
        if(j%3===1)serial(job,[x,.04,z-.221],'W34',.091,top,oldCoat)
      }
    }
  }
  for(let j=0;j<4;j++) {
    const z=(j-1.5)*1.621
    for(const d of signs) {
      const h=(d<0?j%2===0:j%2===1)?3.352:2.676
      const high=h>3
      const x=d*1.421
      // The opening is deliberately wider than the primary passage.
      // These feet lock against torsion if the opposite corner slackens.
      slab(g,spall,[x,.126,z],.569,.209,.639,.128)
      g.loft(clay,[[.163,.226,.227,.059],[.29,.238,.247,.063],
        [high?.766:.547,.137,.114,.041,.013,.017*d]], [x,0,z],vertical)
      g.beam(ore,[x,.244,z],[d*1.548,h+.087,z],.123,.126,.018)
      g.beam(steel,[d*1.273,.226,z+.092],[d*1.538,h-.293,z+.064],.067,.059,.007)
      g.pipe(plate,[d*1.609,.161,z-.057],[d*1.555,h-.108,z-.063],.041,8)
      g.box(iron,[d*1.54,h-.109,z],[.193,.271,.189],.027)
      g.pipe(steel,[d*1.549,h,z-.146],[d*1.549,h,z+.151],.074,11)
      g.band(ore,[d*1.549,h,z],.131,.175,.081,.038,.011,11,forward)
      g.pipe(iron,[d*1.548,h-.178,z],[d*1.549,h+.147,z],.069,8)
      g.box(iron,[x,.458,z],[.433,.137,.424],.019)
      g.box(steel,[d*1.473,1.894,z],[.241,.113,.249],.017)
      if(fine) {
        stains(job,[x,.506,z+.212],.337,.084,d*2.843+j)
        fastener(g,[d*1.548,h,z+.151],.032)
        for(const k of signs) {
          fastener(g,[x+.151*k,.452,z+.212],.023)
          fastener(g,[d*1.473+.071*k,1.894,z+.1245],.017)
        }
        stepWear(job,[x,.2305,z+.212],.273,.079,j*.713+d)
        chip(y,[x,.148,z+.3195],forward,.284,.066,173+j*21+d)
      }
      if(d<0&&high) {
        g.box(iron,[-1.418,1.07,z],[.329,.373,.235],.037)
        handwheel(job,[-1.421,1.049,z+.206],.129)
        g.pipe(oxide,[-1.481,.613,z+.151],[-1.47,1.857,z+.087],.026,9)
        legend(job,[-1.399,1.181,z+.124],j===0?'A 2':'A 3',.193,.066)
      }
    }
    if(j===3)break
    saddle(job,j)
    const t=z+.811
    const wind=j===1?1:-1
    const panel=place(job,[wind*1.427,0,t],wind*Math.PI/2)
    const u=panel.g
    // The diagonals carry alternate high and low canopy reactions.
    const sgn=wind
    const sign=(p:number)=>p*sgn
    u.beam(plate,[sign(-.803),2.619,.107],[sign(.804),3.281,.117],.073,.061,.011)
    u.pipe(cable,[sign(.781),3.208,.084],[sign(-.772),1.907,.043],.021,8)
    u.pipe(cable,[sign(-.794),1.922,.033],[sign(.781),2.619,.087],.021,8)
    u.box(iron,[0,.243,0],[1.196,.143,.304],.024)
    u.box(lead,[0,1.63,.062],[1.697,.131,.144],.014)
    for(let i=0;i<7;i++) {
      const x=(i-3)*.181
      const h=1.391-.153*Math.cos(i*.93)
      const p:V=[x-.061,.27,-.059],q:V=[x+.013,h+.187,.068]
      u.beam(tint(i===4?red:spall,.854+.257*noise(i+j)),p,q,.143,.077,.009)
      u.beam(i%2?plate:bronze,add(p,[.061,.061,.043]),add(q,[.061,0,.043]),.037,.049,.007)
    }
    for(const h of [.553,1.294]) {
      u.pipe(iron,[-.79,h,.113],[.784,h,.111],.039,9)
      if(fine)for(let i=0;i<5;i++) {
        const x=(i-2)*.249
        u.box(i===3?red:lead,[x,h,.11],[.079,.119,.117],.014)
        fastener(u,[x,h,.1685],.023)
      }
    }
    const lee=place(job,[-wind*1.438,0,t],-wind*Math.PI/2)
    const side=lee.g
    for(const h of [.386,.627,.876])side.pipe(h>.8?bronze:plate,[-.829,h,.016],[.837,h,.021],h>.8?.046:.021,8)
    side.beam(iron,[-.753,.301,.037],[.757,.884,.037],.046,.041,.008)
    // Suspended sodium strip and a loop of armoured supply cable.
    g.beam(plate,[-1.547,2.559,t],[1.547,2.558,t],.069,.09,.011)
    for(const d of signs) {
      g.beam(steel,[d*1.539,2.534,z],[d*1.537,2.548,z+1.622],.067,.106,.011)
      g.pipe(plate,[d*1.524,2.543,t],[d*1.533,2.945,t],.043,9)
    }
    fixture(job,[-.174,2.414,t],1.236)
    cord(g,cable,[-1.434,2.66,t-.723],[-1.143,2.264,t-.519],
      [-.863,2.357,t-.091],[-.397,2.474,t],.021,11)
    if(fine) {
      hatch(panel,[.111,.964,.094],.761,.47,'SHADE  '+(j+1))
      if(j===1)g.box(m.glow,[1.391,1.941,z],[.031,.039,.063])
    }
  }
}

export function viaduct(job:Job) {
  if(job.ice)snowLock(job)
  else if(job.dry)shadeBay(job)
  else northLight(job)
}
