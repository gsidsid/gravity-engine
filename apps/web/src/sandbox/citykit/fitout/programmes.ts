import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { copies, film, type Sheet } from './cinemaPrint'
import { type Stand, charcoal, edge, honey, iron, leather, ochre, rubber, sizes,
  teal, tin, worktop } from './merchStand'

const pulp=metal.grit(0xdbd1b7), dusk=metal.grit(0x142339), jade=metal.grit(0x18777b)
const madder=metal.grit(0x822b2f), saffron=metal.grit(0xcf8533)

// The two end boards turn in opposite directions so both approaches
// see a full cover. A continuous clamp picks up each board's lower edge.
function easel(q:Stand,id:number,x:number,h:number,w:number,rise:number,yaw:number){
  const {at,t}=q
  const c=Math.cos(yaw),s=Math.sin(yaw),right:V=[c,0,-s],normal:V=[s,0,c]
  const seat=h+.116
  const pt:Sheet=(u,v,d)=>at(x+u*c+d*s,seat+v,-.954-u*s+d*c)
  const slab=(m:Coating,y:number,z:number,a:number,b:number,d:number)=>
    t.box(m,pt(0,y,z),[a,b,d],0,[right,Y,normal])
  slab(iron,-.086,0,w+.117,.074,.319)
  slab(honey,-.019,0,w+.043,.115,.176)
  slab(charcoal,rise*.5,-.051,w+.058,rise+.037,.102)
  slab(edge,rise-.012,-.031,w+.089,.062,.103)
  film(q,id,w-.062,rise-.112,normal,(u,v,d)=>pt(u,rise*.5+v,d))
  for(const k of sizes){
    const u=.342*w*k
    t.beam(tin,pt(u,-.048,-.129),pt(u,.264,-.079),.054,.112)
    t.box(iron,pt(u,rise-.056,.021),[.087,.127,.038],0,[right,Y,normal])
  }
}

// A roll feeds down its front tangent, over the lower guide and into
// the shear. The second length of paper curls from the delivery slot.
function press(q:Stand,x:number,h:number,w:number,y:number,r:number,id:number){
  const {at,box,pipe,t}=q
  const z=-1.179+r,skin=id===1?ochre:teal
  const low=h+.625,guide=low+.157
  box(iron,x,h+.284,-1.029,w+.413,.581,.736)
  box(skin,x,low-.124,-.971,w+.291,.248,.693)
  box(rubber,x,h+.316,-.654,w+.09,.154,.087)
  box(edge,x,h+.371,-.603,w+.164,.044,.079)
  box(tin,x,h+.077,-.568,w+.236,.078,.461)
  for(const k of sizes){
    const u=x+k*(w*.5+.142)
    box(skin,u,(h+y)*.5,-1.183,.168,y-h+.168,.246)
    box(honey,u,y,-1.18,.226,.235,.287)
    t.beam(iron,at(u,low-.007,-1.139),at(u,guide,z+.096),.117,.146)
    box(edge,u,guide,z+.082,.139,.215,.201)
    box(iron,x+k*(w*.5+.084),h+.124,-.522,.079,.122,.384)
  }
  const roller=(m:Coating,v:number,d:number,b:number,a:number,n:number)=>
    pipe(m,[x-a,v,d],[x+a,v,d],b,n)
  roller(iron,y,-1.179,.078,w*.5+.317,10)
  roller(pulp,y,-1.179,r,w*.5,20)
  roller(edge,guide,z+.081,.083,w*.5+.222,12)
  const paper=(a:number,b:number,c:number,d:number,span:number)=>{
    const p=[at(x-span,a,b),at(x+span,a,b),at(x+span,c,d),at(x-span,c,d)]
    t.face(p,pulp,[0,1,1])
  }
  paper(guide,z,y,z,w*.494)
  paper(low-.017,z,guide,z,w*.494)
  const height=y-guide-.157
  const mid=(y+guide)*.5
  film(q,id,1.04*height,height,Z,(u,v,d)=>at(x+u,mid+v,z+d))
  const mark=(m:Coating,a:number,b:number,width:number,rise:number)=>{
    const pt=(u:number,v:number)=>at(a+u,b+v,z+.006)
    t.face([pt(0,0),pt(width,0),pt(width,rise),pt(0,rise)],m,Z)
  }
  // Cut marks and colour bars travel with the paper through the rollers.
  for(const side of sizes)for(const end of sizes){
    const a=x+side*.52*height,b=mid+end*.5*height
    mark(iron,a+side*.024,b,side*.078,.009)
    mark(iron,a,b+end*.016,.009,end*.041)
  }
  for(let i=0;i<5;i++){
    const v=guide+.136+i*.102
    mark([dusk,madder,saffron,jade,iron][i],x+w*.413-.052,v-.042,.104,.084)
  }
  paper(h+.301,-.639,h+.276,-.508,w*.266)
  paper(h+.276,-.508,h+.114,-.424,w*.266)
}

