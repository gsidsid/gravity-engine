import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, intake, beacon, screw, cast, recess, weld, treated, safety, lamp } from './armour.ts'

const ferric = metal.enamel(0x704232)
const sand = metal.grit(0x756653)
const zincSheet = metal.satin(0x858988)
const collector = metal.glass(0x263943)
const curb = metal.elastic(0x262725)

// Three crossheads carry the two unequal roof leaves. The outer columns
// stand clear of the ticketing boxes, the transverse service road and the
// moving walks. All station dimensions are in the surveyed apron frame.
function crosshead(d: Yard, j: number, z: number) {
  const { mid, fine, box, t, lip, spine, hull, service } = d
  slab(d, [0, 11.781, 72.37, 2.06, [.84,.84,.18,.18]], z-1.416, z+1.416, cast, mid?.101:0, lip)
  for (const s of sides) {
    const x=s*32.816
    pad(d,x,z,5.933,8.343,0,1.454,1.051,service,.256)
    // Duplex pier, a vertical core with a replaceable toe and a
    // pinched steel knee. Edges above the cuff remain plumb.
    pad(d,x,z,4.957,6.728,1.182,12.715,.877,spine,.099)
    const wall=z+3.364
    slab(d,[x,9.931,6.712,4.857,[1.791,1.791,.24,.24]],z-2.861,z+2.865,hull,.097,lip)
    t.beam(service,[x-1.862*s,7.925,z],[x-5.522*s,11.585,z],1.154,3.614)
    box(d.feature,x,2.419,wall+.012,3.183,1.768,.201)
    box(ink,x,6.79,wall+.061,2.682,6.87,.247)
    box(lamp,x,9.815,wall+.194,2.161,.118,.169)
    if(!mid)continue
    box(lip,x,7.09,wall+.183,1.918,5.033,.219)
    intake(d,x,7.262,wall+.301,1.757,3.557,13)
    for(const a of sides) {
      const u=x+a*1.274
      box(cast,u,4.825,wall+.267,.137,5.919,.443)
      box(zinc,u,2.727,wall+.493,.118,.807,.102)
    }
    box(recess,x+s*2.474,5.452,z,.327,7.698,4.158)
    // Two exposed vertical drains, capped at a strainer pocket. The
    // elbow at each end has a 45 degree leg into the chase.
    for(const a of sides) {
      const q=z+a*1.141,u=x+s*2.918
      const stock=j===0?lip:ferric
      t.pipe(stock,[u,1.896,q],[u,9.655,q],.251,fine?14:8)
      t.pipe(stock,[u,2.117,q],[u-.816*s,1.301,q],.247,fine?14:8)
      t.pipe(stock,[u,9.624,q],[u-.838*s,10.462,q],.254,fine?14:8)
      if(fine)for(const y of [2.451,5.302,9.231]){
        box(treated,u-.271*s,y,q,.719,.178,.726)
        t.pipe(weld,[u,y-.126,q],[u,y+.126,q],.311,14)
      }
    }
    if(!fine)continue
    for(const a of sides)for(const y of [1.803,3.013])
      screw(d,x+a*1.461,y,wall+.113,.052)
    for(let k=0;k<4;k++)box(k===j?d.light:cast,x-.742+k*.497,2.311,wall+.142,.337,.677,.13)
  }
  if (!mid) return
  for (const a of sides) {
    const y=11.812,at=z+a*1.417
    box(lip,0,y,at,59.483,.972,.206)
    for (let k=-2;k<=2;k++) {
      const x=k*11.818
      box(ink,x,y,at+.078*a,10.216,.754,.154)
      box(k===0?d.light:weld,x,y+.154,at+.164*a,9.547,.146,.123)
      if(fine)for(const q of sides)box(zinc,x+q*4.832,y,at+.134*a,.146,.788,.171)
    }
  }
}

