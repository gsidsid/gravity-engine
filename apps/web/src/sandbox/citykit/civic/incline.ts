import { formedTube, metal, milled } from '../../port/metalwork'
import { type Axes, type Coating, type V, add, unit, X, Z } from '../../vessel/geometry'
import { skin } from '../mobility/sectors.ts'
import { yard } from '../mobility/coachwork.ts'
import { clock, screw, top } from '../mobility/machining.ts'
import { chip, fretting, rust } from '../mobility/yardwear.ts'
import { type Job, forward, place, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint, zinc } from './joinery.ts'
import { legend, serial } from './shiftPlates.ts'
import { noise, scar, stepWear } from './wear.ts'
import { oldCoat, peatStain, saltRime, stains } from './mineral.ts'

const start=-3.016
const end=3.464
const run=end-start
const high=.556
const low=.014
const grade=(z:number)=>z<=start?high:z>=end+.077?low:
  z>end?.016-.002*(z-end)/.077:.016+(end-z)/12

const patch=metal.grit(0x645c4e)
const asphalt=metal.grit(0x403d3a)
const iron=metal.satin(0x454a49)
const plate=metal.satin(0x575d59)
const nickel=metal.satin(0x767b76)
const steel=metal.turned(0x666865)
const tar=metal.carbon(0x303837)
const lime=metal.grit(0x888476)
const slip=metal.grit(0x4f5351)
const warning=metal.enamel(0x8f6734)
const timber=metal.grit(0x634e3a)
const bark=metal.grit(0x524535)
const repair=metal.enamel(0x45534c)
const weather=metal.satin(0x6d5542)
const crest=metal.satin(0x816443)
const wheel=metal.elastic(0x282a27)
const face:Axes=[unit([0,1,1/12]),X,unit([0,1/12,-1])]

const foot=-3.961,toe=3.664
const at=(x:number,z:number,h:number):V=>[x,grade(z)+h,z]
type Row=[number, number, number, number, number, number]

// Sheet stock is cut normal to the approach plane at each end. The
// surface is exactly 1:12 in every draw; only its substrate tapers to
// enter the shallow toe without projecting below the mounting floor.
function strip(job:Job,c:Coating,x:number,a:number,b:number,w:number,h:number,thickness:number,cut=0) {
  const row=(z:number):Row=>{
    const y=grade(z)+h
    const d=Math.min(y*.794,thickness)
    return [z,w/2,d/2,Math.min(d*.21,cut),x,y-d/2]
  }
  job.g.loft(c,[row(a),row(b)],[0,0,0],forward)
}

function threshold(job:Job) {
  const {g,ice,dry,fine}=job
  const y=yard(job.w,job.theme,fine)
  const w=ice?2.134:dry?2.016:2.056
  const stock=ice?nickel:dry?patch:iron
  // The head is a hollow service landing. It ends precisely at the
  // receiving walking plane; toe plates are set back from both sockets.
  slab(g,asphalt,[0,.081,-3.467],w-.092,.162,.879,.121)
  slab(g,plate,[0,.288,-3.469],w-.163,.314,.866,.099)
  slab(g,tar,[0,.467,-3.461],w-.117,.093,.873,.081)
  slab(g,stock,[0,.526,(foot+start)*.5],w,.06,start-foot,.024)
  g.box(tar,[0,.006,3.264],[1.694,.012,.791],.002)
  strip(job,iron,0,end,end+.077,1.94,0,.013)
  strip(job,stock,0,end+.077,toe,1.94,0,.011)
  // A tactile pad sits before the slope, not on its receiving edge.
  for(const s of signs) {
    const a=s<0?-3.29:3.271
    const h=grade(a)
    const pad=s<0?top:face
    const d=s<0?.244:.196
    for(let j=0;j<6;j++) {
      const x=.283*(j-2.5)
      const p:V=[x,h,a]
      g.box(ice?slip:warning,p,[.004,.274,d],.001,pad)
      if(!fine) {
        for(let k=-1;k<=1;k++)g.box(iron,add(p,[0,.0028+(s>0?.0043:0)*k,-.052*k]),[.003,.224,.026],.001,pad)
        continue
      }
      for(let i=0;i<4;i++)for(let k=-1;k<=1;k++) {
        const z=a+.053*k
        g.turn(j===1?plate:nickel,[x+(i-1.5)*.056,grade(z),z],[[.001,.014],[.0049,.011],[.0049,0]],6,vertical)
      }
    }
    if(fine&&s<0) {
      for(const d of signs) {
        chip(y,[d*.763,.556,-3.71],top,.147,.079,d+171)
        stepWear(job,[.381*d,.556,-3.847],.337,.296,d+1.273)
      }
    }
  }
  // There are no markings at the centreline mating plane.
  for(const d of signs) {
    const x=d*.852
    const z=-3.864
    g.box(iron,[x,.541,z],[.143,.039,.079],.009)
    if(fine)fastener(g,[x,.5605,z],.019,true)
  }
}

