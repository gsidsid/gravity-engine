import { type V, type Coating, cross, sub, unit } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Stall } from './arcadeKit'

// Each row is a section through the dough from the flat on the stone,
// up the near shoulder and back around. A batard rises off the hearth
// differently to a tapered French stick. Dimensions below are in metres.
const section=[
  [-.604,0],[.561,0],[.833,.086],[.994,.296],[.952,.569],[.738,.812],
  [.402,.957],[.047,1],[-.366,.973],[-.712,.84],[-.939,.615],[-.997,.351],[-.891,.129],
]
const rye=[0x562a19,0x8c4822,0x9e6032,0xd49755,0xab6838]
const wheat=[0x874820,0xb76624,0xc87a2f,0xf6c981,0xdf984c]
const spelt=[0x67371f,0xa65729,0xca8644,0xf6d59c,0xcf9d61]
const crusts=[rye,wheat,spelt].map(shades=>shades.map(c=>metal.grit(c)))

export function loaf(b:Stall,x:number,y:number,z:number,heading:number,
                     length:number,width:number,height:number,grain:number,scores:number,slice=false){
  const {t,at}=b
  const c=Math.cos(heading),s=Math.sin(heading)
  // Three sections make the low incision, exposed crumb and dark ear.
  // Keep these discontinuities even on the permanent drawing.
  const cuts=[[-1,0],[-.941,0],[-.795,0]]
  for(let j=0;j<scores;j++){
    const k=1.39*((j+.5)/scores-.5),r=.135/scores
    cuts.push([k-r,0],[k,-.08],[k+r,.049])
  }
  cuts.push([.763,0],[.924,0],[1,0])
  const shades=crusts[grain],n=section.length
  const rings=cuts.map(([u,lip])=>{
    const taper=slice&&u>0?1-.042*u:Math.sqrt(1-(grain===1?.973:.916)*u**4)
    return section.map(([a,h])=>{
      const cheek=1+.025*Math.sin(6*u+2*a+grain)
      const side=width*(.5*a*cheek*taper+.018*Math.sin(u*3.62))
      const axial=length*.5*(u+.126*a*(1-u*u))
      const crown=Math.max(0,(h-.627)/.373)
      // Turn down the heel while keeping a wide, stable footprint.
      const rise=h*(.269+.731*taper)+.102*(1-taper)+crown*lip
      return at(x+c*axial-s*side,y-.0011+height*rise,z+s*axial+c*side)
    })
  })
  const axis:V=[c,0,s]
  t.face(rings[0],shades[0],[-c,0,-s])
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],d=rings[i]
    // Average the shoulder normals around each individual section.
    // Across a cut keep the normals discontinuous so the lip casts shade.
    const normal=(row:V[],j:number)=>unit(cross(sub(d[j],a[j]),sub(row[(j+1)%n],row[(j+n-1)%n])))
    for(let j=0;j<n;j++){
      const k=(j+1)%n,cut=cuts[i][1]<0||cuts[i-1][1]<0
      const shade:Coating=shades[j<2||j>10?0:j<4||j>8?1:cut?cuts[i][1]<0?2:3:j===6||j===7?4:2]
      const ia=t.vertex(a[j],normal(a,j),shade),ib=t.vertex(a[k],normal(a,k),shade)
      const ic=t.vertex(d[k],normal(d,k),shade),id=t.vertex(d[j],normal(d,j),shade)
      t.idx.push(ia,ib,ic,ia,ic,id)
    }
  }
  t.face(rings[rings.length-1],slice?metal.grit(0xe9bd85):shades[1],axis)
}
