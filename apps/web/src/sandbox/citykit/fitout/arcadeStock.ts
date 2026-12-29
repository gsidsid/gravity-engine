import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import type { Site } from '../../urban/fronts/site'
import { fixtureLight } from '../merchants/fixtureLight'
import { indoors } from '../merchants/shelter'
import { brass, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit'
import { layout } from './traversePlan'

const titanium = metal.satin(0x909593), stone = metal.enamel(0x958b75)
const chimney = metal.enamel(0x676661), celadon = metal.enamel(0x8a9e96)
const lining = metal.enamel(0xb0aca0), felt = metal.carbon(0x4b5050)

// The original U remains the substrate, including the fractional axis
// of buildingWorks. Translate V by a whole constant across an entire
// flat so the panel's scale, derivatives and terrain lighting survive.
// V below -120 is beyond the room, vehicle, stock and sign charts.
const ceiling = 0, frieze = 1, post = 2, walk = 3, plate = 4
function coat(b:Site, start:number, part:'store'|'paving'|'pan'|'heel'){
  const {t,back,front,side}=b
  const {pos,uv,finish,norm}=t.content()
  const entrance=(front+back)*.5+.2845*(front-back)
  const zone=b.ice?5:b.dry?6:4
  for(let j=start;j<t.flats.length;j++){
    const [first,len]=t.flats[j], end=first+len
    const stock=finish[first*2+1]
    if(!((stock>=64&&stock<=68)||stock===72||stock===74))continue
    let left=Infinity,right=0,lo=Infinity,hi=-Infinity,a=Infinity,c=-Infinity,ok=true
    for(let i=first;i<end;i++){
      const u=uv[i*2],v=uv[i*2+1]
      if(u>=-.5||!(v===-1||v>zone+.09&&v<zone+.91)||finish[i*2+1]!==stock){
        ok=false
        break
      }
      const x=Math.abs(pos[i*3]),y=pos[i*3+1],z=pos[i*3+2]
      left=Math.min(left,x);right=Math.max(right,x)
      lo=Math.min(lo,y);hi=Math.max(hi,y)
      a=Math.min(a,z);c=Math.max(c,z)
    }
    if(!ok)continue
    let slot:number
    if(part==='pan')slot=ceiling
    else if(part==='heel')slot=plate
    else if(part==='paving'){
      if(hi>.0201||right>4.1321||norm[first*3+1]<.9)continue
      slot=walk
    }else{
      const door=a>=entrance-1.782&&c<=entrance+1.782
      if(left>side-.001&&right<side+.001&&hi>=b.ceiling-.001)slot=frieze
      else if(door&&hi<.5&&left>side-.114&&right<side+.845)slot=plate
      else if(door&&lo<.05&&hi>2.9&&left>side+.51&&right<side+.95)slot=post
      else if(left>side-.365&&right<side+.157&&
        ((hi<.6&&c-a>.13)||(hi-lo>1.19&&c-a<.556&&hi<=b.ceiling)))slot=post
      else continue
    }
    const offset=128+16*(slot*2+(b.id===9?1:0))
    for(let i=first;i<end;i++)uv[i*2+1]-=offset
  }
}

export function arcadeWall(b:Site,first:number){
  coat(b,first,'store')
}

// Close the 128 mm movement joint between the topping and each wall.
// Start on the exposed edge, carry the gasket down below the tin return
// and turn its outer leg up behind the cladding. The only raised strip
// rolls into the existing 63 mm door sill, well within its reveal.
function coves(b:Site){
  const {front,back,side,t}=b
  const kiln=b.id===9,stop=kiln?3.019:3.296
  const near=back+stop,far=front-stop,level=kiln?.02:.019
  const door=(front+back)*.5+.2845*(front-back)
  for(const s of hands){
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    const fold=(colour:Coating,x:number,y:number,u:number,h:number)=>{
      t.face([p(x,y,near),p(u,h,near),p(u,h,far),p(x,y,far)],colour,Y)
      for(const k of hands){
        const z=k<0?near:far
        t.face([p(x,y,z),p(u,h,z),p(u,0,z),p(x,0,z)],iron,[0,0,k])
      }
    }
    fold(kiln?iron:brass,4.132,level,4.148,.0134)
    fold(seal,4.148,.0134,4.171,.0087)
    fold(gun,4.171,.0087,4.238,.0132)
    fold(kiln?iron:brass,4.238,.0132,side+.003,.0471)
    // The brass nosing is swaged over the metal sill. Its service
    // ends stop short of the hinge cups rather than cutting into them.
    const x=4.136,u=4.161,y=level-.25*(level-.0134),h=.042
    const l=door-1.646,r=door+1.646
    t.face([p(x,y,l),p(u,h,l),p(u,h,r),p(x,y,r)],kiln?steel:brass,Y)
    for(const k of hands){
      const z=door+k*1.646
      t.face([p(x,y,z),p(u,h,z),p(u,.0107,z)],iron,[0,0,k])
    }
  }
}

// Slip-on guards protect the existing hinge shoes where incoming
// trolleys scar the finish. They stay outside the door stop and above
// the actual folded sill. The two counters use different strike faces.
function guards(b:Site){
  const {front,back,side,box}=b
  const z=(front+back)*.5+.2845*(front-back)
  for(const s of hands)for(const k of hands){
    const q=z+k*1.703
    box(iron,s*(side+.043),.248,q,.076,.281,.131)
    box(b.id===9?oxide:brass,s*(side+.003),.241,q,.03,.249,.119)
    for(const y of [.144,.338])
      box(b.id===9?steel:gun,s*(side-.011),y,q,.017,.021,.059)
  }
}

// Roll-formed acoustic cassettes. The hems turn into the open shadow
// joint and terminate against the supporting slab. A removable grille sits
// over the narrower panel of the kiln exhaust or the kitchen make-up air.
function tray(b:Site,m:Coating,left:number,right:number,a:number,c:number,drop:number){
  if(c-a>3.85){
    const joint=(a+c)*.5
    tray(b,m,left,right,a,joint-.012,drop)
    tray(b,m,left,right,joint+.012,c,drop)
    return
  }
  const w=(right-left)*.5,d=(c-a)*.5
  b.t.loft(m,[
    [-drop,d-.029,w-.027,0],
    [.027-drop,d,w,0],
    [.008,d,w,0],
  ],[(left+right)*.5,b.ceiling,(a+c)*.5],[Y,Z,X])
}

function louvre(b:Site,x:number,y:number,z:number,kiln:boolean){
  const {box}=b
  box(seal,x,y-.013,z,.581,.049,1.663)
  box(kiln?iron:steel,x,y-.037,z,.558,.042,1.611)
  box(felt,x,y-.058,z,.461,.037,1.411)
  for(let j=0;j<7;j++){
    const a=z-.631+j*.198
    b.t.beam(kiln?steel:gun,[x-.224,y-.094,a],[x+.224,y-.094,a],.057,.089)
  }
  for(const s of hands)box(nickel,x+s*.217,y-.067,z+.753,.078,.057,.065)
}

function cassettes(b:Site){
  const {span,h,count,cross}=layout(b)
  const {box,back}=b,kiln=b.id===9
  const first=b.t.pos.length/3
  const spine=kiln?-1.036:.21, lh=spine-.403, rh=spine+.403
  for(let j=0;j<count;j++){
    const z=back+j*span, a=z+.241,c=z+span-.241
    // A full interruption lets the make-up branch and support straps
    // reach the slab, with the harness removable through either side.
    const run=cross>a&&cross<c?[[a,cross-.628],[cross+.716,c]]:[[a,c]]
    for(const [u,v] of run){
      const d=v-u, mid=(u+v)*.5
      tray(b,kiln?chimney:b.ice?celadon:lining,-2.231,lh-.032,u,v,.096)
      tray(b,kiln?stone:titanium,lh+.032,rh-.032,u,v,.132)
      tray(b,kiln?j%3===0?titanium:chimney:j===2?celadon:lining,rh+.032,2.231,u,v,.082)
      for(const x of [lh,rh])box(iron,x,h-.047,mid,.08,.121,d-.101)
      if(kiln){
        // Longitudinal joint over the wider dust trap. Cut in a pair
        // of pull tabs, accessible away from the crossover conductors.
        box(gun,.819,h-.092,mid,.048,.059,d-.059)
        for(const s of hands)box(steel,.844,h-.129,mid+s*(d*.5-.273),.197,.032,.107)
      }else{
        box(gun,-1.215,h-.097,mid,1.796,.054,.047)
        box(brass,-1.639,h-.123,mid,.228,.036,.101)
        box(steel,1.483,h-.088,mid,1.248,.051,.061)
      }
      if(d>3.6&&(j===1||j===count-1))louvre(b,spine,h-.132,mid+(j===1?.276:-.683),kiln)
      else for(const s of hands){
        box(gun,spine+.114*s,h-.137,mid+s*(d*.5-.208),.341,.058,.102)
        box(kiln?oxide:steel,spine+.171*s,h-.166,mid+s*(d*.5-.207),.157,.025,.078)
      }
    }
  }
  // The lamp itself faces down. Only a soft secondary return from
  // the reflector and girder reaches the exposed tray ends.
  const gain=fixtureLight(b.g,first),{pos,norm}=b.t
  const sign=b.ice||b.dry?-1:1
  for(let j=first,i=first*3;i<pos.length;j++,i+=3){
    const along=(pos[i+2]-back)/span, k=Math.round(along)
    const dx=Math.max(0,Math.abs(pos[i]-(k%2?-1.114:1.114))-1.137)
    const dz=(along-k)*span
    const e=(.56+.44*Math.max(0,-norm[i+1]))/(1+1.66*dx*dx+1.23*dz*dz)
    gain[j-first]=sign*Math.round(13*e)
  }
}

export function arcadeStock(b:Site,first:number){
  coat(b,first,'paving')
  indoors(b.g,()=>{
    const start=b.t.flats.length
    coves(b)
    guards(b)
    coat(b,start,'heel')
    const held=b.t.flats.length
    cassettes(b)
    coat(b,held,'pan')
  })
}
