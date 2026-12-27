import { metal } from '../../port/metalwork'
import { type V, add, unit, tau } from '../../vessel/geometry'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, fold, oxide, rubber, tint, zinc } from './joinery.ts'

const brass=metal.turned(0xb88f67)
const blue=metal.satin(0x49636d)
const silver=metal.turned(0xcdcece)
const paper=metal.grit(0x917f65)
const sand=metal.grit(0x735748)
const stone=metal.grit(0x514640)
const glaze=metal.ceramic(0x3d4c4b)
const gold=metal.satin(0x675447)
const indigo=metal.grit(0x354557)
const lead=metal.satin(0x586068)

// A street organ vents into a stepped line of wind pipes. A wide folding
// lip ahead of each mouth turns the upper partials into the covered street.
// The tallest resonators are fully independent of the amplified stage kit.
function resonator(job:Job,x:number,z:number,h:number,r:number) {
  const {g,m,fine}=job
  const p:V=[x,0,z]
  const point=(v:number,d=0):V=>[x,v,z+d]
  const n=fine?14:7
  if(!fine) {
    g.pipe(blue,[x,.731,z],[x,h-.052,z],r*.637,7,r)
    g.band(silver,p,h-.101,h,1.109*r,.678*r,0,8,vertical)
    g.box(blackened,point(1.706,r*.736),[r*1.346,.109,r*.346],.009)
    return
  }
  g.turn(blue,p,[[.717,0],[.717,.4*r],[1.069,.46*r],[1.511,.681*r],
    [1.605,r],[1.941,r],[1.967,.922*r],[h-.093,.983*r],
    [h-.063,1.071*r],[h,1.071*r],[h,.883*r],[h-.067,.849*r],[h-.433,.849*r],[h-.437,0]],n,vertical)
  g.band(silver,p,h-.138,h-.042,1.103*r,r*.958,.013,n,vertical)
  g.band(blackened,p,h-.211,h-.207,.884*r,0,0,n,vertical)
  g.band(m.glow,p,h-.17,h-.132,1.04*r,r*.956,.006,n,vertical)
  g.band(m.trim,p,1.798,1.891,1.073*r,r*.922,.011,n,vertical)
  g.box(blackened,point(1.706,r*.934),[r*1.346,.109,r*.256],.009)
  g.beam(m.panel,point(1.899,r*.87),point(1.753,r*1.381),.042,r*1.52)
  // Twin tuning slides are pinned to the cold side of the barrel.
  for(const s of signs) {
    const at=(h:number):V=>[x+r*s*.659,h,z+r*.731]
    const high=h-.071
    const low=high-.693
    g.pipe(zinc,at(low),at(high),.016,8)
    g.pipe(chalk,at(low-.011),at(low+.082),.026,8)
    g.pipe(rubber,at(high-.178),at(high-.144),.023,8)
    const b=[x+s*r*.834,1.693,z+r*.611] as V
    g.pipe(brass,b,add(b,[0,.143,0]),.017,7)
  }
  g.box(lead,point(2.114,r*.92),[.114,.101,.039],.011)
  g.box(m.accent,point(2.121,r*.96+.015),[.089,.016,.01])
}

function windChest(job:Job) {
  const {g,m,fine}=job
  slab(g,blue,[0,.534,-3.718],6.614,.453,.719,.123)
  slab(g,m.panel,[0,.786,-3.715],6.678,.219,.756,.129)
  for(let i=-9;i<=9;i++) {
    const f=Math.abs(i)/9
    const x=i*.343
    const height=3.126+1.843*f**1.6+.423*Math.sin(.49*i+.769)**2
    const z=-3.791+.287*f*f
    resonator(job,x,z,height,.147+.009*Math.sin(3.228*i))
    g.box(lead,[x,.534,-3.343],[.259,.231,.066],.021)
    if(fine) {
      for(let k=-2;k<=2;k++)g.box(zinc,[x+.041*k,.537,-3.303],[.023,.142,.029])
      const outside=.246*Math.sign(i)
      if(i!==0)g.beam(blackened,[x,2.887,z-.119],[x-outside,2.934,-3.964],.083,.052)
    }
  }
  g.box(blackened,[0,1.836,-3.979],[6.592,2.442,.277],.059)
  for(const h of [1.328,2.938])g.box(zinc,[0,h,-3.837],[6.564,.134,.24])
  for(const s of signs) {
    const x=s*2.881
    g.pipe(lead,[x,.112,-4.051],[x,4.711,-4.051],.097,12)
    const at=(x:number,y:number,z:number):V=>[x*s,y,z]
    for(let j=0;j<3;j++) {
      const h=3.303+.546*j
      g.beam(chalk,at(2.878,h,-4.044),at(3.102,h,-3.491),.113,.07)
      g.beam(blue,at(2.879,h,-4.04),at(2.43+j*.137,h,-3.521),.101,.083)
    }
    if(fine) {
      g.box(m.inlay,[x,1.713,-4.141],[.286,1.913,.097],.021)
      g.box(blackened,[x,1.62,-4.196],[.206,1.277,.023])
      for(let j=0;j<9;j++)g.box(j===6?m.glow:zinc,[x,1.119+.129*j,-4.211],[.176,.061,.016])
      cord(g,cable,at(2.883,1.132,-4.093),at(2.577,.374,-4.41),at(2.491,.339,-4.412),at(2.427,.801,-4.013),.031)
    }
  }
}

