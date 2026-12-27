import { type V, Y, add, sub, cross, mul, dot, unit } from '../../../vessel/geometry'
import { type Station, metal, plate, rect, rail, sides } from './sill'

const bark = metal.grit(0x60493a), soil = metal.grit(0x323932)
const needles = [0x1b392f,0x294935,0x416543,0x57764a,0x76905b].map(metal.grit)
const copper = metal.satin(0x9c7956)
const shade: V = [0,-1,0]

// Supplying leaf normals keeps the building finish from projecting
// sheet-metal seams across the needles. Bend the needle ends towards
// the sky while keeping the normal on the visible side of each fold.
function spray(d:Station,a:V,b:V,c:V,tint:number,side=Y) {
  const plane=unit(cross(sub(b,a),sub(c,a)))
  const n=dot(plane,side)<0?mul(plane,-1):plane
  const toward=unit(add(n,mul(side,.479)))
  d.t.face([a,b,c],needles[tint],side,[n,toward,unit(add(n,toward))])
}

// A bough folds at the central rib. Its lower flank is in shade and
// the lifted tip thins to a single edge. Long side shoots emerge from
// the rib itself so the tree stays solid when seen from the gallery.
function fan(d: Station, root: V, a: number, r: number, w: number, lift: number, stock: number) {
  const [x,y,z]=root
  const u=Math.cos(a),v=Math.sin(a)
  const node=(k:number,b:number,h:number):V=>[x+r*k*u-w*b*v,y+lift*k+w*h,z+r*k*v+w*b*u]
  const tip=node(1,.097,.247), centre=node(.516,0,.381)
  const left=node(.796,-.712,-.312), right=node(.636,.795,-.125)
  spray(d,root,left,centre,stock-1)
  spray(d,centre,left,tip,stock)
  spray(d,root,centre,right,stock)
  spray(d,centre,tip,right,Math.min(4,stock+1))
  spray(d,root,tip,left,0,shade)
  spray(d,root,right,tip,stock-1,shade)
  return centre
}

// Alternating closed notches and long hanging tips give a broken
// whorl. A second fold lifts off the outer branches in the foreground.
function foliage(d: Station,root: V,seed: number,r: number,h: number,depth: number) {
  const [x,y,z]=root
  const n=d.fine?7:d.mid?6:5
  const a=seed*1.62, pitch=2*Math.PI/n
  const peak:V=[x+r*.162*Math.cos(seed),y+h,z+depth*.143*Math.sin(seed)]
  const tint=1+Math.floor(1.433+1.212*Math.sin(seed*2.79))
  const point=(b:number,k:number,v:number):V=>[x+r*k*Math.cos(b),y+h*v,z+depth*k*Math.sin(b)]
  const fork=Array.from({length:n},(_,i)=>{
    const b=i*pitch+a
    return point(b,.537+.111*Math.sin(3.1*b),.314+.123*Math.cos(seed+3.11*b))
  })
  for(let i=0;i<n;i++){
    const p=fork[i],q=fork[(i+1)%n]
    const b=(i+.456+.088*Math.sin(i+seed))*pitch+a
    const k=1.092+.198*Math.cos(3*b+seed)+.106*Math.sin(7*b)
    const tip=point(b,k,.224+.145*Math.sin(4.61*b))
    const sun=Math.min(4,tint+(i%3===1?1:0))
    spray(d,root,p,tip,0,shade)
    spray(d,root,tip,q,tint-1,shade)
    if(!d.mid || (!d.fine&&i%2)) {
      spray(d,peak,tip,p,sun)
      spray(d,peak,q,tip,tint)
      continue
    }
    const ridge=point(b,.544*k,.677+.098*Math.sin(3.78*b))
    spray(d,peak,ridge,p,tint)
    spray(d,peak,q,ridge,sun)
    spray(d,p,ridge,tip,sun)
    spray(d,q,tip,ridge,tint-1)
  }
}

