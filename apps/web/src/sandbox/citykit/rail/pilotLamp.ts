import { X,Y,Z } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { rail } from './expressFixtures'
import { type Pilot, rim, edge, inside, rubber, sill, ironwork, plate, reveal } from './pilot'

// The motor and the platform signal controller both use this light.
// Set the housing over the ORIGINAL axis and keep both 700 x 111 and
// 320 x 59 mm apertures clear, including the opposed red signal pass.
export function receiver(p:Pilot,x:number,rise:number){
  const {r,t,ice,sand,shell,body,line}=p
  const y=rise-.013
  const bright=ice?rim:sand?ironwork:rail
  const peak=ice?11.766:sand?11.762:11.735
  reveal(p,x,y,[
    [11.482,.986,.405,.074,body],
    [11.677,.986,.405,.074,body],
    [11.715,.91,.329,.051,bright],
    [11.715,.811,.269,.034,sill],
    [11.664,.811,.269,.034,rubber],
  ])
  // Die-cast insert under the signal glass. The small retainers pick
  // up the static diffusers at the ends, behind the running aspect.
  t.box(rubber,[x,y,11.63],[.853,.303,.113])
  for(const q of signs){
    t.box(rim,[x+q*.347,rise+.037,11.681],[.019,.113,.039])
    if(r.near)t.box(rail,[x+q*.151,rise-.089,11.689],[.018,.069,.021])
  }
  // Drip brow on the wet route, a deeper sun shade in Copper, and
  // a heated cap fed from above on the elevated polar set.
  const shelf=ice?shell:sand?rail:rim
  t.loft(shelf,[
    [11.609,.417,.046,.022],[11.693,.441,.046,.022],
    [peak,.387,.023,.013,0,-.017],
  ],[x,y+.199,0],[Z,X,Y])
  if(r.near){
    t.box(inside,[x,rise-.039,11.688],[.752,.016,.032])
    for(const q of signs)
      t.pipe(edge,[x+q*.435,y,11.687],[x+q*.435,y,11.728],.016,6)
  }
  const u=x<0?-1:1,v=ice?1.462:1.911
  // Two access leaves under the de-icer, above the lower R1 lamps.
  // Grit separators on the dry route vent outboard of the cowl.
  plate(p,sill,x,v,.914,.276,.049,11.517,11.637)
  plate(p,sand?inside:body,x,v,.854,.229,.04,11.614,11.66)
  if(sand){
    for(const j of [-1,0,1])
      t.box(rail,[x,v+j*.057,11.669],[.72,.021,.054])
  }else{
    t.box(ice?rim:line,[x,v+.044,11.663],[.646,.052,.019])
    t.box(rubber,[x-u*.147,v-.045,11.665],[.347,.043,.028])
  }
  if(!r.near)return
  for(const q of signs){
    const b=x+q*.386
    t.pipe(sill,[b,v,11.656],[b,v,11.691],.028,8)
    t.pipe(edge,[b,v,11.687],[b,v,11.707],.015,6)
  }
}

// Grille shutters expose the common throat at a different pitch from
// the side filter. Metalwork stops behind the F2 / R1 raised glyphs.
export function intake(p:Pilot){
  const {r,t,ice,sand,body,line}=p
  reveal(p,0,2.123,[
    [11.467,1.813,.263,.049,body],
    [11.628,1.813,.263,.049,body],
    [11.654,1.761,.211,.034,rail],
    [11.654,1.654,.159,.029,sill],
    [11.611,1.654,.159,.029,ironwork],
  ])
  t.box(inside,[0,2.123,11.589],[1.711,.181,.088])
  t.box(sill,[0,2.132,11.642],[.102,.202,.069])
  for(const s of signs){
    if(ice||sand){
      for(const y of [2.093,2.157])
        t.box(ice?rim:rail,[s*.426,y,11.641],[.719,.019,.043])
      if(r.near)t.box(sill,[s*.596,2.124,11.653],[.045,.184,.057])
    }else{
      const n=r.near?7:4
      for(let i=0;i<n;i++)
        t.box(rail,[s*(.103+i*.696/n),2.12,11.638],[.029,.163,.045])
    }
  }
  plate(p,rubber,0,1.669,1.821,.36,.052,11.541,11.676)
  for(const s of signs){
    const x=s*.679
    plate(p,rail,x,1.668,.415,.273,.04,11.654,11.704)
    plate(p,line,x,1.667,.357,.205,.022,11.69,11.723)
    t.box(sill,[x,1.626,11.721],[.261,.048,.034])
    if(r.near){
      t.box(rim,[x,1.632,11.731],[.147,.019,.031])
      t.pipe(edge,[x,1.72,11.713],[x,1.72,11.742],.02,6)
    }
  }
}
