import { type Car, seal, sides, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { end, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { cast, fog, orbit } from './marqueShell'
import { coal } from './shop'
import { ease } from './gtPlan'

const hard=metal.satin(0x354044),nickel=metal.turned(0x899493)
const burnish=metal.satin(0x796e5d),rim=metal.satin(0x555f62)
const skid=metal.turned(0x4c453a),flint=metal.satin(0x444b4c)
const graphite=metal.carbon(0x101619),fibre=metal.carbon(0x0b1012)
const oxide=metal.satin(0x272c2e),leaf=metal.satin(0x444642),brass=metal.turned(0x7c6c51)
const zinc=metal.satin(0xadb4ac),plate=metal.enamel(0x999e9c)

// A continuous die across the two inverter exits. The lower lip and
// fold under the plate are both straight. Behind them two deep drawn
// channels stiffen the panel and leave room for the diffuser vanes.
function floor(b:Car,q:number){
  const {mid,fine,t}=b
  const sections=[
    [0,2.195,0,0,0],[.132,2.195,0,0,0],[.179,2.195,0,0,0],
    [.235,2.195,0,.021,0],[.255,2.195,0,.225,0],
    [.271,2.195,0,.874,0],[.293,2.195,0,1,0],
    [.556,2.195,0,1,0],[.581,2.195,0,.883,0],[.605,2.195,0,.19,0],
    [.632,2.195,0,0,0],[.694,2.195,0,0,0],
  ]
  // The tail presses almost square around the beam. A circular sweep
  // cuts across the body twice and leaves the nickel lip as a sliver
  // sticking out of the paint. Carry the heel round a shallower ellipse,
  // then run parallel to the quarter before turning the end into the tub.
  const end=sections.length-1
  const arc=fine?10:mid?6:4
  for(let j=1;j<=arc;j++){
    const a=j/arc*Math.PI*.5,u=Math.sin(a)
    sections.push([.694+.204*u,2.061+.134*Math.cos(a),a,0,.008*u*u])
  }
  const tangent=Math.PI*.5
  if(mid)sections.push([.899,2.002,tangent,0,.009])
  if(fine)sections.push([.898,1.984,tangent,0,.01])
  sections.push([.895,1.973,tangent,0,.011])
  if(mid)sections.push([.891,1.968,tangent,0,.012])
  const rings=sections.filter((_,i)=>i>end||!(fine?[3]:mid?[1,3,6,8]:[1,2,3,4,6,8,10]).includes(i))
  const rows=rings.map(([x,d,a,r,dh])=>{
    // Keep the exposed radii of both beads. Shallow the pressure channel
    // on the side so its back clears the shell at the crest of the bend.
    // Only the broad hidden flanges sink past the body of the car.
    const sn=Math.sin(a),cs=Math.cos(a)
    // Outboard of the return fence the sill kicks upward and inward,
    // shedding the tyre wake. Roll the pocket into the side pressing
    // before the end of the tool so the hem dies under the quarter.
    const heel=ease((x-.632)/.243)
    // Carry the floor back to the lower tray at the turn. A raised
    // skirt all the way to the side would leave the wheel tub visible
    // below the dark lip when sighting the outlet from behind.
    const lift=heel*(1-.61*ease((sn-.22)/.78))
    // Only the end cheek picks up the deeper return on the quarter
    // panel. The paint stays thin across the transverse crash beam.
    const sideWall=heel*ease((sn-.53)/.392)
    const tuck=heel*(.028+.012*ease((2.022-d)/.057))
    const p=(h:number,s:number):V=>{
      const side=Math.min(1,sn*1.29)
      const recess=s-side*(.64*Math.max(0,s-.012)-.331*Math.max(0,s-.052))
      // A swaged cheek pulls the wear rail into the side skirt. Keep
      // the top corner seated on the quarter, and turn the lower edge
      // back first, so it cannot read as a separate bumper extension.
      const land=heel*(1-ease((h-.178)/.095))
      // Carry the rear toe into the quarter. The folded wall in the
      // last 90 mm of the side return spans the two hems and closes
      // the outward notch. The transverse throat stays full depth.
      const turn=sideWall*ease((h-.142)/.054)*(1-ease((h-.218)/.048))
      const sill=heel*(1-ease((h-.168)/.055))
      const rise=turn*.74*Math.max(0,recess-.009)
      return [q*(x-(recess-rise+tuck+.011*sill)*sn),h+dh,(recess+.043*heel+.015*land)*cs-d]
    }
    // The central casting has a real pocket for the recovery shoe,
    // while the outboard channels climb under each inverter exit.
    const tray=mid&&x<.18?Math.min(1,(.18-x)/.048):0
    // A stepped bumper land carries the body colour across the deck.
    // Its lower edge folds under the metal toe, exposing the shadow
    // groove before the channel widens into the dark diffuser.
    return [p(.146+.014*lift,.159),p(.138+.017*lift-dh,.094),p(.14+.017*lift-dh,.062),
      p(.149-.006*r+.021*lift-.78*dh,.027+.003*r),p(.159-.011*r+.026*lift-.65*dh,.008+.002*r),
      p(.167-.013*r+.034*lift-.47*dh,.002),p(.174-.013*r+.033*lift-.44*dh,.004),
      p(.181-.014*r+.03*lift-.36*dh,.024),p(.192-.016*r-.009*tray+.024*lift,.045+.014*r+.016*tray),
      p(.248+.02*r+.012*tray-.008*heel-.011*sideWall,.051+.021*r+.012*tray),
      p(.282+.009*r-.02*heel-.019*sideWall,.036+.011*r+.003*tray-.007*heel),
      p(.293-.022*heel-.019*sideWall,.011),p(.3-.012*heel-.025*sideWall,.005),
      p(.32-.004*heel,.001),p(.327+.004*heel,.017),p(.355,.135)]
  })
  if(mid){
    press(b,black,rows,-q,0,4)
    press(b,skid,rows,-q,4,6)
    press(b,coal,rows,-q,6,8)
    press(b,fibre,rows,-q,8,9)
    press(b,graphite,rows,-q,9,10)
    press(b,hard,rows,-q,10,11)
    press(b,flint,rows,-q,11,12)
    press(b,b.ink,rows,-q,12,14)
    press(b,b.ink,rows,-q,14,15)
  }else{
    // Keep the wear bead between the underside and pressure face.
    // Bridging straight from the undertray would expose its backing.
    const shape=rows.map(v=>[v[0],v[2],v[5],v[9],v[10],v[13],v[15]])
    press(b,black,shape,-q,0,2)
    press(b,graphite,shape,-q,2,4)
    press(b,b.ink,shape,-q,4,6)
  }
  // Close on the end of the actual cross-section, including the two
  // undercuts. No cap runs below the splitter or across a bright edge.
  const p=rows.at(-1)!
  // The flatter side wall is re-entrant at the upper wrist. Join
  // every top cell to the inboard flange (15), never diagonally to
  // the much shorter rim at 14, which would cut across that wrist.
  const pairs=mid?[[0,1,8],[0,8,15],[1,2,8],[2,3,8],[3,7,8],[3,4,7],[4,5,6],
    [4,6,7],[8,9,15],[9,10,15],[10,11,15],[11,12,15],[12,13,15],[13,14,15]]:
    [[0,2,9],[2,5,9],[0,9,15],[9,10,15],[10,13,15]]
  for(const [i,j,k] of pairs)t.face([p[i],p[j],p[k]],coal,[0,0,1])
  // High outer fences seal the return beside the rear tyres. The
  // shorter, thinner staggered strake separates each channel into
  // two streams and runs out below the upper cooling register.
  for(const rail of mid?[.224,.413,.623]:[.224,.623]){
    const outer=rail>.5,split=rail===.413
    const flare=outer?.269:split?.131:-.058
    const web=split?.0042:outer?.0096:mid?.007:.005
    const points=[
      [.144,2.04],[.135,2.085],[.136,2.144],[.144,2.177],[.151,2.196],
      [.16,2.2],[.19,2.196],[.248,2.181],[.304,2.151],[.293,2.069],
    ]
    const ends=points.filter((_,i)=>mid?i!==1:![1,3,6,9].includes(i))
    const side=(r:number,inset:number)=>{
      const path=ends.map(([h,z]):V=>{
        const d=2.124+(z-2.124)*inset-(split?.006:0)
        const x=rail+(d-2.161)*flare+r
        const y=.217+(h-.217)*inset
        return [q*x,split?y-.423*Math.max(0,y-.176):y,-d]
      })
      path.push(path[0])
      return path
    }
    const v=mid?[side(-web,.958),side(-web*.61,1),side(web*.61,1),side(web,.958)]:
      [side(-web,1),side(web,1)]
    if(mid){
      press(b,hard,v,-q,0,3)
      press(b,split?hard:skid,v,-q,3,6)
      press(b,hard,v,-q,6,ends.length)
    }else press(b,hard,v,-q)
    for(const i of [0,v.length-1]){
      const edge=v[i],norm:V=[i?q:-q,0,0]
      const d=split?2.118:2.124
      const center:V=[q*(rail+(d-2.161)*flare+(i?web:-web)),split?.198:.217,-d]
      for(let j=1;j<edge.length;j++)t.face([center,edge[j-1],edge[j]],graphite,norm)
    }
  }
  if(mid&&q>0)recovery(b)
}

// Bottom access door over the recovery socket. The finger lift
// folds into the drawer. Two bronze keys keep the shoe captive.
function recovery(b:Car){
  const {t,fine}=b,axis=end(-1)
  const at=(x:number,h:number,d:number):V=>[x,h,-d]
  insert(b,oxide,at(0,.226,2.152),axis,.314,.076,.011,.031)
  if(!fine)return
  insert(b,seal,at(0,.226,2.154),axis,.184,.053,.009,.02)
  // Rolled grip. Only the leading seam is bare, and both roots
  // turn into the shoe behind the seal.
  const sideset=[
    [-.072,2.138],[-.065,2.167],[-.06,2.171],[-.052,2.172],
    [.052,2.172],[.06,2.171],[.065,2.167],[.072,2.138],
  ]
  const rows=sideset.map(([x,z])=>{
    const step=Math.max(0,(Math.abs(x)-.052)*.26)
    return [at(x,.215-step,z-.009),at(x,.214-step,z-.003),
      at(x,.217-step,z),at(x,.227-step,z),at(x,.23-step,z-.004),
      at(x,.229-step,z-.01)]
  })
  press(b,graphite,rows,-1,0,2)
  press(b,leaf,rows,-1,2,3)
  press(b,burnish,rows,-1,3,4)
  press(b,iron,rows,-1,4,5)
  press(b,graphite,rows.map(r=>[r[5],r[0]]),-1)
  for(const q of sides){
    const p=(d:number):V=>at(q*.111,.227,d)
    t.pipe(brass,p(2.146),p(2.1572),.015,10)
    t.pipe(iron,p(2.156),p(2.159),.0082,6)
  }
}

// Two negative-pressure extractors behind the bumper. A pair of long
// vanes live inside each reveal, protected from a light rear impact.
// The aperture climbs only on the shoulder. Its upper arris remains
// continuous with the land below the rear lamps.
function outlet(b:Car,q:number){
  const {mid,fine,t}=b
  const span=fine?[0,.067,.141,.41,.679,.852,.937,1]:
    mid?[0,.133,.485,.781,.925,1]:[0,.49,.843,1]
  const bed=(u:number)=>mid?.060-.017*u*u:.048-.012*u*u
  const at=(u:number,v:number,k:number):V=>{
    const s=u*u,r=s*s
    const x=.225+.555*u+(.041-.034*u)*v+.049*(v-.42)*r
    const y=.316+.022*s+(.215-.019*s)*v
    const depth=2.182-.015*s-.013*r*r+k
    return [q*x,y,-depth]
  }
  const slots=span.map(u=>[
    at(u,-.134,-.103),at(u,-.04,.001),at(u,0,.009),
    at(u,.057,.007),at(u,.139,-.014),at(u,.218,-bed(u)),
    at(u,.77,-bed(u)),at(u,.901,-.013),at(u,.935,.008),
    at(u,.978,.014),at(u,1.002,.013),at(u,1.065,.002),at(u,1.18,-.096),
  ])
  if(mid){
    press(b,hard,slots,-q,0,3)
    press(b,seal,slots,-q,3,4)
    press(b,cast,slots,-q,4,5)
    press(b,graphite,slots,-q,5,6)
    press(b,seal,slots,-q,6,8)
    press(b,rim,slots,-q,8,9)
    press(b,b.ink,slots,-q,9,12)
  }else{
    const low=slots.map(v=>[v[0],v[2],v[5],v[6],v[9],v[12]])
    press(b,hard,low,-q,0,1)
    press(b,coal,low,-q,1,4)
    press(b,b.ink,low,-q,4,5)
  }
  for(const i of [0,span.length-1]){
    const p=slots[i],side:V=[i?q:-q,0,0]
    const cap=mid?[[0,1,5],[1,2,4],[1,4,5],[2,3,4],[0,5,12],[5,6,12],
      [6,7,12],[7,8,11],[7,11,12],[8,9,11],[9,10,11]]:
      [[0,2,5],[0,5,12],[5,6,12],[6,9,12]]
    for(const [a,c,d] of cap)t.face([p[a],p[c],p[d]],iron,side)
  }
  if(!mid)return
  // The matte return shadows the core. Only the hem has a narrow
  // highlight. Keep both root faces inside the backing, and the lip
  // below the painted cross beam, including at the quarter turn.
  for(const v of [.316,.661]){
    const rows=span.map(f=>{
      // The inboard toe finishes under the number pocket. The
      // outboard toe keys into the formed jamb, not a square-ended
      // shelf sitting in front of a blank plate.
      const u=.009+.97*f,h=v-(v>.5?.037:-.04)*u*u
      const low=-bed(u)-.009
      const roll=ease((u-.79)/.19)
      const nose=-.005-.006*u*u-.009*roll
      return [at(u,h-.097,low),at(u,h-.032,nose-.005),
        at(u,h+.014,nose),at(u,h+.032,nose-.002),at(u,h+.084,low)]
    })
    press(b,graphite,rows,-q,0,1)
    press(b,v>.5?hard:cast,rows,-q,1,2)
    press(b,v>.5?rim:burnish,rows,-q,2,3)
    press(b,iron,rows,-q,3,4)
    for(const i of [0,rows.length-1])t.face(rows[i],iron,[i?q:-q,0,0])
  }
  // A rolled return wraps both ends of the core. Fit the outer
  // upright over the vane ends and cast a shadow on the inner cheek.
  for(const u of [.027,.97]){
    const cap=(v:number)=>{
      const shift=(u>.5?.002:-.012)*v
      const x=u+shift,drop=u>.5?-.016:-.009
      return [at(x-.044,v,-bed(x)-.005),at(x-.014,v,drop-.005),
        at(x+.007,v,drop),at(x+.022,v,-bed(x)-.01)]
    }
    const rows=[cap(.121),cap(.873)]
    press(b,graphite,rows,q,0,1)
    press(b,oxide,rows,q,1,2)
    press(b,seal,rows,q,2,3)
  }
  if(!fine)return
  // Folded condenser stock. Each blade bends along the airflow,
  // leaving a narrow working edge in the deep, unpainted throat.
  // The two broad keyways pick up the outboard and inboard mounts.
  for(let i=0;i<20;i++){
    const u=.063+.045*i
    const wide=i===4||i===15
    const rib=(v:number)=>{
      const t=u+.046*(v-.5)
      const h=-bed(t),depth=wide?.017:.009
      return [at(t-.013,v,h-.005),at(t-.005,v,h+depth),
        at(t+(wide?.014:.001),v,h+depth+.0005),at(t+.019,v,h-.005)]
    }
    const rows=[rib(.166),rib(.845)]
    press(b,fibre,rows,q,0,1)
    press(b,wide?hard:oxide,rows,q,1,2)
    press(b,graphite,rows,q,2,3)
  }
}

// This fold carries the registration card below the rear camera. Its
// envelope tapers into the vent heels. The shadowed floor of the recess
// leaves the die line at z=-2.176 m clear for the two live fleet digits.
function recess(b:Car,q:number){
  const {t,mid}=b
  const corners=[
    [0,.351,.553,2.188],[.203,.352,.554,2.188],
    [.221,.357,.551,2.186],[.236,.367,.541,2.183],
    [.246,.385,.526,2.174],[.256,.394,.516,2.104],
  ]
  const form=corners.filter((_,i)=>mid||i!==2).map(([x,lo,hi,d])=>{
    const p=(y:number,k:number):V=>[q*x,y,k-d]
    return [p(lo-.036,.097),p(lo-.009,.007),p(lo,.001),
      p(lo+.007,.004),p(lo+.017,.021),p(hi-.017,.021),
      p(hi-.008,.007),p(hi,0),p(hi+.012,.009),p(hi+.042,.122)]
  })
  if(mid){
    press(b,b.ink,form,-q,0,2)
    press(b,hard,form,-q,2,4)
    press(b,seal,form,-q,4,5)
    press(b,iron,form,-q,5,7)
    press(b,b.ink,form,-q,7,9)
  }else{
    const die=form.map(p=>[p[0],p[2],p[4],p[5],p[7],p[9]])
    press(b,b.ink,die,-q,0,1)
    press(b,iron,die,-q,1,4)
    press(b,b.ink,die,-q,4,5)
  }
  const p=form.at(-1)!
  const cap=mid?[[0,1,4],[1,2,3],[1,3,4],[0,4,9],[4,5,9],[5,6,9],[6,8,9],[6,7,8]]:
    [[0,2,4],[0,4,9],[4,5,9],[5,7,9]]
  for(const [i,j,k] of cap)t.face([p[i],p[j],p[k]],iron,[q,0,0])
}

function register(b:Car){
  const {theme,mid,fine,t}=b
  const axis=end(-1)
  const at=(x:number,y:number,z:number):V=>[x,y,-z]
  // The dark bracket carries one retroreflective die coupon, not a
  // white surround around either cast tab. Preserve the live mask.
  insert(b,plate,at(0,.452,2.176),axis,.142,.111,.006,.027,mid?.002:0)
  if(!mid)return
  const range=theme==='alpine',frost=theme==='ice'
  const metalInk=metal.satin(range?0x1b322f:frost?0x1c2934:0x392420)
  for(const q of sides){
    // A separate jurisdiction stamp and use-class tab, with no ink
    // across the fleet counter. Both tabs use the local civic punches.
    const x=q*.133
    const field=q>0?metalInk:coal
    insert(b,field,at(x,.452,2.1794),axis,.119,.109,.003,.022)
    castText(t,theme,q>0?range?'RNG':frost?'FST':'COP':'GT',.106,.06,
      zinc,[0,0,-1],(u,v,h)=>[x-u,.452+v,-2.1819-h],.0033,hard,true)
    // The lamps are recessed into the underside of the equipment rail,
    // with a separate downward-facing optic and a concealed cable exit.
    insert(b,iron,at(q*.125,.541,2.191),axis,.073,.018,.004,.038)
    insert(b,fog,at(q*.125,.537,2.193),axis,.056,.007,.002,.011)
    if(fine)pin(b,at(q*.214,.452,2.167),axis,.0056,nickel)
  }
  insert(b,cast,at(0,.557,2.194),axis,.064,.031,.008,.067,fine?.003:0)
  t.pipe(orbit,at(0,.557,2.19),at(0,.557,2.2),.0103,fine?14:8,.008)
}

export function valance(b:Car,q:number){
  floor(b,q)
  outlet(b,q)
  recess(b,q)
  if(q>0)register(b)
}
