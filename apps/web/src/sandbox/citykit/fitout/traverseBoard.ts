import { type Axes, type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast.ts'
import { brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'
import type { Run } from './traversePlan.ts'

const glass=metal.enamel(0x162429),ink=metal.optic(0xffdf9a)
const parchment=metal.optic(0xffd6ab),opal=metal.optic(0xb9e4e1)

// The upper clamp is on the unlit end of the penultimate girder. In
// plan that girder falls at the paired lift lobbies. Cant the indicator
// towards an arriving pedestrian and lower the long arm in high halls.
export function boardFrame(a:Run){
  const {h,count,front,span,b,mode}=a
  const k=(count-1)%2?1:-1
  const lift=mode==='air'||b.id===4||b.id===6
  const rail=front-span,y=Math.max(4.257,Math.min(4.879,h-1.264))
  const x=k*(mode==='quiet'?1.694:mode==='dust'?1.779:1.536)
  const z=rail+(mode==='dust'?.782:.648)
  const yaw=-k*(mode==='quiet'?.207:.16),pitch=.178+.04*(y-4.257)
  const u=Math.cos(yaw),v=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch)
  const normal:V=[v*c,-s,u*c],axes:Axes=[[u,0,-v],[v*s,c,u*s],normal]
  const p=(dx:number,dy:number,dz:number):V=>[
    x+dx*u+dy*v*s+dz*v*c,
    y+dy*c-dz*s,
    z-dx*v+dy*u*s+dz*u*c,
  ]
  const w=mode==='quiet'?1.982:mode==='dust'?1.774:1.884
  const height=mode==='quiet'?.623:mode==='dust'?.769:.693
  return {k,x,y,z,p,axes,normal,w,height,lift,rail,cap:.141}
}
type Mount=ReturnType<typeof boardFrame>

function knuckle(a:Run,f:Mount){
  const {h,t,box,fine,mode,b}=a,{k,p,y,rail,axes}=f
  const heel=p(k*.266,.127,-.234),x=heel[0]+(mode==='dust'?.485:.117)*k
  const top=h-.118,bottom=y+.469
  box(gun,x,h-.229,rail,.546,.244,.425)
  if(mode==='quiet'&&fine)t.pipe(brass,[x,top,rail],[x,bottom-.026,rail],.065,9)
  else box(iron,x,(top+bottom)*.5,rail,.149,top-bottom+.049,.137)
  const elbow:V=[x,bottom,rail]
  t.beam(mode==='quiet'?brass:steel,elbow,heel,.132,.144)
  t.box(gun,p(k*.266,.104,-.154),[.482,.396,.189],0,axes)
  if(!fine)return
  box(b.ink,x,h-.314,rail,.263,.137,.237)
  box(steel,x,bottom+.094,rail,.208,.207,.227)
  t.pipe(iron,[x-.17,bottom,rail],[x+.17,bottom,rail],.119,9)
  t.pipe(nickel,[x-.191,bottom,rail],[x+.191,bottom,rail],.069,8)
  t.pipe(gun,p(k*.055,.131,-.23),p(k*.463,.131,-.23),.104,9)
  for(const q of hands){
    t.beam(iron,[x+.096*q,bottom+.089,rail-.008],p(k*.266+q*.127,-.03,-.184),.041,.054)
    t.pipe(nickel,p(k*.266+q*.142,.121,-.218),p(k*.266+q*.142,.121,-.271),.043,7)
  }
  if(mode==='dust'){
    t.beam(iron,[x-k*.069,top-.027,rail],[x-k*.807,top-.029,rail],.156,.198)
    t.beam(steel,[x-k*.738,top-.013,rail],[x,bottom+.033,rail],.088,.093)
    box(b.ink,x,bottom+.174,rail,.229,.062,.257)
  }else if(mode==='air'){
    box(gun,x,bottom+.209,rail,.274,.266,.211)
    box(b.p.flank,x,bottom+.237,rail+.112,.226,.162,.043)
  }else{
    const m=x-.588*k,stop=p(-k*.226,.292,-.069)
    t.pipe(brass,[m,top,rail],stop,.021,6)
    t.box(brass,stop,[.18,.159,.158],0,axes)
  }
  // Flexible boot and entry gland behind the hood. The short bend
  // allows the panel to swing without pulling on its terminals.
  const u=x-k*.187,plug=p(-k*.284,.077,-.167)
  box(iron,u,h-.319,rail,.126,.163,.177)
  t.pipe(seal,[u,h-.364,rail],[u,y+.093,rail-.069],.031,7)
  t.pipe(seal,[u,y+.093,rail-.069],p(-k*.208,-.123,-.361),.031,7)
  t.pipe(seal,p(-k*.208,-.123,-.361),plug,.031,7)
  t.box(steel,p(-k*.284,.084,-.113),[.213,.176,.172],0,axes)
}

export function indicator(a:Run){
  const {t,b,fine,theme,mode}=a
  const f=boardFrame(a),{k,w,height,p,axes,lift,normal,cap}=f
  const half=w*.5,h=height*.5
  const body=(m:Coating,x:number,y:number,z:number,width:number,d:number,l:number)=>
    t.box(m,p(x,y,z),[width,d,l],0,axes)
  const metalwork=mode==='quiet'?brass:mode==='dust'?iron:b.ice?steel:b.ink
  const light=b.ice?parchment:b.dry?ink:opal
  knuckle(a,f)
  body(metalwork,0,0,0,w,height,.184)
  body(glass,0,0,.09,w-.078,height-.072,.063)
  const x=k*(half-.319)
  if(fine){
    body(seal,x,0,.119,.434,height-.143,.02)
    body(gun,0,h-.04,.074,w+.099,.092,.273)
    body(felt,-k*.286,-.094,-.089,w-.821,.236,.036)
    body(b.ink,k*(half-.095),-.065,-.097,.108,height-.351,.056)
    if(mode==='dust'){
      body(b.ink,-k*(half-.023),0,.034,.111,height+.043,.23)
      for(const d of hands)body(nickel,k*(half-.044),d*.253,.113,.059,.052,.069)
      for(const d of hands)body(steel,k*(half+.028),d*h*.69,-.003,.129,.144,.23)
      body(iron,k*(half+.084),0,.117,.053,height+.032,.073)
      body(iron,0,-h+.021,-.016,w+.229,.082,.183)
    }else if(mode==='quiet'){
      body(brass,0,-h+.031,.044,w+.048,.087,.182)
      body(ink,0,-h+.018,.132,w-.117,.024,.032)
    }else{
      body(nickel,k*(half-.018),0,.009,.087,height-.011,.223)
      body(b.light,k*(half-.014),-.059,.118,.036,.203,.027)
      body(metalwork,-k*half,0,-.021,.136,height-.051,.212)
      body(nickel,-k*(half+.051),0,.092,.082,height-.183,.086)
      body(iron,k*.257,-h+.036,-.023,w-.414,.11,.174)
    }
    castText(t,theme,lift?'LIFT':'EXIT',w-.799,.309,light,normal,
      (u,v,d)=>p(u-k*.239,v,cap+d),.024,steel,true)
  }
  // A solid two-stroke prism, embedded in the black sight window.
  // Lift arrows point outwards. The exit is through the far portal.
  for(const q of hands){
    const u=lift?x+k*.12:x,v=lift?0:.112
    const tip=p(u,v,.138),base=p(lift?x-k*.084:x+q*.134,lift?q*.145:-.071,.138)
    t.beam(light,base,tip,.061,.049)
  }
}
