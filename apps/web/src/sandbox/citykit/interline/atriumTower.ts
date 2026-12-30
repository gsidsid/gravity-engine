import { type Yard, ink, rib, sides, zinc, up } from '../../urban/admiralty/works'
import { pad, slab, weld } from '../fabric/armour'
import { routeLegend as legend } from './portalFixtures'
import { inland } from '../harbours/reveal'
import { lineOne, arrow } from '../transfers/approachMarks'
import { frost, jade, shade } from '../transfers/finishes'
import { deice } from './landingDeck'
import { hands, steel, ochre } from './section'

const bank=-48, face=11.657
const supports=[-57.471,-38.529]

// The three cars are on a single shaft line. The doors at street level,
// their upper landing and the city transfer sign share the same centre.
function lobby(d:Yard,y:number,upper:boolean) {
  const {box,mid,fine}=d
  for (const s of hands) {
    const wall=s===1?d:inland(d,2*bank,0)
    if (!upper) {
      const [l,r]=[bank-6.485,bank+6.485]
      deice(d,()=>d.t.face([[l,y,s*face],[l,y,s*41.427],[r,y,s*41.427],[r,y,s*face]],d.alum,up))
    }
    for(const i of [-1,0,1]) {
      const a=bank+i*5.882
      // The lift fixtures are measured from their actual sill.
      slab(wall,[a,y+1.687,4.625,3.343,.272],face-.13,face+.157,shade,.074)
      landing(wall,a,y,face+.157)
    }
    // A flush header is lifted out through the top. The route badge
    // is a separate cartridge on the left, inside the steel jambs.
    wall.box(ink,bank,y+4.558,face+.1865,16.88,1.446,.411,d.ice?.089:0)
    wall.box(weld,bank-5.727,y+4.552,face+.374,.091,1.285,.116)
    if(mid)for(const q of sides)
      wall.box(steel,bank+q*8.281,y+4.551,face+.282,.174,1.352,.327)
    if(upper)lineOne(wall,bank-6.949,y+4.556,face+.392,.891,jade)
    else arrow(wall,bank-6.949,y+4.556,face+.392,.891,2,jade)
    legend(wall,upper?'EXPRESS TRANSFER':'HIGHWAY LIFTS',bank+1.254,y+4.537,face+.412,
      11.326,.892,frost)
    // The continuous route marking passes between the two pairs of
    // outer legs. The clear floor in the central aisle is 4.8 m wide.
    deice(d,()=>{
      for(const q of sides) {
        const u=bank+q*2.703
        box(ochre,u,y+.014,s*26.147,.249,.028,26.394)
        if(fine)for(let j=0;j<7;j++)
          box(steel,u+q*.442,y+.018,s*(14.76+3.966*j),.211,.036,2.894)
      }
    })
    if(!upper) {
      pad(d,bank,s*25.28,24.187,30.37,y+6.41,y+8.38,1.682,d.service,.263)
      for (const x of supports) {
        box(rib,x,y+5.814,s*23.881,2.347,2.531,25.132,.286)
        if(mid)box(d.lip,x,y+4.511,s*23.562,1.497,.644,23.815)
      }
      if(d.ice){
        wall.box(rib,bank,y+6.762,40.451,14.213,1.966,.956,.136)
        if(mid)wall.t.pipe(steel,[bank-5.813,y+5.998,40.911],[bank+5.813,y+5.998,40.911],.079,fine?10:6)
      }else if(d.dry){
        wall.box(rib,bank,y+6.762,40.451,14.213,1.846,.956)
        wall.box(weld,bank,y+7.622,40.806,13.813,.121,.67)
      }else slab(wall,[bank,y+6.762,14.213,1.966,[.146,.536,.146,.146]],39.973,40.929,rib,.084)
      legend(wall,'TRANSFER',bank,y+6.745,40.95,10.898,1.137,frost)
      for(const q of sides) {
        wall.box(jade,bank+q*6.289,y+6.741,40.959,.368,1.163,.268)
        if(mid)wall.box(d.lip,bank+q*6.291,y+7.47,41.023,.909,.241,.941)
      }
    }
    if(!mid)continue
    for(let i=0;i<5;i++) {
      const z=14.427+i*5.671, h=y+(upper?6.682:6.398)
      box(ink,bank,h-.018,s*z,8.33,.284,.81)
      box(upper?jade:d.fire,bank,h-.148,s*z,7.557,.119,.516)
      if(fine)for(const q of sides)box(weld,bank+q*2.931,h-.146,s*z,.117,.223,.698)
    }
  }
}

