import { type Yard, ink, rib, sides, zinc, up } from '../../urban/admiralty/works'
import { intake, legend, pad, slab, weld } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { lineOne, arrow } from '../transfers/approachMarks'
import { frost, jade, shade } from '../transfers/finishes'
import { deice } from './landingDeck'
import { hands, steel, tie, ochre, rim } from './section'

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
    slab(wall,[bank,y+4.558,16.88,1.446,.215],face-.019,face+.392,ink,.062,weld)
    if(upper)lineOne(wall,bank-6.949,y+4.556,face+.392,.891,jade)
    else arrow(wall,bank-6.949,y+4.556,face+.392,.891,2,jade)
    legend(wall,upper?'EXPRESS TRANSFER':'HIGHWAY LIFTS',bank+.486,y+4.537,face+.412,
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
      slab(wall,[bank,y+6.762,14.213,1.966,.211],39.973,40.929,rib,.084)
      legend({...wall,mid:true},'TRANSFER',bank,y+6.745,40.95,10.898,1.137,frost)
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

function core(d:Yard,ground:number){
  const {box,t,mid,fine,dry,ice}=d
  const top=ice?33.2:dry?28.6:25.7
  pad(d,bank,0,21.476,2*face,ground,top,1.941,d.spine,.687)
  // The core has a continuous, unbroken structural return behind
  // the public side. Both street and upper openings face away from it.
  const rear=returnWall(d,-58.738,0,-1)
  const low=ground+7.71,high=-6.517
  const m=(low+high)*.5,h=high-low
  for (const s of hands){
    const a=bank+s*7.287
    box(d.service,a,m,face*s,4.897,h,3.934,.664)
    box(rib,a,m-.061,s*13.78,2.813,h-.546,.838,.137)
    if(mid)for(const q of sides)t.pipe(weld,[a+q*.83,low+.784,s*14.284],
      [a+q*.83,high-.187,s*14.284],.209,fine?10:6)
    rear.box(rib,s*7.993,m,.267,2.419,h+.72,1.948,.324)
    rear.box(d.lip,s*8.071,m,.922,1.514,h-.78,1.976)
  }
  const span=ice?23.8:dry?36.2:31.6,n=Math.ceil(h/span)
  for(let i=0;i<n;i++){
    const y=low+(i+.5)*h/n,v=h/n-2.61
    slab(rear,[0,y,12.15,v,[1.32,1.32,2.76,1.32]],-.321,1.064,i%4===1?d.service:d.hull,.354,d.lip)
    if(!mid)continue
    for(const s of sides) {
      const a=bank+s*7.287
      box(i%4===0?d.feature:d.lip,a,y,s*13.462,5.624,1.645,2.962,.201)
      if(fine)for(const q of sides)t.pipe(zinc,[a+q*2.129,y,s*14.796],[a+q*2.129,y,s*15.174],.231,6)
    }
    if(ice) {
      rear.box(ink,0,y,1.193,8.427,v*.791,.632)
      for(let j=-2;j<=2;j++)rear.box(j?frost:d.feature,j*1.579,y,1.741,1.031,v*.674,1.014)
    } else if(dry) {
      rear.box(shade,0,y,1.194,8.441,v*.572,.833)
      for(let j=-2;j<=2;j++)rear.box(j===1?ochre:d.lip,0,y+v*.112*j,1.692,8.878,1.078,1.071)
    } else {
      rear.box(rib,0,y,1.118,7.637,v*.769,.79)
      rear.box(d.service,0,y,1.562,6.576,v*.682,.539)
      rear.box(i%5===0?jade:steel,0,y,1.845,1.08,v*.493,.417)
    }
  }
  pad(d,bank,0,23.782,25.886,top-1.51,top+1.419,2.611,d.service,.224)
  for(const q of sides){
    pad(d,bank+5.43*q,0,9.443,18.965,top+1.285,top+3.024,1.139,d.hull,.168)
    if(mid)for(let j=-3;j<=3;j++)box(j===0?d.feature:steel,bank+5.43*q,top+3.106,j*2.181,
      7.687,.329,1.433,.098)
  }
  intake(rear,0,top-7.645,0,13.01,8.674,9)
}

export function tower(d:Yard,ground:number){
  const {box,mid}=d
  core(d,ground)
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
    pad(d,-5.341,s*30.761,9.175,11.441,ground,-3.127,1.713,d.service,.331)
    // The transfer roof remains open to the walkway on all sides.
    pad(d,bank,s*26.36,24.78,31.821,6.609,8.557,2.313,d.hull,.433)
    for(const a of supports)box(d.service,a,4.322,s*34.46,2.914,9.131,4.188,.381)
    box(d.spine,bank,9.674,s*20.801,22.127,3.731,21.081,.498)
    if(mid)for(const q of sides)
      box(steel,bank+q*8.036,6.695,s*23.601,1.421,.849,22.137)
  }
  const n=Math.ceil((-ground-25)/66)
  for(let j=0;j<n;j++){
    const y=ground+12.2+(j+.5)*(-ground-25)/n
    for(const s of hands){
      box(j%3===0?d.feature:d.lip,-1.236,y,s*31.597,84.831,3.581,5.282,.593)
      box(steel,-37.814,y+.269,s*21.499,4.831,4.842,23.643,.647)
      if(mid){
        box(tie,1.371,y-.867,s*34.209,72.419,2.072,.976)
        for(const x of [-5.341,40.332])
          d.t.beam(weld,[x-1.052,y+11.448,s*31.138],[x-12.5,y,s*31.138],1.743,2.997,.248)
        if(d.fine)for(const x of [-12,15,33])
          d.t.pipe(rim,[x,y-.856,s*34.52],[x,y-.856,s*35.077],.408,6)
      }
    }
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
