import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y, X, Z } from '../../vessel/geometry'
import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { intake, pad, screw, slab, weld } from '../fabric/armour'
import { amber, oxide, service, shoe, slate, warm } from './lockwork'

const sand=metal.grit(0xaa9169)
const sage=metal.enamel(0x53665b)
const cherry=metal.enamel(0x733a32)
const clay=metal.ceramic(0xb57d56)
const ivory=metal.ceramic(0xd9d1bd)
const glass=metal.glass(0x233138)
const green=metal.enamel(0x23483c)
const brass=metal.turned(0xae8b59)
type Use='deli'|'post'|'supply'|'nursery'|'mill'|'radio'
function use(word:string):Use{
  if(/PARCELS|POST|OWLET|OWLS/.test(word))return 'post'
  if(/FLORA|VINE|CLOVER|SPROUT|FIG AND FIR|ROOT/.test(word))return 'nursery'
  if(/KNOT|HEARTH|FINCH|SWIFT/.test(word))return 'mill'
  if(/COVE|LOUPE|RELAY|FERRY/.test(word))return 'radio'
  if(/KEEL|ROOFTOP|STUDIO|OPAL/.test(word))return 'supply'
  return 'deli'
}

// The back of a live market stand is a working elevation. Trays, cable
// spools and the locker noses meet a common cargo sill at 1.04 metres.
function displays(d:Yard,x:number,role:Use,s:number,span:number) {
  const {box,t,fine}=d
  const w=Math.min(span-.7,role==='post'?5.224:4.834)
  const stock=role==='mill'?sage:role==='deli'?cherry:role==='nursery'?green:d.service
  const shade=role==='post'||role==='supply'?d.lip:role==='nursery'?sage:brass
  if(role==='post'){
    box(rib,x,1.573,.696,w,3.146,1.198)
    const n=fine?8:5
    const pitch=(w-.136)/n
    for(let i=0;i<n;i++){
      const a=x+pitch*(i-(n-1)/2)
      const rows=fine?2+(i%3):2
      const h=2.687/rows
      for(let j=0;j<rows;j++){
        const y=.219+h*(j+.5)
        box((j+i)%4===2?shade:stock,a,y,1.347,pitch-.032,h-.035,.17)
        if(!fine)continue
        box(slate,a+s*.146,y-.079,1.437,.128,.169,.038)
        box((i+j)%3?d.lip:amber,a+s*.147,y-.041,1.459,.074,.021,.017)
        box(ink,a-.063*s,y+h*.259,1.432,.271,.034,.018)
      }
    }
    box(warm,x,3.021,1.289,w-.272,.048,.071)
    return
  }
  const h=role==='nursery'?.588:1.091
  pad(d,x,.775,w,1.564,0,h,.177,d.spine,.034)
  pad(d,x,.824,w+.13,1.614,h-.034,h+.079,.137,weld,.019)
  slab(d,[x,h*.528,w-.269,h*.72,.084],1.498,1.586,stock,.017,shade)
  box(shade,x,.124,1.555,w-.434,.038,.067)
  box(ink,x,2.038,.187,w-.203,2.053,.247)
  box(shade,x,3.154,.896,w+.122,.172,1.473)
  box(warm,x,3.078,1.331,w-.279,.071,.166)
  for(const a of sides)box(d.lip,x+a*(w*.5-.097),2.034,.752,.082,2.231,1.277)
  if(role==='nursery'){
    // Irrigated cuttings stand on a pair of stainless gutters. The
    // lower pipe drains into the sealed plinth through the left leg.
    const n=fine?9:5
    for(let row=0;row<2;row++){
      const y=.769+.984*row
      box(green,x,y,.905,w-.161,.247,1.291)
      box(oxide,x,y+.054,1.559,w-.476,.039,.064)
      for(let i=0;i<n;i++){
        const a=x+(i-(n-1)*.5)*(w-.613)/n
        const v=.449+.097*((row+i)%4)
        t.pipe(i%2?clay:sand,[a,y+.087,1.144],[a,y+.282,1.144],.109,fine?10:6,.154)
        t.pipe(sage,[a,y+.277,1.144],[a,y+v,1.144],.026,5,.011)
        if(fine)for(let j=0;j<5;j++){
          const r=j*2.398+i
          const p:V=[a,y+.298+j*(v-.312)*.144,1.144]
          const tip:V=[a+.159*Math.cos(r),p[1]+.161,1.144+.182*Math.sin(r)]
          const q:V=[a-.072*Math.sin(r),p[1]+.124,1.144+.07*Math.cos(r)]
          t.face([p,q,tip],j%2?sage:green,Y)
        }
      }
    }
    t.pipe(brass,[x-2.104,.548,1.423],[x-2.104,2.966,1.423],.039,9)
    if(fine)for(const y of [1.487,2.531])box(warm,x,y,.347,4.431,.061,.103)
    return
  }
  if(role==='mill'){
    // Cloth bolts on a through shaft. Raised collars throw a small
    // cast shadow on the fabric even under the close northern light.
    const n=fine?9:6, cloth=[0x374851,0x836558,0x827751,0x3c5751]
    for(let i=0;i<n;i++) {
      const a=x+(i-(n-1)*.5)*(w-.471)/n
      const h=2.329+i%3*.178
      t.pipe(metal.cord(cloth[i%4]),[a,1.149,1.056],[a,h,1.056],.181,fine?12:7)
      t.pipe(brass,[a,h-.032,1.056],[a,h+.116,1.056],.078,8)
      if(fine)for(const y of [1.243,h-.124])
        t.pipe(ink,[a,y,1.056],[a,y+.054,1.056],.19,12)
    }
    box(weld,x,1.399,1.381,w-.067,.041,.075)
    return
  }
  const a=x-1.129*s, b=x+1.121*s
  // Stock shelves with a restrained colour rhythm and a lit reveal.
  for(let j=0;j<3;j++){
    const y=1.246+.529*j
    box(d.lip,a,y,.789,1.907,.084,1.055)
    const n=fine?5:3
    for(let i=0;i<n;i++){
      const u=a+(i-(n-1)*.5)*1.867/n
      const m=(i+j)%3===0?ivory:(i+j)%3===1?stock:clay
      if(role==='deli'&&fine) {
        t.pipe(m,[u,y+.031,.973],[u,y+.357,.973],.117,10,.126)
        t.pipe(zinc,[u,y+.332,.973],[u,y+.387,.973],.131,10)
      }else{
        const height=.221+.047*((i+j)%4)
        box(m,u,y+.032+height*.5,.999,1.623/n,height,.505)
        if(fine)box(slate,u,y+.172,1.253,.14,.038,.017)
      }
    }
  }
  if(role==='supply'){
    // Bearing exchange. Each keyed hub and its centre bore are turned
    // in the same section as the face, with no false black dot.
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
      const u=b+(i-.5)*.811,y=1.636+.762*j
      box(rib,u,y,.449,.771,.734,.469)
      t.turn(i===j?brass:zinc,[u,y,.661],[
        [0,.253],[.137,.268],[.168,.247],[.168,.179],[.11,.151],[.11,.087],[0,.087]
      ],fine?20:10,[Z,X,Y])
    }
    return
  }
  box(weld,b,1.558,.935,1.395,.791,.927)
  slab(d,[b,1.582,1.267,.589,.087],1.365,1.43,glass,.019)
  box(warm,b,1.741,1.437,1.118,.043,.039)
  box(ink,b,2.601,.433,1.586,.714,.318)
  const m=role==='radio'?d.light:ivory
  for(let i=0;i<4;i++)box(m,b-.155,2.826-i*.129,.594,.861-.068*i,.044,.021)
  if(fine) {
    for(const k of sides){
      const q=b+k*.391
      box(zinc,q,1.534,1.451,.366,.166,.085)
      box(k<0?warm:amber,q,1.544,1.497,.279,.065,.022)
      box(m,q+.052,2.604,.606,.02,.301,.048)
    }
    const cup=b+.567*s
    t.pipe(metal.glass(0x625949),[cup,1.918,1.026],[cup,2.332,1.026],.109,12,.187)
    t.pipe(slate,[cup,2.304,1.026],[cup,2.391,1.026],.193,12)
  }
}

