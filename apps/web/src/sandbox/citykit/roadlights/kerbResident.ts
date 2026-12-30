import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating, V } from '../../vessel/geometry'
import { X, Y, Z } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'

// The resident drawing has to show the joint, strain relief and weight
// transfer before the first hardware mesh is ready. Share hidden seams
// with the socket or the post. Never put relief over the lens itself.
const black = metal.elastic(0x192328), back = metal.carbon(0x343d40)
const line = metal.cord(0x232b2c), rubber = metal.cord(0x3d4340)
const brass = metal.turned(0xad794f), zinc = metal.satin(0x89918d)
const oxide = metal.enamel(0x754537), enamel = metal.enamel(0x355a59)
const shale = metal.carbon(0x475462), nickel = metal.turned(0xa7abaa)
const directions: V[] = [X, Z, [-1,0,0], [0,0,-1]]

// Octagonal plinth through a four-sided draft into a rolled shoulder.
// Cast a through channel for each pair of doors. That avoids duplicating
// their internal returns, leaving room for the trunnions up on the rail.
export function streetFoot(g: Works, theme: PortTheme, body: Coating) {
  const t = g.g, dry = theme === 'badlands', ice = theme === 'ice'
  const shell = dry ? oxide : ice ? shale : enamel
  const clip = dry ? brass : ice ? nickel : zinc
  const base = (y: number): V[] => [
    [.38,y,-.253],[.38,y,.253],[.273,y,.36],[-.273,y,.36],
    [-.38,y,.253],[-.38,y,-.253],[-.273,y,-.36],[.273,y,-.36],
  ]
  const band = (y:number,x:number,z:number):V[] => [[x,y,-z],[x,y,z],[-x,y,z],[-x,y,-z]]
  const a=base(0), b=base(.188), c=band(.329,.27,.277)
  // The tapered end dies inside the mast. Only the narrow gasket
  // shoulder is bright, matching the lower ring on the closer drawing.
  const d=band(1.067,.255,.271), e=band(1.106,.263,.281), f=band(1.243,.149,.159)
  t.face(a,black,[0,-1,0])
  for (let i=0;i<4;i++) {
    const j=(i+1)%4, k=2*i, l=2*j, n=directions[i]
    t.face([a[k],a[k+1],b[k+1],b[k]],back,n)
    t.face([a[k+1],a[l],b[l],b[k+1]],body,n)
    t.face([b[k],b[k+1],c[j],c[i]],body,n)
    t.face([b[k+1],b[l],c[j]],shell,n)
    t.face([c[i],c[j],d[j],d[i]],body,n)
    t.face([d[i],d[j],e[j],e[i]],clip,n)
    t.face([e[i],e[j],f[j],f[i]],back,n)
  }

  // A pressed break at the intake. Its short nickel lip catches light
  // while the lower return and lock escutcheon stay in shadow.
  const wall:V[]=[X,Y,[-1,0,0],[0,-1,0]]
  function edge(z:number,w:number,y0:number,y1:number):V[] {
    return [[w,y0,z],[w,y1,z],[-w,y1,z],[-w,y0,z]]
  }
  const socket=edge(-.303,.179,.418,.99),front=edge(.304,.157,.401,.949)
  t.face(socket,back,[0,0,-1])
  for (let i=0;i<4;i++){
    const j=(i+1)%4
    t.face([socket[i],socket[j],front[j],front[i]],black,wall[i])
  }
  t.face(edge(.304,.157,.401,.489),back,Z)
  const [br,tr,tl,bl]=edge(.304,.157,.489,.599)
  const r:V=[.124,.551,.334], l:V=[-.124,.551,.334]
  t.face([br,tr,r],back,Z)
  t.face([tr,tl,l,r],zinc,Z)
  t.face([tl,bl,l],back,Z)
  t.face([bl,br,r,l],black,Z)
  t.face(edge(.304,.157,.599,.949),black,Z)
  t.loft(shell,[[-.307,.211,.115,0,.651,.008],[.307,.211,.115,0,.651,.008]],[0,0,0],[X,Y,Z])
  // The edge of the cast lock is buried in the door, its face projects
  // to the same service datum as the live lock (Z=.343).
  const width=ice?.089:.065
  const latch = (z:number,x:number,h:number):V[] =>
    [[x,.779-h,z],[x,.779+h,z],[-x,.779+h,z],[-x,.779-h,z]]
  const heel=latch(.289,width+.021,.076), tip=latch(.343,width,.054)
  for(let i=0;i<4;i++) {
    const j=(i+1)%4
    t.face([heel[i],heel[j],tip[j],tip[i]],i===1?nickel:back,Z)
  }
  t.face(tip,clip,Z)
  // Fold over the top of the hatch. This also shades the upper hinge.
  const w=ice?.216:dry?.188:.209, v=ice?.36:dry?.335:.381, h=dry?1:.966
  const plate=edge(.241,w,.973,1.039), right:V=[w-.011,h,v], left:V=[.011-w,h,v]
  t.face([plate[0],plate[1],right],shell,X)
  t.face([plate[1],plate[2],left,right],shell,Y)
  t.face([plate[2],plate[3],left],shell,wall[2])
  t.face([plate[3],plate[0],right,left],back,wall[3])
}