// Inside grips are continuous and turn back into their upright support,
// leaving the grasping surface clear. The low second return is retained
// in the heated climate; exterior posts support both rounds from below.
function grip(job:Job,d:number,h:number,finish:Coating,r=.029) {
  const {g,fine,dry,ice}=job
  const x=d*(ice?.837:dry?.887:.911)
  const a=-3.493,b=3.581
  const hi=high+h,lo=low+h
  formedTube(g,finish,[[x+.109*d,hi-.117,a],[x,hi-.116,a],[x,hi,a],[x,hi,start],
    [x,.016+h,end],[x,lo,b],[x,lo-.147,b],[x+.111*d,lo-.147,b]],r,.053,fine?10:7)
  for(const z of [a,b]) {
    g.pipe(iron,at(x+.102*d,z,h-.126),at(d*1.032,z,h-.317),.027,8)
    g.pipe(plate,at(x+.091*d,z,h-.121),at(d*1.041,z,h-.121),.038,9)
    if(fine)g.pipe(zinc,at(x+.079*d,z,h-.129),at(x+.117*d,z,h-.127),.041,9)
  }
}

export function catwalk(job:Job) {
  const {g,fine}=job
  const y=yard(job.w,job.theme,fine)
  threshold(job)
  strip(job,tar,0,start,end,1.986,-.0023,.073)
  const n=fine?28:14
  for(let j=0;j<n;j++) {
    const a=start+run*j/n+.003,b=start+run*(j+1)/n-.003
    const z=(a+b)*.5
    const finish=tint(j%8===3?slip:j%3?timber:bark,.804+.269*noise(j*3.674))
    strip(job,finish,0,a,b,1.976,0,.033,.003)
    strip(job,iron,.007,a+.033,a+.049,1.766,.0029,.009)
    if(fine) {
      for(const d of signs) {
        const x=d*.831
        screw(job,at(x,z,0),face,.017)
        fretting(y,at(d*.423,z,.0001),face,.428,.042,9,812+d*57+j)
        if(j%4===0)chip(y,at(d*.17,z+.069,0),face,.184,.059,713+j+d*11)
      }
      if(j%5===1)serial(job,at(.623,z-.047,0),'N 04',.046,face,oldCoat)
    }
  }
  for(const d of signs) {
    const x=d*1.013
    const half=place(job,[x,0,0],d*Math.PI/2)
    const outer=half.g
    const z0=-3.493,z1=3.581
    const p=(z:number,h:number,u=0)=>at(x+u*d,z,h)
    strip(job,plate,x,start+.004,end-.003,.17,.091,.204,.017)
    strip(job,iron,x,start+.007,end-.009,.207,.117,.056,.011)
    strip(job,weather,x,start+.011,end-.013,.129,.157,.079,.017)
    strip(job,plate,x,-3.561,start,.144,.12,.119,.009)
    g.pipe(iron,[x,.328,-3.627],p(.673,-.119),.039,9)
    g.pipe(weather,[x,.273,-3.618],p(.31,-.154),.026,8)
    for(let i=0;i<4;i++) {
      const z=-2.412+i*.828
      const h=.328-(z+3.627)*(.328-grade(.673)+.119)/4.3
      g.box(iron,[x,h+.083,z],[.091,.247,.109],.017)
      g.box(steel,[x,h+.012,z],[.118,.107,.091],.005)
      if(fine)fastener(outer,[-z*d,h+.012,.059],.018)
    }
    g.box(repair,[x,.313,-3.483],[.191,.361,.618],.021)
    if(fine) {
      g.box(blackened,[x,.34,-3.46],[.211,.211,.411],.017)
      for(let j=0;j<6;j++)g.box(lead,[x+.107*d,.347,-3.61+j*.061],[.031,.151,.033],.004)
      fretting(y,[-.167*d,.556,-3.71],top,.234,.039,11,612+d)
      stains(half,[3.381*d,.237,.0955],.269,.076,1.593+d)
    }
    const points=[z0,-2.648,-1.517,-.372,.719,1.802,2.817,z1]
    for(const [j,z] of points.entries()) {
      const h=grade(z)
      // Staggered, open web saddles let the original deck drain under
      // the ramp. The knee remains independent of the paving fixings.
      if(j>0&&j<points.length-1) {
        slab(g,slate,[x,.043,z],.249,.086,.349,.041)
        g.box(iron,[x,.084,z],[.223,.057,.287],.013)
        if(h>.184) {
          g.beam(plate,[x,.061,z],p(z-.213,-.091),.083,.093,.017)
          g.beam(iron,[x,.066,z],p(z+.374,-.081),.057,.068)
        }
      }
      g.box(iron,p(z,.246),[.119,.463,.157],.017)
      g.pipe(plate,p(z,.034),p(z,1.124),.043,9)
      g.pipe(timber,p(z,.509),p(z,1.071),.056,9)
      g.box(repair,p(z,.537),[.148,.193,.171],.027)
      g.box(steel,p(z,1.053),[.12,.119,.146],.019)
      g.pipe(lead,p(z,.833,-.014),p(z,.849,-.106),.024,9)
      g.pipe(lead,p(z,.847,-.105),p(z,.937,-.101),.022,9)
      if(fine) {
        for(const v of [-.051,.051])fastener(outer,[-z*d,h+.54+v,.074],.019)
        fastener(outer,[-z*d,h+1.055,.06],.017)
        stains(half,[-z*d,h+.607,.074],.092,.134,j+1.732*d)
        for(let k=0;k<2;k++) {
          const a=.676+k*.243
          g.band(plate,p(z,a),-.019,.019,.061,.045,.003,10,vertical)
        }
      }
      const next=points[j+1]
      if(next===undefined)continue
      g.pipe(bark,p(z+.027,1.112),p(next-.028,1.112),.039,9)
      g.pipe(blackened,p(z+.032,.413),p(next-.031,.413),.023,8)
      for(const v of [.258,.561,.687,.813,.964]) {
        g.pipe(cable,p(z+.027,v,.019),p(next-.027,v,.019),fine?.008:.011,6)
      }
      if(j>0&&j<6) {
        const mid=(z+next)*.5
        g.pipe(iron,p(mid,.129),p(mid,1.123),.024,7)
        if(fine)for(const v of [.258,.687,.964])g.pipe(oxide,p(mid-.029,v,.017),p(mid+.031,v,.017),.021,8)
      }
    }
    grip(job,d,.94,timber)
    g.pipe(iron,p(z0,.041),p(z0,-.171),.061,8)
    g.pipe(iron,p(z1,.091),[x,.002,z1],.051,8)
    g.box(plate,p(z1,.129),[.191,.248,.141],.023)
    g.pipe(iron,[x,.071,3.269],p(z1,.291),.029,8)
    if(d>0) {
      // The replacement approach lantern is clamped around the first
      // upright facing downstream, out of the user's reach envelope.
      const z=z0+.147
      const center=at(x,z,1.093)
      g.box(plate,center,[.196,.287,.359],.026)
      g.box(repair,add(center,[0,.119,.069]),[.199,.157,.176],.023)
      g.box(tar,add(center,[0,.057,.166]),[.161,.177,.073],.014)
      for(const k of signs)g.box(job.m.glow,add(center,[k*.033,.061,.203]),[.039,.102,.021],.005)
      if(fine) {
        cord(g,cable,at(x,z,.953),at(x-.073,z,.617),at(x-.061,z0,.307),at(x,z0,.268),.016,12)
        stains(job,add(center,[0,.044,.2025]),.12,.049,1.958+d)
      }
    } else {
      const back=place(job,[x,0,-2.193],-Math.PI/2)
      back.g.box(iron,[0,1.297,.013],[.806,.224,.097],.029)
      legend(back,[0,1.294,.068],'INCLINE  12',.709,.174)
      back.g.pipe(lead,[.37,1.315,.047],[.497,1.413,.031],.031,7)
      back.g.pipe(iron,[-.37,1.316,.037],[-.48,1.351,.014],.026,7)
    }
  }
}
const slate=metal.grit(0x53514c)
const lead=metal.satin(0x474a48)

