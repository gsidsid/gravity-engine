import { scar, noise, seep, rust } from './wear.ts'
import { formedTube, metal } from '../../port/metalwork'
import { type Shell, type Coating, type V, add, mul, unit, X, Y, Z } from '../../vessel/geometry'
import { type Job, arc, radial, signs, vertical } from './fabrication.ts'
import { ash, blackened, bolt, fastener, felt, rubber, tint, umber, zinc } from './joinery.ts'

export type Section = [radius:number, height:number, edge?:Coating]

// A milled section swept through a turn. The inner and outer radii keep a
// common tangent, and end-grain caps are independent from the long faces.
// Profiles proceed around the section from the underside towards the outside.
export function sweep(g:Shell,finish:Coating,origin:V,profile:Section[],a:number,b:number,n:number) {
  const at=(t:number,[r,y]:Section)=>add(origin,radial(t,r,y))
  const ring=(t:number)=>profile.map(s=>at(t,s))
  const start=ring(a)
  g.face(start,tint(finish,.87),radial(a-Math.PI/2))
  let prev=start
  for(let j=1;j<=n;j++) {
    const u=a+(b-a)*(j-1)/n,t=a+(b-a)*j/n
    const next=ring(t)
    for(let k=0;k<profile.length;k++) {
      const i=(k+1)%profile.length
      const dr=profile[i][0]-profile[k][0],dy=profile[i][1]-profile[k][1]
      const na=unit(radial(u,dy,-dr)),nb=unit(radial(t,dy,-dr))
      g.face([prev[k],prev[i],next[i],next[k]],profile[k][2]??finish,add(na,nb),[na,na,nb,nb])
    }
    prev=next
  }
  g.face(prev,tint(finish,.87),radial(b+Math.PI/2))
}

/** Curved bleachers hang from a pair of concealed splines. Individual
 * slats, backrests and fasteners can be replaced from the public side.
 * The spectator looks radially inward, towards the origin. */
export function bleacher(job:Job,origin:V,r:number,a:number,b:number,count:number) {
  const {g,m,fine,ice,dry}=job
  const n=Math.max(3,Math.ceil((b-a)*11)),pitch=(b-a)/count
  const backing=ice?m.inlay:dry?metal.enamel(0x656477):umber
  const timber=ice?metal.elastic(0x526675):dry?metal.grit(0xb9a380):metal.grit(0x9c6945)
  const at=(t:number,d:number,h:number)=>add(origin,radial(t,r+d,h))
  const atH=(y:number)=>add(origin,[0,y,0])
  for(const side of signs)arc(g,blackened,atH(.337),r+side*.146,.074,.086,a+.003,b-.003,n)
  if (fine) {
    arc(g,m.trim,atH(.285),r-.154,.046,.037,a+.026,b-.026,n)
    arc(g,rubber,atH(.589),r+.261,.061,.056,a+.012,b-.012,n)
    if(ice)arc(g,m.glow,atH(.347),r-.181,.029,.024,a+.034,b-.034,n)
  }
  for(let j=0;j<=count;j++) {
    const t=a+pitch*j+(j===0?.024:j===count?-.024:0)
    g.beam(blackened,at(t,-.227,.405),at(t,.237,.405),.068,.079)
    g.beam(zinc,at(t,.194,.389),at(t,.316,.792),.069,.042)
    if (j%2===0||j===count) {
      g.band(blackened,at(t,0,0),.034,.094,.141,0,fine?.017:0,fine?12:7,vertical)
      g.beam(m.panel,at(t,.061,.069),at(t,-.128,.345),.087,.086)
      g.beam(m.frame,at(t,-.074,.079),at(t,.136,.342),.105,.072)
      if(fine) {
        for(const d of signs)fastener(g,at(t+d*.094/r,0,.094),.018,true)
        const axis=radial(t+Math.PI*.5)
        const pivot=at(t,.016,.213)
        g.pipe(m.trim,add(pivot,mul(axis,-.067)),add(pivot,mul(axis,.067)),.038,8)
      }
    }
    if(j===0||j===count) {
      const p=at(t,.179,.398),q=at(t,.22,.681),u=at(t,-.161,.681)
      if(fine)formedTube(g,m.trim,[p,q,u,at(t,-.184,.396)],.023,.069,8)
      else {
        g.beam(m.trim,p,q,.046)
        g.beam(m.trim,q,u,.049)
        g.beam(m.trim,u,at(t,-.184,.396),.042)
      }
      g.beam(blackened,at(t,.112,.693),at(t,-.087,.693),.048,.069,fine?.014:0)
    }
  }
  if (!fine) {
    arc(g,timber,atH(.46),r,.487,.074,a,b,n)
    sweep(g,backing,origin,[[r+.168,.513],[r+.257,.513],[r+.337,.806],[r+.247,.806]],a,b,n)
    return
  }
  // A thin dark backing appears between the slats at a grazing angle.
  arc(g,rubber,atH(.427),r,.432,.029,a+.011,b-.011,n)
  for(let i=0;i<count;i++) {
    const u=a+pitch*i+.005,v=a+pitch*(i+1)-.005
    const step=ice?2:dry?3:4
    for(let j=0;j<step;j++) {
      const d=.488/step,inner=r-.246+j*d,outer=inner+d-.012
      const h=.483+.008*Math.cos(j*1.657)+.004*Math.sin(i)
      const seat=tint(timber,1+.072*Math.sin(i*2.7+j*3.58))
      sweep(g,seat,origin,[
        [inner+.015,.432,blackened],[outer-.008,.432],[outer,.441],
        [outer,h-.011],[outer-.009,h],[inner+.016,h],[inner+.004,h-.008],[inner,h-.018],[inner,.444],
      ],u,v,3)
      if(j===0||j===step-1) {
        const y=h-.001
        for(const t of [u+.049/r,v-.049/r]) {
          const p=add(origin,radial(t,(inner+outer)/2,y))
          g.pipe(zinc,p,add(p,[0,.0037,0]),.008,6)
        }
      }
    }
    // Two curved backs in a thermally isolated carrier. The cap shields
    // the top fasteners while the lower end leaves a clear drain path.
    sweep(g,backing,origin,[
      [r+.169,.532],[r+.232,.524],[r+.311,.781],[r+.306,.802,m.trim],
      [r+.265,.811],[r+.237,.794],[r+.165,.568],
    ],u,v,4)
    if(ice) {
      sweep(g,felt,origin,[[r+.156,.556],[r+.185,.552],[r+.245,.782],[r+.211,.785]],u+.007,v-.007,3)
    } else {
      for(const z of [0,1]) {
        const dx=z*.032,dy=z*.115
        sweep(g,tint(timber,z?1.08:.96),origin,[
          [r+.131+dx,.571+dy],[r+.181+dx,.558+dy],
          [r+.212+dx,.649+dy],[r+.164+dx,.663+dy],
        ],u+.004,v-.004,4)
      }
    }
  }
}

