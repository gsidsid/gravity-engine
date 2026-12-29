import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating, sub, mul, add } from '../../../vessel/geometry'
import { diode, brake } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { black, obsidian, lens, orange, red, sheet, mix } from './die'

const pewter=metal.satin(0x8c806b),foil=metal.turned(0xcbc4ab)
const wine=metal.glass(0x541d20),glass=metal.glass(0x152329)

function headMask(b:Car,q:number){
  const {mid,nose,t}=b
  const course=
    [[.204,.073,.544,.686],[.241,.032,.529,.709],[.307,.018,.515,.729],
      [.429,.017,.523,.739],[.636,.016,.533,.747],[.772,.014,.542,.753],
      [.819,.018,.557,.752],[.862,.06,.575,.748],[.908,.135,.597,.742],
      [.939,.211,.603,.727],[.945,.268,.613,.715],[.938,.306,.624,.702],
      [.928,.326,.632,.693]]
  const p=(x:number,y:number,d:number):V=>[x*q,y,nose-d]
  const basis=course.filter((_,i)=>mid||![1,3,5,7,9].includes(i))
  const mask=basis.map(([x,d,l,h])=>{
    // Only the front bucket wraps right round the wing. Its inner
    // flanges follow the local normal as they turn inboard. Extruding
    // those lips purely aft leaves two black spikes on the fender.
    const turn=x>.8?Math.min(1,(d+.024)/.292):0
    const out=Math.sin(turn*Math.PI*.5),face=Math.cos(turn*Math.PI*.5)
    const at=(y:number,k:number)=>p(x-k*out,y,d+k*face)
    const a=Math.min(1,(h-l)/.128)
    // The apron behind the inboard corner is still heading sideways
    // while the lens is turning aft. Key both hidden hems into that
    // angled jamb, including the coarse draw with its wider chords.
    const overlap=x>.7?Math.max(0,Math.min(1,(.139-d)/.09)):0
    return [at(l+.006,.104+.047*overlap),at(l,.017),at(l+.005,.002),
       at(l+.012,-.003),at(l+.018,-.003),at(l+.025,.002),
       at(h-.024*a,.002),at(h-.016*a,-.004),at(h-.009*a,-.004),at(h,.011),at(h-.004,.132+.021*overlap)]
  })
  if(mid){
    press(b,black,mask,q,0,3)
    press(b,pewter,mask,q,3,4)
    press(b,seal,mask,q,4,5)
    press(b,glass,mask,q,5,7)
    press(b,foil,mask,q,7,8)
    press(b,black,mask,q,8,10)
  }else{
    press(b,obsidian,mask.map(r=>[r[0],r[2],r[8],r[10]]),q)
  }
  {
    // Clipped heel behind the repeater. Fan the small upper and lower
    // rebates separately so there is no exposed back face from aft.
    const r=mask[mask.length-1]
    const cap=mid?r:[r[0],r[2],r[8],r[10]]
    const hub:V=[q*.88,.663,r[0][2]]
    for(let j=0;j<cap.length;j++)t.face([hub,cap[j],cap[(j+1)%cap.length]],seal,[0,0,-1])
  }
}

