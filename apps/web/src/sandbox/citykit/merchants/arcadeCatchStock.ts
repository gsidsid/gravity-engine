import { metal } from '../../port/metalwork'
import { type V, type Axes, cross, sub, unit, add, mul } from '../../vessel/geometry'
import { type Stall, gold, char, porcelain } from './arcadeKit'

const dorsal=metal.satin(0x273b3d),scales=metal.satin(0x728480),flank=metal.satin(0xb3b7a1)
const pearl=metal.ceramic(0xd6d8c3),gilts=metal.satin(0xb29965),teal=metal.satin(0x41675f)
const fin=metal.satin(0x4b5651),red=metal.ceramic(0xbd6648),peach=metal.grit(0xd77b55)
const flesh=metal.grit(0xe6aa7d),white=metal.ceramic(0xdbceba),slate=metal.grit(0x575f5a)
const oyster=metal.ceramic(0xb5ad98),blue=metal.satin(0x39505e)

export const slope=.219,bed=(z:number)=>1.171-z*slope

// A local cutting plane on the inclined counter. W is along the tray,
// H is normal to the ice, D is down the slope towards the customer.
function board(b:Stall,x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw),base=b.at(x,bed(z),z)
  const H=unit([0,1,slope])
  const W:V=[c,-s*H[2],s*H[1]],D=cross(W,H)
  const axes:Axes=[W,H,D]
  const p=(u:number,v:number,q:number)=>add(base,add(mul(W,u),add(mul(H,v),mul(D,q))))
  return {p,W,H,D,axes}
}

// Snout, eye, gill, shoulder, vent, caudal peduncle. Dimensions are
// fractions of fork length. The two catches have different depth/beam
// ratios, dorsal fins, tail profiles and lateral colour.
const profile=[
  [0,.019,.018,.013],[.059,.049,.035,.019],[.127,.079,.049,.021],
  [.232,.097,.07,.014],[.328,.107,.078,.009],[.476,.097,.069,.006],
  [.629,.071,.049,.004],[.748,.034,.028,.005],[.793,.027,.021,.011],
]
function whole(b:Stall,x:number,z:number,yaw:number,L:number,deep:boolean){
  const {p,W,H,D,axes}=board(b,x,z,yaw)
  const {t,ice,dry,detail}=b
  const h=deep?1.32:.846,rise=L*(deep?.119:.072)
  const center=(u:number)=>L*(deep?.078:-.063)*Math.sin(4.53*u)
  const q=(u:number,v:number,d:number)=>p(L*(u-.5),rise+L*h*v,center(u)+L*d)
  if(!detail){
    const n=12
    const rings=profile.map(([u,r,w,y])=>Array.from({length:n},(_,j)=>{
      const a=j*Math.PI/6
      return q(u,y+r*Math.cos(a),w*Math.sin(a))
    }))
    const colours=[dorsal,deep?scales:ice?blue:teal,deep?gilts:flank,deep?flank:ice?red:scales,
      pearl,pearl,pearl,flank,scales,scales,blue,dorsal]
    t.face(rings[0],fin,mul(W,-1))
    for(let k=1;k<rings.length;k++){
      const a=rings[k-1],d=rings[k]
      const normal=(row:V[],j:number)=>unit(cross(sub(row[(j+1)%n],row[(j+n-1)%n]),sub(d[j],a[j])))
      for(let j=0;j<n;j++){
        const i=(j+1)%n,m=colours[j]
        const A=t.vertex(a[j],normal(a,j),m),B=t.vertex(a[i],normal(a,i),m)
        const C=t.vertex(d[i],normal(d,i),m),E=t.vertex(d[j],normal(d,j),m)
        t.idx.push(A,E,C,A,C,B)
      }
    }
    t.face(rings[rings.length-1],fin,W)
    const base=q(.779,.012,0)
    for(const s of [-1,1]){
      const d=s>0?1:deep?.784:.723
      t.loft(deep?fin:dry?red:blue,[[-.016*L,.009*L,.009*L,0,s*.014*L],
        [.067*L,.027*L,.013*L,0,s*.032*L,-.011*L],
        [.121*L,.028*L,.009*L,0,s*d*.074*L,-.027*L],
        [.204*L,.006*L,.004*L,0,s*d*.133*L,-.043*L]],base,axes)
    }
    const height=deep?.096:.057
    t.loft(fin,[[0,.019*L,.01*L,0],[.073*L,.038*L,.009*L,0,height*L,.008*L],
      [.203*L,.011*L,.005*L,0,-.004*L,.016*L]],q(.307,.103,0),axes)
    return
  }
  const eye=q(.128,.045,.043)
  t.pipe(gold,eye,add(eye,mul(D,.014*L)),.018*L,11)
  t.pipe(char,add(eye,mul(D,.01*L)),add(eye,mul(D,.019*L)),.012*L,10)
  const glint=add(eye,mul(H,.006*L))
  t.pipe(porcelain,add(glint,mul(D,.017*L)),add(glint,mul(D,.021*L)),.004*L,6)
  // Sweep the gill plate behind the eye. The near fin folds towards
  // the caudal peduncle, hanging off the shoulder rather than the nose.
  t.beam(fin,q(.174,.076,.043),q(.219,.018,.07),.008*L,.011*L)
  t.beam(fin,q(.219,.018,.07),q(.186,-.043,.049),.008*L,.01*L)
  t.loft(deep?gilts:fin,[[0,.012*L,.006*L,0],[.084*L,.024*L,.007*L,0,-.011*L,.013*L],
    [.177*L,.004*L,.003*L,0,-.049*L,.014*L]],q(.246,.017,.065),axes)
  t.beam(fin,q(.006,.004,.014),q(.074,-.002,.036),.004*L)
}