// Blade seals remain below the illuminated floor indicators. The
// lintel and door returns are attached to the same pressed surround.
function landing(d:Yard,x:number,y:number,z:number) {
  const {box,t,mid,fine}=d
  for(const s of sides) {
    const u=x+s*.632
    box(d.alum,u,y+1.409,z+.036,1.242,2.772,.184)
    box(steel,x+s*1.383,y+1.458,z+.109,.272,2.858,.299)
    box(jade,x+s*1.379,y+1.896,z+.271,.065,1.496,.073)
    if(!mid) continue
    box(rib,u,y+1.763,z+.148,1.032,1.219,.117)
    box(d.sheen,u,y+1.769,z+.207,.957,1.133,.052)
    if(fine)for(let j=0;j<3;j++)
      box(weld,u,y+.356+j*.082,z+.137,.986,.039,.071)
  }
  box(jade,x,y+2.984,z+.129,2.394,.109,.371)
  if(!mid)return
  const u=x+1.894
  box(ink,u,y+1.376,z+.046,.403,.767,.158)
  box(frost,u,y+1.573,z+.144,.271,.184,.058)
  t.pipe(d.feature,[u,y+1.221,z+.096],[u,y+1.221,z+.173],.101,8)
  if(fine)t.pipe(zinc,[u,y+1.221,z+.164],[u,y+1.221,z+.196],.069,8)
}



export function tower(d:Yard,ground:number){
  const {box,mid}=d
  // The two galleries meet the ticket hall at X=-34. The bays supply
  // the carriage floor. No new face crosses the lift or its lower sump.
  deice(d,()=>box(d.spine,bank,-1.914,0,28,3.828,80.632))
  for(const s of hands){
    const z=s*32.94
    for (const a of supports) {
      pad(d,a,z,6.036,8.383,ground,-2.942,1.092,d.spine,.462)
      box(d.hull,a,ground+2.731,z,6.693,5.089,9.316,.757)
      box(rib,a,ground+5.056,z+s*4.422,6.03,1.176,1.827,.276)
      if(mid)box(d.feature,a,ground+4.937,z+s*5.303,4.729,.382,.249)
    }
    deice(d,()=>box(d.alum,11.124,-1.824,s*29.331,90.248,3.648,22.624))
    box(rib,-.078,-5.744,s*31.819,105.363,6.562,6.914,.818)
    box(d.service,-7.679,-6.118,s*18.993,56.337,5.136,4.682,.783)
    // Recessed crossheads join the vehicle lift to the gallery box.
    // They finish behind the upper sill and clear the two guide tracks.
    for(const x of [-14.264,9.153])
      box(d.spine,x,-3.17,s*16.781,4.287,4.617,6.69,.318)
    // The thermal wall, suspension blades and overhead crane use
    // different columns under this slab. See the three feeder banks.
    // The transfer roof remains open to the walkway on all sides.
    pad(d,bank,s*26.36,24.78,31.821,6.609,8.557,2.313,d.hull,.433)
    for(const a of supports)box(d.service,a,4.322,s*34.46,2.914,9.131,4.188,.381)
    box(d.spine,bank,9.674,s*20.801,22.127,3.731,21.081,.498)
    if(mid)for(const q of sides)
      box(steel,bank+q*8.036,6.695,s*23.601,1.421,.849,22.137)
  }

  // The upper walk ends at a real guard. Both ground entrances are
  // through routes and keep the full 4.62 m approach to the apron.
  for (const s of hands) {
    fence(d,-61.807,s*40.207,56.072,s*40.207)
    fence(d,17.009,s*18.15,56.111,s*18.15)
    fence(d,-34.219,s*18.169,-20.114,s*18.169)
    fence(d,56.107,s*18.211,56.107,s*22.81)
    fence(d,56.127,s*38,56.127,s*40.161)
  }
  fence(d,-61.805,-40.161,-61.805,40.161)
  fence(d,-34.207,-18.107,-34.207,18.107)
  lobby(d,ground,false)
  lobby(d,0,true)
}

// The lower toe plate bites into the slab. The rails terminate at the
// pillar collars and return across the exposed ends of the side walks.
function fence(d:Yard,a:number,b:number,c:number,e:number){
  const {box,t,mid,fine}=d
  const w=Math.abs(c-a),v=Math.abs(e-b),x=(a+c)*.5,z=(b+e)*.5
  const rise=w?0:.027
  box(rib,x,.058+rise,z,w||.181,.194,v||.181)
  const n=Math.ceil((w+v)/(mid?3.237:6.633))
  for(let i=0;i<=n;i++) {
    const k=.001+.998*i/n
    box(i%6===0?ochre:weld,a+(c-a)*k,.612+rise,b+(e-b)*k,.113,1.122,.119)
  }
  t.pipe(steel,[a,1.154+rise,b],[c,1.154+rise,e],.067,fine?9:6)
  if(mid)box(d.lip,x+.009,.639+rise,z+.014,w||.073,.082,v||.073)
}
