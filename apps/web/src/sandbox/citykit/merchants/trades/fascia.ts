import { Z, type Coating } from '../../../vessel/geometry'
import { signature, type Treatment } from '../lettering'
import { datum, edgeWear } from '../paint'
import {
  type Rig, ahead, bronze, ebony, edge, flax, gun, nickel, oak, oil, pair, putty,
  seal, soot, steel, warm, zinc,
} from './kit'

// The reveal behind the name accounts for half the apparent bulk at
// walking height. Each assembly has a load path to the original soffit.
export function fascia(b:Rig){
  const {g,t,box,rod,at,bolt,plate,p,fine,mid,span,ice,dry,field,bead,wall,letter,leaf}=b
  const {hand:h,door,depth:d,use,w}=p
  function mark(x:number,y:number,z:number,a:number,height:number,mode:Treatment,ink?:Coating){
    signature(g,p.m,at(x,y,z+.024),a,height,.029,fine?2:0,mode,Z,ink)
  }
  const outer=d+.066
  const leg=ice?.14:dry?.12:.091
  // A roof on the outer half of the depth, with a separate shadow gap.
  box(steel,w*.5,3.394,d*.534,w-.019,.208,d*.958)
  box(wall,w*.5,3.327,outer-.074,w-.067,.108,.192)
  if(fine){
    edgeWear(t,p.m,datum(at(w*.5,0,0),Z),Z,w-.366,3.305,outer+.022)
    for(const s of pair)bolt(w*.5+s*(w*.5-.191),3.361,outer+.022)
  }
  function bearer(x:number,y:number,z:number){
    box(gun,x,y,.5*(z+.296),leg*1.13,.237,z-.257)
    box(bead,x,3.621,z-.142,leg,.582,.151)
  }
  if(use==='instrument'){
    // The clock shop is signed at the entry. Broad circular medallion,
    // back-lit rim and a separate short word run on the nickel pilaster.
    const x=door+.189*h,z=outer-.229
    bearer(x,3.981,z)
    rod(steel,[x,4.021,z-.162],[x,4.021,z+.066],.832,40)
    rod(field,[x,4.021,z+.03],[x,4.021,z+.097],.777,40)
    if(fine)t.turn(bronze,at(x,4.021,z),[[.06,.816],[.118,.806],[.134,.781],[.081,.752]],44,ahead)
    mark(x,4.021,z+.097,.949,.938,'seal')
    const width=Math.min(4.018,span-.64),a=mid+h*.176
    box(wall,a,3.776,d-.204,width,.736,.244)
    box(ice?nickel:bead,a,3.443,d-.166,width+.024,.069,.251)
    mark(a,3.786,d-.082,width-.431,.456,'name')
  }else if(use==='cloth'||use==='press'){
    // A woven shop banner clamped to a rail, or an old bookbinder's
    // letter-board in a frame of oiled oak. The folded bottom is free.
    const cloth=use==='cloth',width=Math.min(span-.652,cloth?4.198:5.759)
    const x=cloth?mid-h*(span-width)*.34:mid
    const y=cloth?3.881:4.035,half=width*.5
    rod(cloth?nickel:bronze,[x-half-.277,4.445,d-.053],[x+half+.277,4.445,d-.053],.046)
    for(const s of pair)bearer(x+s*(half+.139),4.445,d-.021)
    if(cloth){
      t.loft(field,[[3.352,.026,half-.067,.006,.016],[3.503,.034,half,.012,-.019],
        [4.188,.042,half,.013,-.022],[4.469,.054,half,.017,-.051]],at(x,0,d),[[0,1,0],Z,[1,0,0]])
      box(flax,x,3.411,d+.036,width-.213,.041,.018)
      mark(x,3.856,d+.019,width-.574,.52,'name',leaf)
      for(const s of pair)box(bead,x+s*(half-.15),4.387,d,.064,.176,.061)
    }else{
      box(ebony,x,y,d-.085,width+.127,.94,.172)
      box(field,x,y,d+.013,width,.774,.082)
      for(const s of pair)box(oak,x,y+s*.409,d+.029,width+.109,.088,.115)
      mark(x,y,d+.054,width-.412,.557,'signature')
      if(fine)for(const s of pair)for(const k of pair)bolt(x+s*(half-.084),y+k*.258,d+.054)
    }
  }else if(use==='florist'){
    // An open trellis above the shop, with the small name on the sill
    // of the greenhouse rather than a billboard over the full width.
    const a=mid-.128*h,r=Math.min(3.739,span*.62)
    for(const s of pair){
      const x=mid+s*(span*.5-.172)
      box(steel,x,3.844,d-.37,.104,1.089,.138)
      t.beam(wall,at(x,4.366,d-.353),at(x,3.405,.483),.085,.119)
    }
    for(const y of [3.711,4.112,4.315])
      rod(zinc,[p.left+.105,y,d-.29],[p.right-.105,y,d-.29],.026)
    box(steel,a,3.939,d-.23,r,.864,.163)
    box(field,a,3.943,d-.129,r-.09,.775,.063)
    mark(a,3.943,d-.0975,r-.339,.487,'signature')
    if(fine){
      for(let i=0;i<6;i++){
        const x=p.left+.197+(span-.394)*i/5
        rod(edge,[x,3.373,d-.321],[x,4.364,d-.321],.017)
      }
    }
  }else if(use==='audio'){
    // Black slatted plenum and a floating illuminated record label.
    const z=d-.132,width=Math.min(span-.36,5.789)
    box(soot,mid,3.964,z-.223,span,1.122,.426)
    const n=Math.floor(span/(fine?.148:.278))
    for(let i=0;i<n;i++){
      const x=p.left+(i+.5)*span/n
      box(oil,x,3.971,z,.071,1.054,.094)
    }
    plate(field,mid,3.92,z+.049,width,.829,.082,.288)
    mark(mid,3.92,z+.09,width-.591,.488,'name')
    if(fine)for(const q of pair){
      const u=mid+q*(width*.5-.201)
      bolt(u,3.916,z+.09)
    }
  }else if(use==='repair'){
    // Raised enamel channel over the machinery. Tool-room hoist track
    // penetrates the shadow gap and terminates at an actual steel stop.
    const x=mid-h*.282,width=Math.min(5.714,span-.864)
    box(gun,mid,3.828,d-.346,span-.131,.736,.521)
    plate(bead,x,3.819,d-.05,width,.698,.146,.091)
    plate(field,x,3.813,d+.017,width-.088,.604,.075,.065)
    mark(x,3.813,d+.0545,width-.384,.457,'signature')
    const q=door+.067*h
    box(steel,q,4.246,(d+.392)*.5,.136,.374,d-.122)
    box(gun,q,4.05,(d+.298)*.5,.309,.078,d-.251)
    box(bead,q,4.195,d+.129,.298,.154,.071)
    if(fine)for(const v of pair)bolt(q+.085*v,4.197,d+.1645,.016)
  }else{
    const grocery=use==='grocer',x=grocery?mid:door+1.019*h
    const a=Math.min(span,4.653)
    if(grocery){
      // A shallow brass-edged marquee, with a recessed run of bulbs.
      box(ebony,x,3.909,d-.325,a+.251,1.109,.533)
      box(field,x,3.955,d-.022,a,.841,.117)
      mark(x,3.944,d+.0365,a-.449,.538,'signature')
      for(const s of pair)box(bronze,x,3.961+s*.398,d+.048,a+.081,.071,.08)
      if(fine)for(let i=-4;i<=4;i++)
        rod(warm,[x+.428*i,3.439,d-.101],[x+.428*i,3.439,d-.047],.035,9)
    }else{
      // Transfer operator's matching porcelain ticket and recessed time
      // sensor. Only the seal is carried on the street, never a menu.
      const q=door+1.636*h
      bearer(q,3.744,d-.124)
      plate(putty,q,3.788,d-.132,3.857,.872,.217,.114)
      mark(q,3.788,d-.0235,3.49,.537,'signature',field)
      box(seal,x,3.396,d-.019,.343,.058,.123)
      box(letter,x,3.38,d+.037,.221,.019,.027)
    }
  }
}
