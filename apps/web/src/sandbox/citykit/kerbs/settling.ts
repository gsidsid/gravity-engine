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
  const leaf=dry?kraft:metal.grit(0x71663f)
  const curl=height*.58
  const a=p(x,0,z),b=p(x+d,0,z+.031)
  const row=(u:number,q:number,l:number,r:number,s:number,h:number)=>[
    p(x+d*(u-.021),s*curl,z+q-l),
    p(x+d*u,h*curl,z+q),
    p(x+d*(u+.048),0,z+q+r),
  ]
  const rows=[row(.19,.008,.016,.013,.23,.55),row(.47,.023,.028,.026,.12,1),row(.76,.029,.011,.015,.41,.38)]
  for(let i=0;i<2;i++){
    const [l,c,r]=rows[i],[u,v,w]=rows[i+1]
    const under=dry?ash:green
    t.face([l,c,u],under,Y);t.face([u,c,v],i?leaf:under,Y)
    t.face([c,r,w],i?under:leaf,Y);t.face([c,w,v],leaf,Y)
  }
  const [l,c,r]=rows[0],[u,v,w]=rows[2]
  t.face([a,l,c],leaf,Y);t.face([a,c,r],pulp,Y)
  t.face([u,v,b],green,Y);t.face([v,w,b],leaf,Y)
  t.face([a,p(x-d*.145,0,z-.008),p(x+.005,.003,z+.008)],ash,Y)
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

// The street face is downstream of handcart traffic. Bare metal shows
// only on the working face of a contact pad. The moisture tail starts
// at its lower seam. Only the line of adhesive remains on porous stone.
function patina(t:Shell,p:Edge,dry:boolean){
  const face=(a:V,b:V,c:V,m:Coating)=>t.face([a,b,c],m,[0,0,1])
  if(dry){
    const brass=metal.turned(0xbc995f),film=metal.grit(0x886034)
    for(const s of [-1,1]){
      const button=(u:number,v:number,d:number)=>p(s*.178+u,v,d+.0685)
      const u=s===1?.016:-.038,v=s===1?.252:.241
      face(button(u-.056,v-.016,-.003),button(u-.009,v-.012,.003),button(u+.058,v-.009,-.002),brass)
      face(button(u-.052,v+.002,-.003),button(u+.018,v+.011,.003),button(u+.069,v+.013,-.002),nickel)
      // The base of the resilient mounting tongue is 147 mm above
      // the paving. Drips enter the recess immediately behind the pad.
      const a=p(s*.201,.154,-.002),b=p(s*.179,.146,.004)
      const c=p(s*.226,.148,.005),d=p(s*.203,s===1?.067:.084,-.002)
      face(a,b,c,film)
      face(b,c,d,film)
      face(p(s*.136,.147,-.003),p(s*.152,.148,.003),p(s*.154,.103,-.001),ash)
    }
    return
  }
  // The pressure wash left two friable lines of adhesive just above
  // the floor joint. Both taper out inside the grit of the plinth.
  const glue=metal.grit(0x645e4f)
  const rub=(u:number,v:number,w:number,m:Coating)=>{
    const a=p(u,v,-.002), b=p(u+w*.25,v-.003,.002)
    const c=p(u+w*.41,v-.011,.0014), d=p(u+w,v-.005,-.001)
    face(a,b,c,m)
    face(c,b,d,m)
  }
  rub(-.319,.039,.072,glue)
  rub(-.272,.046,.047,ash)
  rub(-.213,.032,.086,glue)
}

// Cross sections of pressed paper in millimetres. Keep a continuous
// fold next to the wall and a separate shallow turned corner street-side.
// The two slots in the dry liner are punched through the stock.
type SheetRow=[x:number,set:number,end:number,a:number,b:number,c:number,d:number,print?:Coating|null]
const fibre=metal.grit(0x8a8574), damp=metal.grit(0x656458)
const straw=metal.grit(0xa28968), red=metal.grit(0x8c5038)
const wetSlip:SheetRow[]=[
  [-328,39,106,2,3,6,8],
  [-321,29,122,0,2,4,6],
  [-296,18,127,3,2,2,5,damp],
  [-281,12,125,6,4,2,3,faded],
  [-276,10,125,7,5,3,3,damp],
  [-270,9,126,10,7,3,2,faded],
  [-234,1,125,19,9,5,2],
  [-205,-2,121,34,13,6,3],
  [-189,-1,120,31,9,5,4],
  [-164,2,123,21,4,3,1],
  [-142,4,126,11,2,1,0],
  [-129,8,127,6,3,2,2,faded],
  [-104,13,128,4,1,3,8,damp],
  [-84,19,127,2,3,6,14],
  [-78,22,116,3,5,7,14],
]
const dryLiner:SheetRow[]=[
  [-387,42,124,7,6,5,2],
  [-373,27,138,4,4,2,0],
  [-348,17,142,3,2,1,3],
  [-326,12,144,5,4,2,6,red],
  [-317,9,146,6,8,7,10],
  [-298,5,145,9,13,11,15,red],
  [-286,3,145,9,14,13,14,red],
  [-266,1,142,11,11,9,12],
  [-228,-2,134,15,5,3,5],
  [-176,4,128,7,1,2,3,pulp],
  [-129,12,123,3,3,1,0],
  [-117,13,122,4,4,1,1,null],
  [-91,16,119,8,7,4,3],
  [-79,19,118,12,11,5,4,null],
  [-52,25,113,18,15,7,3],
]
function paper(t:Shell,p:Edge,dry:boolean){
  const rows=dry?dryLiner:wetSlip
  const surface=dry?straw:fibre
  let prev:V[]|undefined
  for(let j=0;j<rows.length;j++){
    const [x,set,end,a,b,c,d,print]=rows[j]
    const row=[
      p(x*.001,a*.001,set*.001),
      p((x+3)*.001,b*.001,(set+17)*.001),
      p((x+6)*.001,c*.001,(set+(dry?42:49))*.001),
      p((x+14)*.001,d*.001,end*.001),
    ]
    if(prev)for(let k=0;k<3;k++){
      if(print===null&&k===1)continue
      const m=k===0?(dry?pulp:damp):k===1?(print??surface):
        dry&&print===red&&j<6?red:!dry&&j===11?faded:surface
      t.face([prev[k],prev[k+1],row[k]],m,Y)
      t.face([prev[k+1],row[k+1],row[k]],m,Y)
    }
    prev=row
  }
}

// Wet receipt under an aisle column or a dry liner from the service crate.
// The raised leading edge actually meets the concrete.
// The opposite shoe catches only material swept out of the joint.
export function toe(t:Shell,p:Edge,dry:boolean,left:boolean){
  if(left){
    patina(t,p,dry)
    paper(t,p,dry)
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
