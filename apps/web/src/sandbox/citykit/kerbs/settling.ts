import type { Piece } from '../../urban/fittings'
import { type Coating, type Shell, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

// Surface scraps are folded, never printed on the paving. Coordinates
// are local to a surveyed edge, with +d away from the wall. The wet
// end of each fold lies flat on the receiving surface at y=0.
export type Edge=(u:number,y:number,d:number)=>V

const kraft=metal.grit(0xad8960), rag=metal.grit(0xaea898)
const pulp=metal.grit(0x88725c), nickel=metal.satin(0x828078)
const ash=metal.grit(0x544b42), rubber=metal.cord(0x373531)
const lacquer=metal.enamel(0x763e2a), gum=metal.elastic(0x494742)
const faded=metal.grit(0x4d7370), green=metal.grit(0x51533b)

// Each band is a ruled fold or exposed print stock. Do not offset faces
// over one another to change the material. A narrow glued edge is darker.
type Step=[x:number,y:number,z:number,w:number,rise:number,skew:number,m:Coating]
function strip(t:Shell,p:Edge,rows:Step[]){
  let a:V|undefined,b:V|undefined
  for(const [x,y,z,w,rise,skew,m] of rows){
    const c=p(x,y,z),d=p(x+skew,rise,z+w)
    if(a&&b){
      t.face([a,b,c],m,Y)
      t.face([b,c,d],m,Y)
    }
    a=c;b=d
  }
}

// Moisture darkens one side of a folded leaf. Its midrib bears against
// the next stone, while the broken tip springs away from the ground.
function husk(t:Shell,p:Edge,x:number,z:number,d:number,height:number,dry:boolean){
  const root=p(x,0,z),tip=p(x+d,0,z+.031)
  const spine=p(x+d*.51,height,z+.021)
  const a=p(x+d*.29,.002,z-.008),b=p(x+d*.69,0,z-.012)
  const c=p(x+d*.81,.004,z+.046),e=p(x+d*.47,0,z+.059)
  const bed=[root,a,b,tip,c,e]
  const palette=dry?[pulp,ash,ash,kraft,pulp,pulp]:[green,green,ash,pulp,pulp,ash]
  for(let i=0;i<bed.length;i++)t.face([bed[i],bed[(i+1)%bed.length],spine],palette[i],Y)
}

// A triangular grain at the heel of an object rests on three feet. The
// scree collects under a lip, never distributed across the paving field.
function grain(t:Shell,p:Edge,x:number,z:number,w:number,h:number,m:Coating){
  const a=p(x-w*.51,0,z),b=p(x+w*.49,0,z-.008),c=p(x-w*.07,0,z+w*.43)
  const d=p(x+w*.16,h,z+.002)
  t.face([a,b,d],m,Y);t.face([b,c,d],m,Y);t.face([c,a,d],ash,Y)
}

// Behind a level cast-iron throat. The 155 mm furniture exclusion is the
// whole lease. The folded edge cannot touch a cover, taper or tyre line.
export function windrow(t:Shell,p:Edge,dry:boolean,key:number,small:boolean){
  const d=.019+.003*((key>>>4)%4)
  if(dry){
    // Return tape torn across the adhesive side of a cable pack.
    strip(t,p,[
      [-.081,.002,.022,.051,.006,-.009,kraft],
      [-.026,.021,.034,.063,.016,.002,pulp],
      [.009,.011,.045,.071,.031,.008,kraft],
      [.032,.008,.042,.073,.023,.008,lacquer],
      [.081,0,.055,.076,0,.016,kraft],
    ])
  }else{
    husk(t,p,-.105,.035,.116,d,false)
    husk(t,p,.029,.083,.081,.014,false)
  }
  grain(t,p,.059,.021,.045,.011,dry?ash:green)
  if(small)return
  const x=.254+(key%13)*.014
  husk(t,p,x,.031,.118,d*.91,dry)
  grain(t,p,x+.15,.042,.054,.013,dry?pulp:ash)
  if(key&8)grain(t,p,x+.228,.019,.038,.016,ash)
  if((key&2)===0)husk(t,p,-.297,.064,.136,d*.84,dry)
}

// Wet receipt under an aisle column or an ochre release liner at a
// transfer shop. The raised leading edge actually meets the concrete.
// The opposite shoe catches only material swept out of the joint.
export function toe(t:Shell,p:Edge,dry:boolean,left:boolean){
  if(left){
    strip(t,p,dry?[
      [-.389,.014,.026,.088,0,.027,kraft],
      [-.316,.031,-.006,.144,.026,.027,pulp],
      [-.269,.059,.014,.163,.051,.027,kraft],
      [-.208,.028,.009,.164,.022,.031,kraft],
      [-.178,.019,.018,.163,.014,.031,lacquer],
      [-.067,0,.039,.139,.004,.025,kraft],
      [-.038,.011,.037,.096,0,.035,pulp],
    ]:[
      [-.346,0,.062,.116,.003,.013,rag],
      [-.268,.022,.037,.141,.007,.013,rag],
      [-.248,.029,.029,.148,.008,.012,faded],
      [-.209,.046,.019,.151,.032,.012,rag],
      [-.118,.008,-.006,.136,.021,.011,rag],
      [-.064,.017,.004,.134,.046,.011,faded],
      [-.006,.004,.006,.093,0,-.009,rag],
    ])
  }
  // Chipped edge of the shoe with a thin mineral crust. At the wall it
  // bites 3 mm into the casting, then descends to the footway in steps.
  const edge=left?.073:-.296
  const tape:[number,number,number,Coating][]=[
    [0,.017,.036,dry?ash:green],[.042,.025,.064,ash],[.106,.014,.039,dry?pulp:gum],
    [.132,.016,.054,ash],[.191,.009,.022,ash],[.253,.006,.011,dry?ash:green],
  ]
  for(let i=1;i<tape.length;i++){
    const [x,y,z]=tape[i-1],[u,h,v,m]=tape[i]
    const a=p(edge+x,y,-.003),b=p(edge+u,h,-.003)
    const c=p(edge+x,0,z),d=p(edge+u,0,v)
    t.face([a,b,c],m,Y)
    t.face([b,c,d],i===3?pulp:m,Y)
  }
  // A low flake keyed to the base at the far edge of the tide mark.
  t.face([p(edge+.275,.009,-.003),p(edge+.31,.018,.004),p(edge+.337,0,.038)],dry?nickel:green,Y)
}

// Recoil in a cut steel offcut from the stencil trade's feed reel.
// The pierced ribbon has two bright sheared edges and an oxide underside.
// Draw both sides with a returned lip rather than a double-sided plane.
function swarf(t:Shell,p:Edge) {
  type Ring=[V,V,V,V]
  let prev:Ring|undefined
  for(let i=0;i<=13;i++){
    const a=(i-7)*Math.PI/9,inner=.056,outer=.066
    const at=(r:number,h:number)=>p(r*Math.cos(a),h,.077+r*Math.sin(a))
    const y=i===0?.024:i===13?.009:.012
    const row:Ring=[at(outer,0),at(outer,y),at(inner,y),at(inner,0)]
    if(prev){
      // Side normals follow the stock in its installed coordinates.
      const inside=p(.06*Math.cos(a-.1745),.006,.077+.06*Math.sin(a-.1745))
      for(let k=0;k<3;k++){
        const a=prev[k],b=row[k],c=row[k+1],d=prev[k+1]
        const n:V=[(a[0]+c[0])*.5-inside[0],k===1?1:0,(a[2]+c[2])*.5-inside[2]]
        const m=k===1?nickel:k===0?lacquer:rubber
        t.face([a,b,c],m,n)
        t.face([c,d,a],m,n)
      }
    }
    if(i===0||i===13){
      const a=p(0,0,0),b=p(Math.sin((i-7)*Math.PI/9),0,-Math.cos((i-7)*Math.PI/9))
      t.face(row,nickel,[(i?-1:1)*(b[0]-a[0]),0,(i?-1:1)*(b[2]-a[2])])
    }
    prev=row
  }
}

// Rear service edges only. The compactor lever is on the right and the
// through-feed at the stencil press is behind it. Leave both clear.
export function spent(t:Shell,p:Piece){
  const half=p.width*.5
  if(p.id==='kiosk-flask-credit'&&p.clear[0]>.32){
    const q:Edge=(x,y,z)=>[-half-.014-z,y,x-.183]
    strip(t,q,[
      [-.173,.004,.028,.061,.009,.006,pulp],
      [-.116,.021,.019,.073,.016,.004,rag],
      [-.082,.009,.018,.079,.027,.008,lacquer],
      [-.019,.004,.039,.076,.006,.008,rag],
      [.044,0,.044,.081,0,.016,kraft],
    ])
    grain(t,q,.128,.042,.049,.013,ash)
    grain(t,q,.17,.077,.026,.016,nickel)
  }
  if(p.id==='shopfront-stencil-trade'&&p.shop&&p.clear[0]>.34&&p.depth>1.42){
    // The side plates are 11 mm above the paving. Preserve that datum
    // right to the torn tab and around the return bend of the offcut.
    const q:Edge=(x,y,z)=>[half+.054+z,y+.011,x-.254]
    swarf(t,q)
    strip(t,q,[
      [.123,0,.042,.124,.005,.011,pulp],
      [.198,.011,.038,.106,.026,.016,kraft],
      [.234,.025,.05,.093,.012,.011,lacquer],
      [.276,.017,.049,.095,.014,.002,pulp],
      [.327,0,.057,.089,0,-.002,kraft],
    ])
    grain(t,q,.373,.104,.042,.009,nickel)
    grain(t,q,-.121,.054,.056,.011,ash)
  }
}
