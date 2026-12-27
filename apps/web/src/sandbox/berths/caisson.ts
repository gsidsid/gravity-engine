import { type V, Y } from '../vessel/geometry'
import { type Works, steel, carbon, aluminium, cream, tile, night } from '../port/kit'
import { type Yard, type Pose, type Course, course, slab, facade, handrail, truss } from '../port/fabrication'
import { type Paint, number, ink } from './markings'
import { type Capital } from './operations'
import { track, span } from './carriage'
import { legend, label } from '../port/legends'

const down:V=[0,-1,0], left:V=[-1,0,0]
const sides=[-1,1]
const oil=0x343f44, white=0xd4d8c9
const cool=0x9cd6ff, hot=0xffae64

// Right and left foundation share an engineering section, in metres from
// the clear line of flight. The exterior width varies at each elevation.
// Keep the throat of the rail pocket clear even with all leaves stacked.
function seawall(g:Works,c:Capital,p:Paint){
  const {u,v,depth,roof,wing}=c
  const w=wing-u, r=span(c)+26, polar=c.leaves===3
  const end=v-34
  const h=roof-43
  const color=polar?0x83929c:0x93513e
  g.box(steel,[42,(h-depth)*.5,0],[44,h+depth+8,v*2.006])
  course(g,p.spine,[0,0,0],
    [-depth-3,w*.45,v-1,28,w*.51],
    [4,w*.45,v-1,28,w*.51],
    [49,w*.435,v-3,47,w*.49],
    [h-47,w*.417,end,56,w*.48],
    [h-7,w*.39,end,53,w*.45])
  // Continuous stripe and ledge with piers dropped through the overhang.
  course(g,oil,[0,0,0],[h-33,r*.56,end+20,29,r*.65],
    [h-17,r*.62,v,18,r*.65],[h+4,r*.62,v,18,r*.65])
  slab(g,aluminium,[.5*r+4,h+4.83,0],[r,1.73,v*2],3)
  for(const x of [18,r-33,r-11])g.box(carbon,[x,h+7.4,0],[8,4,2*v])
  for(const z of [-v*.72,-v*.27,v*.27,v*.72]) {
    g.box(night,[r*.5,h+6,z],[r*.56,2.2,110],1)
    g.roof(tile.rib,r*.5,h+7.15,z,r*.53,107)
  }
  // A pair of long, insulated engine halls emerge from under the shell.
  // The backing wall is deliberately lower between them for a cable yard.
  const b=(w-r)*.5
  for(const s of sides){
    const l=polar?v*.352:v*.273
    const cz=s*(polar?v*.46:v*.575)
    const q=polar?.85:.71
    course(g,color,[r,0,cz],
      [-17,b*.911,l+53,47,b*.962],
      [37,b*.911,l+53,47,b*.962],
      [h-101,b*.687,l+8,39,b*.829],
      [h-18,b*.663,l+8,31,b*.754],
      [roof+9,b*.623,l-26,24,b*.736])
    course(g,p.shell,[r,0,cz],[roof-2,b*q,l,28,b*.863],
      [roof+9,b*q,l,29,b*.863],[roof+14,b*q-6,l-6,26,b*.863])
    slab(g,steel,[r+b*.867,roof+14.85,cz],[b*.972,2.31,l*1.61],12)
    for(const t of sides) {
      const z=cz+t*l*.601
      slab(g,p.spine,[r+.82*b,roof+16.4,z],[b*.59,3.4,l*.23],5)
      g.roof(tile.rib,r+.82*b,roof+18.23,z,b*.47,l*.195)
      g.lamp([r+.83*b,roof+20,z],0xff4134,2.7,1)
    }
    g.box(steel,[r+2,roof-27,cz],[5,64,2*l-67])
    for(const y of [roof-11,roof-27,roof-39]){
      g.pipe(aluminium,[r-2.1,y,cz-l+19],[r-2.1,y,cz+l-19],2.37,12)
    }
    for(let k=-2;k<=2;k++){
      const z=cz+l*k*.315
      g.box(oil,[r-2,roof-11,z],[9,67,12],1.4)
      g.box(p.stripe,[r-6,roof+12,z],[4,14,9],.81)
    }
  }
  // The central pair of winch towers supports a recessed observation deck.
  const width=b*1.41
  course(g,p.spine,[w-2,0,0],
    [-5,width*.55,144,26,-width*.55],
    [46,width*.55,144,26,-width*.55],
    [163,width*.43,101,17,-width*.53],
    [h-34,width*.43,101,17,-width*.53])
  course(g,p.shell,[w,0,0],
    [h-32,width*.487,91,17,-width*.531],
    [h-12,width*.541,123,21,-width*.57],
    [h+6,width*.541,123,21,-width*.57])
  slab(g,night,[w-width*.56,h+9,0],[width,6.1,232],21)
  slab(g,color,[w-width*.56,h+14,0],[width*1.02,5.6,236],22)
  facade(g,tile.ribbon,[w-width*.06+.03,h+9,0],179,4.7,'x',1)
  // Supports leave terrain fingers up the slopes between buttresses.
  for(const s of sides)for(const ratio of [.224,.487,.831]){
    const z=ratio*v*s
    course(g,polar?p.shell:0x645245,[0,0,z],
      [-4,w*.255,59,18,w*.744],
      [42,w*.248,59,18,w*.738],
      [98,w*.179,51,14,w*.711],
      [h-23,w*.119,47,11,w*.62])
    for(const t of sides){
      g.beam(p.inset,[w-1,25,z+t*27],[w*.739,h-18,z+t*27],13,10)
      g.beam(aluminium,[w-1,25,z+t*27],[w*.739,h-18,z+t*27],4.4,14)
    }
  }
}

