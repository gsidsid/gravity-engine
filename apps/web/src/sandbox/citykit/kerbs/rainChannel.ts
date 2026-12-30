import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Lines } from '../../urban/pavement/lines'
import { way } from '../../urban/pavement/surface'

// Local x runs along the kerb. z increases away from the traffic lane.
// Each change of material shares its edge with its neighbour. The
// access plates and slots replace the measured bed in the inlay.
const gun=metal.satin(0x576260),lip=metal.turned(0x9a9e92),rib=metal.satin(0x787970)
const cast=metal.grit(0x444841),silt=metal.grit(0x4b473c),joint=metal.elastic(0x212726)
const scale=metal.satin(0x80664b),black=metal.carbon(0x171d1e)
const strip=metal.tactile(0xa29670),knurl=metal.grate(0x757970)

function bed(g:Works,d:Lines,dx:number,dz:number,x:number,z:number,w:number,h:number,road=false){
  const p=(u:number,v:number,y=0):V=>[dx*(x+u),y,dz*(z+v)]
  const s=road?dx*dz:1
  d.cut([[x-w,s*(z-h)],[x+w,s*(z-h)],[x+w,s*(z+h)],[x-w,s*(z+h)]],null)
  const skin=(a:number,b:number,u:number,v:number,m:Coating,low=0,high=low)=>
    g.g.face([p(a,u,low),p(b,u,high),p(b,v,high),p(a,v,low)],m,[0,1,0])
  // End cheeks close the sump at every slot. Clear gaps in the walking
  // grate are 11 mm wide. The road carries a deeper debris basket.
  const pocket=(a:number,b:number,u:number,v:number,y:number,stock:Coating)=>{
    const r=Math.min((b-a)*.23,.012),e=a+r,f=b-r
    skin(a,e,u,v,gun,0,-y)
    skin(e,f,u,v,stock,-y)
    skin(f,b,u,v,rib,-y,0)
    for(const k of [u,v])
      g.g.face([p(a,k),p(b,k),p(f,k,-y),p(e,k,-y)],cast,[0,0,k===u?dz:-dz])
  }
  return {skin,pocket}
}

export function basket(g:Works,d:Lines,dx:number,dz:number,x:number,key:number){
  const w=.714,h=.154
  const {skin,pocket}=bed(g,d,dx,dz,x,way-h,w,h,true)
  // Rubber isolation against the asphalt, a rolled stainless leading
  // edge and an oxide strip where the cover slides into the kerb.
  skin(-w,w,-h,-.14,joint)
  skin(-w,w,-.14,-.119,lip)
  skin(-w,w,.121,.137,scale)
  skin(-w,w,.137,h,cast)
  const cap=(l:number,r:number)=>{
    skin(l,l+.021,-.119,.121,gun)
    skin(l+.021,r-.021,-.119,.121,knurl)
    skin(r-.021,r,-.119,.121,cast)
  }
  cap(-w,-.61)
  cap(.61,w)
  const n=key&2?9:11,step=1.22/n
  for(let i=0;i<n;i++){
    const a=step*i-.61,b=a+step,c=(a+b)*.5
    skin(a,c-.027,-.119,.121,(key>>>i)&1?gun:cast)
    pocket(c-.027,c+.027,-.119,.121,.027,i===0||i===n-1?silt:black)
    skin(c+.027,b,-.119,.121,i%3===1?rib:gun)
  }
}

export function tread(g:Works,d:Lines,dx:number,dz:number,x:number,z:number,r:number){
  const w=r-.019
  const {skin,pocket}=bed(g,d,dx,dz,x,z,w,.124)
  skin(-w,w,-.124,-.102,joint)
  skin(-w,w,-.102,-.076,rib)
  skin(-w,w,.077,.101,lip)
  skin(-w,w,.101,.124,cast)
  const half=Math.min(1.1,w-.126)
  for(const a of [-w,half]){
    const b=a<0?-half:w,m=(a+b)*.5
    skin(a,m-.023,-.076,.077,gun)
    pocket(m-.023,m+.023,-.076,.077,.004,cast)
    skin(m+.023,b,-.076,.077,gun)
  }
  // Maintain the full unbroken tactile band on the door centreline.
  skin(-half,half,-.034,.035,strip)
  const span=half*.5
  for(let j=0;j<4;j++){
    const a=-half+j*span,b=a+span
    for(const [lo,hi] of [[-.076,-.034],[.035,.077]]){
      const start=lo<0?.058:.128,edge=a+start
      skin(a,edge,lo,hi,rib)
      pocket(edge,edge+.011,lo,hi,.004,joint)
      skin(edge+.011,b,lo,hi,lo<0?gun:cast)
    }
  }
}

