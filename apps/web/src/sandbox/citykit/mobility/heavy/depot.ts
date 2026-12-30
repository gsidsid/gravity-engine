import { type V, Y, X, Z } from '../../../vessel/geometry'
import { type Car, iron, steel, seal, sides } from '../../../urban/fleet/schedule'
import { formedTube } from '../../../port/metalwork'
import { amber, copper, flank, front, grit, hydraulic, insert, oil, pin, shell, top, vent } from './form'

// Detachable spray cassette under the sweeper doors, above the moving
// brush arm and behind the leading tyre's entire steering envelope.
// The hydraulic isolators are accessible from beside the cab.
export function sprayPack(b:Car) {
  if(!b.mid)return
  const {t,fine}=b
  for(const s of sides){
    const x=s*.787
    shell(b,b.accent,[
      [.238,.106,.651,.977,.042,.023,x],
      [.317,.161,.595,.993,.054,.031,x],
      [.523,.161,.598,.989,.057,.034,x],
      [.629,.097,.694,.964,.049,.019,x],
    ])
    t.box(iron,[s*.577,.859,.436],[.314,.173,.175],.014)
    const f=flank(s)
    insert(b,grit,[s*.97,.788,.416],f,.242,.282,.031,.042,.009)
    insert(b,steel,[s*.984,.864,.416],f,.192,.084,.021,.036,.005)
    for(const v of sides){
      const z=.413+.053*v
      t.pipe(iron,[s*.957,.731,z],[s*.997,.731,z],.043,10)
      t.pipe(v<0?amber:hydraulic,[s*.988,.731,z],[s*1.021,.731,z],.029,10)
      if(fine)pin(b,[s*1.021,.731,z],f,.01,oil)
    }
    const tube:V[]=[[s*.798,.632,.387],[s*.798,.504,.387],
      [s*.932,.37,.241],[s*.932,.313,.137],[s*.865,.278,.082]]
    formedTube(t,oil,tube,.021,.043,fine?10:7)
    t.pipe(copper,[s*.932,.33,.16],[s*.932,.261,.118],.035,9,.02)
    t.pipe(oil,[s*.932,.279,.131],[s*.932,.249,.109],.021,8)
    t.beam(steel,[s*.954,.852,.333],[s*.987,.889,.49],.017,.014)
    if(fine){
      t.box(seal,[s*.98,.862,.416],[.014,.021,.123])
      t.pipe(steel,[s*.799,.536,.387],[s*.799,.565,.387],.031,8)
    }
  }
  // A service comb can be removed independently from the cyclone.
  // Coarse and fine models agree on the position of both lift eyes.
  for(const z of [-1.529,-.568]){
    const a:V=[-.496,2.092,z],c:V=[.496,2.092,z]
    t.beam(iron,a,c,.091,.074,.012)
    for(const s of sides){
      const x=.387*s
      t.box(hydraulic,[x,2.135,z],[.153,.092,.108],.013)
      t.pipe(steel,[x,2.156,z-.066],[x,2.156,z+.066],.044,12)
      t.pipe(oil,[x,2.156,z-.078],[x,2.156,z+.078],.021,10)
    }
  }
  // Flashing service bar stays on its original scan circuit. The
  // radio and split aerial sit behind its rear lens.
  t.box(iron,[.023,2.156,.521],[.673,.128,.31],.027)
  t.box(b.ink,[.023,2.214,.521],[.553,.064,.221],.022)
  for(const s of sides){
    t.pipe(hydraulic,[.023+s*.249,2.203,.52],[.023+s*.249,2.277,.52],.047,10)
    t.pipe(seal,[.023+s*.249,2.257,.52],[.023+s*.249,2.366,.52],.017,8,.01)
  }
  if(fine)for(let j=-2;j<=2;j++)t.box(steel,[.023+.081*j,2.247,.52],[.023,.009,.128])
}

