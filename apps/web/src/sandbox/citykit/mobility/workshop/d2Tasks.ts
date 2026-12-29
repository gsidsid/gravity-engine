import { type Car, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { type Axes, type V, type Coating, X, Y, Z, tau, unit, mul, sub, cross } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { end, flank, front, insert, pin, shell, spot, top, vent } from '../heavy/form'
import { mix } from '../motor/die'
import { press, roll } from '../motor/pressingDie'
import { cast, flint, paint, silver } from './marqueShell'
import { chalk, coal, latch, scrub, type } from './shop'

const drum:Axes=[X,Y,Z]
const enamel=paint(0xb47a31,.366),oxide=paint(0x753427,.398)
const pipework=metal.satin(0x777873),cord=metal.elastic(0x393736)
const braid=metal.satin(0xa89271)
const thermal=paint(0xb8c4be,.414),glass=metal.glass(0x55685f)
const recovery=metal.glass(0xc06127)
const quality=(b:Car)=>b.fine?28:b.mid?14:8
const side=(s:number)=>(x:number,y:number,z:number):V=>[s*x,y,z]

// The body module is removable as a single skid. Tie-down dogs at
// each corner, two saddle irons underneath and a high crossing box
// between frame and cab remain in all three service builds.
function carrier(b:Car){
  const {t,mid,fine}=b
  shell(b,cast,[[-2.743,.919,1.033,1.16,.038,.017],[-2.698,.986,1.013,1.18,.033,.017],
    [-.889,.986,1.014,1.18,.033,.017],[-.813,.917,1.027,1.163,.021,.018]])
  t.box(coal,[0,1.167,-1.746],[1.768,.042,1.748],mid?.009:0)
  for(const s of sides){
    const p=side(s)
    t.beam(iron,p(.382,.582,-2.361),p(.421,1.117,-1.836),.105,.109,mid?.011:0)
    t.beam(iron,p(.392,.575,-1.092),p(.392,1.083,-1.472),.115,.101,mid?.012:0)
    t.box(coal,p(.91,.828,-1.029),[.171,.413,.373],mid?.021:0)
    if(!mid)continue
    const f=flank(s)
    latch(b,p(1.007,.811,-1.029),f,.164)
    t.beam(flint,p(.976,1.118,-2.598),p(.976,1.118,-.935),.044,.027)
    for(const z of [-2.542,-.978]){
      t.box(iron,p(.987,1.086,z),[.074,.142,.169],.008)
      insert(b,enamel,p(1.03,1.109,z),f,.095,.05,.011,.036,.003)
      t.pipe(flint,p(1.025,1.029,z),p(1.025,1.064,z),.024,fine?12:7)
      if(fine){
        for(const u of [-.062,.062])pin(b,p(1.024,1.067,z+u),f,.009,steel)
        scrub(b,p(1.029,1.117,z),f,.062,.013,s*37+Math.round(z*100))
      }
    }
  }
}

// Hydroformed ends have a continuous drawn surface, unlike the hard
// shoulders of the separate steel couplings. Retain the same surveyed
// tangent points, and finish each end with a closed crown.
function reservoir(b:Car,m:Coating,p:V,profile:[number,number][],axis:Axes,n:number){
  if(!b.fine)return b.t.turn(m,p,profile,n,axis)
  const courses=profile.slice(1,-1).map(([z,r])=>{
    const ring=Array.from({length:n},(_,j)=>spot(p,axis,r*Math.cos(j*tau/n),r*Math.sin(j*tau/n),z))
    ring.push(ring[0])
    return ring
  })
  press(b,m,courses,-1)
  for(const s of sides){
    const ring=courses[s<0?0:courses.length-1],station=profile[s<0?0:profile.length-1]
    const tip=spot(p,axis,0,0,station[0])
    for(let j=0;j<n;j++)b.t.face([tip,ring[j],ring[j+1]],m,mul(axis[0],s))
  }
}

function hose(b:Car,m:Coating,path:V[],r:number){
  if(!b.fine){
    for(let j=1;j<path.length;j++)b.t.pipe(m,path[j-1],path[j],r,7)
    return
  }
  const points=[path[0]]
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],c=path[i],d=path[i+1]
    const from=mix(a,c,.61),to=mix(c,d,.39)
    for(let j=0;j<=3;j++){
      const k=j/3
      points.push(mix(mix(from,c,k),mix(c,to,k),k))
    }
  }
  points.push(path[path.length-1])
  const along=points.map((p,j)=>unit(sub(points[j+1]??p,points[j-1]??p)))
  let u=unit(cross(along[0],Math.abs(along[0][0])>.88?Z:X))
  const rows=points.map((p,j)=>{
    const v=unit(cross(along[j],u))
    u=unit(cross(v,along[j]))
    const ring=Array.from({length:12},(_,k)=>spot(p,[along[j],u,v],r*Math.cos(k*tau/12),r*Math.sin(k*tau/12),0))
    ring.push(ring[0])
    return ring
  })
  press(b,m,rows,-1)
  b.t.face(rows[0].slice(0,-1),m,mul(along[0],-1))
  b.t.face(rows.at(-1)!.slice(0,-1),m,along.at(-1)!)
}