const slate=metal.grit(0x46565f), oxide=metal.grit(0x305054), cold=metal.grit(0x2d3b48)
const nickel=metal.satin(0xabb6b3), vellum=metal.grit(0xbdb6a0), key=metal.grit(0x111b22)

// Ticket collection. Bend the front sheet back into a 96 mm finger
// well. The top edge has a separate rolled grip overhanging the recess.
// A flat spring retains the matching stub below the collection number.
function drawer(q:Stand,x:number,y:number,w:number,h:number,n:number){
  const {at,t}=q
  const p=(u:number,v:number,d:number)=>at(x+u,y+v,d)
  const face=n===6?oxide:n===3?cold:slate
  function rim(u:number,d:number,a:number,b:number,r:number){
    return [p(u+a,b-r,d),p(u+a-r,b,d),p(u-a+r,b,d),p(u-a,b-r,d),
      p(u-a,-b+r,d),p(u-a+r,-b,d),p(u+a-r,-b,d),p(u+a,-b+r,d)]
  }
  function join(a:V[],b:V[],m:Coating,side=0){
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      const out:V=side?[side*(a[j][1]-a[i][1]),side*(a[i][0]-a[j][0]),0]:Z
      t.face([a[i],a[j],b[j],b[i]],m,out)
    }
  }
  const outer=rim(0,-.551,w*.5,h*.5,.034)
  const flat=rim(0,-.533,w*.5-.018,h*.5-.018,.026)
  const lip=rim(.081,-.533,.224,.093,.021),well=rim(.081,-.629,.224,.093,.021)
  join(rim(0,-.661,w*.5,h*.5,.034),outer,iron,1)
  join(outer,flat,face)
  join(flat,lip,face)
  join(lip,well,charcoal,-1)
  t.face(well,rubber,Z)

  const fold=[[.101,-.541],[.101,-.515],[.085,-.506],[.041,-.505],[.035,-.519],[.081,-.541]]
  const end=(s:number)=>fold.map(([v,d])=>p(.081+s*.239,v,d))
  const left=end(-1),right=end(1)
  t.face(left,tin,[-1,0,0])
  t.face(right,tin,[1,0,0])
  for(let i=0;i<fold.length;i++){
    const j=(i+1)%fold.length
    t.face([left[i],right[i],right[j],left[j]],[tin,nickel,edge,iron,charcoal,charcoal][i],
      [0,fold[j][1]-fold[i][1],fold[i][0]-fold[j][0]])
  }
  const strip=(m:Coating,u:number,v:number,a:number,b:number,d:number)=>{
    const f=(s:number,k:number)=>p(u+s*a*.5,v+k*b*.5,d)
    t.face([f(-1,-1),f(1,-1),f(1,1),f(-1,1)],m,Z)
  }
  // The key barrel sits under the mechanical ready flag. All markings
  // are ink, sheet steel or coloured enamel on the same lighting circuit.
  for(const i of [0,1]){
    const r=i?.034:.046
    const disk=Array.from({length:10},(_,j)=>{
      const angle=Math.PI*.2*j
      return p(.474+r*Math.cos(angle),-.024+r*Math.sin(angle),-.529+i*.004)
    })
    t.face(disk,i?nickel:key,Z)
  }
  strip(key,.474,-.024,.011,.043,-.52)
  strip(key,.474,.107,.156,.049,-.528)
  strip(n===6?saffron:jade,.452,.107,.078,.023,-.524)
  strip(tin,.519,.107,.035,.029,-.524)
  castText(t,'ice',String(n),.173,.184,vellum,Z,(a,b)=>p(-.393+a,.053+b,-.528),0,vellum,true)
  strip(iron,-.393,-.128,.327,.096,-.529)
  strip(vellum,-.393,-.128,.292,.072,-.525)
  for(let j=0;j<10;j++){
    const width=.007+.006*((j*j+3*j+n*(j+1))%3)
    strip(key,-.513+j*.021,-.126,width,.051,-.521)
  }
  strip(n===6?saffron:oxide,-.282,-.126,.035,.049,-.521)
  strip(nickel,-.393,-.169,.321,.014,-.518)
}