// Temporary stage laid on adjustable pans. The stepped side channels have
// their own rolled nosing and a removable non-slip deck. Both handrail
// returns close back onto the posts, clear of sleeves and loose cables.
export function stageAccess(job:Job) {
  const {g,m,fine,dry,ice}=job
  const x=2.596,z0=-.36,z1=3.112
  const top=(z:number)=>.319-(z-z0)*.07835
  const deck=ice?metal.grit(0x828684):dry?metal.grit(0x91816c):metal.grit(0x676964)
  g.loft(blackened,[[z0,.716,.138,0,0,.176],[z1,.716,.003,0,0,.04]],[x,0,0],[[0,0,1],[1,0,0],Y])
  const bays=fine?5:1
  for(let i=0;i<bays;i++) {
    const a=z0+(z1-z0)*i/bays+.004,b=z0+(z1-z0)*(i+1)/bays-.004
    g.beam(tint(deck,1+.05*Math.sin(i*2)),[x,top(a)-.006,a],[x,top(b)-.006,b],.018,1.292)
    if(fine)for(let k=0;k<8;k++) {
      const z=a+(b-a)*(k+.5)/8
      g.box(k===0?zinc:rubber,[x,top(z)+.004,z],[1.173,.0049,k===0?.016:.008])
    }
  }
  for (const s of signs) {
    const u=x+s*.677
    g.beam(m.trim,[u,.313,z0],[u,.042,z1],.069,.086)
    g.beam(m.accent,[u,.343,z0],[u,.072,z1],.024,.056)
    const post=(z:number):V=>[u,top(z),z]
    const rail=(z:number):V=>add(post(z),[0,.903,0])
    for(const z of [-.247,1.376,3.01]) {
      const p=post(z)
      g.pipe(blackened,p,rail(z),.031,fine?10:6)
      g.band(zinc,p,.018,.163,.046,.022,.006,9,vertical)
      if(fine) {
        g.band(m.panel,p,.724,.826,.041,0,.008,10,vertical)
        g.pipe(bolt,[u-.059,p[1]+.096,z],[u+.059,p[1]+.096,z],.014,6)
      }
    }
    if (fine) {
      formedTube(g,bolt,[[u,top(-.247)+.711,-.247],[u,top(-.247)+.711,-.446],rail(-.446),
        rail(3.197),[u,top(3.01)+.711,3.197],[u,top(3.01)+.711,3.01]],.026,.078,10)
      g.pipe(zinc,add(post(-.247),[0,.428,0]),add(post(3.01),[0,.428,0]),.016,7)
    } else g.pipe(bolt,rail(-.321),rail(3.064),.029,7)
  }
}