// Keyed splice of the longitudinal seating rail, above the inspection
// branch of the storm drain. No handle or fastener stands above grade.
export function jointBox(g:Works,d:Lines,dx:number,dz:number,x:number,z:number){
  const {skin,pocket}=bed(g,d,dx,dz,x,z,.641,.313)
  skin(-.641,.641,-.313,-.296,joint)
  skin(-.641,.641,-.296,-.256,rib)
  skin(-.641,.641,.256,.287,gun)
  skin(-.641,.641,.287,.313,joint)
  for(const a of [-.641,.548]){
    const b=a+.093,c=a+.045
    skin(a,c-.007,-.256,.256,a<0?gun:rib)
    pocket(c-.007,c+.007,-.256,.256,.005,joint)
    skin(c+.007,b,-.256,.256,a<0?rib:gun)
  }
  // Separate the long lid from the captive lock. The lock has two
  // inward-facing square key sockets above the carpet of grit below.
  // The forged hinge tongue carries two captive square drives. The
  // octagonal lands are cut into the tongue, with their heads recessed
  // 4 mm. All the bright corners are part of the casting.
  const vertex=(a:number,b:number,y=0):V=>[(x+a)*dx,y,(z+b)*dz]
  const panel=(quad:V[],stock:Coating)=>g.g.face(quad,stock,[0,1,0])
  skin(-.548,-.429,-.256,-.214,cast)
  skin(-.548,-.429,-.095,.095,gun)
  skin(-.548,-.429,.214,.256,scale)
  for(const h of [-.1545,.1545]){
    const cut=(r:number,b:number,y:number)=>{
      const q=r-b
      return [[-r,-q],[-q,-r],[q,-r],[r,-q],[r,q],[q,r],[-q,r],[-r,q]]
        .map(([u,v])=>vertex(u-.4885,h+v,y))
    }
    const crown=cut(.0595,.014,0),socket=cut(.037,.012,0),seat=cut(.026,.004,-.004)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      if(!(i&1)){
        const a=i===0||i===6?-.548:-.429,b=h+(i<4?-.0595:.0595)
        panel([crown[i],vertex(a,b),crown[j]],cast)
      }
      panel([crown[i],crown[j],socket[j],socket[i]],i%3===1?rib:gun)
      panel([socket[i],socket[j],seat[j],seat[i]],i===0||i===1?scale:lip)
    }
    panel(seat,black)
  }
  skin(-.429,.337,-.256,-.207,rib)
  // Two cast tread ribs point to the release edge. Their grooves
  // drain to the hoop gutters, leaving the rubbed uphill shoulder.
  const marks:[number,number,number,Coating][]=[
    [-.429,0,0,knurl],[-.314,.178,0,knurl],[-.301,.178,-.004,gun],
    [-.266,.178,-.004,cast],[-.252,.178,0,lip],
    [-.087,.178,0,knurl],[-.074,.178,-.004,rib],
    [-.039,.178,-.004,cast],[-.025,.178,0,gun],
    [.269,0,0,knurl],[.337,0,0,gun],
  ]
  for(let i=1;i<marks.length;i++){
    const [a,u,m]=marks[i-1],[b,v,n,finish]=marks[i]
    for(const z0 of [-.207,.207])
      panel([vertex(a,z0,m),vertex(b,z0,n),vertex(b+v,0,n),vertex(a+u,0,m)],finish)
  }
  for(const i of [1,5]){
    const a=marks[i][0],b=marks[i+3][0]
    for(const z0 of [-.207,.207])
      g.g.face([vertex(a,z0),vertex(b,z0),vertex(b-.014,z0,-.004),vertex(a+.013,z0,-.004)],
        cast,[0,0,z0<0?dz:-dz])
  }
  skin(-.429,.337,.207,.224,scale)
  skin(-.429,.337,.224,.256,gun)
  pocket(.337,.351,-.256,.256,.005,joint)
  skin(.351,.548,-.256,-.166,gun)
  skin(.351,.379,-.116,.116,scale)
  skin(.379,.487,-.116,.116,rib)
  skin(.487,.501,-.116,.116,lip)
  skin(.501,.548,-.116,.116,gun)
  skin(.351,.548,.166,.256,gun)
  for(const v of [-.166,.116]){
    skin(.351,.423,v,v+.05,rib)
    pocket(.423,.472,v,v+.05,.005,black)
    skin(.472,.548,v,v+.05,rib)
  }
}

// One damp ticket trapped against the drain shoe. Fold it along the
// print bars and turn the free corner back onto the paving. Put the
// two torn leaf tips only in the protected 150 mm behind the casting.
export function washings(g:Works,dx:number,dz:number,x:number,key:number){
  const a=key&8?1:-1,s=way+.129
  const pt=(u:number,v:number,h:number):V=>[dx*(x+a*u),h,dz*(s+v)]
  const leaf=metal.grit(0x674c30),pulp=metal.grit(0xc4ad87),ink=metal.grit(0x674337)
  if(key&4){
    const ticket=[pt(.731,.037,0),pt(.758,.106,0),pt(.836,.026,.018),
      pt(.848,.101,.013),pt(.867,.023,.019),pt(.877,.1,.012),
      pt(.926,.009,0),pt(.936,.079,0)]
    for(let i=0;i<6;i+=2){
      g.g.face([ticket[i],ticket[i+1],ticket[i+2]],i===2?ink:pulp,[0,1,0])
      g.g.face([ticket[i+1],ticket[i+2],ticket[i+3]],i===2?ink:pulp,[0,1,0])
    }
  }
  const start=1.019+(key%7)*.032
  for(const [k,u] of [start,start+.145].entries()){
    const l=pt(u,.036,0),r=pt(u+.129,.064,0)
    const m=pt(u+.054,.047,k?.018:.024)
    const c=pt(u+.038,.092,0),d=pt(u+.081,.014,0)
    g.g.face([l,m,c],leaf,[0,1,0])
    g.g.face([m,r,c],metal.grit(0x826135),[0,1,0])
    g.g.face([l,m,d],leaf,[0,1,0])
    g.g.face([m,r,d],metal.grit(0x624e35),[0,1,0])
  }
}
