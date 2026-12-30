import { metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Yard, iron, nickel, steel, sides } from './yard'

const bronze=metal.turned(0x9e724d), oxide=metal.enamel(0x743e2d)
const shadow=metal.carbon(0x242c30), enamel=metal.enamel(0x335757)
const zinc=metal.satin(0x747f80), weather=metal.satin(0x7a6957)
const snow=metal.ceramic(0xb1bec2), wrap=metal.carbon(0x4c5a64)

// Folded knees. The deeper shoe on the west side takes the plant
// reaction, the short one clears the end of the inspection light. Both
// are lapped into the first transverse girder behind the weather frame.
function knee(b:Yard,x:number,s:number) {
  const {t,v,box,fine,ice,dry}=b
  const k=s>0?.858:.517, nose=dry?weather:ice?zinc:enamel
  const rim=dry?bronze:ice?snow:steel
  const at=(u:number,h:number,d:number):V=>[x+s*u,h,v-d]
  const web=(d:number):V[]=>[
    at(.069,7.517,d),at(.069,8.356,d),at(k,8.356,d),
    at(k,8.126,d),at(.308,7.517,d),
  ]
  const a=web(1.187),c=web(1.746)
  t.face(a,nose,Z)
  t.face(c,b.frame,[0,0,-1])
  const out:V[]=[[-s,0,0],Y,[s,0,0],[s,-1,0],[0,-1,0]]
  for(let j=0;j<5;j++) {
    const f=(j+1)%5
    t.face([a[j],a[f],c[f],c[j]],j===3?iron:b.frame,out[j])
  }
  // A rolled flange turns out of the web at the inflection. A pair
  // of separate straps carry the existing vertical inspection strip.
  box(iron,x,7.897,v-.324,.747,.254,.263)
  box(rim,x,7.739,v-.323,.837,.099,.324)
  for(const hand of sides) {
    const side:V=[hand,0,0]
    t.loft(nose,[
      [6.162,.051,.091,0,.287,-.381],
      [6.469,.066,.121,0,.254,-.413],
      [7.544,.063,.122,0,.259,-.421],
      [7.771,.091,.135,0,.284,-.414],
    ],[x,0,v],[Y,side,Z])
  }
  if(!fine)return
  t.beam(zinc,at(.263,7.475,1.471),at(k+.041,8.176,1.471),.083,.683)
  box(shadow,x+s*.209,7.508,v-1.442,.379,.102,.642)
  box(b.paint,x+s*k*.594,8.192,v-1.798,k+.109,.124,.338)
  box(b.frame,x+s*.203,7.898,v-1.204,.114,.725,.269)

  // The vertical cap is a replaceable check plate on the anti-lift
  // seat. The narrow ribs end either side of the lamp's rubber boot.
  box(nose,x,7.911,v-.194,.593,.216,.089)
  box(shadow,x,7.892,v-.153,.241,.108,.036)
  box(rim,x,7.927,v-.131,.203,.029,.034)
  for(const hand of sides) {
    const p=x+hand*.213
    t.pipe(nickel,[p,7.891,v-.171],[p,7.891,v-.113],.048,6)
    const u=x+hand*.263
    box(iron,u,6.983,v-.308,.091,1.151,.062)
    box(rim,u+hand*.027,6.924,v-.276,.029,1.019,.036)
    box(b.frame,u,6.404,v-.287,.168,.129,.119)
    t.pipe(dry?bronze:steel,[u,6.417,v-.243],[u,6.417,v-.188],.036,6)
  }
}

// The casings leave a real reveal along the edges of the ceiling panels.
// All overhead services end in the bearing webs, above the lamp lenses.
function collars(b:Yard,x:number,z:number,w:number,h:number) {
  const {t,box,fine,dry,ice}=b
  box(iron,x,8.494,z,w,.452,.231)
  box(ice?snow:dry?weather:steel,x,8.255,z,w+.027,.106,.307)
  if(!fine)return
  box(shadow,x,8.199,z,w-.128,.051,.192)
  for(const side of sides){
    const p=x+side*(w*.5-.042)
    box(b.frame,p,8.382,z,.109,.36,.291)
    t.pipe(nickel,[p,8.227,z],[p,8.161,z],.039,6)
    box(b.paint,x+side*h,8.172,z,.109,.084,.188)
  }
}