// One bay carries the open counter. Fixed glazing and maintenance
// shutters behind it continue to the host's existing end pier.
function returns(d:Yard,s:number,a:number,b:number,line:string,index:number) {
  const {box,fine}=d
  const n=Math.max(1,Math.round((b-a)/(line==='greenhouse'?3.817:5.131)))
  const pitch=(b-a)/n
  for(let i=0;i<n;i++){
    const x=s*(a+pitch*(i+.5))
    const serviceBay=(i+index+(s===1?1:0))%4===0
    const u=pitch*.5
    box(d.spine,x,.446,.482,pitch-.033,.881,.964)
    box(rib,x,4.208,.335,pitch-.042,1.701,.742)
    if(serviceBay){
      intake(d,x,2.438,.182,pitch-.442,2.486,9,d.service)
      box(ink,x,1.284,.144,pitch-.181,.192,.211)
    } else {
      const w=u-.128
      d.g.sheet(tile.glazing,d.dry?0x746859:d.ice?0x778895:0x526d71,
        [[x-w,3.658,.153],[x+w,3.658,.153],[x+w,.751,.153],[x-w,.751,.153]],Z)
      box(zinc,x,2.073,.164,.121,2.926,.14)
      box(d.lip,x,3.232,.164,pitch-.249,.093,.216)
      if(fine)for(const q of sides)box(rib,x+q*pitch*.223,2.124,.151,.068,2.966,.118)
    }
    const v=x+s*(u-.204)
    box(index%2?d.lip:d.hull,v,2.529,.58,.347,4.975,1.339)
    box(d.lip,v,1.186,1.236,.139,1.731,.076)
    if(fine) {
      for(let j=0;j<4;j++)box(d.service,x,3.729+j*.18,.724,pitch-.611,.089,.107)
      box(index%2?warm:oxide,x,4.663,.718,pitch-.717,.058,.131)
    }
    if(d.dry)for(let k=0;k<3;k++)
      box(k===0?d.feature:oxide,x,3.619+k*.479,1.095,pitch-.446,.092,1.352)
  }
}