// The neighbouring trees grew towards different openings in the roof.
// Their primary branches are preserved through every distance band.
function larch(d: Station, x: number,y: number,z: number,h: number,seed: number) {
  const vx=h*.071*Math.sin(seed*4.03), vz=h*.046*Math.cos(seed*2.341)
  const point=(u:number):V=>[x+vx*u,y+h*u,z+vz*u]
  const {t,fine,mid}=d
  t.pipe(bark,point(-.019),point(.959),h*.0261,mid?7:5,h*.0062)
  const skirt=h*(.302+.048*Math.sin(1.776*seed))
  for(let j=0;j<4;j++){
    const u=.166+.171*j
    const r=skirt*(1-j*.139)
    foliage(d,point(u),seed+2.214*j,r,h*(.349+.017*j),r*.859)
  }
  const n=fine?24:mid?16:8
  for (let i=0; i<n; i++) {
    const f=(((i*8)%13)+.307+Math.floor(i/13)*.368)/13
    const a=i*2.39996+seed+.18*Math.cos(5.83*i)
    const r=h*(.109+.233*(1-f)+.057*Math.sin(2.516*a))
    const w=r*(mid?.369:.54)
    const lift=h*(.009+.117*f+.064*Math.cos(a*1.443))
    const base=point(.211+f*.702)
    const tint=1+((Math.floor(seed)+i)%3)
    const joint=fan(d,base,a,r,w,lift,tint)
    if(fine&&i%3!==0){
      const s=i%2===0?1:-1
      fan(d,joint,a+1.112*s,r*.593,w*.541,lift*.419,tint===1?2:tint)
    }
  }
}

// A paired cistern curb retains the soil. Perforated copper distributes
// melt water down the centre; an integral bench faces the walkway.
export function grove(d: Station,l: number,r: number,y: number,z: number,n: number,h: number,seed: number) {
  const {top,front:f,leg,edge,dark,seal,mid,fine}=d
  const depth=9.677
  const level=y+2.941
  plate(top,rect(l,r,-z-depth,-z+depth,3.778),y-.122,level-.173,leg,dark,.436,edge)
  plate(top,rect(l+1.086,r-1.086,-z-depth+1.07,-z+depth-1.07,3.257),level-.284,level,soil,seal)
  for(const s of sides){
    const q=-z+s*(depth-.631)
    rail(top,[[l+4.372,q],[r-4.673,q]],1.414,level-.459,level+.362,edge,dark)
  }
  const stride=(r-l-5.646)/n
  for(let i=0;i<n;i++){
    const k=seed+i*4.776
    const x=l+2.823+stride*(i+.5+.082*Math.cos(k*2.604))
    const v=z+3.141*Math.sin(k*7.648)
    larch(d,x,level,v,h*(.854+.176*Math.cos(k*1.842)),k)
    const width=Math.min(7.9,stride*.424)
    const a=l+2.823+stride*(i+.643)
    foliage(d,[a,level-.13,z+1.271],k+6.632,width,4.524+1.614*Math.sin(k),5.163)
    if(!mid)continue
    foliage(d,[a-stride*.362,level-.14,z-2.861],k+17.32,width*.813,3.981+1.765*Math.cos(k),3.774)
    for(let j=0;j<(fine?10:5);j++){
      const p=k+j*2.3996
      fan(d,[a,level-.036,z-3.62*Math.sin(k*5.734)],p,3.17+Math.cos(p),1.141,2.414+1.315*Math.sin(p*3.89),1+j%3)
    }
  }
  const q=z+depth
  rail(f,[[l+5.727,level-1.146],[r-5.336,level-1.146]],.428,q-.326,q+.376,d.glow,dark)
  if(!mid)return
  const step=(r-l-9.273)/n
  for(let j=0;j<n;j++){
    const a=l+4.623+j*step
    const b=a+step-.376
    plate(top,rect(a,b,-q-2.843,-q+.26,.921),y-.21,y+.668,copper,leg,.142)
    if(!fine)continue
    for(let k=0;k<3;k++){
      const v=-q-1.48+.743*(k-1)
      rail(top,[[a+1.322,v],[b-1.266,v]],.512,y+.578,y+.768,k?copper:edge,dark)
    }
  }
}
