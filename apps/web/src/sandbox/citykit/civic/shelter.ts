import { shade, thermalVault } from './membranes.ts'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, unit } from '../../vessel/geometry'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import {
  ash, blackened, bolt, cable, chalk, cord, fastener, felt, fold, oxide, rubber, stamp, tint, umber, zinc,
} from './joinery.ts'
const column=3.319
const grey=metal.enamel(0x5b6660)
const cold=metal.enamel(0x546c76)
const basalt=metal.grit(0x676965)
const mastic=metal.elastic(0x2e3231)
const laminate=metal.grit(0xa79e84)
const anodized=metal.satin(0x5a6265)

function level(t:number) {
  return 3.184+.559*t+.165*Math.sin(t*Math.PI*.87)
}
function span(t:number) { return 2.079-.391*Math.max(0,5*t-4)**2 }

// Real wing sections and collars share the same crown equation, including
// the narrowing of both eaves. A deeper rear return receives the hardware.
function wing(s:number,t:number,v:number,y=0):V {
  return [s*(.078+4.076*t),level(t)+y,span(t)*v]
}
function rib(job:Job,side:number,v:number,dv:number,rise:number,depth:number,finish:Coating,lining=finish) {
  const n=job.fine?14:6,rows=[]
  for(let i=0;i<=n;i++) {
    const t=i/n
    const slope=(level(t+.001)-level(t-.001))/.008152
    rows.push({a:wing(side,t,v-dv,rise),b:wing(side,t,v+dv,rise),n:unit([-side*slope,1,0])})
  }
  fold(job.g,finish,lining,rows,depth)
}

function roof(job:Job) {
  const {g,m,fine}=job
  const n=8
  const y=level(0)
  for(const s of signs) {
    for(let j=0;j<n;j++) {
      const v=(j+.5)*2/n-1
      const metalwork=tint(m.panel,.955+.062*Math.sin(j*1.79+s))
      const liner=fine?tint(ash,.824+.089*Math.sin(j*3.09)):m.frame
      rib(job,s,v,.989/n,0,.106,metalwork,liner)
      if(fine) {
        rib(job,s,v+1/n,.009,.032,.061,grey)
        if(j%2===0)for(const t of [.271,.789]) {
          const at=wing(s,t,v+1/n,.031)
          g.box(anodized,at,[.091,.047,.084],.008)
        }
      }
    }
    for(const d of signs) {
      // Each edge has a broad fascia, a separate top cap, a throat below
      // the drip and thin warm hazard reflectors at the two leading ends.
      rib(job,s,d,.021,.007,.212,m.frame)
      rib(job,s,d*1.019,.005,-.041,.052,zinc)
      if(fine)rib(job,s,d*.964,.009,-.131,.052,rubber)
      const end=wing(s,.942,d,-.077)
      g.box(s===d?m.accent:m.trim,end,[.178,.078,.178],.017)
    }
    const tip=wing(s,1,0,-.091)
    g.box(blackened,tip,[.089,.213,3.464],fine?.017:0)
    const sill=level((column-.078)/4.076)-.173
    g.box(m.frame,[s*column,sill,0],[.194,.164,3.993])
    for(const v of [-.747,.284,.803]) {
      rib(job,s,v,.031,-.081,.143,m.frame)
      if(fine)rib(job,s,v,.041,-.201,.034,zinc)
    }
    if(fine) {
      for(const t of [.198,.493,.791]) {
        const at=wing(s,t,0,-.13)
        g.box(grey,at,[.053,.148,3.908])
      }
      {
        // Replaceable upper service hatch, flanked by a pair of lifting
        // rails. A shorter conduit box occupies only the maintenance end.
        const t=.562
        const at=wing(s,t,-.392,.037)
        const slope=(level(t+.001)-level(t-.001))/.008152
        const axes:[V,V,V]=[unit([1,s*slope,0]),unit([-s*slope,1,0]),[0,0,1]]
        g.box(mastic,at,[.774,.103,.885],.021,axes)
        g.box(tint(m.panel,.823),add(at,[0,.058,0]),[.708,.072,.803],.016,axes)
        for(const d of signs)g.box(zinc,add(at,[0,.101,.31*d]),[.614,.038,.034],.007,axes)
        if(s<0)for(let k=0;k<5;k++)g.box(blackened,add(at,[0,.091,.094*(k-2)]),[.532,.019,.051],0,axes)
      }
    }
  }
  g.box(m.frame,[0,y-.112,0],[.247,.241,4.283])
  g.box(zinc,[0,y+.013,0],[.191,.037,4.186])
  {
    g.box(rubber,[0,y+.034,0],[.112,.012,3.988])
    for (const s of signs)g.box(zinc,[.069*s,y+.049,0],[.033,.065,4.099])
    g.pipe(oxide,[0,.097,-1.837],[0,y-.028,-1.837],.072,12)
    g.band(blackened,[0,0,-1.837],.034,.313,.128,0,.018,12,vertical)
    if(fine)for(const h of [.37,1.264,2.19,2.97])
      g.band(zinc,[0,0,-1.837],h,h+.064,.093,.064,.007,12,vertical)
  }
}