// Copper. Two uncovered mineral-insulated bus runs in a ladder
// suspended from the front bearing. The larger draw box breaks the
// upper tray at a removable jumper to the adjacent traveller track.
function bus(b:Yard,near:number,far:number) {
  const {t,box,fine}=b,m=(near+far)*.5,d=near-far,x=-1.057
  for(const side of sides){
    box(b.frame,x+side*.415,8.408,m,.119,.288,d-.327)
    box(oxide,x+side*.417,8.281,m,.166,.053,d-.344)
  }
  box(iron,x,8.571,m,.823,.075,d-.282)
  const bridge=m+.143*d
  box(weather,x,8.424,bridge,1.032,.451,.618)
  if(!fine)return
  for(const side of sides) {
    const a=x+side*.168
    t.turn(side<0?bronze:shadow,[a,8.398,m],[[.279-d*.5,.097],[d*.5-.279,.097]],9,[Z,X,Y])
    for(const k of sides) {
      const z=bridge+.313*k
      t.pipe(zinc,[a,8.398,z-.092],[a,8.398,z+.097],.137,9)
    }
  }
  const n=Math.floor(d/.74)
  for(let i=1;i<n;i++){
    const z=far+i*d/n
    if(Math.abs(z-bridge)<.617)continue
    box(steel,x,8.287,z,.866,.049,.094)
  }
  box(iron,x,8.211,bridge,.887,.127,.549)
  box(oxide,x-.044,8.143,bridge,.681,.054,.418)
  for(const side of sides){
    const p=x+side*.351
    box(zinc,p,8.197,bridge,.067,.132,.612)
    t.pipe(nickel,[p,8.159,bridge],[p,8.094,bridge],.038,6)
  }
}

// Frost. The paired return line is thermally isolated from the soffit.
// Wide band saddles at the unions support the lagging rather than the
// smaller heating lead clipped to the side of the nearest cylinder.
function brine(b:Yard,near:number,far:number){
  const {box,t,fine}=b,m=(near+far)*.5,d=near-far,x=-1.094
  for(const side of sides){
    const p=x+side*.238,r=side<0?.181:.153
    t.turn(side<0?snow:wrap,[p,8.443,m],[[.234-d*.5,r],[d*.5-.234,r]],fine?12:8,[Z,X,Y])
    if(!fine)continue
    const q=m+side*.151*d
    t.turn(zinc,[p,8.443,q],[[-.211,r-.019],[-.193,r+.038],[.181,r+.038],[.197,r-.012]],10,[Z,X,Y])
    t.pipe(b.paint,[p,8.443,q-.047],[p,8.443,q+.036],r+.044,10)
  }
  box(b.frame,x,8.492,m-.26,.962,.418,.263)
  box(zinc,x,8.246,m-.26,1.007,.104,.316)
  if(!fine)return
  t.turn(bronze,[x+.413,8.366,m],[[.232-d*.5,.041],[d*.5-.232,.041]],8,[Z,X,Y])
  for(const a of [-.267,.283]){
    const z=m+d*a
    box(steel,x,8.256,z,1.067,.063,.129)
    for(const k of sides){
      const u=x+k*.498
      box(wrap,u,8.481,z,.079,.447,.106)
      t.pipe(nickel,[u,8.243,z],[u,8.167,z],.039,6)
    }
  }
}

