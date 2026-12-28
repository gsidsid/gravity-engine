import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { black, cool, edge, lens, obsidian, orange, panel, rubber } from './die'

// The hire light is the centre of a removable low-profile mounting
// saddle. Fare radio and traffic optics sit behind independent covers.
// Keep the centre of the roof clear ahead of the antenna ground plane.
export function hireRoof(b:Car) {
  if(!b.mid)return
  const {t,fine}=b
  for(const s of sides){
    const x=s*.367
    t.loft(black,[
      [-.677,.041,.017,.009,x,1.406],[-.543,.158,.037,.017,x,1.416],
      [-.284,.141,.042,.019,x,1.422],[-.174,.071,.019,.011,x,1.421],
    ],[0,0,0],[Z,X,Y])
    t.loft(b.accent,[
      [-.582,.082,.016,.01,x,1.433],[-.502,.124,.032,.016,x,1.441],
      [-.332,.119,.031,.017,x,1.447],[-.236,.077,.016,.009,x,1.443],
    ],[0,0,0],[Z,X,Y])
    t.box(iron,[x,1.456,-.421],[.158,.054,.114],.014)
    t.box(obsidian,[x,1.463,-.359],[.124,.028,.021],.006)
    t.box(cool,[x,1.464,-.347],[.087,.011,.007])
    t.box(orange,[x,1.439,-.559],[.095,.021,.048],.005)
    // Recessed service gutters terminate at the front door seals.
    const a:V=[s*.505,1.381,-.876],c:V=[s*.543,1.417,-.186],d:V=[s*.511,1.37,.376]
    t.beam(rubber,a,c,.021,.016,.004)
    t.beam(rubber,c,d,.019,.017,.004)
    if(!fine)continue
    for(let i=0;i<3;i++)
      t.box(steel,[x-.049+.049*i,1.483,-.422],[.017,.008,.068])
    t.pipe(steel,[x,1.473,-.518],[x,1.441,-.518],.015,6)
    t.pipe(black,[x+s*.087,1.442,-.51],[x+s*.087,1.474,-.51],.011,8)
    t.pipe(lens,[x+s*.087,1.47,-.51],[x+s*.087,1.478,-.51],.007,8)
  }
}

// The survey estate carries a telescopic sampling pole on the driver's
// side and a weatherproof recovery quiver opposite. These are strapped
// to the rack at its existing crossbar datums, clear of the hatch.
export function expedition(b:Car) {
  const {t,fine,mid}=b
  if(!mid)return
  const x=-.687
  for(const z of [-1.278,.222]){
    for(const s of sides){
      t.box(seal,[s*.669,1.762,z],[.227,.061,.113],.012)
      t.box(edge,[s*.666,1.762,z+.007],[.069,.014,.137])
    }
    t.pipe(iron,[x,1.808,z-.048],[x,1.808,z+.048],.076,fine?14:9)
  }
  t.pipe(steel,[x,1.808,-1.588],[x,1.808,.445],.051,fine?16:10)
  t.pipe(panel,[x,1.808,-1.641],[x,1.808,-1.167],.063,fine?16:10)
  t.pipe(black,[x,1.808,.329],[x,1.808,.517],.056,fine?16:10,.036)
  t.pipe(orange,[x,1.808,.483],[x,1.808,.546],.042,fine?14:9)
  const centre=.694
  t.loft(b.accent,[
    [-1.492,.061,.041,.021,centre,1.803],[-1.373,.109,.072,.037,centre,1.804],
    [.247,.109,.072,.037,centre,1.804],[.416,.067,.037,.021,centre,1.799],
  ],[0,0,0],[Z,X,Y])
  t.box(iron,[.801,1.804,-.586],[.023,.046,1.484],.007)
  for(const z of [-1.199,.096]){
    t.box(black,[centre,1.807,z],[.243,.156,.072],.017)
    t.box(steel,[.815,1.799,z],[.022,.061,.047],.006)
    if(fine)t.pipe(iron,[.82,1.801,z],[.834,1.801,z],.015,6)
  }
  if(!fine)return
  for(const z of [-1.524,-1.411,.102])
    t.pipe(edge,[x,1.808,z-.013],[x,1.808,z+.013],.068,14)
  for(let j=0;j<4;j++)
    t.box(panel,[centre,1.876,-.926+j*.213],[.098,.014,.074],.004)
  // Two unpainted rolls on the protective pack, between the crossbars.
  for(const s of sides)
    t.beam(steel,[s*.344,1.878,-1.043],[s*.344,1.878,-.017],.016,.021,.003)
}