// The two prisms and their return around the quarter share a single
// folded bezel. Values are x, setback, stop and return centrelines,
// half height of the lower prism, outward normal X and inner mounting
// land. The last six stations flatten into the side pressing, keeping
// enough painted shoulder below for the fuel hatch and wing seam.
const stopCourse=[
  [.284,.109,.733,.686,.004,0,   .284,.158],
  [.305,.042,.732,.679,.004,0,   .305,.147],
  [.333,.014,.729,.674,.005,0,   .333,.146],
  [.369,.008,.728,.670,.007,0,   .369,.141],
  [.428,.005,.729,.663,.009,0,   .428,.138],
  [.522,.005,.734,.651,.010,0,   .521,.131],
  [.577,.005,.738,.642,.011,0,   .574,.128],
  [.617,.005,.742,.636,.012,0,   .609,.125],
  [.624,.005,.743,.634,.012,0,   .616,.124],
  [.637,.005,.744,.632,.012,0,   .629,.123],
  [.653,.005,.747,.628,.015,0,   .643,.123],
  [.688,.005,.755,.621,.018,0,   .667,.121],
  [.731,.005,.769,.613,.019,0,   .695,.121],
  [.779,.005,.789,.610,.017,0,   .727,.126],
  [.802,.012,.799,.618,.012,.29, .746,.135],
  [.833,.032,.809,.649,.007,.61, .771,.149],
  [.866,.066,.815,.702,.005,.77, .795,.174],
  [.898,.107,.818,.747,.004,.86, .818,.192],
  [.923,.151,.820,.767,.004,.93, .836,.212],
  [.941,.201,.821,.774,.004,.97, .847,.237],
  [.950,.251,.822,.778,.004,1,   .852,.264],
  [.950,.289,.822,.780,.004,1,   .853,.289],
  [.944,.316,.820,.782,.004,1,   .851,.316],
  [.923,.341,.818,.783,.004,1,   .847,.341],
  [.896,.361,.816,.783,.004,1,   .839,.361],
]
function stopMask(b:Car,q:number){
  const {mid,fine,nose}=b
  const stations=stopCourse.filter((_,i)=>fine||!(mid?[3,5,11,16,20,23]:[1,3,4,6,7,8,10,11,14,16,17,19,21,23]).includes(i))
  const rows=stations.map(([x,d,h,l,w,n,a,j])=>{
    const k=Math.sqrt(1-n*n)
    const at=(y:number,f:number):V=>[q*(x-f*n),y,d+k*f-nose]
    const foot=(y:number):V=>[q*a,y,j-nose]
    const heel=l-w,returnTop=l+w
    const wing=Math.min(1,n*1.28)
    const crest=h+.034+.008*wing
    const pocket=h-.024-returnTop
    const rib=returnTop+.006+pocket*.56,r=Math.min(.004,pocket*.225)
    return [
      foot(heel-.023),at(heel-.036,.031),at(heel-.031,.018),
      at(heel-.023,.010),at(heel-.019,.011),at(heel-.014,.005),
      at(heel-.011,.005),at(heel-.007,.008),at(heel-.003,.002),
      at(heel,0),at(returnTop,0),at(returnTop+.003,.003),
      at(returnTop+.006,.008),at(rib-r,.008+r*.73),at(rib,.008),
      at(rib+r,.007),at(h-.018,.007),at(h-.013,.004),
      at(h-.009,0),at(h+.009,0),at(h+.013,.004),at(h+.017,.008),
      at(crest-.013,.009),at(crest-.009,.005),at(crest-.005,.005),
      at(crest,.012),at(crest+.006,.016),foot(crest+.018),
    ]
  })
  const lay=(coat:Coating,a:V[][],lo:number,hi:number)=>press(b,coat,a,-q,lo,hi)
  const at=(x:number)=>stations.findIndex(v=>v[0]===x)
  const tip=at(.833),active=at(.333),indicator=at(.637)
  const walk=(coat:Coating,left:number,right:number,j:number)=>{
    if(right>left)lay(coat,rows.slice(left,right+1),j,j+1)
  }
  const light=(start:number,end:number,lo:number,turn=false)=>{
    for(let i=start;i<end;i++){
      if(stations[i][0]===.617){walk(seal,i,i+1,lo);continue}
      const a=rows[i],c=rows[i+1],v=sub(c[lo],a[lo])
      b.rig.skin(turn?0xffb647:0xff341e,[a[lo],c[lo],c[lo+1],a[lo+1]],
        [q*v[2],0,-q*v[0]],turn?9:brake)
    }
  }
  // Both reflectors have proper seats. No luminous square is placed
  // on top of an unbroken cover, including on the cheaper street mesh.
  const end=rows.length-1
  light(active,end-1,18)
  light(active,indicator,9)
  light(indicator,tip,9,true)
  walk(black,0,active,18);walk(wine,end-1,end,18)
  walk(black,0,active,9);walk(black,tip,end,9)
  if(!mid){
    const narrow=rows.map(r=>[r[0],r[3],r[9],r[10],r[18],r[19],r[24],r[27]])
    lay(b.ink,narrow,0,1);lay(black,narrow,1,2)
    lay(obsidian,narrow,3,4);lay(black,narrow,5,6)
    lay(b.ink,narrow,6,7)
    return
  }
  lay(b.ink,rows,0,3)
  lay(seal,rows,3,5)
  lay(pewter,rows,5,6)
  lay(black,rows,6,8)
  lay(wine,rows,8,9);lay(glass,rows,10,12)
  lay(obsidian,rows,12,14)
  lay(wine,rows,14,15)
  if(fine){
    // The sealed reversing prism lives behind the inboard lens.
    // Its turned reflector and return taper down before the hinge.
    // The outside cell has a separate bank of dark ruby ribs.
    const split=at(.617)
    walk(black,0,active,15)
    const prism=rows.slice(active,split+1).map((r,i)=>{
      const k=i===0||i===split-active?.13:i===1?.62:.89
      const face=(t:number,d:number)=>{
        const a=mix(r[15],r[16],.41+t*k)
        a[2]+=d*k
        return a
      }
      return [r[15],face(-.33,.004),face(-.24,.001),
        face(-.073,-.0013),face(.02,-.0015),face(.284,.0017),face(.381,.003),r[16]]
    })
    lay(black,prism,0,1);lay(glass,prism,1,3)
    lay(pewter,prism,3,4);lay(iron,prism,4,5);lay(glass,prism,5,7)
    walk(black,split,indicator,15)
    for(let i=indicator;i<tip+1;i++){
      const a=rows[i],c=rows[i+1]
      const v=sub(c[15],a[15]),length=Math.hypot(v[0],v[2])
      const at=(k:number,d:number)=>{
        const f:V=[q*v[2]/length*d,0,-q*v[0]/length*d]
        const u=mix(a[15],c[15],k-.11*k*(1-k))
        const lip=mix(a[16],c[16],k+.31*k*(1-k))
        return [u,add(mix(u,lip,.09),f),add(mix(u,lip,.89),f),lip]
      }
      const louvre=[at(0,0),at(.29,0),at(.4,.0034),at(.48,.0034),at(.58,0),at(1,0)]
      for(const [j,m] of [black,wine,red,wine,glass].entries())lay(m,louvre.slice(j,j+2),0,3)
    }
    walk(black,tip+1,end,15)
  }else lay(black,rows,15,16)
  lay(red,rows,16,18);lay(wine,rows,19,21)
  lay(black,rows,21,23);lay(pewter,rows,23,24)
  lay(seal,rows,24,25);lay(b.ink,rows,25,27)
}