// Range. A standing seam collects rain behind the outer louvre.
// Drainage falls to a single pressed catch pan, with two half-width
// inspection leaves folded up against the duct.
function drain(b:Yard,near:number,far:number) {
  const {t,box,fine}=b,x=-.961,d=near-far,m=(near+far)*.5
  t.loft(enamel,[
    [far+.224,.373,.103,0,x,8.495],
    [near-.221,.373,.158,0,x,8.438],
  ],[0,0,0],[Z,X,Y])
  for(const s of sides)
    t.beam(steel,[x+.359*s,8.396,far+.216],[x+.359*s,8.287,near-.242],.106,.079)
  const q=near-d*.232
  box(shadow,x,8.409,q,1.049,.489,.868)
  box(zinc,x,8.165,q,1.074,.079,.934)
  if(!fine)return
  t.turn(bronze,[x-.467,8.435,m],[[.206-d*.5,.093],[d*.5-.247,.093]],10,[Z,X,Y])
  for(const s of sides){
    const p=x+s*.216
    box(enamel,p,8.124,q,.387,.062,.686)
    box(iron,p,8.101,q,.249,.058,.089)
    box(nickel,p,8.074,q-.019,.216,.035,.037)
  }
  for(let k=0;k<3;k++) {
    const z=far+(k+.73)*d*.216
    const y=8.369-(k+.73)*.024
    box(iron,x+.012,y,z,.834,.106,.124)
    box(zinc,x+.171,y-.052,z,.453,.039,.054)
  }
}

// The feeder crosses to a second beam at a short transfer shoe. Stop
// the lower lip of the rail against end stops on the actual beam axes.
function traverse(b:Yard,x:number,near:number,far:number){
  const {box,t,dry,ice,fine}=b,m=(near+far)*.5,d=near-far
  const u=ice?1.909:dry?1.398:2.077
  const skin=ice?wrap:dry?oxide:enamel
  const z=ice?m-.26:dry?m+.143*d:near-d*.232
  box(iron,u,8.494,m,.138,.444,d-.313)
  box(ice?snow:dry?weather:steel,u,8.287,m,.419,.089,d-.295)
  box(b.frame,(x+u)*.5,8.521,z,u-x+.18,.218,.334)
  if(!fine)return
  box(zinc,u,8.629,m,.363,.142,d-.302)
  for(const p of [near-.387,far+.376]){
    box(shadow,u,8.442,p,.413,.364,.594)
    box(skin,u,8.255,p,.452,.207,.164)
    for(const s of sides)t.pipe(nickel,[u+s*.148,8.193,p],[u+s*.148,8.116,p],.038,6)
  }
  // The branch terminates inside the stepped boss of the junction.
  t.turn(ice?zinc:bronze,[0,8.379,z],[[x+.34,.067],[u-.042,.067]],9,[X,Y,Z])
  box(skin,u,8.452,z,.636,.468,.817)
  box(iron,u,8.234,z,.573,.114,.623)
  box(steel,u,8.179,z+.022,.406,.049,.506)
  for(const s of sides) {
    box(b.frame,u+s*.227,8.192,z,.067,.098,.546)
    box(shadow,u,8.392,z+s*.316,.731,.187,.103)
  }
  // Clip the edge of the branch, leaving the centre open for service.
  const end=u-.427
  box(iron,end,8.417,z,.133,.306,.413)
  t.pipe(nickel,[end,8.324,z+.104],[end,8.213,z+.104],.039,6)
  // Folded shadow line on the transfer beam, above the break between
  // two slab leaves. Relieve the ends at the iron spine.
  const c=(x+u)*.5
  box(shadow,c,8.647,far+.223,u-x-.24,.113,.538)
  box(b.frame,c,8.61,far+.492,u-x-.199,.092,.097)
  box(steel,u+.276,8.591,z+.058,.131,.273,.205)
}

export function spanLanding(b:Yard,pitch:number) {
  if(!b.mid)return
  const near=b.v-1.706,far=near-pitch
  const x=b.dry?-1.057:b.ice?-1.094:-.961
  knee(b,-3.478,1)
  knee(b,3.378,-1)
  for(const z of [near-.282,far+.29])collars(b,x,z,1.096,.319)
  if(b.ice)brine(b,near,far)
  else if(b.dry)bus(b,near,far)
  else drain(b,near,far)
  traverse(b,x,near,far)
}
