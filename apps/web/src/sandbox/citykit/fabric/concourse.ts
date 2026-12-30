import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, intake, beacon, screw, cast, recess, weld, treated, lamp } from './armour.ts'
import { rainHall } from './concourseAlpine'
import { snowShed } from './concourseIce'
import { filterGallery } from './concourseCopper'

const ferric = metal.enamel(0x704232)

// Three crossheads carry the two unequal roof leaves. The outer columns
// stand clear of the ticketing boxes, the transverse service road and the
// moving walks. All station dimensions are in the surveyed apron frame.
function crosshead(d: Yard, j: number, z: number) {
  const { mid, fine, box, t, lip, spine, hull, service } = d
  slab(d, [0, 11.781, 72.37, 2.06, [.84,.84,.18,.18]], z-1.416, z+1.416, cast, mid?.101:0, lip)
  for (const s of sides) {
    const x=s*32.816
    pad(d,x,z,5.933,8.343,0,1.454,1.051,service,.256)
    // Duplex pier, a vertical core with a replaceable toe and a
    // pinched steel knee. Edges above the cuff remain plumb.
    pad(d,x,z,4.957,6.728,1.182,12.715,.877,spine,.099)
    const wall=z+3.364
    slab(d,[x,9.931,6.712,4.857,[1.791,1.791,.24,.24]],z-2.861,z+2.865,hull,.097,lip)
    t.beam(service,[x-1.862*s,7.925,z],[x-5.522*s,11.585,z],1.154,3.614)
    box(d.feature,x,2.419,wall+.012,3.183,1.768,.201)
    box(ink,x,6.79,wall+.061,2.682,6.87,.247)
    box(lamp,x,9.815,wall+.194,2.161,.118,.169)
    if(!mid)continue
    box(lip,x,7.09,wall+.183,1.918,5.033,.219)
    intake(d,x,7.262,wall+.301,1.757,3.557,13)
    for(const a of sides) {
      const u=x+a*1.274
      box(cast,u,4.825,wall+.267,.137,5.919,.443)
      box(zinc,u,2.727,wall+.493,.118,.807,.102)
    }
    box(recess,x+s*2.474,5.452,z,.327,7.698,4.158)
    // Two exposed vertical drains, capped at a strainer pocket. The
    // elbow at each end has a 45 degree leg into the chase.
    for(const a of sides) {
      const q=z+a*1.141,u=x+s*2.918
      const stock=j===0?lip:ferric
      t.pipe(stock,[u,1.896,q],[u,9.655,q],.251,fine?14:8)
      t.pipe(stock,[u,2.117,q],[u-.816*s,1.301,q],.247,fine?14:8)
      t.pipe(stock,[u,9.624,q],[u-.838*s,10.462,q],.254,fine?14:8)
      if(fine)for(const y of [2.451,5.302,9.231]){
        box(treated,u-.271*s,y,q,.719,.178,.726)
        t.pipe(weld,[u,y-.126,q],[u,y+.126,q],.311,14)
      }
    }
    if(!fine)continue
    for(const a of sides)for(const y of [1.803,3.013])
      screw(d,x+a*1.461,y,wall+.113,.052)
    for(let k=0;k<4;k++)box(k===j?d.light:cast,x-.742+k*.497,2.311,wall+.142,.337,.677,.13)
  }
  if (!mid) return
  for (const a of sides) {
    const y=11.812,at=z+a*1.417
    box(lip,0,y,at,59.483,.972,.206)
    for (let k=-2;k<=2;k++) {
      const x=k*11.818
      box(ink,x,y,at+.078*a,10.216,.754,.154)
      box(k===0?d.light:weld,x,y+.154,at+.164*a,9.547,.146,.123)
      if(fine)for(const q of sides)box(zinc,x+q*4.832,y,at+.134*a,.146,.788,.171)
    }
  }
}

// Carry the same soffit, passenger lights and beacon survey through all
// three roofs. The canopy is built upwards from this bearing plane. Nothing
// in the climate-specific assemblies can obstruct the aisle below it.
function deck(d:Yard,s:number) {
  const {box,mid,spine,lip}=d
  const end=s<0?305.214:289.262, start=160.619
  const width=s<0?35.942:30.052, outer=6.453+width
  const D=end-start,z=(start+end)*.5,x=s*(6.453+width*.5)
  pad(d,x,z,width,D,12.624,14.026,2.944,spine,.183)
  box(cast,s*6.318,13.437,229.812,1.606,1.612,135.48)
  box(d.light,s*6.037,12.592,229.73,.249,.262,130.28)
  // Recessed quarter of the gutter, with the red stop lamp above it.
  const stop=s*(outer-5.861)
  slab(d,[stop,15.115,6.548,2.682,[.21,.21,.741,.741]],end-4.81,end+.832,d.hull,.117,lip)
  slab(d,[stop,15.213,5.417,1.517,.293],end+.753,end+1.214,d.feature,.088)
  beacon(d,stop,16.422,end-.318,.302)
  if(!mid)return
  for(const q of sides){
    const a=x+q*width*.286
    box(weld,a,12.422,z,2.006,.613,D-3.556)
    box(recess,a,12.125,z,1.553,.112,D-5.617)
    const count=s<0?9:8
    const pitch=(D-7.521)/count
    for(let i=0;i<count;i++){
      const p=z+pitch*((i+.5)-count*.5)
      box(i%4===0?d.light:lamp,a,12.053,p,.331,.148,pitch*.747)
    }
    if(d.fine)screw(d,stop+q*2.161,15.213,end+1.214,.108)
  }
  for(const q of sides) {
    const a=stop+q*1.217
    box(cast,a,15.196,end+1.215,1.817,.812,.087)
    box(lip,a,15.415,end+1.263,1.412,.123,.061)
  }
}

export function canopy(d:Yard) {
  for(const [j,z] of [174.731,220.49,279.636].entries())crosshead(d,j,z)
  for(const s of sides)deck(d,s)
  if(d.ice)snowShed(d)
  else if(d.dry)filterGallery(d)
  else rainHall(d)
}
