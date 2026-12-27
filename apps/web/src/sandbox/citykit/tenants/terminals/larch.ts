import { type V, Y } from '../../../vessel/geometry'
import { type Station, metal, plate, rect, rail, sides } from './sill'

const bark = metal.grit(0x60493a), soil = metal.grit(0x323932)
const needles = [0x274e3a,0x3c6647,0x597c48,0x759956,0x82a96f].map(metal.grit)
const copper = metal.satin(0x9c7956)
const shade: V = [0,-1,0]

// A bough folds at the central rib. Its lower flank is in shade and
// the lifted tip thins to a single edge. Long side shoots emerge from
// the rib itself so the tree stays solid when seen from the gallery.
function fan(d: Station, root: V, a: number, r: number, w: number, lift: number, stock: number) {
  const [x,y,z]=root
  const u=Math.cos(a),v=Math.sin(a)
  const node=(k:number,b:number,h:number):V=>[x+r*k*u-w*b*v,y+lift*k+w*h,z+r*k*v+w*b*u]
  const tip=node(1,.139,.098), centre=node(.516,0,.791)
  const left=node(.783,-.766,-.258), right=node(.676,.821,-.145)
  const leaf=needles[stock], dry=needles[stock-1]
  const {t}=d
  t.face([root,left,centre],dry,Y)
  t.face([centre,left,tip],leaf,Y)
  t.face([root,centre,right],leaf,Y)
  t.face([centre,tip,right],needles[Math.min(4,stock+1)],Y)
  t.face([root,tip,left],needles[0],shade)
  t.face([root,right,tip],dry,shade)
  return centre
}

// The neighbouring trees grew towards different openings in the roof.
// Their primary branches are preserved through every distance band.
function larch(d: Station, x: number,y: number,z: number,h: number,seed: number) {
  const vx=h*.071*Math.sin(seed*4.03), vz=h*.046*Math.cos(seed*2.341)
  const point=(u:number):V=>[x+vx*u,y+h*u,z+vz*u]
  const {t,fine,mid}=d
  t.pipe(bark,point(-.019),point(.959),h*.0261,mid?7:5,h*.0062)
  const n=fine?34:mid?23:13
  for (let i=0; i<n; i++) {
    const f=(((i*8)%13)+.307+Math.floor(i/13)*.368)/13
    const a=i*2.39996+seed+.18*Math.cos(5.83*i)
    const r=h*(.164+.179*(1-f)+.033*Math.sin(2.516*a))
    const w=r*(mid?.441:.613)
    const lift=h*(.067+.062*f+.037*Math.cos(a*1.443))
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
    if(!mid)continue
    const a=x+stride*.317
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