// Long jamb viewed from inside the shaft. The section is repeated only at
// actual lift stations. Guides carry the same 4.8 m deck spacing throughout.
function guide(g:Works,c:Capital,p:Paint,fine:boolean) {
  const low=-c.depth+4,top=c.roof-39, tall=top-low
  const polar=c.leaves===3
  course(g,p.inset,[0,0,0],[low-6,16,22,6,17],
    [low+44,16,22,6,17],[low+86,12,19,4,14],
    [top-61,12,19,4,14],[top-30,14,29,5,15],[top-9,14,29,5,15])
  g.box(carbon,[3,low+tall*.5,0],[4,tall,17])
  for(const s of sides) {
    g.box(aluminium,[1.1,low+tall*.5,s*5.8],[1.86,tall-6,1.77],.29)
    g.pipe(steel,[5,low,s*21],[5,top-11,s*21],2.84,12)
    if(!polar)g.pipe(0xac6539,[3,low,s*25],[3,top-11,s*25],1.88,12)
    // Hydraulic lines and segmented, enclosed inspection ladder.
    for(let k=0;k<7;k++) {
      const y=low+24+k*(tall-48)/6
      g.box(oil,[4.71,y,s*22],[7.73,3.18,13],.8)
      g.face(k===5||k===0?tile.orange:tile.ice,.764,y,s*22,4.3,1.49,-1)
      if(fine) {
        for(const q of sides)g.pipe(aluminium,[2.9,y+q*2,s*21],[2.9,y+q*2+q*.57,s*21],1.23,12)
        g.box(p.stripe,[.692,y,s*25.44],[.49,2.41,1.09])
      }
    }
  }
  g.box(p.spine,[5,top-24,0],[8,45,36],1.79)
  g.box(p.stripe,[.8,top-16,0],[.89,14,31])
  g.lamp([.47,top-13,0],hot,4.9)
  if(fine)for(const s of sides) {
    const z=s*13.44
    for(const r of [-1,1])g.pipe(steel,[2.18,low,z+r*1.13],[2.18,top-29,z+r*1.13],.328,9)
    for(let y=low+4;y<top-41;y+=12){
      g.box(carbon,[1.57,y,z],[1.23,.96,4.7])
      g.box(cream,[.95,y+.57,z],[.65,.21,2.69])
    }
  }
}