// Skin-on fillet and two crosscuts on a chilled board. Each section
// tapers and bends across its width. Fine, tapered fat lines turn with
// the direction of the flesh and stop short of the darker skin.
function fillet(b:Stall,x:number,z:number,yaw:number,size:number,cut:boolean){
  const {t,detail}=b
  const {p,axes,D}=board(b,x,z,yaw)
  const a=size*(cut?.101:.239),w=size*.092
  const m=cut?red:peach
  if(!detail){
    t.loft(m,[[-a,.016,w*.703,.009,.009,-w*.173],[-a*.454,.029,w,.013,.018],
      [a*.28,.024,w*.883,.013,.019,w*.069],
      [a,.011,w*(cut?.718:.279),.005,.008,w*.151]],p(0,0,0),axes)
    return
  }
  for(const [i,j] of [[-.777,-.556],[-.483,-.3],[-.193,.041],[.092,.296],[.338,.49]]){
    t.beam(flesh,p(a*i,.027,-w*.672),p(a*j,.047,w*.009),.006,.01)
    t.beam(flesh,p(a*j,.047,w*.009),p(a*(i+.107),.029,w*.779),.006,.01)
  }
  t.pipe(flank,p(-a*.537,.011,w*.854),add(p(-a*.169,.012,w*.919),mul(D,.008)),.012,7)
}

function shell(b:Stall,x:number,z:number,yaw:number,size:number){
  const {t}=b
  const {p,H,D,W}=board(b,x,z,yaw)
  const axes:Axes=[H,D,W]
  t.turn(slate,p(0,0,0),[[-.008,0],[-.008,.026],[.029,size],[.038,size*.966],[.031,0]],10,axes)
  t.turn(white,p(0,0,0),[[.022,0],[.033,size*.963],[.041,size*.913],[.036,0]],11,axes)
  t.pipe(oyster,p(-.014,.034,.009),p(.01,.052,-.002),size*.493,9,size*.264)
}

export function catchStock(b:Stall){
  whole(b,-.778,.373,-.233,.535,false)
  whole(b,-.453,-.122,.307,.383,true)
  fillet(b,-1.918,.264,-.319,1.107,false)
  fillet(b,-1.93,-.151,.202,.943,true)
  fillet(b,-1.603,-.167,-.197,1.026,true)
  if(!b.detail)return
  for(const [x,z,a,r] of [[.351,.312,.71,.089],[.647,.261,-.73,.077],
    [.531,.169,.07,.085],[.781,.065,.5,.079],[.326,.034,-.661,.092],[.56,-.127,.344,.082]])
    shell(b,x,z,a,r)
}