// Staggered operator steps and a tool roll on the offset tractor, away
// from the fifth wheel's working zone. The pressure bottles bridge both
// chassis stringers in the space behind the service rack.
export function towKit(b:Car) {
  const {t,fine,mid}=b
  if(!mid)return
  const f=flank(-1)
  for(const z of [.789,1.172]){
    t.beam(iron,[-1.105,.333,z],[-1.105,1.087,z],.069,.078,.011)
    t.beam(hydraulic,[-1.112,1.047,z],[-.926,1.152,z],.068,.056,.011)
    if(fine)for(const y of [.469,.761])pin(b,[-1.144,y,z],f,.016)
  }
  for(let j=0;j<3;j++){
    const x=-1.102+.011*j,y=.363+j*.252
    insert(b,grit,[x,y,.983],top,.176,.491,.035,.066,.009)
    t.box(amber,[x-.081,y-.025,.983],[.015,.036,.371],.004)
    if(fine)for(let i=-2;i<=2;i++)
      t.box(steel,[x-.003,y,.983+i*.064],[.137,.009,.023])
  }
  for(const s of sides){
    const z=s*.129-.457
    t.pipe(hydraulic,[-.538,.783,z],[.538,.783,z],.114,fine?16:10)
    for(const q of sides) {
      t.pipe(iron,[q*.506,.783,z],[q*.577,.783,z],.112,fine?16:10,.073)
      t.pipe(q<0?amber:copper,[q*.562,.783,z],[q*.596,.783,z],.034,10)
      if(fine)t.pipe(steel,[q*.307,.783,z],[q*.346,.783,z],.122,12)
    }
  }
  // Locked tool chest on the right sill and a separate inspection
  // platform. A raised handhold protects the auxiliary engine intake.
  shell(b,b.ink,[
    [-.299,.138,.947,1.211,.051,.036,.809],
    [-.18,.209,.891,1.279,.056,.039,.809],
    [.399,.209,.891,1.279,.056,.039,.809],
    [.493,.156,.951,1.196,.051,.042,.809],
  ])
  insert(b,steel,[1.038,1.124,.113],flank(1),.489,.181,.026,.048,.008)
  insert(b,oil,[1.047,1.129,.113],flank(1),.366,.116,.019,.037,.009)
  insert(b,hydraulic,[1.063,1.147,.113],flank(1),.267,.048,.009,.04,.006)
  for(const z of [-.11,.311]){
    t.box(iron,[.812,1.273,z],[.391,.052,.062],.009)
    if(fine)for(const s of sides)pin(b,[.812+s*.121,1.299,z],top,.014)
  }
  formedTube(t,steel,[[.961,1.55,1.172],[.961,1.699,1.172],
    [.961,1.699,2.11],[.961,1.553,2.11]],.026,.057,9)
}

// The long refrigerant gallery and fan bridge cast a shadow on the cab.
// They are bolted to the evaporator, leaving its forward air path open.
// A lower inlet and two folded end cheeks shelter the condensate drain.
export function reeferRack(b:Car) {
  const {t,mid,fine}=b
  for(const s of sides){
    const x=s*.834
    shell(b,b.ink,[
      [1.024,.089,2.29,2.694,.038,.046,x],
      [1.227,.129,2.253,2.684,.061,.071,x],
      [1.537,.129,2.248,2.577,.068,.042,x],
      [1.728,.109,2.249,2.386,.035,.023,x],
      [2.196,.076,2.253,2.32,.018,.011,x],
    ])
    if(!mid)continue
    const f=flank(s)
    insert(b,iron,[s*.979,2.427,1.397],f,.241,.141,.029,.054,.009)
    insert(b,amber,[s*.987,2.433,1.412],f,.169,.043,.013,.027,.006)
    // Lay the lines over the cold panels, independently of the cargo
    // hatch and its temperature and custody seal on the right.
    t.pipe(steel,[s*.603,2.841,-2.799],[s*.603,2.841,.263],.036,fine?12:8)
    for(const z of [-2.654,-1.254,.098]){
      t.box(hydraulic,[s*.602,2.844,z],[.113,.082,.079],.012)
      if(fine)pin(b,[s*.602,2.884,z],top,.011)
    }
  }
  shell(b,b.accent,[
    [1.109,.648,2.248,2.403,.053,.021],
    [1.539,.664,2.262,2.386,.044,.022],
    [1.659,.558,2.283,2.363,.019,.018],
  ])
  if(!mid)return
  vent(b,[0,2.324,1.683],front,.811,.072,3,iron)
  // Split insulated service cassettes. Stiffeners all run transversely
  // so spray can drain to the external gutters at each panel edge.
  for(const z of [-2.031,-.584]){
    insert(b,iron,[0,2.847,z],top,1.03,1.318,.087,.042,.007)
    insert(b,b.livery,[0,2.859,z],top,.955,1.239,.069,.027,.009)
    const n=fine?6:4
    for(let j=0;j<n;j++) {
      const at=z+(j-(n-1)*.5)*1.048/(n-1)
      t.loft(hydraulic,[[-.431,.017,.011,.007],[-.392,.019,.024,.009],
        [.392,.019,.024,.009],[.431,.017,.011,.007]],[0,2.856,at],[X,Y,Z])
    }
    if(fine)for(const s of sides)t.box(seal,[s*.493,2.852,z],[.059,.041,.139],.009)
  }
}