function vane(job:Job,s:number,j:number) {
  const {g,m,fine}=job
  const height=[5.054,4.677,4.896,4.523,4.011][j]
  const z=-3.281+j*.611
  const x=3.214+.108*Math.sin(j*1.74)
  const at=(t:number,u:number,v=0):V=>[s*(x+.731*t-.799*t**3+v),.331+(height-.331)*t,z+u-.039*t]
  const n=fine?12:5
  const rows=Array.from({length:n+1},(_,i)=>{
    const t=i/n
    const spread=.174+.141*Math.sin(t*2.236)
    const normal=unit([s*(height-.331),2.397*t*t-.731,0])
    return {a:at(t,-spread),b:at(t,spread),n:normal}
  })
  fold(g,tint(m.panel,.874+.094*Math.sin(j*1.981)),m.inlay,rows,.168)
  const base:V=[x*s,.396,z]
  g.box(lead,base,[.511,.192,.569],.074)
  g.box(blackened,[s*(x-.052),.685,z],[.299,.636,.392],.067)
  const ends=[rows[0],rows[n]]
  for(const row of ends)g.pipe(blue,row.a,row.b,.048,9)
  for(let i=0;i<n;i++) {
    const a=rows[i],b=rows[i+1]
    g.pipe(j===4&&i%3===1?m.glow:zinc,a.b,b.b,.039,7)
    if(fine) {
      g.pipe(blue,at(i/n,0,-.141),at((i+1)/n,0,-.141),.046,8)
      if(i===1||i===6||i===10) {
        const p=at(i/n,.118)
        g.pipe(lead,add(p,[-.137,0,0]),add(p,[.127,0,0]),.054,9)
        g.pipe(zinc,add(p,[.119*s,0,0]),add(p,[.149*s,0,0]),.033,6)
      }
    }
  }
  // Inclined reflector folds back just below the sound pipe. Its frame
  // leaves a clerestory slot above the front light rail.
  const lip=at(.982,0,-.104),top=add(lip,[-s*.801,-.364-j*.022,0])
  g.beam(blue,lip,top,.079,.514)
  g.beam(m.trim,top,add(lip,[-s*.153,-.673,0]),.041,.049)
  if(fine) {
    g.box(m.accent,base,[.307,.137,.598],.041)
    fastener(g,[s*(x-.177),.491,z+.154],.026,true)
  }
}

export function pipeHall(job:Job) {
  const {g,m,fine}=job
  windChest(job)
  for(const s of signs) {
    for(let i=0;i<5;i++)vane(job,s,i)
    g.beam(blue,[3.413*s,3.12,-.836],[3.339*s,3.213,-.774],.289,.327)
    g.beam(lead,[3.388*s,3.191,-.741],[3.017*s,4.743,-3.451],.116,.121)
  }
  // A sloping acoustic canopy ends short of the wind pipes. Breaks in
  // the sheet coincide with broad cable combs across the assembly.
  const plane=(x:number,z:number):V=>[x,3.561+(-.41-z)*.219+.049*x*x,z]
  const n=fine?12:6
  for(let i=0;i<n;i++) {
    const pitch=6.76/n,x=pitch*(i-(n-1)/2)
    const rows=[-.357,-1.236,-2.436,-3.23].map(z=>({
      a:plane(x-.489*pitch,z),b:plane(x+.489*pitch,z),n:unit([-.098*x,1,.219])
    }))
    fold(g,tint(i%3===1?m.glass:m.panel,.95+.058*Math.sin(i)),blue,rows,.083)
    if(fine) {
      const edge=pitch*i-3.38
      g.beam(m.trim,plane(edge,-.366),plane(edge,-3.221),.081,.051)
      for(const z of [-.764,-2.951])g.box(blue,plane(edge,z),[.078,.141,.177],.016)
    }
  }
  for(const z of [-.429,-1.871,-3.169]) {
    for(let i=0;i<8;i++) {
      const p=(x:number)=>add(plane(x,z),[0,-.111,0])
      g.beam(lead,p((i-4)*.887),p((i-3)*.887),.138,.071+i%2*.008)
    }
  }
  for(const x of [-3.334,0,3.334])g.pipe(lead,[x,3.27,-.746],plane(x,-.746),.063,9)
}