// Work in the elevation of the street and extrude the cheek once. The
// wear strip follows the top edge continuously across the pin bearing.
type Point = [z:number, y:number]
function cheek(g:Works,half:number,y:number,p:Point[],skin:Coating,lip:Coating) {
  const outline=(x:number):V[]=>p.map(([r,h])=>[x,y+h,r])
  const a=outline(-half), b=outline(half)
  g.g.face(a,skin,[-1,0,0])
  g.g.face(b,skin,X)
  // Ascending along the right edge in Z,Y, the outer normal is (dy,-dz).
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length
    const n:V=[0,p[i][0]-p[j][0],p[j][1]-p[i][1]]
    g.g.face([a[i],a[j],b[j],b[i]],n[1]>0?lip:back,n)
  }
}

// Jacket with mitred joints. The exposed high point is worn pale and
// the two returns face away from the sky. Both sockets swallow the end
// rings. All runs have a continuous tangent and no open ends in sight.
function feed(g:Works,r:number,spine:V[],shine=rubber,jacket=line) {
  const section=spine.map(([x,y,z],i):V[]=>{
    const a=spine[Math.max(0,i-1)], b=spine[Math.min(spine.length-1,i+1)]
    const dy=b[1]-a[1], dz=b[2]-a[2], f=r/Math.hypot(dy,dz)
    return [[x,y+dz*f,z-dy*f],[x+.93*r,y-.56*dz*f,z+.56*dy*f],[x-.93*r,y-.56*dz*f,z+.56*dy*f]]
  })
  for(let i=1;i<section.length;i++) {
    const a=section[i-1],b=section[i]
    for(let j=0;j<3;j++){
      const k=(j+1)%3
      const n:V=[j===1?0:j===0?1:-1,a[j][1]+a[k][1]-2*spine[i-1][1],a[j][2]+a[k][2]-2*spine[i-1][2]]
      g.g.face([a[j],a[k],b[k],b[j]],j===1?jacket:shine,n)
    }
  }
}

// Twin outboard blades transfer the load into the box section above.
// Their cut ends sit within the rail and the sealed cartridge, so the
// narrow central service loop can show against open sky at street scale.
export function streetFork(g:Works,theme:PortTheme,x:number,z:number,y:number,axis:number,w:number,l:number) {
  const dry=theme==='badlands',ice=theme==='ice'
  const lip=dry?brass:ice?zinc:enamel
  const ring=(u:number,h:number,d:number,a:number,b:number):V[]=>[
    [u+a,h,z+d-b],[u+a,h,z+d+b],[u-a,h,z+d+b],[u-a,h,z+d-b],
  ]
  for (const s of [-1,1]){
    const p=ring(x*.86,y-.012,s*l*(ice?.226:.277),w*.229,s>0?.053:.069)
    const q=ring(0,axis+.068,s*l*(ice?.259:.161),.061,s>0?.034:.049)
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      g.g.face([p[i],p[j],q[j],q[i]],i===1||i===3?(s*(i-2)<0?lip:black):back,directions[i])
    }
  }
  serviceLoop(g,theme,x,z,y,axis,l)
}

export function serviceLoop(g:Works,theme:PortTheme,x:number,z:number,y:number,axis:number,l:number) {
  feed(g,theme==='ice'?.032:.025,[
    [x*.54,y-.032,z-.034*l],[x*.54,y+(axis-y)*.29,z+.051*l],[0,axis+.068,z+.046*l],
  ])
}

