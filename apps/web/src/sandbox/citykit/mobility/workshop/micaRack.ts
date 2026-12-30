import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V,type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { flank, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { mix,sheet } from '../motor/die'
import { cast,flint,paint,silver } from './marqueShell'
import { coal,type } from './shop'
import { micaHeight,micaRails } from './micaPlan'

const bare=paint(0xccc8ba,.351),smoke=paint(0x676f70,.414)
const mesh=metal.carbon(0x242c2a),canvas=metal.cord(0x625948)

// A section swept between the measured points of the corner windscreen
// pillar. The outer gutter only spans the bonded edge of the screen. A
// lower foot blends the rectangular hinge plate into the raised bonnet.
function pillars(b:Car,s:number){
  const {t,fine}=b
  const stations=fine?[0,.047,.135,.338,.712,.895,.963,1]:[0,.135,.875,1]
  const row=(i:number,v:number)=>{
    const [z,y,x,q,h,w]=micaRails[i]
    return (u:number,d:number):V=>[s*(x+v*(w-x)+u),y+v*(h-y),z+v*(q-z)+d]
  }
  const front=stations.map(v=>{
    const p=row(3,v),toe=Math.max(0,1-v*7.14)
    return [p(-.042,-.011),p(-.036,.014),p(-.028,.021),
      p(-.02,.025),p(.003,.025),p(.017,.021),p(.026,.009),
      p(.03+.023*toe,-.006),p(.029+.019*toe,-.026),
      p(.02+.012*toe,-.044-.024*toe),p(-.009,-.046-.045*toe)]
  })
  press(b,seal,front,-s,0,2)
  press(b,flint,front,-s,2,3)
  press(b,b.ink,front,-s,3,8)
  press(b,coal,front,-s,8,10)
  const centre=stations.map(v=>{
    const p=row(1,v)
    return [p(-.013,.047),p(.021,.046),p(.037,.035),p(.042,.022),
      p(.043,.013),p(.037,.008),p(.038,-.003),p(.044,-.008),
      p(.043,-.025),p(.038,-.04),p(.014,-.047),p(-.017,-.047)]
  })
  press(b,mesh,centre,-s,0,4)
  press(b,seal,centre,-s,4,7)
  press(b,cast,centre,-s,7,10)
  press(b,coal,centre,-s,10,11)
  for(const j of [0,stations.length-1]){
    const n:V=[0,j?1:-1,0]
    for(const strip of [front[j],centre[j]]){
      const last=strip.length-1
      const root=mix(strip[0],strip[last],.5)
      for(let k=1;k<=last;k++)t.face([root,strip[k-1],strip[k]],iron,n)
    }
  }
  if(fine){
    const p=row(1,.064)
    // Exposed stop shoe holds the lower run of the rain seal.
    insert(b,coal,p(.051,-.011),flank(s),.089,.044,.008,.027,.004)
    insert(b,steel,p(.055,-.014),flank(s),.058,.018,.004,.008,.002)
  }
}

// One folded strip over the transverse beams, without a separate
// floating roof rack. Form the cargo tie grooves in the pressing.
// The two embosses die out ahead of the hinged tailgate on one end
// and smoothly into the leading windscreen return on the other.
const profiles=[
  [-1.791,1.648],[-1.754,1.683],[-1.631,1.727],
  [-1.549,1.739],[-1.425,1.744],[-1.071,1.752],
  [-.511,micaHeight],[.113,1.757],[.296,1.748],[.407,1.734],
  [.554,1.712],[.717,1.673],[.865,1.612],[.906,1.586],[.932,1.563],
]
function header(z:number){
  let j=1
  while(j<micaRails.length-1&&z>micaRails[j][3])j++
  const a=micaRails[j-1],b=micaRails[j]
  const k=(z-a[3])/(b[3]-a[3])
  return [a[5]+(b[5]-a[5])*k,a[4]+(b[4]-a[4])*k]
}
export function micaRoof(b:Car,s:number){
  const {t,mid,fine,theme}=b
  const cold=theme==='ice',copper=theme==='badlands'
  const panel=copper?bare:cold?smoke:b.ink
  const [,,,z,y,x]=s>0?micaRails.at(-1)!:micaRails[0]
  t.beam(seal,[-x+.055,y+.001,z-.018*s],[x-.055,y+.001,z-.018*s],.032,.049)
  const rows=profiles.map(([z,h],i)=>{
    const [x,y]=header(z)
    const lift=h-y, d=i<3||i>8?0:i===3||i===8?.006:.015
    const p=(u:number,a:number):V=>[s*u,a,z]
    const a=(w:number,k:number)=>p(x-w,y+lift*k)
    return [a(-.001,-.055),a(-.012,.093),a(-.006,.267),a(.023,.412),
      a(.04,.468),a(.051,.423),a(.063,.524),a(.082,.71),a(.121,.85),
      p(.536,h-.008),p(.498,h-.008-d),p(.463,h-.007-d),p(.442,h-.005),
      p(.273,h-.003),p(.251,h-.003-d),p(.219,h-.003-d),p(.203,h-.002),p(0,h)]
  })
  const keys=mid?rows:rows.filter((_,i)=>[0,1,2,4,6,8,10,12,13,14].includes(i))
    .map(a=>[a[0],a[2],a[4],a[8],a[11],a[16],a[17]])
  if(mid){
    press(b,seal,rows,-s,0,2)
    press(b,b.accent,rows,-s,2,4)
    press(b,iron,rows,-s,4,6)
    press(b,panel,rows,-s,6,17)
  }else{
    press(b,iron,keys,-s,0,1)
    press(b,panel,keys,-s,1,6)
  }
  for(const j of [0,keys.length-1]){
    const row=keys[j],n:V=[0,0,j?1:-1]
    const floor=(i:number):V=>[row[i][0],row[0][1]-.003,row[i][2]]
    const cut=mid?3:2
    for(let i=1;i<cut;i++)t.face([row[0],row[i],row[i+1]],iron,n)
    sheet(b,seal,row[0],row[cut],floor(cut),floor(0),n)
    for(let i=cut;i<row.length-1;i++)sheet(b,panel,row[i],row[i+1],floor(i+1),floor(i),n)
  }
  if(!mid)return
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1][0],c=rows[j][0]
    const lining=(u:V):V=>[0,u[1],u[2]]
    sheet(b,canvas,a,c,lining(c),lining(a),[0,-1,0])
  }
  // Zinc tie strip for the courier's strap feet and the insulated
  // roof harness in Frost. The heat screen uses both swages in Copper.
  for(const k of copper?[10,14]:[10]){
    const rail=rows.slice(4,8).map(a=>{
      const p=(q:number,h:number)=>{
        const v=mix(a[k],a[k+1],q)
        v[1]+=h
        return v
      }
      return [p(.056,-.003),p(.126,.006),p(.862,.006),p(.938,-.003)]
    })
    press(b,cold?flint:cast,rail,-s)
    for(const j of [0,rail.length-1]){
      t.face(rail[j],iron,[0,0,j?1:-1])
      if(fine){
        const c=mix(rail[j][1],rail[j][2],.5)
        t.pipe(silver,[c[0],c[1]-.011,c[2]],[c[0],c[1]+.002,c[2]],.009,8)
      }
    }
  }
}