export function shopline(d:Yard,s:number,u:number,word:string,index:number,line:string) {
  const {box,mid,fine,t}=d
  const role=use(word)
  const start=4.589,end=u-2.963
  const w=Math.min((end-start)*.526,role==='post'?7.337:role==='deli'?9.83:8.362)
  const x=s*(start+w*.5)
  const leg=w*.5-.293
  const depth=role==='post'?1.223:d.dry?1.986:1.49
  const wood=role==='mill'?sage:role==='post'?rib:d.dry?oxide:d.ice?d.hull:green
  const width=u-entryEdge
  box(slate,s*(entryEdge+width*.5),2.531,-.021,width,5.062,.301)
  returns(d,s,start+w+.184,end,line,index)
  displays(d,x,role,s,w-.888)
  for(const q of sides){
    const a=x+leg*q
    pad(d,a,depth*.5,.432,depth+.117,0,4.798,.068,d.hull,.027)
    shoe(d,a,depth+.0585,.447)
    if(fine) {
      box(d.service,a,1.92,depth+.077,.274,2.707,.082)
      for(let j=0;j<3;j++)screw(d,a,1.057+j*.486,depth+.117,.016)
    }
  }
  // Weather-specific optical mount. In the north the name sits in
  // the air curtain. Over hot streets it is suspended below a shade
  // bank. In the wet district a short blade marks the cashier's end.
  const along=d.ice?-.137*s:d.dry?.673*s:-.951*s
  const reach=d.ice?1.154:d.dry?1.874:1.559
  const h=d.ice?4.194:d.dry?3.658:3.766
  const length=d.ice?w-.968:d.dry?w-1.773:w-2.359
  const a=x+along
  pad(d,x,.865,w,1.936,3.217,3.397,.172,wood,.039)
  pad(d,x,1.053,w-.112,2.204,4.676,4.866,.184,d.lip,.071)
  if(d.dry) {
    for(let i=0;i<5;i++)box(i===4?d.feature:oxide,x,4.331+.04*i,.478+i*.467,w-.493,.294,.196)
    for(const q of sides)
      t.beam(d.lip,xPoint(x+q*leg,4.337,.091),xPoint(x+q*leg,4.337,2.384),.095,.084)
  } else if(d.ice){
    box(ink,x,3.948,.662,w-.33,1.226,1.421)
    for(const q of sides)box(d.alum,x+q*leg,3.989,1.087,.517,1.467,1.551,.043)
    for(let i=0;i<3;i++)box(weld,x,3.534+.098*i,1.384,w-.818,.046,.172)
  } else {
    box(weld,x,4.343,.371,w-.316,.712,.772)
    for(let i=0;i<4;i++)
      box(wood,x,4.097+i*.124,.729,w-.584,.083,.227)
  }
  const writeZ=d.ice?1.448:reach+.137
  slab(d,[a,h,length,.724,[.072,.143,.174,.066]],reach-.176,writeZ,wood,.022,d.lip)
  for(const q of sides)
    box(zinc,a+(length*.5-.278)*q,4.01,reach-.044,.095,1.422,.174)
  inscription(d.g,word,[a,h,writeZ+.029],length-.447,.485,warm,true,true)
  if(mid)box(warm,x,3.213,1.683,w-1.15,.034,.081)
  if(fine&&role==='supply') {
    service(d,x+leg*s,1.886,depth+.118,.367,.638,d.spine)
    t.pipe(zinc,[x+leg*s,1.371,depth+.113],[x+leg*s,1.618,depth+.113],.034,7)
  }
}
const entryEdge=4.452
const xPoint=(x:number,y:number,z:number):V=>[x,y,z]