// Insulated cases flank a single broadside. The two banks are offset
// in height. One open bay shows its lined well and extended paper tray.
function bank(q:Stand,x:number,h:number,w:number,pitch:number,start:number){
  const {box,t,at}=q
  const top=h+2*pitch
  box(iron,x,h+pitch,-1.344,w,pitch*2,.183)
  box(tin,x,top,-.999,w+.094,.088,.907)
  for(const k of [-1,0,1])box(tin,x+k*w*.49,h+pitch,-.993,.086,2*pitch,.835)
  box(tin,x,h+pitch,-.986,w,.083,.862)
  for(const k of sizes){
    // Side service access, just above the runners. The slots are most
    // apparent when passing the cases on the diagonal from the street.
    const a=x+k*(w*.49+.046)
    for(let j=0;j<4;j++){
      const b=top-.164-.048*j
      t.face([at(a,b,-1.314),at(a,b,-.909),at(a,b+.023,-.909),at(a,b+.023,-1.314)],
        charcoal,[k,0,0])
    }
  }
  for(let i=0;i<4;i++){
    const u=x+(i%2-.5)*w*.49,v=h+(i<2?.5:1.5)*pitch,a=w*.49-.111,n=start+i
    if(n===2){
      box(cold,u,v-.09,-1.249,a,pitch-.237,.069)
      box(tin,u,h+.05,-.732,a-.042,.105,.867)
      box(iron,u,h+.072,-.308,a,.146,.094)
      box(edge,u,h+.076,-.244,.443,.048,.089)
      for(const k of sizes){
        box(iron,u+k*(a*.5-.065),h+.125,-.773,.081,.128,.852)
        box(nickel,u+k*(a*.5-.064),h+.192,-.789,.103,.018,.778)
      }
      copies(q,u-.147,h+.102,-.601,3,3)
      continue
    }
    box(rubber,u,v,-.965,a,pitch-.087,.623)
    drawer(q,u,v,a,pitch-.104,n)
  }
}

export function programmes(q:Stand){
  const {w,ice,dry}=q,h=.367
  worktop(q,h,5,dry?leather:ice?tin:iron)
  if(dry){
    press(q,-.236*w,h,2.591,2.071,.291,1)
    press(q,.256*w,h,2.016,1.867,.226,2)
    copies(q,.055,h,-.817,6,1)
    copies(q,.438*w,h,-.718,3,2)
  }else if(ice){
    bank(q,-.313*w,h,2.883,.828,1)
    bank(q,.313*w,h,2.883,.731,5)
    easel(q,3,0,h,1.564,1.857,-.228)
  }else{
    easel(q,0,-.317*w,h,1.597,1.536,.482)
    easel(q,1,-.018*w,h,1.848,1.823,.142)
    easel(q,2,.296*w,h,1.503,1.402,-.483)
    copies(q,-.187*w,h,-.789,3,0)
    copies(q,.145*w,h,-.777,5,1)
    copies(q,.424*w,h,-.77,2,2)
  }
}
