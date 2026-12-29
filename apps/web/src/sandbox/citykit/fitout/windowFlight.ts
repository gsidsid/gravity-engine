import { type Coating, type V, X,Y,Z } from '../../vessel/geometry'
import { type Room, alloy, bottle, bronze, edge, hands, ink, ochre, pale,
  rust, slat, steel, tile } from './windowKit'
import { upright } from './rigBench'

// A trolley is low enough to see the undercarriage through the sill.
// The two sliding saddles carry the article at the tank joints. The
// receiver and the bell occupy a separate bed, behind the next light.
function cradle(r:Room,x:number,width:number,m:Coating){
  const {box,bar,near}=r
  box(slat,x,.342,1.311,width*.827,.523,1.148)
  box(m,x,.771,1.284,width-.171,.452,1.391)
  box(edge,x,.997,1.299,width,.133,1.443)
  if(!near)return
  box(alloy,x,1.046,1.286,width-.07,.066,1.437)
  box(bronze,x,.917,.577,width-.245,.042,.047)
  for(const s of hands){
    const a=x+s*(width*.5-.207)
    box(slat,a,.731,.561,.131,.428,.121)
    bar(steel,[a,.863,.507],[a-s*.213,.622,.498],.04)
  }
}

function card(r:Room,x:number){
  const {box,near}=r
  box(edge,x,1.163,.554,.097,.281,.081)
  box(slat,x,1.358,.507,.782,.329,.074)
  box(pale,x,1.362,.468,.74,.265,.021)
  if(!near)return
  box(rust,x-.222,1.367,.456,.197,.181,.007)
  for(const [i,w] of [.391,.282,.206].entries())
    box(i?alloy:ink,x+.136,1.434-.06*i,.454,w,i?.016:.038,.01)
}

// Sectioned vacuum bell with a real hollow throat. The two nested
// jackets differ in oxidation, with the edge rolled back to the liner.
export function receiver(r:Room,x:number,s:number){
  const {t,at,pipe,box,near}=r
  const y=1.057,z=1.321
  const turn=(m:Coating,points:[number,number][])=>t.turn(m,at(x,y,z),
    points.map(([u,v])=>[u*s,v*s]),near?16:7,upright)
  turn(bronze,[[0,.597],[.039,.628],[.176,.629],[.491,.531],[.831,.278],[.982,.241],[1.21,.249],[1.21,0]])
  turn(slat,[[.808,0],[.765,.235],[.46,.46],[.139,.549],[0,.597]])
  turn(steel,[[.051,.616],[.051,.653],[.127,.653],[.127,.62]])
  turn(alloy,[[.936,.223],[.951,.397],[1.163,.394],[1.183,.222]])
  turn(rust,[[1.141,.216],[1.208,.169],[1.645,.168],[1.716,.071],[1.716,0]])
  const pt=(a:number,b:number,c:number):V=>[x+a*s,y+b*s,z+c*s]
  for(const sign of hands){
    const q=.493*sign
    pipe(slat,pt(q,.031,.272),pt(q,1.394,.272),.061*s)
    box(steel,x+q*s,y+1.325*s,z+.272*s,.134*s,.108*s,.573*s)
    pipe(bottle,pt(q,1.309,.28),pt(q,1.309,-.242),.141*s,10)
    if(near){
      pipe(bronze,pt(q,1.233,-.247),pt(.239*sign,.839,-.186),.046*s)
      pipe(slat,pt(q,1.309,-.19),pt(q,1.309,-.273),.106*s,9)
      pipe(steel,pt(q,1.309,-.237),pt(q,1.309,-.288),.071*s,6)
    }
  }
  if(near)for(const [a,b] of [[.284,.616],[.413,.57],[.756,.348]]){
    turn(alloy,[[a,b-.04],[a,b+.007],[a+.038,b+.006],[a+.043,b-.052]])
  }
}