// The middle slot is a real light well. Crossheads can be seen under
// the transverse glass and from the open side of the expansion joints.
function roofMonitor(d:Yard) {
  const {box,mid,fine}=d
  for (const s of sides) {
    box(cast,s*6.318,14.754,229.812,1.606,4.247,135.48)
    box(d.lip,s*6.383,16.934,229.718,1.991,.346,135.049)
    box(d.light,s*6.037,12.592,229.73,.249,.262,130.28)
  }
  const n=mid?11:5
  const pitch=132/n
  for(let j=0;j<n;j++) {
    const z=229.51+pitch*(j-(n-1)*.5)
    box(j%4===1?d.sheen:collector,0,16.071,z,11.404,.419,pitch-.079)
    box(cast,0,16.031,z+pitch*.5,11.268,1.031,.493)
    if(!mid)continue
    for(const s of sides){
      const x=s*(d.ice?3.665:2.982)
      box(treated,x,16.217,z,.317,.476,pitch-.083)
    }
    if(d.dry || d.ice) {
      // Desert screens shade the panes. Ice uses tall transverse
      // snow fences with heated sills and no overhanging shades.
      const count=d.dry ? (fine?7:4) : 1
      for(let i=0;i<count;i++){
        const p=z+pitch*((i+.5)/count-.5)
        box(d.ice?d.hull:sand,0,d.ice?16.881:16.652,p,11.332,d.ice?1.241:.448,d.ice?.314:.913)
        if(d.ice&&fine)box(d.dim,0,17.433,p+.137,10.419,.096,.118)
      }
    }else if(fine){
      for(const q of sides)box(zincSheet,0,16.283,z+q*pitch*.269,11.329,.122,.111)
    }
  }
}