// Range, high-angle recovery. The winch is transverse to the truck,
// behind the hydraulic power unit. The cable leaves the bottom of the
// drum, runs between guide rollers, and finishes at the restraint shoe.
function mountain(b:Car){
  const {t,mid,fine}=b,n=quality(b)
  const p:V=[0,1.794,-1.973]
  roll(b,b.ink,[[-1.537,.82,.312,.054,0,1.45],[-1.433,.917,.428,.073,0,1.569],
    [-.964,.926,.433,.057,0,1.582],[-.862,.851,.364,.056,0,1.571]],true)
  t.pipe(cast,[-.858,p[1],p[2]],[.858,p[1],p[2]],.143,n)
  const r=.314
  t.turn(iron,p,[[-.503,0],[-.502,r], [.503,r],[.503,0]],n,drum)
  if(mid){
    const path:[number,number][]=[[-.426,.292]]
    const turns=fine?19:9
    for(let i=0;i<turns;i++){
      const x=(i/turns-.5)*.834
      path.push([x,.331],[x+.351*.834/turns,.344],[x+.61*.834/turns,.345])
    }
    path.push([.417,.333],[.425,.289])
    t.turn(braid,p,path,n,drum)
  }else t.pipe(braid,[-.428,1.794,-1.973],[.428,1.794,-1.973],.34,n)
  for(const s of sides){
    const q=side(s),f=flank(s)
    t.turn(iron,p,[[.394,.276],[.415,.423],[.443,.437],[.472,.431],[.497,.197],[.521,.097]],n,f)
    if(mid)t.pipe(flint,q(.421,1.794,-1.973),q(.461,1.794,-1.973),.445,n)
    t.beam(cast,q(.681,1.164,-2.495),q(.681,1.891,-1.961),.15,.144,mid?.023:0)
    t.beam(cast,q(.681,1.197,-1.462),q(.681,1.857,-1.991),.133,.145,mid?.016:0)
    t.turn(enamel,q(.706,p[1],p[2]),[[-.077,0],[-.072,.198],[.11,.184],[.138,.144],[.138,0]],n,f)
    t.pipe(iron,q(.807,p[1],p[2]),q(.894,p[1],p[2]),.092,n)
    // A telescoping A-frame, locked down on top of the saddle for travel.
    t.beam(iron,q(.752,1.532,-1.084),q(.752,2.331,-1.212),.129,.132,mid?.023:0)
    t.beam(enamel,q(.754,2.314,-1.205),q(.751,2.208,-2.417),.148,.173,mid?.021:0)
    t.pipe(coal,q(.742,1.851,-1.306),q(.747,2.249,-1.819),.049,mid?12:7)
    t.beam(flint,q(.804,1.142,-2.522),q(.754,1.507,-2.632),.083,.102)
    t.beam(iron,q(.737,1.384,-2.616),q(.361,1.436,-2.627),.092,.102)
    if(!mid)continue
    t.pipe(flint,q(.557,1.794,-1.973),q(.593,1.794,-1.973),.209,n)
    t.pipe(steel,q(.721,2.318,-1.224),q(.886,2.318,-1.224),.081,n)
    t.pipe(coal,q(.742,2.314,-1.231),q(.919,2.314,-1.231),.042,n)
    vent(b,q(.949,1.512,-1.191),f,.442,.325,7,cast)
    t.beam(flint,q(.753,2.257,-2.332),q(.755,2.283,-2.011),.155,.126,.016)
    hose(b,seal,[q(.878,1.684,-1.436),q(.876,1.561,-1.612),
      q(.865,1.529,-1.864),q(.802,1.676,-1.906)],.029)
    if(fine){
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        pin(b,q(.844,1.794+.119*Math.sin(a),-1.973+.119*Math.cos(a)),f,.012,steel)
      }
      // Winch isolator is coupled directly to the drum. A stepped
      // cap and indexing ears let a crew member check clutch state.
      t.turn(steel,q(.894,1.794,-1.973),[[-.011,.054],[-.002,.074],[.017,.069],[.02,.041],[.013,.04]],18,f)
      t.pipe(coal,q(.88,1.794,-1.973),q(.921,1.794,-1.973),.039,14)
      t.beam(enamel,q(.92,1.777,-2.018),q(.92,1.811,-1.928),.02,.019,.003)
      t.box(cast,q(.838,2.28,-1.619),[.032,.087,.389],.004)
      type(b,q(.854,2.28,-1.619),f,'LIFT',.232,.055,chalk)
    }
  }
  t.beam(iron,[-.761,2.331,-1.211],[.762,2.331,-1.211],.141,.131,mid?.023:0)
  t.beam(iron,[-.768,2.206,-2.403],[.766,2.206,-2.403],.095,.118,mid?.013:0)
  t.box(cast,[0,2.399,-1.195],[.609,.128,.186],mid?.016:0)
  t.pipe(braid,[.003,1.478,-1.895],[.006,1.437,-2.714],.026,mid?12:6)
  for(const q of sides){
    t.pipe(steel,[-.393,1.438+.048*q,-2.626],[.393,1.438+.048*q,-2.626],.031,mid?12:6)
    t.pipe(flint,[.354*q,1.349,-2.631],[.354*q,1.529,-2.631],.033,mid?12:6)
  }
  t.beam(enamel,[0,1.45,-2.701],[.017,1.166,-2.668],.057,.062,mid?.01:0)
  if(mid){
    t.pipe(steel,[-.061,1.434,-2.709],[.061,1.434,-2.709],.036,12)
    t.pipe(coal,[-.079,1.221,-2.671],[.079,1.221,-2.671],.042,12)
  }
}