function headUnit(b:Car,q:number){
  const {mid,fine,nose,t}=b
  headMask(b,q)
  const p=(x:number,y:number,d:number):V=>[x*q,y,nose-d]
  const out:V=[0,0,1]
  // Keep all primary circuits on the surveyed spill plane. The guide
  // itself is only a few mm proud of the optical backing plate.
  const ribbon=(x:number,y:number,u:number,v:number,h:number,turn=false)=>{
    const at=(d:number)=>[p(x,y,d),p(u,v,d),p(u,v+h,d),p(x,y+h,d)]
    const a=at(.005),c=at(.064)
    b.rig.skin(turn?0xffae31:0xf5faff,a,out,turn?9:diode)
    for(const [i,n] of ([[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]] as V[]).entries()){
      const k=(i+1)%4
      sheet(b,i===2?foil:i===0?iron:seal,c[i],a[i],a[k],c[k],n)
    }
  }
  {
    // Four square-cut, independent reflector cavities below a tapered
    // running light. The outermost yellow guide repeats round the wing.
    ribbon(.28,.668,.769,.701,.018)
    ribbon(.759,.643,.803,.641,.026,true)
    ribbon(.759,.59,.803,.593,.028,true)
    const count=mid?4:2
    for(let i=0;i<count;i++){
      const x=.398+.332*(i+.5)/count,y=.578+.055*(x-.398)
      const w=mid?.029:.066
      ribbon(x-w,y,x+w,y+.002,.016)
      if(!mid)continue
      const well=(m:Coating,a:number,d:number,h:number,r:number,widen:number)=>{
        t.box(m,p(x,y+.008,(a+d)/2),[w*2+widen,h,d-a],r)
      }
      well(black,.011,.043,.072,.005,.017)
      well(fine?foil:pewter,.009,.02,.052,.003,.006)
      if(fine){
        t.box(lens,p(x,y+.008,.01),[.056,.037,.006],.002)
        t.beam(steel,p(x-.014,y+.019,.009),p(x+.016,y+.021,.009),.003,.006)
      }
    }
    if(fine)for(let j=0;j<3;j++){
      const x=.298+j*.032
      t.beam(pewter,p(x,.574,.028),p(x+.019,.632,.025),.027,.008)
    }
  }
  if(!mid)return
  t.beam(seal,p(.942,.663,.225),p(.934,.663,.298),.043,.024,.004)
  t.beam(orange,p(.949,.663,.229),p(.946,.663,.291),.027,.024,.005)
  if(!fine)return
  for(const x of [.258,.827]){
    const d=x<.3?.024:.02,h=.624
    t.pipe(iron,p(x,h,d+.039),p(x,h,d-.003),.011,10)
    t.pipe(steel,p(x,h,d-.002),p(x,h,d-.006),.006,8)
  }
}