// A real mezzanine with a strip of rooms and a walkable-width outer lip.
// The Z module is placed between guides; it never crosses a guide channel.
function overlook(g:Works,p:Paint,fine:boolean) {
  const l=46
  course(g,oil,[0,0,0],[-9,5.5,l-6,4,20],[-2,10,l,3,12],[-.14,10,l,3,12])
  g.heatedFloor(()=>slab(g,aluminium,[12,-.12,0],[20,.33,l*2],3))
  slab(g,carbon,[16,3.07,0],[15,6.17,l*2-4],3)
  slab(g,p.inset,[13,6.4,0],[21,1.37,l*2],2)
  for(let k=-2;k<=2;k++) {
    const z=k*16
    g.face(tile.ribbon,8.443,3.27,z,15.87,3.59,-1)
    g.box(p.shell,[7.7,3.22,z-8],[2.1,5.88,.73],.13)
    g.box(steel,[7.81,1.348,z],[1.84,.395,15.961])
    if(fine){
      for(let n=-2;n<=2;n++)g.box(aluminium,[8.37,3.39,z+n*2.73],[.24,3.83,.135],.04)
      g.box(carbon,[6.42,5.817,z],[.68,.58,9.6],.11)
      g.face(tile.light,6.06,5.71,z,8.42,.17,-1)
    }
  }
  g.box(steel,[2.7,-1.4,0],[2.28,1.96,2*l-4],.31)
  for(const s of sides) {
    g.face(tile.ice,1.47,-1.289,s*22,34,.57,-1)
    g.lamp([2.48,5.43,s*26],cool,2.43)
  }
  if(fine) {
    handrail(g,[2.74,.08,-42],[2.74,.08,42],35)
    g.pipe(aluminium,[3,-2.71,-41.5],[3,-2.71,41.5],.23,8)
  }
}

// Crosshead retaining the roof tracks. The outward slopes are part of the
// ground connection, while the inner side falls away vertically below grade.
function crosshead(g:Works,c:Capital,p:Paint) {
  const {u,v,depth,roof,wing,end}=c
  const w=end-v, high=roof-33, polar=c.leaves===3
  // Translate south to the loft's local -Z. All abutments must remain
  // on the landward side of the surveyed opening.
  const back=(g:Works,m:number,at:V,...rows:Course[])=>
    course(g,m,at,...rows.map(([y,rx,rz,k,x,z=0]):Course=>[y,rx,rz,k,x,-z]))
  back(g,oil,[0,0,0],[-depth-2,wing-6,w*.476,76,0,w*.519],
    [7,wing-6,w*.476,76,0,w*.519],[high-46,wing-76,w*.289,31,0,w*.406],
    [high,wing-85,w*.271,19,0,w*.397])
  g.box(steel,[0,(high-depth-1)*.5,29],[u*2+48,high+depth+5,21])
  for(let i=0;i<c.leaves;i++){
    const y=track(c,i),l=span(c)
    for(const s of sides) {
      const a=i*l, b=u+l+21
      g.box(carbon,[s*.5*(a+b),y-9.2,13],[b-a,2.09,26])
      g.box(aluminium,[s*.5*(a+b),y-8.31,12],[b-a,1.28,4.46])
    }
    g.box(steel,[0,y-1,35],[2*wing-137,15.11,29],1.24)
    g.box(p.stripe,[0,y-6.31,21],[2*wing-159,1.75,2.57],.21)
  }
  back(g,p.shell,[0,roof,0],[-41,wing-97,49,27,0,88],[-17,wing-89,61,27,0,87],
    [11,wing-89,61,27,0,87],[15,wing-96,54,28,0,87])
  // Primary lane ID occupies an entire height datum, not a billboard on
  // every wall. Small scale lights, service hatches and crews set the scale.
  const mid=high*.496
  back(g,p.spine,[0,0,0],[-depth-3,139,26,8,0,27],
    [mid-75,125,26,8,0,27],[mid-43,111,25,8,0,26],[high-4,111,25,8,0,26])
  number(g,4,[0,mid+21,.91],left,down,98,white)
  ink(g,[0,mid-45,.86],left,down,164,7,p.stripe)
  for(const s of sides){
    for(let k=0;k<4;k++){
      const x=s*(147+k*19)
      g.box(p.inset,[x,mid*.97,15.69],[11.2,high*.986,19.84],2.31)
      g.box(carbon,[x,mid-16,4.7],[7,high*.761,4])
      g.face(tile.rib,x+3.6,mid-9,4.7,3.8,19,1)
      g.lamp([x,high-41,2.46],hot,3.5)
    }
    g.box(carbon,[s*76,mid-67,2.43],[38,19,3.41],1.24)
    legend(g.g,label.cargo,[s*76,mid-67,.636],34,8.5,.442,left,Y)
    // Broken supply runs extend to the onshore maintenance yards.
    for(const r of [-1,1]){
      const x=s*(u*.67+r*54)
      g.pipe(polar?aluminium:0xb16641,[x,-depth,11],[x,high-22,11],6.7,16)
      for(let y=-depth+8;y<high-14;y+=36)g.box(carbon,[x,y,13],[21,4.83,23],2.08)
    }
    const cx=s*u*.63
    for(const y of [high*.69,-depth*.55]){
      slab(g,night,[cx,y,8.46],[138,59,14],3.87)
      facade(g,tile.hangar,[cx,y,1.34],129,51,'z',-1)
      g.box(p.inset,[cx,y+31,11.22],[153,10,22],2.7)
      facade(g,tile.ice,[cx,y+27.11,.11],126,1.17,'z',-1)
      for(const r of sides)g.lamp([cx+r*46,y+26,.571],cool,5.3)
    }
  }
  // Down-slope apron of the same structural section, outside the excavation.
  for(const s of sides) {
    const x=s*.394*wing
    back(g,polar?p.shell:0x784739,[x,0,0],
      [-3,wing*.33,74,28,0,w-82],[26,wing*.33,74,28,0,w-82],
      [high-26,wing*.27,46,19,0,123],[roof-13,wing*.25,43,14,0,113])
    for(let j=-2;j<=2;j++){
      const q=x+wing*j*.093
      g.beam(steel,[q,31,w-14],[q,high-6,157],8.7,16)
      g.beam(p.inset,[q,38,w-10],[q,high-9,163],6.9,14)
    }
    slab(g,steel,[x,roof+12,98],[wing*.584,6.08,56],12)
    g.roof(tile.equipment,x,roof+15.31,98,wing*.455,44)
    g.roof(tile.orange,x,roof+15.23,73,wing*.525,2)
  }
}