// A crescent of split cheeks embraces the eave tie. The lower bracket
// carries both reaction forces back into the replaceable pier foot.
function bearer(job:Job,s:number) {
  const {g,m,fine}=job
  const x=s*column,top=level((column-.078)/4.076)-.185
  const p=(u:number,y:number,z:number):V=>[x+s*u,y,z]
  slab(g,basalt,p(0,.103,-.968),.721,.142,1.326,.151)
  slab(g,mastic,p(0,.191,-.968),.62,.067,1.222,.13)
  slab(g,zinc,p(0,.228,-.968),.571,.051,1.16,.116)
  g.loft(m.frame,[
    [.224,.348,.201,.083,-.911],[.571,.301,.174,.072,-.946],[1.513,.162,.128,.052,-1.253],
    [2.157,.184,.124,.068,-1.258],[top,.288,.169,.057,-.83],
  ],[x,0,0],vertical)
  g.beam(zinc,p(0,1.777,-1.214),p(0,top,1.326),.176,.121)
  g.beam(m.frame,p(0,2.184,-1.27),p(0,top,-1.841),.117,.15)
  g.box(m.panel,p(0,1.78,-1.083),[.237,.416,.147],.039)
  g.box(blackened,p(0,1.78,-.997),[.176,.347,.039],.013)
  g.box(m.signal,p(0,1.873,-.977),[.084,.027,.022])
  if(!fine)return
  for(const d of signs) {
    for(const q of signs)fastener(g,p(.207*d,.254,-.966+.414*q),.03,true)
    g.beam(m.panel,p(.148*d,.451,-.742),p(.129*d,1.519,-1.146),.081,.053)
    g.beam(m.frame,p(.081*d,1.812,-1.241),p(.081*d,top,1.286),.091,.054)
    g.beam(zinc,p(.115*d,1.747,-1.282),p(.137*d,top,-.969),.149,.057)
    g.pipe(bolt,p(.107*d,1.935,-1.209),p(.206*d,1.935,-1.209),.078,12)
    g.pipe(oxide,p(.186*d,1.935,-1.209),p(.228*d,1.935,-1.209),.038,6)
  }
  for(const f of [.176,.536,.882]) {
    const h=1.777+f*(top-1.777),z=-1.214+2.54*f
    g.pipe(zinc,p(-.139,h,z),p(.139,h,z),.043,8)
    g.pipe(blackened,p(-.163,h,z),p(.165,h,z),.029,6)
  }
  for(const y of [1.66,1.692,1.724])
    g.box(oxide,p(0,y,-.974),[.113,.011,.016])
  stamp(g,s<0?'A':'B',p(0,1.803,-.979),.071,m.trim)
  const peg=p(.169,.312,-.745)
  const splice=p(.163,1.72,-1.214)
  cord(g,cable,peg,p(.263,.819,-.919),p(.119,1.221,-1.139),splice,.016)
  g.pipe(felt,p(.097,1.718,-1.211),p(.203,1.718,-1.211),.037,8)
  {
    g.pipe(oxide,p(0,.275,-1.179),p(0,top,-1.863),.058,10)
    for(const [h,z] of [[.346,-1.192],[1.534,-1.429],[2.883,-1.718]])
      g.pipe(anodized,p(0,h-.019,z+.004),p(0,h+.081,z-.021),.073,10)
    g.box(blackened,p(0,top,-1.849),[.245,.193,.228],.018)
  }
}