// Sand protection. An iron heel on the compression frame, a keyed
// nickel pivot, and two halves of the tie threaded into a common sleeve.
export function oreTruss(g:Works,h:number) {
  cheek(g,.204,h,[[-.183,-.242],[.098,-.203],[.463,.022],[.405,.256],[.028,.365],[-.188,.314]],oxide,zinc)
  g.g.pipe(nickel,[-.228,h+.079,.189],[.228,h+.079,.189],.116,6)
  const rod=(u:number):V=>[0,h+1.111-.819*u,.136+3.444*u]
  feed(g,.049,[rod(0),rod(1)],zinc,back)
  g.g.beam(oxide,rod(.612),rod(.758),.119,.125)
}

// Drain from the rolled neck changes line with the wet side of the
// steel. The gutter is held clear of the camber of the lower chord.
export function rainHeel(g:Works,h:number,start:number) {
  cheek(g,.17,start,[[-.198,-.871],[.137,-.92],[.321,-.761],[.232,-.607],[-.182,-.57]],enamel,zinc)
  g.g.pipe(zinc,[-.196,start-.738,.088],[.196,start-.738,.088],.081,6)
  feed(g,.056,[[.116,start-.651,-.045],[.159,start+.175,-.074],
    [.138,h-.431,.524],[.091,h+.057,1.978]],zinc,enamel)
}

// In frost the heater tail returns under the snow skirt, terminating
// in the insulated gusset plate. No second pole or extra lamp source.
export function iceHeel(g:Works,h:number) {
  cheek(g,.234,h,[[-.137,-1.311],[.178,-1.397],[.39,-1.095],[.438,-.343],[.31,-.137],[-.107,-.201]],shale,zinc)
  g.g.pipe(nickel,[-.269,h-.953,.137],[.269,h-.953,.137],.121,6)
  feed(g,.052,[[.168,h-.712,.287],[.23,h-.348,.493],[.201,h-.123,.796],[.168,h+.059,1.352]],zinc,black)
}

export function walkSocket(g:Works,theme:PortTheme,y:number) {
  const dry=theme==='badlands',ice=theme==='ice'
  const lip=dry?brass:ice?nickel:zinc
  cheek(g,.195,y,[[-.238,-.314],[-.092,-.471],[.148,-.409],[.139,.072],[-.246,.038]],dry?oxide:ice?shale:enamel,lip)
  g.g.pipe(lip,[-.221,y-.241,-.101],[.221,y-.241,-.101],.081,5)
}

// The finder takes its feed from the pedestrian circuit. At each
// distance the cable uses the same path through the same two sockets.
// Keep all glands behind the sign's rebate, within the walking gauge.
export function finderDrop(g:Works,theme:PortTheme,lod:number,y:number) {
  const ice=theme==='ice', dry=theme==='badlands'
  const sign=ice?2.73:dry?2.38:2.57
  const pts:V[]=[[.071,sign+.112,-.229],[.104,sign+.376,-.322],
    [.118,y-.784,-.298],[.122,y-.559,-.233],[.094,y-.238,-.158]]
  const t=g.g, fine=lod===2
  if(!fine)feed(g,.036,pts)
  else formedTube(t,line,pts,.032,.086,7)
  if(!lod)return
  const casting=dry?oxide:ice?shale:enamel, collar=dry?brass:ice?nickel:zinc
  const point=(i:number,r:number):V=>{
    const [a,b]=[pts[i],pts[i+1]]
    return [a[0]+r*(b[0]-a[0]),a[1]+r*(b[1]-a[1]),a[2]+r*(b[2]-a[2])]
  }
  // Compression nut at the pitched cap and a longer flexible gland
  // under the arm. The stand-off bears on the footway face of the post.
  t.pipe(collar,point(0,.21),point(0,.79),.061,fine?7:5,.047)
  t.pipe(black,point(3,.031),point(3,.62),.043,fine?7:5,.062)
  t.box(casting,[.105,y-.784,-.213],[.104,.071,.252])
  if(!fine)return
  t.pipe(back,point(0,.43),point(0,.62),.065,6)
  t.pipe(collar,point(3,.127),point(3,.239),.053,7)
  // Tail of the folded P-clip, accessible from the pavement.
  t.box(collar,[.109,y-.784,-.331],[.149,.042,.034])
  t.pipe(nickel,[.075,y-.784,-.344],[.075,y-.784,-.362],.015,6)
}
