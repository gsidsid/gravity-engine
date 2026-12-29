import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, ebony, flax, gun, nickel, oak, oil, pair,
  putty, seal, steel, up } from './kit'

const felt=metal.cord(0x526862),twill=metal.cord(0x2b3b51),wool=metal.cord(0x894c3a)
const iron=metal.satin(0x393937),parchment=metal.grit(0xd3c199),cork=metal.grit(0x926741),wax=metal.enamel(0x96442d)

// 310 mm hand shears are pinned through the crossing blades. The
// smaller loop is for a thumb. The long blade remains in the pattern bed.
function shears(b:Rig,x:number,y:number,z:number) {
  const {t,at,fine}=b
  for(const s of pair){
    const a=at(x-.091,y+s*.003,z+.039*s),r=s<0?.032:.046
    t.band(s<0?ebony:gun,a,-.011,.011,r,r-.012,0,fine?13:7,up)
    t.beam(nickel,at(x-.072,y+.004*s,z+.024*s),at(x+.179,y+.004*s,z-.042*s),.027,.009)
  }
  b.rod(bronze,[x+.017,y-.012,z],[x+.017,y+.024,z],.016,10)
}

// Work in progress on a compact cloth horse. The sleeve pattern follows
// the cloth over the rounded front bar and the cutting gauge holds it.
export function fitting(b:Rig,x:number,z:number,w:number,tailor:boolean){
  const {box,t,at,rod,ice,dry,fine}=b
  const wood=ice?ebony:oak,stock=ice?wool:dry?twill:felt
  const height=.723
  for(const s of pair){
    const v=x+w*.384*s
    box(iron,v,.344,z-.018,.067,.646,.286)
    box(wood,v,.054,z,.114,.076,.451)
    box(steel,v,.594,z,.108,.127,.433)
    if(fine)box(bronze,v,.604,z+.218,.069,.037,.014)
  }
  box(wood,x,.684,z,w,.078,.484,.012)
  box(steel,x,.277,z-.072,w*.812,.069,.064)
  box(cork,x,.72,z,w-.082,.034,.455,.008)
  const u=x-.117*w,half=Math.min(w*.277,.548)
  // Vertical section through a folded length of fabric. Keep a real
  // hem at the bottom instead of an infinitely thin, two-sided card.
  t.loft(stock,[[.349,.008,half-.043,0,.267],[.564,.009,half-.016,0,.259],
    [.695,.012,half-.013,0,.248],[.747,.014,half,0,.233],
    [.751,.013,half,0,.194]],at(u,0,z),up)
  box(stock,u,.746,z-.009,2*half-.006,.029,.439)
  box(flax,u,.393,z+.276,2*half-.082,.021,.009)
  if(tailor){
    t.loft(parchment,[[-.185,half*.678,.007,0],[-.093,half*.741,.008,0],
      [.058,half*.633,.008,0],[.191,half*.451,.007,0]],at(u,.765,z),ahead)
    shears(b,u+.046,.783,z-.022)
    box(bronze,u-.16,.773,z-.131,half*.871,.023,.032)
    if(fine){
      box(putty,u-half*.416,.785,z+.016,.088,.024,.032)
      for(let j=0;j<6;j++)box(ebony,u-.179+.031*j,.786,z-.127,.004,.008,j%3?.014:.021)
    }
  }else{
    const a=u-.026
    box(ebony,a,.791,z,half*1.371,.083,.268,.015)
    box(oil,a,.825,z+.068,half*1.172,.039,.119)
    for(const s of pair)rod(wood,[a+s*half*.523,.826,z-.055],[a+s*half*.523,.995,z-.055],.032,9)
    rod(bronze,[a-half*.571,.937,z-.055],[a+half*.571,.937,z-.055],.018,8)
    rod(flax,[a-half*.434,.937,z-.055],[a+half*.434,.937,z-.055],.074,15)
    if(fine)for(let j=-4;j<=4;j++){
      const v=a+j*.073*half
      t.beam(wool,at(v,.95,z+.017),at(v,.844,z+.083),.006,.006)
    }
  }
  // One loaded feed cone on a mandrel and its tensioner. A narrow
  // return from the eye traces the free yarn down toward the template.
  const v=x+w*.321
  box(iron,v,height+.028,z-.031,.238,.049,.306,.009)
  rod(nickel,[v,.744,z],[v,.996,z],.013,9)
  rod(seal,[v,.766,z],[v,.801,z],.089,13)
  rod(tailor?flax:wool,[v,.787,z],[v,.976,z],.078,16,.048)
  rod(steel,[v,.772,z-.137],[v,1.094,z-.137],.017)
  rod(wood,[v,1.08,z-.14],[v,1.08,z+.039],.021)
  t.band(bronze,at(v,1.057,z+.031),-.012,.016,.026,.016,0,fine?12:6,ahead)
  if(fine){
    for(const h of [.82,.855,.903])rod(tailor?cork:flax,[v,h,z],[v,h+.005,z],.083-(h-.787)*.155,17)
    t.beam(flax,at(v-.042,.947,z+.028),at(v+.017,1.062,z+.038),.005,.005)
    box(wax,v,.756,z+.125,.059,.041,.033)
    box(ebony,x+.262*w,.681,z+.241,.154,.039,.015)
    b.bolt(x+.262*w,.681,z+.2485,.012)
  }
}

// The garment is registered against the fixed jaw. Leave a cuff
// beyond the buck where the operator would turn it after pressing.
export function buck(b:Rig,x:number,a:number){
  const u=x-.16*a
  const w=Math.min(.368,a*.425)
  const m=b.ice?felt:wool
  b.box(m,u,1.064,.526,w*2,.019,.414)
  b.t.loft(m,[[.807,.011,w-.044,0,.777],[.876,.014,w-.033,0,.763],
    [1.023,.016,w-.004,0,.741],[1.062,.009,w,0,.724]],b.at(u,0,0),up)
  b.box(flax,u,.833,.787,w*2-.098,.023,.013)
  if(b.fine)b.box(ebony,u-.46*w,.855,.782,.071,.039,.018)
}