function rearWall({g,m,ice,fine}:Job) {
  if(ice) {
    // A pair of hollow service plenums heat the footwell. Overlapping
    // insulated panels leave access to the ducts without removing glass.
    slab(g,basalt,[0,.146,-1.771],6.642,.227,.381,.107)
    g.box(m.frame,[0,.637,-1.773],[6.411,.811,.276])
    g.box(m.frame,[0,2.387,-1.771],[6.582,.136,.222])
    for(let j=-3;j<=3;j++) {
      const x=.911*j
      g.box(m.glass,[x,1.683,-1.768],[.896,1.41,.079],fine?.021:0)
      g.box(tint(m.panel,.913+.051*Math.sin(j)),[x,.627,-1.645],[.878,.721,.096],.026)
      g.box(m.inlay,[x,.846,-1.589],[.774,.144,.043])
      g.box(m.glow,[x,.817,-1.562],[.687,.025,.014])
      g.box(cold,[x,.611,-1.911],[.873,.687,.072],.021)
      if(fine) {
        for(let k=0;k<4;k++) {
          g.box(zinc,[x,.893-.026*k,-1.562],[.714,.008,.024])
          g.box(rubber,[x,.817-k*.059,-1.948],[.692,.022,.012])
        }
        g.box(chalk,[x,1.562,-1.727],[.834,.034,.016])
        g.box(m.trim,[x,1.622,-1.725],[.816,.012,.011])
      }
    }
    for(let j=0;j<8;j++)
      g.box(zinc,[(j-3.5)*.911,1.698,-1.735],[.064,1.438,.176])
    for(const s of signs) {
      g.box(cold,[s*column,1.294,-.591],[.142,2.518,2.326])
      g.box(m.glass,[s*column,1.638,-.392],[.194,1.294,1.891])
      g.box(m.panel,[s*column,.489,-.492],[.207,.863,2.105],.028)
      g.box(m.frame,[s*column,1.277,.566],[.227,2.479,.146],.023)
      g.box(m.panel,[s*column,2.397,-.587],[.224,.127,2.417])
      if(fine)for(const d of signs) {
        g.box(zinc,[s*column+.092*d,1.012,-.433],[.061,.052,1.844])
        g.box(m.accent,[s*column+.091*d,1.491,-.419],[.027,.031,1.766])
        g.box(zinc,[s*column+.093*d,1.613,-.107],[.042,1.431,.037])
      }
    }
  } else {
    const len=1.639
    for(const s of signs) {
      const centre=s*2.66
      for(const y of [.388,2.318])
        g.box(m.frame,[centre,y,-1.746],[2.064,.118,.166])
      g.beam(zinc,[s*column,.178,-1.432],[s*column,.387,-1.787],.106,.097)
      g.beam(zinc,[s*column,2.177,-1.361],[s*column,2.343,-1.732],.117,.098)
      const n=fine?17:8
      for(let i=0;i<n;i++) {
        const x=centre+len*((i+.5)/n-.5)
        const stock=tint(umber,.92+.103*Math.sin(s*i*2.411))
        g.beam(stock,[x,.382,-1.762],[x+s*.17,2.352,-1.763],.084,len*.613/n)
      }
      if(fine)for(const y of [.371,2.329]) {
        g.box(zinc,[centre,y,-1.668],[1.872,.021,.028])
        for(let j=-2;j<=2;j++)fastener(g,[centre+j*.427,y,-1.655],.016)
      }
    }
    // Low rub rail protects bags from the wet end of the collecting tray.
    g.box(m.frame,[0,.633,-1.773],[4.497,.567,.089],.021)
    if(fine)for(let i=0;i<6;i++)
      g.box(i%3===1?ash:grey,[0,.416+.083*i,-1.725],[4.213,.054,.036])
    for(const s of signs)g.box(blackened,[s*1.51,.562,-1.766],[.119,1.051,.137])
  }
}

export function shelter(job:Job) {
  if(job.dry)return shade(job)
  rearWall(job)
  if(job.ice)return thermalVault(job)
  for(const side of signs)bearer(job,side)
  roof(job)
}

export { level, laminate }