// Extraction stack on the dirty side, pressure header over the return.
// The inlet well is sunk below the parapet, with separate weather hoods.
function roofPlant(d:Yard,s:number,x:number,z:number) {
  const {box,mid,fine,ice,dry,service,lip}=d
  const main=s<0, w=main?14.725:11.511, length=main?31.547:23.304
  pad(d,x,z,w+1.29,length+.946,15.295,16.512,1.416,curb,.159)
  pad(d,x,z,w,length,16.433,main?20.812:19.348,1.071,main?service:d.spine,.342)
  const y=main?20.812:19.348
  const width=w-2.014,depth=length-2.252
  box(recess,x,y-.018,z,width,.197,depth)
  intake(d,x,main?18.455:17.697,z+length*.5,w-3.491,main?2.935:1.824,9,lip)
  if(!mid)return
  if(dry && main) {
    for(const q of sides) {
      const at=x+q*2.935
      box(cast,at,y+.24,z,4.966,.55,depth-.53)
      for(let j=-3;j<=3;j++){
        const p=z+j*3.983
        box(j===0?ferric:sand,at,y+.571,p,4.513,.389,3.297)
        if(fine)for(const b of sides)box(weld,at+b*1.965,y+.76,p,.121,.17,2.857)
      }
    }
  }else if (ice){
    // A closed steam coil vault, a central insulated return, trace
    // lines and pressure covers. Keep the drain paths between cassettes.
    box(d.hull,x,y+.274,z,2.941,.612,depth+.116)
    for(const q of sides)for(let j=-2;j<=2;j++) {
      const p=z+j*depth/5
      box(j?lip:d.feature,x+q*width*.323,y+.123,p,width*.282,.433,depth*.182)
      if(fine)box(zinc,x+q*width*.324,y+.317,p+.411,width*.227,.118,.178)
    }
  }else{
    // Dry, open row of return dampers or Alpine rain baffles.
    const n=fine?36:17
    for(let k=0;k<n;k++) {
      const p=z+depth*((k+.5)/n-.5)
      box(dry?weld:d.hull,x,y+.211,p,width-.743,.368,depth*.517/n)
    }
    for(const a of sides)box(treated,x+a*width*.268,y+.219,z,.318,.56,depth+.436)
  }
  for(const q of sides){
    const u=x+q*w*.5
    box(ink,u,y-1.76,z,.234,1.466,depth-.078)
    const n=main?7:5
    for(let j=0;j<n;j++) {
      const p=z+depth*((j+.5)/n-.5)
      box(j===1?d.feature:lip,u+q*.173,y-1.622,p,.384,2.254,depth/n-.561)
      if(fine)box(cast,u+q*.347,y-1.436,p,.114,.454,depth/n-.935)
    }
  }
}
function wing(d:Yard,s:number) {
  const {box,fine,mid,dry,ice,lip,hull,spine,feature}=d
  const end=s<0 ? 305.214 : 289.262
  const start=160.619
  const width=s<0 ? 35.942 : 30.052
  const D=end-start,z=(start+end)*.5
  const inner=6.453, x=s*(width*.5+inner)
  const outer=inner+width
  pad(d,x,z,width,D,12.624,15.488,2.944,spine,.293)
  // Full-depth, stepped girder ends. Two sentry lamps bracket the
  // approach and carry through the low-detail drawing.
  const edge=x+s*.672
  slab(d,[edge,14.126,width-5.55,4.66,[.18,.18,1.34,.29]],end-1.891,end+.827,dry?hull:d.alum,.188,lip)
  intake(d,edge-s*2.861,14.138,end+.827,width-14.836,2.952,9)
  slab(d,[edge+s*(width*.5-6.412),14.075,4.313,3.514,[.37,.37,.91,.91]],end+.601,end+1.214,feature,.11)
  beacon(d,edge+s*(width*.5-6.533),16.422,end-.318,.302)
  const plantZ=s<0?251.885:190.484
  roofPlant(d,s,x,plantZ)
  const rail=s*(outer-2.322)
  box(cast,rail,15.594,z,2.162,.969,D-4.676)
  box(curb,s*(outer-.534),13.934,z,1.276,1.802,D-6.473)
  if(!mid)return
  for(const q of sides){
    const a=x+q*width*.286
    box(weld,a,12.422,z,2.006,.613,D-3.556)
    box(recess,a,12.125,z,1.553,.112,D-5.617)
    const count=s<0?9:8
    const pitch=(D-7.521)/count
    for(let i=0;i<count;i++){
      const p=z+pitch*((i+.5)-count*.5)
      box(i%4===0?d.light:lamp,a,12.053,p,.331,.148,pitch*.747)
    }
    if(fine)for(const k of sides)screw(d,edge+q*(width*.5-4.074),14.076+k*.968,end+.827,.108)
  }
  // Removable standing-seam cassettes stop at the rooftop intake.
  const n=s<0?10:9
  const span=(D-6.351)/n
  const sheet=dry?sand:ice?d.alum:hull
  for(let k=0;k<n;k++){
    const p=z+span*(k-(n-1)*.5)
    const a=s*(outer-.046)
    box(k===n-2?feature:lip,a,14.014,p,.427,2.023,span-.462)
    box(cast,a+s*.222,13.975,p-span*.221,.391,2.287,span*.21)
    if(fine)for(const sign of sides){
      box(zinc,a+s*.254,14.12+sign*.627,p+span*.147,.176,.137,span*.543)
      if(sign<0)box(ink,rail,16.077,p,1.461,.189,span-.916)
    }
    const q=x-s*.688
    const front=p+span*.5-.108,rear=p-span*.5+.101
    const lo=plantZ-(s<0?16.467:12.43),hi=2*plantZ-lo
    function patch(a:number,b:number) {
      if(b-a<.271)return
      const m=(a+b)*.5
      box(k%4?sheet:lip,q,15.517,m,width-6.718,.155,b-a)
      if(!fine)return
      for(let i=-1;i<=1;i++)box(treated,q+i*(width-7.763)/3,15.634,m,.171,.172,b-a-.136)
    }
    patch(rear,Math.min(lo,front))
    patch(Math.max(hi,rear),front)
  }
  // High side cable gallery alongside the plenum. Metal elbows land
  // in an insulated penetration, away from the maintenance covers.
  for(const q of sides){
    const u=x+s*(width*.5-5.218)+q*.647
    const p=s<0?207.591:245.64
    const len=s<0?58.26:80.597
    box(ink,u,15.671,p,.846,.571,len-.187)
    d.t.pipe(q===s?lip:weld,[u,16.137,p-len*.5],[u,16.137,p+len*.5],.351,fine?14:8)
    for(const a of sides) {
      const r=p+a*(len*.5-.391)
      box(d.service,u,16.104,r,1.067,1.412,1.251)
      if(fine)box(q>0?feature:safety,u,16.822,r,.821,.087,.192)
    }
    if(fine)for(let j=1;j<=5;j++){
      const r=p+len*(j/6-.5)
      d.t.pipe(treated,[u,16.137,r-.164],[u,16.137,r+.164],.432,14)
    }
  }
}

export function canopy(d:Yard) {
  for (const [j,z] of [174.731,220.49,279.636].entries())crosshead(d,j,z)
  roofMonitor(d)
  for(const s of sides)wing(d,s)
}