const cold=metal.enamel(0x536772)
const frost=metal.enamel(0x777f7d)
const ceramic=metal.grit(0x646e6f)
const marine=metal.satin(0x464f54)
const pane=metal.glass(0x344651)
const quiet=metal.satin(0x757e7a)

function footplate(job:Job,x:number,z:number) {
  const {g,m,fine}=job
  const p=at(x,z,.987)
  g.box(iron,p,[.222,.216,.201],.037)
  milled(g,frost,add(p,[0,.047,.096]),.174,.209,.051,.019,.009)
  g.box(blackened,add(p,[0,.047,.128]),[.139,.103,.026],.007)
  g.box(m.glow,add(p,[0,.071,.145]),[.094,.024,.009],.004)
  if(fine) {
    serial(job,add(p,[0,.023,.141]),'L 2',.023)
    for(const d of signs)fastener(g,add(p,[.059*d,-.033,.1215]),.009)
  }
}

// The freeze-resistant construction has no cellar. Windward cassettes
// slide vertically into the shoulder and an underfloor coil heats the
// ceramic walking plates. The outer shields flash line faults to grade.
export function heatedWalk(job:Job) {
  const {g,m,fine}=job
  const y=yard(job.w,job.theme,fine)
  threshold(job)
  g.loft(plate,[[start+.005,1.081,.248,.013,0,.25],[end-.007,1.079,.005,.002,0,.006]],
    [0,0,0],forward)
  strip(job,marine,0,start,end,2.029,-.002,.071)
  for(let j=0;j<12;j++) {
    const a=start+j*.54,b=a+.541
    const z=a+.271
    strip(job,j===9?slip:tint(ceramic,.837+.187*noise(j)),0,a+.006,b-.007,1.831,0,.037,.003)
    for(const d of signs) {
      strip(job,nickel,d*.674,a+.036,b-.048,.069,.0023,.011)
      if(fine) {
        const x=d*.801
        for(const k of signs)screw(job,at(x,z+.173*k,0),face,.019)
        fretting(y,at(d*.276,z,0),clock(face,Math.PI/2),.319,.039,9,4+j*d)
        chip(y,at(d*.494,z-.16,0),face,.127,.064,261+j*d)
        if(j<11)for(let k=0;k<6;k++) {
          const v=z+(k-2.5)*.067
          g.box(j===4?iron:rubber,at(.39*d,v,0),[.004,.443,.017],.001,face)
        }
      }
    }
  }
  for(const d of signs) {
    const x=d*1.002
    const u=place(job,[x,0,0],d*Math.PI/2)
    const out=u.g
    const peak=d<0
    const level=(z:number)=>peak?
      1.243+.568*Math.sin(Math.PI*(z+3.731)/7.573)**.586:
      grade(z)+.996+.124*(.5+.5*Math.sin(z*1.764))
    const count=peak?8:6
    const first=-3.623,last=3.581,pitch=(last-first)/count
    for(let i=0;i<count;i++) {
      const a=first+i*pitch,b=a+pitch,z=(a+b)*.5
      const shoulder=(z:number,w:number,y:number)=>[z,w,y] as const
      const sections=[shoulder(a+.014,.078,level(a)-.073),shoulder(a+.083,.094,level(a)),
        shoulder(b-.073,.091,level(b)),shoulder(b-.014,.077,level(b)-.071)]
      const rows=sections.map(([v,w,h]):Row=>[v,w,h*.5-.015,.033,0,h*.5+.006])
      g.loft(i%3===0?marine:cold,rows,[x,0,0],forward)
      const h=grade(z)+.393
      const span=pitch-.181
      const frontZ=.094
      const p:V=[-z*d,h,frontZ]
      if(i===0||i===count-1||i===3&&peak) {
        milled(out,plate,p,span,.527,.067,.051,.016)
        milled(out,i===3?quiet:frost,add(p,[0,.006,.031]),span*.883,.443,.041,.031,.011)
        for(let j=0;j<6;j++) {
          const q=add(p,[-span*.173,.137-j*.049,.051])
          out.box(blackened,q,[span*.317,.029,.019],.007)
        }
        out.box(iron,add(p,[span*.174,.016,.059]),[span*.249,.281,.037],.016)
        out.box(i===3?warning:nickel,add(p,[span*.174,.118,.082]),[span*.181,.036,.014],.006)
        if(fine) {
          for(const k of signs) {
            fastener(out,add(p,[span*.347,k*.158,.0515]),.019)
            fastener(out,add(p,[-span*.347,k*.158,.0515]),.017)
          }
          serial(u,add(p,[span*.174,.024,.0775]),'T0'+i,.043)
          stains(u,add(p,[-.034,.131,.0515]),.191,.307,1.237*i+d,saltRime)
          rust(yard(u.w,u.theme,true),add(p,[span*.348,.157,.0515]),forward,.064,.049,172+131*i+d)
        }
      } else if(i%2===0) {
        out.box(marine,add(p,[0,.053,.009]),[span,.687,.069],.037)
        out.box(blackened,add(p,[0,.093,.037]),[span*.806,.513,.049],.021)
        const n=fine?11:6
        for(let j=0;j<n;j++) {
          const x=span*.711*((j+.5)/n-.5)
          const p0=add(p,[x-.049,-.121,.037]),p1=add(p,[x+.039,.308,.041])
          out.beam(j===3?weather:quiet,p0,p1,.036,.081,.009)
        }
        for(const k of signs) {
          out.box(iron,add(p,[.401*k*span,.099,.039]),[.031,.491,.073],.011)
          if(fine) {
            fastener(out,add(p,[.401*k*span,.298,.0755]),.017)
            fastener(out,add(p,[.401*k*span,-.083,.0755]),.014)
          }
        }
        if(fine)stains(u,add(p,[.036,-.157,.0435]),.371,.084,i*.267)
      } else {
        out.box(plate,add(p,[.079,.103,.013]),[span*.674,.778,.076],.024)
        out.box(i===1?cold:marine,add(p,[.062,.113,.051]),[span*.517,.66,.041],.017)
        legend(u,add(p,[.077,.219,.078]),i===1?'THAW':'DRAIN',span*.412,.103)
        for(let j=0;j<3;j++) {
          out.box(lead,add(p,[.073,.079-j*.061,.07]),[span*.411,.027,.031],.009)
        }
        out.pipe(copper,add(p,[-span*.346,-.228,.024]),add(p,[-span*.338,.469,.026]),.046,9)
        if(fine)stains(u,add(p,[.024,.321,.0715]),.211,.316,d*1.621+i)
      }
      // Return and bypass lines run in a protected lower belt. The
      // coupling below each panel is independent of its moving door.
      const r=(z:number,h:number):V=>[d*(1.002+.131),grade(z)+h,z]
      for(const h of [.117,.212]) {
        const v=h>.173?steel:weather
        g.pipe(v,r(a+.018,h),r(b-.018,h),.031,9)
        if(i>0)g.pipe(h>.173?nickel:iron,r(a-.063,h),r(a+.063,h),.041,10)
      }
      g.box(iron,r(z,.162),[.079,.201,.123],.014)
      if(fine) {
        for(const h of [.117,.212])fastener(out,[-z*d,grade(z)+h,.1705],.014)
        const q=add(p,[span*.211,.109,.017])
        out.box(lead,q,[.057,.287,.074],.009)
      }
      // The upper return is a curved line of removable glazing and
      // narrow ceramic weather caps. Fasteners are clear of the grips.
      const topA=level(a),topB=level(b)
      const mid=(topA+topB)*.5
      const rise=peak?Math.min(.447,mid-h-.326):.131
      if(rise>.071) {
        g.beam(iron,[x+.097*d,topA-rise*.5,a+.073],[x+.097*d,topB-rise*.5,b-.073],rise,.039,.013)
        g.beam(peak?pane:nickel,[x+.119*d,topA-rise*.51,a+.12],
          [x+.119*d,topB-rise*.51,b-.119],rise*.783,.021,.007)
        if(fine) {
          g.beam(i===0?warning:steel,[x+.129*d,topA-.067,a+.116],
            [x+.129*d,topB-.067,b-.115],.019,.013)
        }
      }
      g.beam(i===2?cold:nickel,[x,topA+.007,a+.033],[x,topB+.007,b-.033],.079,.261,.018)
      if(i>0) {
        const p:V=[x,level(a)-.064,a]
        g.box(steel,p,[.234,.143,.076],.017)
        g.box(blackened,add(p,[0,.073,0]),[.241,.057,.121],.013)
        if(fine)for(const k of signs)fastener(g,add(p,[k*.067,.1015,0]),.013,true)
      }
    }
    // Short bracket returns support the two heated handrails at the
    // foot of each wall, with a bypass loop around the landing lamp.
    for(const z of [-3.493,-2.681,-1.75,-.742,.36,1.424,2.54,3.581]) {
      g.pipe(iron,[x,.067,z],at(x,z,.943),.061,9)
      for(const h of [.702,.944]) {
        g.pipe(lead,at(x,z,h-.071),at(d*.846,z,h-.091),.033,9)
        g.pipe(plate,at(d*.838,z,h-.086),at(d*.837,z,h),.026,8)
      }
    }
    for(const h of [.702,.944])grip(job,d,h,peak?weather:steel,.026)
    const location=d<0?3.488:-3.529
    footplate(job,x,location)
    strip(job,rubber,.861*d,start+.011,end-.018,.111,.12,.127,.009)
    strip(job,m.glow,.842*d,start+.064,end-.067,.027,.129,.033,.006)
  }
}
const copper=metal.satin(0x77513e)
export function accessRamp(job:Job){
  if(job.ice)heatedWalk(job)
  else if(job.dry)gritWalk(job)
  else catwalk(job)
}
// The sand ramp is rebuilt from replaceable ceramic bays over a grit
// sump. The low return is propped on pre-cast wedges with lashing eyes.
// The upwind side uses tilted intake vanes to shed blown grit. The user
// can follow an uninterrupted handle without touching the hot sheet.
function gritWalk(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  threshold(job)
  strip(job,asphalt,0,start,end,1.943,-.0021,.084)
  const baked=metal.grit(0x735742)
  for(let j=0;j<9;j++) {
    const a=start+.72*j,b=a+.72,m=(a+b)*.5
    const cols=j%3===1?2:3
    const dx=1.758/cols
    for(let i=0;i<cols;i++){
      const x=dx*(i-.5*(cols-1))
      const c=i===1&&j===7?slate:tint(j===2?lime:patch,.82+.213*noise(i+4.42*j))
      strip(job,c,x,a+.004,b-.004,dx-.007,0,.049,.004)
      if(fine){
        const u=x+.085*(i%2?1:-1)
        fretting(y,at(u,m+.253,0),face,dx*.48,.033,7,42+j*4+i)
        if(i===1)chip(y,at(x,m-.145,0),face,.141,.038,1431+j)
        if(i<2&&j%3===1)
          scar(job,at(x,m-.138,.0004),X,[0,-1/12,1],.179,.142,27+j,peatStain)
        for(const d of signs)
          screw(job,at(x+d*dx*.389,m-.303,0),face,.022,lead)
      }
    }
    strip(job,steel,.101,a+.115,a+.134,1.452,.0027,.008)
    for(const d of signs){
      const x=.918*d
      strip(job,tar,x,a+.001,b-.001,.102,.021,.049,.004)
      strip(job,copper,.858*d,a+.013,b-.013,.014,.009,.022,.003)
      const count=fine?11:5
      for(let k=0;k<count;k++){
        const z=a+(k+.45)*.72/count
        strip(job,k%4===0?crest:steel,x,z-.011,z+.016,.093,.027,.026,.002)
      }
    }
  }
  for(const d of signs) {
    const x=d*1.024,left=d<0
    const level=(z:number,h:number,off=0)=>at(x+d*off,z,h)
    const v=place(job,[x,0,0],d*Math.PI/2)
    const out=v.g,side=(z:number,h:number,dx:number):V=>[-d*z,grade(z)+h,dx]
    const steps=[-3.493,-2.47,-1.368,-.152,.839,1.78,2.778,3.581]
    strip(job,weather,x,start+.002,end-.002,.16,.138,.181,.014)
    strip(job,plate,x,-3.661,start+.005,.177,.146,.168,.022)
    strip(job,iron,x,end-.004,3.634,.181,.141,.138,.013)
    grip(job,d,.957,wheel,.027)
    for(let i=0;i<steps.length;i++){
      const z=steps[i],pole=left?(i===2?1.297:1.172):1.074
      const top=level(z,pole)
      const heel:V=[x,.083,z]
      const seat=left?crest:plate
      slab(g,baked,[x,i===0?.055:.051,z],.281,.102,.403,.031)
      g.box(iron,[x,.11,z],[.214,.062,.334],.014)
      g.beam(seat,heel,top,.092,.099,.014)
      g.box(blackened,level(z,.916),[.127,.156,.143],.01)
      g.pipe(steel,level(z,.856,-.026),level(z,.858,-.137),.024,8)
      g.pipe(steel,level(z,.848,-.137),level(z,.956,-.137),.018,8)
      g.box(iron,level(z,pole-.016),[.147,.11,.143],.014)
      if(fine) {
        for(const s of signs){
          fastener(out,side(z+.033*s,.937,.0635),.015)
          screw(job,[x,.141,z+.121*s],face,.029)
        }
        stains(v,side(z,.893,.0635),.076,.048,11.412+i)
        g.pipe(wheel,level(z,.209,.012),level(z,.252,.016),.066,8)
      }
      const next=steps[i+1]
      if(next===undefined)continue
      const b=(z+next)*.5,span=next-z
      const endH=left?(i===1?1.297:1.172):1.074
      g.pipe(left?weather:iron,level(z+.023,pole),level(next-.024,endH),.036,10)
      if(!left){
        // Heavy segmented buttress with a hammer relief around each lift eye.
        const row=(v:number,h:number,w:number):Row=>[v,w,h/2-.012,.023,x,h/2+.016]
        const height=grade(b)+.473
        g.loft(i===1?patch:baked,[row(z+.049,.217,.107),row(z+.191,height,.126),
          row(next-.193,height-.021,.126),row(next-.05,.213,.085)],[0,0,0],forward)
        const h1=.747,h2=1.056
        g.pipe(oxide,level(z+.02,h1),level(next-.019,h1),.026,9)
        g.beam(steel,level(z+.023,h1),level(next-.063,h2),.048,.047,.007)
        for(const h of [.462,.555,.662,.837,.949])g.pipe(cable,level(z+.025,h,.018),level(next-.024,h,.018),.008,6)
        out.box(lead,[-b,height-.149,.128],[span-.456,.141,.026],.009)
        if(i===2||i===5)legend(v,[-b,height-.143,.148],i===2?'EXIT':'12',.352,.102)
        if(fine) {
          stains(v,[-b,height-.251,.126],.23,.176,349+i)
          for(const s of signs)fastener(out,[-b+s*(span*.5-.269),height-.159,.141],.017)
          g.pipe(steel,[x,height-.041,b],[x,height+.063,b],.027,8)
          g.band(oxide,[x,height+.082,b],-.021,.021,.051,.029,.005,13)
        }
      }else {
        baffles(job,z,next,i)
        if(i>=2) gritVeil(job,z,next,i)
      }
    }
  }
}
// The cassettes pivot in the reveal between two posts. The drain edge
// runs outboard, away from the continuous inner rail.
function baffles(job:Job,z:number,end:number,j:number){
  const {g,fine}=job
  const x=-1.042,a=z+.031,b=end-.034,mid=(a+b)*.5
  const axis=(z:number,h:number,offset=0):V=>at(x+offset,z,h)
  g.beam(slate,axis(a,.238),axis(b,.238),.116,.182,.014)
  g.beam(iron,axis(a,1.082),axis(b,1.082),.084,.147,.009)
  for(const k of [a+.035,b-.035]) {
    g.box(iron,axis(k,.692),[.113,.797,.063],.011)
    if(fine)g.pipe(copper,axis(k,.322,-.038),axis(k,1.053,-.038),.031,10)
  }
  // A solid impact panel replaces the first and fourth vanes.
  if(j===0||j===3) {
    const u=place(job,[x,0,mid],-Math.PI/2)
    const w=b-a-.098,h=grade(mid)+.641
    milled(u.g,weather,[0,h,.021],w,.766,.091,.047,.017,3)
    u.g.box(iron,[0,h+.061,.067],[w-.098,.47,.027],.013)
    for(let i=0;i<7;i++)
      u.g.box(i===2?crest:plate,[0,h-.111+i*.057,.087],[w-.147,.027,.038],.006)
    legend(u,[0,h-.264,.076],j===0?'LANDING':'WIND',Math.min(.489,w-.111),.131)
    if(fine){
      for(const s of signs)for(const d of signs)
        fastener(u.g,[s*(w/2-.081),h+d*.33,.0665],.021)
      stains(u,[.236,h-.175,.0665],.093,.122,32.51+j)
      scar(u,[0,h+.327,.0665],X,[0,-1,0],.172,.046,17+j,peatStain)
    }
    return
  }
  const count=j===5?7:6
  for(let i=0;i<count;i++){
    const h=.322+i*(.667/(count-1))
    const at0=axis(a+.014,h),at1=axis(b-.014,h)
    const slope=.477+j*.037,normal:V=[-Math.sin(slope),Math.cos(slope),0]
    const across:V=[Math.cos(slope),Math.sin(slope),0]
    const axes:Axes=[Z,across,normal]
    const c=(v:V,off:number):V=>add(v,[across[0]*off,across[1]*off,0])
    const center=axis(mid,h)
    // Shear only the vertical offset, preserving flat stock at each end.
    const row=(v:V):Row=>{
      const d=v[1]-center[1]
      return [v[2]-mid,.113,.015,.004,across[1]*d,normal[1]*d]
    }
    g.loft((j===2&&i<3)?copper:i%2?lead:slate,[row(at0),row(at1)],center,axes)
    g.pipe(weather,c(at0,-.11),c(at1,-.11),.016,7)
    if(fine){
      g.pipe(lead,c(at0,.107),c(at1,.107),.016,7)
      for(const v of [at0,at1])g.pipe(steel,c(v,-.06),c(v,.06),.021,8)
    }
  }
  for(const [u,v] of [[.247,1.069],[1.069,.247]])
    g.pipe(crest,axis(a,u,-.103),axis(b,v,-.103),.019,8)
}
// A high sand fence runs along the lower, exposed end. Segments tie
// independently so one torn panel can be restitched on the grating.
function gritVeil(job:Job,start:number,end:number,i:number) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const crest=[0,0,1.858,1.796,1.838,1.751,1.781,1.467]
  const head=crest[i],foot=crest[i+1],h=(z:number)=>grade(z)+1.101
  const j=i-2
  const cloth=metal.cord([0x635248,0x605041,0x76604c,0x473d35,0x6a5b48][j])
  const point=(u:number,v:number):V=>{
    const z=start+.026+u*(end-start-.052)
    const heel=h(z),wave=Math.sin(u*Math.PI),c=Math.sin(v*Math.PI)
    const edge=head+(foot-head)*u
    const fold=.0072*wave*Math.cos(5.3*u+8*v+j)
    return [-1.044-.071*c*wave-.039*v+fold,
      heel+(edge-heel)*v-wave*(.023+.009*j)*v,z]
  }
  skin(y,cloth,bark,point,16,8,.007)
  for(const v of [0,1]) {
    const p=point(0,v),q=point(1,v),k=.034+.012*j
    cord(g,v===1?bark:cable,p,add(p,[0,-k, .199]),add(q,[0,-k,-.199]),q,.013,fine?12:6)
  }
  for(const t of i===6?[0,1]:[0]) {
    const z=t?end:start
    const up:V=[-1.082,t?foot:head,z]
    g.pipe(i===5?plate:lead,[-1.024,h(z)-.158,z],up,.027,9)
    g.band(steel,up,-.046,.026,.043,0,.004,10,vertical)
    if(fine) {
      fastener(g,add(up,[0,.026,0]),.016,true)
      g.pipe(copper,[-1.091,up[1]-.022,z],[-1.089,h(z)-.043,z-.136],.014,7)
    }
  }
  if(!fine)return
  for(const t of [0,1]){
    for(const v of [.19,.426,.781]){
      const p=point(t,v)
      const dz=t?.039:-.039
      cord(g,bark,p,add(p,[-.036,0,dz]),add(p,[.031,-.021,dz]),add(p,[0,-.02,0]),.006,9)
    }
  }
}