// A former plant room alongside the ore railway. The old vent piers
// are lined with fired refractory blocks. Their ribs now carry a new
// horn array assembled from decommissioned public-address systems.
function plinth(job:Job,s:number,j:number) {
  const {g,m,fine}=job
  const x=s*(2.394+.327*j),z=-3.265+j*.702
  const h=[3.697,4.239,4.841,4.273][j]
  const p=(u:number,y:number,d:number):V=>[x+u*s,y,z+d]
  const n=fine?11:4
  const spacing=(h-.346)/n
  slab(g,stone,p(0,.419,0),.878,.214,.687,.195)
  slab(g,indigo,p(0,.552,0),.837,.057,.68,.176)
  g.loft(indigo,[[.498,.343,.319,.095],[h-.024,.192,.164,.044]],p(0,0,0),vertical)
  for(let i=0;i<n;i++) {
    const t=(i+.5)/n
    const r=.404-.172*t+.025*Math.cos(i*3.13)
    const h=.343+spacing*(i+.5)
    const stock=tint(i===n-3?glaze:sand,.971+.096*Math.cos(1.628*i+3*j))
    slab(g,stock,p(0,h,0),r*1.934,spacing-.006,Math.min(.686,r*1.979),r*.33)
    if(fine&&i%3===1) {
      const front=Math.min(.339,r*.953)
      g.beam(brass,p(-r*.501,h,front),p(r*.501,h,front),.039,.043)
      for(const d of signs)g.box(gold,p(d*.543*r,h,front-.011),[.061,.109,.051])
    }
  }
  slab(g,glaze,p(0,h,0),.601,.154,.61,.107)
  slab(g,stone,p(0,h+.12,0),.655,.129,.684,.096)
  g.box(lead,p(0,h+.259,0),[.537,.222,.506],.039)
  g.box(rubber,p(0,h+.294,.254),[.411,.127,.041])
  for(let i=-2;i<=2;i++)g.box(blue,p(i*.071,h+.302,.274),[.031,.116,.023])
  g.box(m.frame,p(0,h+.377,0),[.61,.07,.569],.017)
  // The outlet neck has a mismatched patch collar and a new rain cap.
  const post=p(.306,0,-.013)
  g.pipe(lead,p(.308,.601,-.017),p(.319,h+.154,-.031),.078,9,.069)
  for(const u of [1.201,h-.649])g.band(oxide,post,u,u+.082,.115,.031,.013,10,vertical)
  if(fine) {
    g.box(paper,p(.234,h+.162,.229),[.106,.161,.076])
    for(let i=0;i<3;i++)g.box(blackened,p(.237,h+.162+i*.019,.271),[.082,.009,.021])
    g.box(m.accent,p(-.207,h+.351,.291),[.103,.064,.037])
    g.pipe(rubber,p(.184,h-.165,.149),p(.389,h-.338,.107),.041,9)
  }
}

function horn(job:Job,at:V,r:number,c:typeof brass) {
  const {g,fine,m}=job
  const n=fine?28:12
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  // A folded annular trough and a central compression driver. The
  // new grill is made from individually rolled lengths of round bar.
  g.turn(c,at,[[-.451,0],[-.451,r*.49],[-.356,r*.721],[-.24,r*.901],[-.193,r*.969],
    [.027,r],[.062,r*.956],[.041,r*.853],[-.093,r*.768],[-.157,r*.418],[-.147,0]],n,forward)
  g.band(lead,at,-.101,.018,r*1.016,r*.954,.011,n,forward)
  g.band(blackened,at,.027,.098,r*.949,r*.837,.017,n,forward)
  g.band(zinc,at,.073,.118,r*.912,r*.873,.008,n,forward)
  g.turn(blackened,at,[[-.171,0],[-.171,r*.314],[-.091,r*.461],
    [.046,r*.401],[.068,r*.269],[.079,0]],n,forward)
  g.band(lead,at,.062,.087,.235*r,0,.007,n/2,forward)
  for(const d of signs) {
    g.pipe(zinc,p(r*.827*d,0,-.072),p(r*1.117*d,0,-.074),.058,8)
    g.box(m.frame,p(r*1.059*d,0,-.099),[.113,.329,.197],.027)
  }
  const bars=fine?7:3
  for(let j=-bars;j<=bars;j++) {
    const x=r*.811*j/bars
    const l=Math.sqrt((r*.892)**2-x*x)
    g.pipe(blackened,p(x,-l,.101),p(x,l,.101),fine?.012:.022,7)
  }
  if(fine)for(let i=0;i<16;i++) {
    const a=tau*i/16
    const cap=(r:number,h:number):V=>add(at,[r*Math.cos(a),r*Math.sin(a),h])
    g.pipe(oxide,cap(r*.937,.053),cap(r*.937,.121),.016,6)
    g.beam(m.frame,cap(r*.679,-.379),cap(r*.969,-.152),.059,.054)
  }
}