// A pathfinder test cylinder, with an ablative ogive, integral
// instrumentation race, demountable nozzle, transport yokes and cradle.
// Every bay shares the actual fuselage axis, including the nearby LOD.
export function article(r:Room){
  const {t,at,box,pipe,bar,h,near,b}=r
  const a=Math.min(5.774,h-.287),y=2.072,z=1.42
  cradle(r,0,2*a-.214,b.hot?ink:bottle)
  const n=near?16:7
  const hull=(m:Coating,points:[number,number][])=>t.turn(m,at(0,y,z),
    points.map(([u,v])=>[u*a,v]),n,[X,Y,Z])
  hull(slat,[[-.989,.278],[-.989,.359],[-.937,.331],[-.883,.172],[-.776,.211],[-.776,0]])
  hull(edge,[[-.841,0],[-.871,.121],[-.984,.286],[-.989,.278]])
  hull(b.hot?rust:ochre,[[-.849,0],[-.849,.423],[-.77,.548],[-.491,.551],[-.491,0]])
  hull(tile,[[-.506,0],[-.506,.526],[-.476,.548],[.527,.549],[.741,.433],[.922,.212],[.976,.095],[.986,0]])
  hull(ink,[[.752,.4],[.771,.419],[.927,.231],[.983,.099],[1,0]])
  hull(bronze,[[-.192,.548],[-.19,.566],[-.157,.566],[-.154,.542]])
  for(const e of [-.609,.421]){
    const x=e*a
    box(alloy,x,1.231,1.382,.434,.412,1.071)
    box(slat,x,1.46,1.389,.516,.167,1.183)
    for(const sign of hands){
      const a=z+sign*.312
      bar(ochre,[x,1.439,a],[x,1.934,a+sign*.209],.186,.157)
    }
    hull(edge,[[e-.026,.527],[e-.023,.609],[e+.021,.605],[e+.026,.523]])
    if(near){
      hull(steel,[[e-.014,.587],[e-.013,.615],[e+.011,.616],[e+.014,.594]])
      box(ochre,x,1.941,z-.593,.203,.176,.09,.018)
    }
  }
  box(b.hot?ink:bottle,-a*.05,y+.237,z-.479,a*1.074,.167,.151)
  box(edge,-a*.231,y+.533,z+.037,a*.967,.062,.241)
  bar(rust,[-a*.709,y+.514,z+.021],[-a*.802,2.964,z+.021],.137,.296)
  box(slat,-a*.781,2.918,z+.018,.47,.111,.32)
  card(r,a*.196)
  if(!near)return
  box(alloy,-a*.086,2.352,z-.552,a*.861,.036,.019)
  for(const i of [-.427,-.378,.233,.32]){
    box(slat,i*a,2.316,z-.563,.068,.187,.048)
    box(steel,i*a,2.276,z-.594,.031,.031,.021)
  }
  for(const i of [-.317,.031,.557])
    hull(i===.557?rust:alloy,[[i-.008,.511],[i-.007,.556],[i+.009,.557],[i+.012,.514]])
  for(const i of [-.368,-.24,.169]){
    const pos:V=[a*i,1.996,z-.516]
    pipe(steel,pos,[a*i,1.996,z-.597],.093,10)
    pipe(ink,[a*i,1.996,z-.574],[a*i,1.996,z-.611],.068,10)
  }
}

export function bellStand(r:Room){
  const {p,h,box}=r
  const a=p.count>1?p.pitch*.5:0
  const pos=a*(p.count===2?-1:p.count===3?2:1)
  const width=Math.min(2*h-.359,Math.max(2.1,p.pitch*.751))
  cradle(r,pos,width,ink)
  receiver(r,pos,1.102)
  card(r,pos+.468)
  if(!a)return
  const x=-a*(p.count===3?2:1)*Math.sign(pos)
  cradle(r,x,width*.95,bottle)
  const z=1.264
  // A cryogenic vessel on saddles, its service hatch pulled up.
  for(const s of hands)box(alloy,x+s*.546,1.273,z,.102,.465,.891)
  r.pipe(pale,[x-.786,1.778,z],[x+.789,1.778,z],.487,14)
  for(const s of hands){
    r.pipe(steel,[x+s*.713,1.778,z],[x+s*.87,1.778,z],.51,14)
    r.pipe(slat,[x+s*.811,1.778,z],[x+s*.997,1.778,z],.39,12,.159)
  }
  r.pipe(rust,[x-.241,2.087,z],[x-.241,2.46,z],.183,10)
  r.pipe(steel,[x-.241,2.436,z],[x-.241,2.721,z+.213],.185,10)
  card(r,x-.336)
}