// One serviceable roof fan, an opposed compressor tray and two covered
// isolators. The upper rim of the exchanger is the 2.6 m height datum.
export function heatPump(b:Car,z:number) {
  const {t,fine,mid}=b
  t.box(black,[0,2.538,z],[1.186,.067,.914],.026)
  if(z>0){
    for(const q of sides) {
      const u=q*.343
      t.box(panel,[u,2.568,z],[.422,.054,.721],.019)
      if(mid)for(let j=0;j<5;j++)
        t.box(iron,[u,2.591,z-.254+j*.123],[.335,.018,.048])
    }
    if(mid){
      t.box(steel,[0,2.576,z],[.137,.039,.809],.011)
      for(const q of sides)t.box(seal,[0,2.594,z+q*.266],[.096,.012,.086])
    }
    return
  }
  const x=-.142
  const f:V=[x,0,z]
  t.turn(panel,f,[[2.547,.384],[2.582,.389],[2.598,.372],[2.598,.327],[2.587,.315],[2.556,.315]],
    fine?36:mid?24:12,[Y,Z,X])
  t.pipe(steel,[x,2.541,z],[x,2.597,z],.082,fine?18:9)
  t.box(b.accent,[.408,2.567,z],[.261,.053,.737],.016)
  if(!mid)return
  const blades=fine?9:7
  for(let i=0;i<blades;i++){
    const angle=2*Math.PI*i/blades
    const at=(r:number,a:number,h:number):V=>[x+r*Math.sin(angle+a),h,z+r*Math.cos(angle+a)]
    t.beam(b.theme==='ice'?edge:iron,at(.061,-.19,2.571),at(.304,.161,2.577),.025,.064,.004)
  }
  for(const s of sides) {
    t.beam(edge,[x+s*.248,2.592+s*.001,z-.251],[x-s*.248,2.592+s*.001,z+.251],.011,.022)
    t.box(iron,[.402,2.591,z+s*.202],[.187,.015,.231])
    if(fine)for(let j=-1;j<=1;j++)
      t.box(steel,[.402,2.598,z+s*.202+j*.057],[.151,.004,.017])
  }
}


export function conduit(b:Car) {
  if(!b.mid)return
  const {t,fine}=b
  const x=b.theme==='ice'?.364:-.364
  t.box(black,[x,2.409,0],[.496,.071,1.034],.021)
  for(const s of sides){
    const u=x+s*.103
    t.pipe(panel,[u,2.449,-.59],[u,2.449,.581],.063,fine?12:8)
    t.pipe(steel,[u,2.449,-.273],[u,2.449,-.164],.074,fine?14:9)
    if(fine)t.pipe(iron,[u,2.449,.158],[u,2.449,.212],.073,14)
  }
  t.box(iron,[x,2.447,.046],[.428,.146,.084],.013)
  const z=.035
  t.box(black,[-x,2.433,z],[.518,.099,.583],.023)
  t.box(b.ink,[-x,2.478,z],[.447,.052,.509],.014)
  t.box(orange,[-x,2.507,z],[.213,.011,.063])
  if(fine)for(const q of sides)
    t.box(steel,[-x+q*.153,2.502,z-.057],[.036,.038,.293],.008)
}