// Twin high-level inspection runs, carried from guide to guide. Bridge
// trusses cast onto the cladding, with enclosed rooms behind the glass.
function beamway(g:Works,p:Paint,spacing:number,fine:boolean) {
  const half=(spacing-39)*.5
  g.box(carbon,[13,0,0],[18,8,2*half],1.19)
  g.heatedFloor(()=>g.box(p.shell,[9,3.38,0],[14,2.77,2*half],.48))
  g.face(tile.offices,3.88,-.48,0,2*half-4,3.68,-1)
  const count=Math.ceil(half/10)
  truss(g,[5,-4,-half],[5,-4,half],[0,-9.4,0],count,.741)
  g.pipe(aluminium,[5,-14,-half],[5,-14,half],.771,9)
  if(fine){
    handrail(g,[2,4.834,-half],[2,4.834,half],Math.ceil(half*.69))
    for(let i=0;i<2*half;i+=6.43)g.box(steel,[3.612,-.527,-half+i],[.87,5,.321],.107)
  }
}

export function caisson(yard:Yard,name:string,c:Capital,p:Paint){
  const {x,z,u,v,roof,depth}=c
  yard.order(name+'engine halls',g=>seawall(g,c,p),[x+u,0,z],[x-u,0,z,2])
  yard.order(name+'end bearings',g=>crosshead(g,c,p),[x,0,z+v],[x,0,z-v,2])
  const guides:Pose[]=[], floors:Pose[]=[], rail:Pose[]=[]
  const n=c.leaves===3?10:8, pitch=2*(v-48)/n
  for(const s of sides){
    const turn=s<0?2:0, dock=x+s*u
    for(let i=0;i<=n;i++){
      const a=z-v+48+i*pitch
      guides.push([dock,0,a,turn])
      if(i===n)continue
      const b=a+.5*pitch
      rail.push([dock,roof-68,b,turn],[dock,8,b,turn])
      if(i<2||i>=n-2)continue
      for(const y of [-depth+36,31,roof-114,roof-98]){
        floors.push([dock,y,b,turn])
      }
    }
  }
  yard.order(name+'guide track',g=>guide(g,c,p,false),...guides)
  yard.detail(name+'guide track',g=>guide(g,c,p,true),351)
  yard.order(name+'berthing office',g=>overlook(g,p,false),...floors)
  yard.detail(name+'berthing office',g=>overlook(g,p,true),257)
  yard.order(name+'gangways',g=>beamway(g,p,pitch,false),...rail)
  yard.detail(name+'gangways',g=>beamway(g,p,pitch,true),303)
}