export function salvageStage(job:Job) {
  const {g,fine}=job
  const h=4.301
  g.box(stone,[0,1.717,-3.961],[5.192,2.811,.237],.034)
  for(let j=0;j<6;j++) {
    const v=j*.453+.559
    const width=5.019/(j%2===0?5:4)
    for(let k=0;k<(j%2===0?5:4);k++) {
      const x=(k-(j%2===0?2:1.5))*width
      g.box(tint(sand,.924+.086*Math.sin(2.047*j+5.317*k)),[x,v,-3.834],[width-.011,.441,.146],.017)
    }
  }
  for(const s of signs) {
    for(let j=0;j<4;j++)plinth(job,s,j)
    const x=s*3.361
    g.beam(blackened,[x,3.13,-1.143],[x,3.169,-.74],.149,.147,.027)
    g.box(brass,[x,3.12,-.771],[.277,.309,.193],.019)
    g.pipe(brass,[x,3.194,-.742],[s*3.163,4.53,-1.837],.029,8)
    g.pipe(lead,[s*1.769,3.014,-3.866],[s*1.769,h,-3.847],.065,9)
    g.pipe(gold,[s*1.769,3.436,-3.861],[s*2.443,3.637,-3.367],.059,8)
  }
  g.pipe(oxide,[-2.003,h,-3.848],[2.003,h,-3.848],.079,12)
  // Two steel yokes and the old inspection ledge carry the central horn.
  for(let j=0;j<3;j++) {
    const x=[-1.536,0,1.537][j],r=[.512,.717,.572][j]
    const y=[3.317,3.973,3.432][j],z=j===1?-3.376:-3.512
    const p:V=[x,y,z]
    horn(job,p,r,j===1?glaze:j===2?gold:lead)
    const top=y+.846*r
    for(const s of signs) {
      const a=add(p,[s*r*.37,r*.757,0])
      const b:V=[a[0],top+.117,z-.018]
      g.pipe(hide,a,b,.024,7)
      g.pipe(brass,b,[a[0],h,-3.843],.041,7)
    }
    const rear=add(p,[0,-.127,-.343])
    g.beam(lead,rear,[x,2.568,-3.907],.092,.132)
    if(fine) {
      cord(g,cable,rear,add(rear,[.116,-.453,-.461]),[x+.249,2.843,-4.382],[x+.039,2.617,-4.048],.041)
      g.box(blackened,[x,2.626,-4.083],[.278,.231,.161],.017)
    }
  }
  for(const s of signs) {
    // Patched coolant return. A worn gutter below it prevents dripping
    // onto the rack. Pipe diameters and couplers differ on the two ends.
    const h=s<0?.014:0
    const p=(j:number,y:number):V=>[(2.394+.327*j+.379)*s,y,-3.265+j*.702]
    for(let i=0;i<3;i++) {
      for(const y of [1.172,2.394]) {
        const a=p(i,y),b=p(i+1,y)
        g.pipe(y<2?oxide:lead,a,b,.057+h,9)
        g.pipe(blackened,add(a,[0,-.093,0]),add(a,[0,.116,0]),.079+h,8)
        if(fine)g.beam(zinc,add(a,[-.119*s,0,0]),add(a,[.067*s,0,0]),.049,.181)
      }
    }
    const end=p(3,2.393)
    g.pipe(lead,p(3,1.161),end,.089,8)
    g.pipe(blackened,end,add(end,[-.318*s,.067,0]),.089,8)
    if(fine) {
      g.box(glaze,p(3,1.888),[.237,.406,.241],.021)
      g.box(sand,add(p(3,1.883),[0,0,.137]),[.168,.171,.063],.019)
      g.pipe(rubber,add(p(3,1.891),[0,0,.147]),add(p(3,1.891),[0,0,.181]),.053,8)
    }
  }
}
const hide=metal.elastic(0x403d38)