// Tailgate hinge enclosure with a real high stop light. The channel
// follows the curved edge of the rear screen instead of riding on it.
function upright(b:Car,q:number){
  const station=[
    [.82,.887,-2.304,.061,.033],[.83,.958,-2.216,.064,.057],
    [.822,1.023,-2.151,.058,.064],[.789,1.156,-2.069,.051,.069],
    [.739,1.364,-1.927,.047,.079],[.694,1.471,-1.836,.052,.066],
    [.674,1.522,-1.754,.042,.038],
  ]
  const loc=([x,y,z]:number[],u:number,d:number):V=>[q*(x+u),y,z+d]
  // Sweep the foot under the quarter belt rather than ending the
  // post as a raw overhang above the lens on the low detail body.
  const root=[[.812,.829,-2.269,.071,.024],[.817,.864,-2.295,.07,.032]]
  const frame=[...root,...station].map((a,i)=>{
    const w=a[3],d=a[4]
    const throat=i===0?.19:i===1?.21:i===2?.26:i===3?.404:.54
    const swell=i<2?.018:i===2?.013:i===3?.002:0
    return [loc(a,-w,.129),loc(a,-w,-d*.69),loc(a,-w*throat,-d),
      loc(a,w*throat,-d),loc(a,w,-d*.76),loc(a,w+swell,-d*.27),
      loc(a,w*.842,.036),loc(a,w*.328,.117)]
  })
  // Along the pillar is up and forward. Crosswise is increasing
  // half-width. Their cross product looks aft on the positive side.
  press(b,b.ink,frame,q,0,2)
  press(b,b.ink,frame.slice(0,3),q,2,3)
  press(b,black,frame.slice(2),q,2,3)
  press(b,b.ink,frame,q,3,7)
  for(let j=2;j<=4;j++){
    const row=(i:number)=>{
      const a=station[i],k=.013
      return [loc(a,-k,-a[4]-.004),loc(a,k,-a[4]-.004)]
    }
    const [a,c]=row(j),[d,e]=row(j+1)
    b.rig.skin(0xf8441e,[a,c,e,d],[0,.4,-1],brake)
    for(const [p,r] of [[a,d],[c,e]]){
      const hint=mul(sub(c,a),p===a?-1:1)
      sheet(b,wine,p,r,add(r,[0,0,.009]),add(p,[0,0,.009]),hint)
    }
  }
}

export function ordoLights(b:Car,s:number){
  for(const q of sides){
    if(s>0)headUnit(b,q)
    else{stopMask(b,q);upright(b,q)}
  }
}