// Both cargo cheeks meet the same laser-cut perimeter. The street
// side is a service hatch and the loading side clears the slider.
// Bilinear placement follows the real fore and aft post tapers.
export function micaCell(b:Car,s:number){
  const {t,mid,fine,theme}=b
  if(mid)pillars(b,s)
  const cold=theme==='ice',dry=theme==='badlands'
  const glass=(i:number,v:number):V=>{
    const [z,y,x,p,h,w]=micaRails[i]
    return [s*(x+v*(w-x)),y+v*(h-y),z+v*(p-z)]
  }
  const at=(u:number,v:number,d:number)=>{
    const x=mix(glass(0,v),glass(1,v),u)
    x[0]+=s*d
    return x
  }
  const label=(u:number,v:number):V=>at(u,v,.051)
  const skin=(z:number,k:number):V[]=>{
    const x=.013+z,y=.91-z,left=.037+z,right=.963-z
    const low=s>0?.131+z:.064+z
    const d=.034-z*.091
    return [at(left,low+d,k),at(left+d,low,k),at(right-.016,low,k),
      at(right,low+.021,k),at(right,y-.14+x*.31,k),
      at(right-.061,y,k),at(left+.04,y,k),at(left,y-.071,k)]
  }
  const shapes=mid?[[0,-.043],[.001,.003],[.009,.024],[.021,.033],[.038,.034],[.044,.021]]:
    [[0,-.038],[.011,.026]]
  const rings=shapes.map(([z,k])=>skin(z,k))
  const stock:Coating[]=[seal,cast,b.ink,b.ink,flint]
  const hint:V=[s,0,0]
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],c=rings[i]
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      sheet(b,stock[i-1],a[j],a[k],c[k],c[j],hint)
    }
  }
  const face=rings.at(-1)!,pivot=at(.472,.476,.034)
  const normal=(p:V):V=>{
    const y=(p[1]-1.281)*.203+.116
    const z=(p[2]+1.152)*.084-.025
    return [s*Math.sqrt(1-y*y-z*z),y,z]
  }
  const finish=cold?bare:b.ink
  for(let j=0;j<8;j++){
    const tri=[pivot,face[j],face[(j+1)%8]]
    t.face(tri,finish,hint,tri.map(normal))
  }
  if(!mid)return
  const stroke=(m:Coating,u:number,v:number,w:number,h:number,d:number)=>{
    const tr=(x:number,y:number)=>at(u+x,v+y,d)
    const a=[tr(0,0),tr(w,0),tr(w,h),tr(0,h)]
    const centre=tr(.5*w,.5*h)
    sheet(b,m,a[0],a[1],a[2],a[3],hint)
    for(let j=0;j<4;j++){
      const c=a[j],e=a[(j+1)%4]
      const inner=(p:V):V=>[p[0]-s*.039,p[1],p[2]]
      const axis=mix(c,e,.5)
      sheet(b,iron,c,e,inner(e),inner(c),[0,axis[1]-centre[1],axis[2]-centre[2]])
    }
  }
  // Double folded seam of the small removable service cartridge.
  // A narrower reach on the quarry tool keeps the prefilter free.
  const a=dry?.472:.301
  const reach=.862-a
  const part=(v:number,o:number)=>{
    const pts=[0,.021,.077,.247,.576,.936,.983,1]
    const groove=pts.map((u,j)=>{
      const k=j===0||j===7?0:j===1||j===6?.004:.014
      const w=(x:number,d:number)=>at(a+reach*u,v+o*x,.028+d)
      return [w(-.018,-.013),w(.002,.007),w(.013,k),w(.035,k-.002),w(.046,-.011)]
    })
    press(b,finish,groove,-s*o,0,3)
    press(b,dry?flint:smoke,groove,-s*o,3,4)
  }
  part(.221,1)
  part(.761,-1)
  if(dry){
    // Inertial prefilter. Dust falls away below the lapped blades.
    stroke(mesh,.126,.249,.242,.497,.044)
    for(let i=0;i<6;i++)stroke(iron,.139,.278+i*.077,.211,.034,.059)
    t.beam(cast,at(.413,.35,.022),at(.411,.733,.034),.036,.042)
    for(const u of [.493,.618,.743])stroke(mesh,u,.628,.094,.016,.034)
    if(fine)for(let i=0;i<8;i++){
      const u=.105+.035*i
      t.beam(steel,at(u,.232,.023),at(u+.003,.218,.052),.014,.014)
    }
  }else if(cold){
    // Insulated door with a heated gasket and a catch under the rain ledge.
    stroke(smoke,.292,.64,.577,.039,.033)
    stroke(silver,.313,.65,.533,.014,.042)
    stroke(iron,.114,.31,.118,.398,.048)
    stroke(cast,.138,.338,.076,.343,.054)
    for(const y of [.369,.651])t.beam(silver,at(.145,y,.05),at(.203,y,.06),.022,.018)
  }else{
    stroke(b.accent,.112,.271,.052,.443,.04)
    stroke(iron,.181,.271,.028,.443,.039)
    // Overhanging water knife, with a slot protected from wheel spray.
    stroke(mesh,.294,.594,.561,.107,.043)
    stroke(flint,.319,.661,.517,.021,.067)
    if(fine)stroke(cast,.321,.625,.515,.013,.052)
  }
  if(s>0){
    // A low loading pull works with gloves and stays below the stop.
    stroke(coal,a+.036,.374,.235,.099,.042)
    stroke(flint,a+.049,.419,.198,.033,.066)
    for(const u of [.275,.773]){
      t.beam(coal,at(u,.832,.025),at(u+.124,.832,.026),.046,.035)
      if(fine)t.beam(steel,at(u+.029,.835,.043),at(u+.088,.835,.044),.016,.019)
    }
  }else{
    const a=flank(s)
    const p=label(.731,.446)
    insert(b,flint,p,a,.26,.158,.024,.083,.006)
    const k:V=[p[0]+s*.008,p[1],p[2]]
    insert(b,cast,k,a,.232,.135,.02,.065,.005)
    type(b,k,a,'MICA',.159,.05,bare)
    if(fine)for(const u of [-1,1])pin(b,[k[0],k[1]-.043,k[2]+u*.077],a,.006,steel)
  }
}