// Frost, twin thermal reservoirs with insulated fore and aft return.
// Each band has a separate saddle, shutoff valve and lagged hose.
// The narrow lid on top contains the folded rescue litter.
function polar(b:Car){
  const {t,mid,fine}=b,n=quality(b)
  const back=end(-1)
  t.box(iron,[0,1.245,-1.766],[1.866,.177,1.64],mid?.023:0)
  for(const s of sides){
    const q=side(s),f=flank(s),p=q(.462,1.724,-1.749)
    reservoir(b,thermal,p,[[-.938,0],[-.928,.159],[-.876,.298],[-.787,.401],[-.681,.441],
      [.661,.441],[.759,.413],[.818,.337],[.861,.188],[.873,0]],front,n)
    for(const z of [-2.292,-1.192]){
      t.box(flint,q(.452,1.301,z),[.83,.228,.197],mid?.026:0)
      const bed=q(.462,1.724,z)
      t.turn(cast,bed,[[-.067,.416],[-.055,.457],[.055,.457],[.067,.416]],n,front)
      t.beam(iron,q(.884,1.192,z),q(.868,1.724,z),.102,.103,mid?.011:0)
      if(!mid)continue
      t.turn(silver,bed,[[-.039,.449],[-.033,.463],[.033,.463],[.039,.449]],n,front)
      insert(b,flint,q(.943,1.725,z),f,.161,.099,.011,.103,.006)
      for(const u of [-.053,.053])pin(b,q(.943,1.723,z+u),f,.011,steel)
    }
    t.pipe(cast,q(.462,1.724,-2.567),q(.462,1.724,-2.737),.203,n)
    t.pipe(steel,q(.462,1.724,-2.731),q(.462,1.724,-2.786),.156,n)
    if(mid)t.pipe(coal,q(.462,1.724,-2.779),q(.462,1.724,-2.803),.104,n)
    t.pipe(enamel,q(.462,1.724,-2.774),q(.462,1.724,-2.82),.061,8)
    t.beam(flint,q(.397,2.006,-2.285),q(.397,2.294,-2.262),.135,.089)
    t.beam(flint,q(.397,2.017,-1.184),q(.397,2.297,-1.202),.131,.094)
    if(!mid)continue
    hose(b,cord,[q(.682,1.238,-2.374),q(.682,1.237,-2.651),q(.452,1.258,-2.736),
      q(.458,1.438,-2.71),q(.462,1.658,-2.708)],.048)
    t.pipe(silver,q(.675,1.235,-2.481),q(.675,1.235,-2.557),.062,12)
    t.box(b.ink,q(.905,1.684,-1.753),[.068,.269,.852],.023)
    insert(b,coal,q(.953,1.682,-1.744),f,.574,.138,.016,.041,.004)
    type(b,q(.953,1.682,-1.744),f,'GLYCOL',.373,.073,silver)
    if(fine){
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        pin(b,q(.462+.137*Math.cos(a),1.724+.137*Math.sin(a),-2.786),back,.009,steel)
      }
      t.beam(flint,q(.858,1.367,-2.254),q(.858,1.368,-1.169),.101,.041)
    }
  }
  roll(b,b.ink,[[-2.543,.406,.089,.032,0,2.347],[-2.418,.506,.123,.043,0,2.357],
    [-1.084,.506,.123,.041,0,2.357],[-.958,.423,.089,.038,0,2.33]],true)
  if(fine){
    // The split litter case cracks around its seam. Two latch blocks
    // cinch the lid down. A sprung centre grip fits a gloved hand.
    for(const s of sides){
      const q=side(s),f=flank(s)
      t.box(seal,q(.503,2.344,-1.755),[.021,.013,1.297])
      for(const z of [-2.104,-1.43]){
        insert(b,iron,q(.528,2.352,z),f,.123,.141,.014,.051,.004)
        t.pipe(flint,q(.527,2.384,z-.041),q(.527,2.384,z+.042),.018,10)
        t.beam(silver,q(.532,2.384,z),q(.538,2.316,z),.018,.049)
        pin(b,q(.529,2.302,z),f,.008,steel)
      }
      for(const u of [-.145,.145]){
        t.beam(coal,q(.494,2.352,-1.757+u),q(.557,2.371,-1.757+u),.044,.037)
        t.pipe(steel,q(.557,2.357,-1.757+u),q(.557,2.407,-1.757+u),.019,10)
      }
      t.pipe(cast,q(.557,2.393,-1.919),q(.557,2.393,-1.597),.018,12)
      const c=q(.462,1.724,-2.803)
      // Seal collar with two flat gripping ears, one indexed to the
      // return. Amber marks the closed side of the quarter-turn valve.
      t.turn(flint,c,[[.002,.052],[.005,.071],[.011,.073],[.013,.058],[.01,.049]],14,back)
      for(const j of [-1,1])t.beam(j*s>0?enamel:coal,
        q(.462+.042*j,1.724,-2.796),q(.462+.104*j,1.724,-2.841),.042,.027,.004)
      t.pipe(silver,q(.462,1.724,-2.813),q(.462,1.724,-2.84),.023,8)
    }
  }
  if(mid)for(const z of [-2.319,-1.223]){
    t.box(iron,[0,2.467,z],[.953,.04,.081],.008)
    for(const s of sides)t.box(cast,[s*.496,2.383,z],[.048,.172,.081],.012)
  }
}