export function stageFloor(job:Job) {
  const {g,m,ice,dry,fine}=job
  const paint=ice?metal.grit(0x778587):dry?metal.grit(0x957153):ash
  g.loft(blackened,[[.032,1.896,3.747,.587],[.087,1.915,3.8,.584],
    [.274,1.917,3.806,.592]],[0,0,-2.326],vertical)
  g.loft(m.frame,[[.229,1.979,3.871,.621],[.312,1.979,3.871,.621]],[0,0,-2.326],vertical)
  const n=fine?24:7
  const span=3.847/n
  for(let i=0;i<n;i++) {
    const a=-4.243+i*span,b=a+span-.005
    const width=(z:number)=>3.809-Math.max(0,Math.abs(z+2.322)-1.352)
    // Tongues stop at the actual mitres of the clipped stage corners.
    const left=width(a),right=width(b)
    const cuts=fine?[0,.39+.121*Math.sin(i*1.9),.76+.039*Math.cos(i*3.42),1]:[0,1]
    for(let k=1;k<cuts.length;k++) {
      const centre=cuts[k]+cuts[k-1]-1,w=cuts[k]-cuts[k-1]
      const timber=tint(paint,.96+.085*Math.sin(i*1.14+k*3.319))
      g.loft(timber,[[a,left*w-.003,.012,0,left*centre],[b,right*w-.003,.012,0,right*centre]],
        [0,.3085,0],[[0,0,1],[1,0,0],Y])
    }
  }
  g.box(zinc,[0,.292,-.352],[6.414,.049,.041])
  g.box(rubber,[-.691,.18,-.398],[4.971,.083,.081])
  for(const i of [-2,-1,0,1,2]) {
    const x=i*.967-.687
    g.box(m.trim,[x,.187,-.347],[.831,.047,.039])
    g.box(m.glow,[x,.183,-.326],[.777,.024,.01])
    if(fine) for(const s of signs)fastener(g,[x+.398*s,.19,-.328],.012)
  }
  if (fine) {
    // Substage drawers and rear isolation vents, visible from the lower
    // street and service side. Each grip returns into its own painted pan.
    for(let j=0;j<8;j++) {
      const x=(j-3.5)*.776
      g.box(m.panel,[x,.147,-4.248],[.748,.143,.024],.011)
      g.box(rubber,[x,.141,-4.267],[.189,.061,.019])
      g.box(zinc,[x,.152,-4.277],[.141,.023,.016])
    }
    for(const s of signs)for(let j=0;j<6;j++) {
      const z=-3.514+j*.471
      g.box(felt,[s*3.807,.156,z],[.026,.138,.438])
      for(let k=0;k<4;k++)
        g.box(zinc,[s*3.823,.108+k*.027,z],[.023,.012,.403])
    }
  }
  if(fine)changeover(job)
  stageAccess(job)
}

// Show marks are kept on individual boards, leaving the expansion joints
// open. Shorter adhesive ghosts on either side of the current setup trace
// the previous placement of the wedges and the mixer trolley.
function changeover(job:Job) {
  const {g,m,ice,dry}=job
  const tape=metal.grit(ice?0xaab1af:dry?0xc9a864:0xbba687)
  const scuff=metal.grit(ice?0x424750:dry?0x684330:0x654332)
  const pitch=3.847/24,paint=.3205
  const floor=(i:number)=>-4.243+pitch*(i+.5)
  for(const s of signs) {
    const x=s*1.427
    const z=floor(20)
    g.box(tape,[x,paint,z],[.035,.004,.14])
    g.box(m.accent,[x-.093*s,paint+.001,z-.041],[.179,.004,.03])
    g.box(tape,[x+.122*s,paint+.001,floor(22)],[.053,.003,.132])
    for(const i of [18,19,20,21,22]) {
      scar(job,[x+.034*s,paint,floor(i)-.052],X,Z,.327,.081,s*i,scuff,8)
    }
    for(const i of [12,13,14,15]) {
      const u=1.919+s*.491
      scar(job,[u,paint,floor(i)-.053],X,Z,.154,.109,s*i-.749,scuff,9)
    }
  }
  for(const i of [17,19,22,23]) {
    scar(job,[-.29,paint,floor(i)-.056],X,Z,.517,.101,i-.731,scuff,11)
  }
  for(let i=0;i<11;i++) {
    const x=-3.039+i*.437
    const length=.178+.19*noise(i)
    g.box(tint(i%4===0?m.accent:tape,.912+.109*noise(2.323*i)),[x,.321,-.438],[length,.003,.037])
    scar(job,[x,paint+.002,-.459],X,Z,length,.043,x,scuff,9)
    seep(job,[x,.312,-.3315],.196,.033,i*3.111,rust)
  }
}