// Copper, twin upright powder bottles ahead of the hose cart. The
// supply housing is open at the back. A positive-displacement pump,
// foam hose drum and nozzles all bear on the same removable skid.
function basin(b:Car){
  const {t,mid,fine}=b,n=quality(b),back=end(-1)
  for(const s of sides){
    const q=side(s),p=q(.456,1.14,-1.266)
    reservoir(b,b.ink,p,[[.023,0],[.023,.31],[.079,.382],[.167,.411],
      [.921,.411],[1.001,.386],[1.097,.269],[1.133,.149],[1.135,0]],top,n)
    t.pipe(cast,q(.456,2.223,-1.266),q(.456,2.337,-1.266),.132,n)
    t.pipe(pipework,q(.456,2.304,-1.266),q(.456,2.423,-1.266),.091,n)
    t.pipe(enamel,q(.303,2.411,-1.263),q(.611,2.411,-1.263),.047,mid?12:7)
    for(const y of [1.396,1.921])
      t.turn(iron,q(.456,y,-1.266),[[-.044,.401],[-.041,.434],[.041,.434],[.044,.401]],n,top)
    t.beam(cast,q(.923,1.094,-1.267),q(.847,2.173,-1.267),.105,.109,mid?.013:0)
    t.beam(iron,q(.826,1.164,-2.634),q(.82,1.273,-1.433),.099,.129)
    if(!mid){
      t.beam(cord,q(.456,2.366,-1.254),q(.457,2.292,-1.711),.084,.081)
      t.beam(cord,q(.457,2.296,-1.695),q(.462,1.889,-1.794),.083,.082)
      t.beam(cord,q(.462,1.902,-1.785),q(.347,1.721,-2.095),.083,.082)
      continue
    }
    hose(b,cord,[q(.456,2.366,-1.262),q(.455,2.369,-1.542),q(.457,2.257,-1.711),
      q(.462,1.896,-1.792),q(.347,1.721,-2.095)],.043)
    for(const y of [1.394,1.923])insert(b,flint,q(.964-(y-1.394)*.073,y,-1.26),flank(s),.137,.074,.012,.076,.004)
  }
  // The drive block is sunk into one bearing pedestal with the
  // reel on its right. Perforated access panels admit cooling air.
  roll(b,cast,[[-2.683,.334,.271,.044,-.473,1.459],[-2.592,.463,.341,.062,-.457,1.511],
    [-1.824,.455,.349,.057,-.457,1.514],[-1.686,.406,.277,.047,-.473,1.47]],true)
  t.pipe(flint,[-.405,1.548,-2.587],[-.405,1.548,-2.727],.257,n)
  t.pipe(iron,[-.405,1.548,-2.693],[-.405,1.548,-2.772],.203,n)
  t.pipe(recovery,[-.405,1.548,-2.759],[-.405,1.548,-2.79],.163,n)
  t.pipe(steel,[-.405,1.548,-2.776],[-.405,1.548,-2.81],.107,n)
  const c:V=[.473,1.681,-2.177]
  t.beam(iron,[.472,1.139,-1.743],[.473,1.707,-1.751],.134,.122)
  t.pipe(cast,[.473,1.681,-1.695],[.473,1.681,-2.681],.125,n)
  t.pipe(oxide,[.473,1.681,-1.904],[.473,1.681,-2.466],.361,n)
  for(const s of sides){
    const p:V=[c[0],c[1],c[2]+.289*s]
    t.turn(iron,p,[[-.045,.114],[-.037,.418],[-.017,.446],[.013,.442],[.021,.097]],n,end(s))
    // The brace stays proud of the drum on a distant approach.
    t.pipe(flint,[.473+.021*s,1.681,-2.414],[.473+.398*s,1.686,-2.528],.026,mid?10:6)
    t.pipe(flint,[.473,1.681+.031*s,-2.423],[.476,1.681+.399*s,-2.529],.027,mid?10:6)
  }
  t.pipe(steel,[.473,1.681,-2.601],[.473,1.681,-2.707],.161,n)
  t.pipe(iron,[.473,1.681,-2.687],[.473,1.681,-2.739],.08,n)
  t.beam(enamel,[-.422,2.41,-1.269],[.418,2.41,-1.269],.113,.07,mid?.014:0)
  t.box(cast,[0,2.456,-1.268],[.367,.089,.149],mid?.021:0)
  t.pipe(iron,[-.427,1.789,-2.143],[-.427,2.031,-2.143],.121,n)
  t.pipe(steel,[-.427,1.984,-2.143],[-.427,2.087,-2.143],.094,n)
  if(!mid)return
  vent(b,[-.935,1.514,-2.163],flank(-1),.467,.292,7,flint)
  for(let j=0;j<(fine?10:5);j++){
    const z=-1.946-.463*j/(fine?9:4)
    t.turn(oxide,[.473,1.681,z],[[-.025,.352],[-.007,.383],[.004,.383],[.025,.349]],n,back)
  }
  insert(b,coal,[-.456,1.872,-2.398],top,.414,.311,.025,.127,.009)
  type(b,[-.456,1.872,-2.398],top,'FOAM',.286,.097,chalk)
  if(fine){
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      pin(b,[-.405+.227*Math.sin(a),1.548+.227*Math.cos(a),-2.727],back,.013,steel)
    }
    // Mechanical discharge gauge reached from the back step. Index
    // marks are inset in the dial. The pointer lives inside the bezel.
    const c:V=[-.405,1.548,-2.8]
    t.turn(cast,c,[[-.013,.09],[-.014,.109],[.011,.112],[.047,.102],[.052,.096],[.05,.088],[.029,.084]],22,back)
    t.turn(chalk,c,[[.039,.088],[.039,0]],22,back)
    for(let j=0;j<9;j++){
      const a=(j-4)*.542
      const v=(r:number,z:number):V=>[c[0]+r*Math.sin(a),c[1]+r*Math.cos(a),z]
      t.beam(j<2?oxide:coal,v(j%2?.065:.058,-2.84),v(.078,-2.84),.006,.006)
    }
    t.beam(oxide,[-.389,1.535,-2.842],[-.443,1.599,-2.843],.009,.009)
    t.pipe(steel,[-.405,1.548,-2.823],[-.405,1.548,-2.853],.011,10)
    // Retained folding crank on the outboard flange of the hose reel.
    t.beam(flint,[.509,1.681,-2.702],[.692,1.542,-2.692],.063,.046,.006)
    t.pipe(steel,[.686,1.542,-2.67],[.686,1.542,-2.838],.017,12)
    t.pipe(seal,[.686,1.542,-2.726],[.686,1.542,-2.828],.026,12)
    t.pipe(glass,[.473,1.681,-2.68],[.473,1.681,-2.746],.037,16)
  }
}

export function d2Tasks(b:Car){
  carrier(b)
  if(b.theme==='alpine')mountain(b)
  else if(b.theme==='ice')polar(b)
  else basin(b)
}
