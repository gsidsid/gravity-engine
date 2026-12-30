import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import type { Wing } from './traversePorchWing'
import { brass, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'

const tin=metal.satin(0x8b887a),tide=metal.grit(0x433a32)
const aquifer=metal.enamel(0x31524c),alloy=metal.turned(0x88725a)
const copper=metal.turned(0x9f6243),cable=metal.cord(0x292428)

// Between the shop hanger and the inner column. The street side of the
// knee is farther forward than its steel seat. Keep the services out
// here so the canopy below can come down without disconnecting the run.
export function aisleWorks(a:Wing,pier:number){
  if(a.b.dry)feed(a,pier)
  else rainHead(a,pier)
}

// An open-front strainer, a spun reducer, an offset branch into the
// pier casing. The vertical seam is on the sheltered, upstream side.
function rainHead(a:Wing,pier:number){
  const {box,t,at,e,h,track}=a
  const x=pier-1.644,z=e-.456
  const top=h-.241,bottom=top-.671
  const q=x+.977
  box(iron,x,top-.018,z,.998,.192,.771)
  box(tin,x,top-.103,z-.01,1.113,.068,.845)
  t.loft(aquifer,[
    [bottom,.194,.198,.039],[bottom+.173,.346,.492,.064],
    [top-.071,.346,.492,.064],
  ],at(x,0,z),[Y,Z,X])
  box(seal,x,top-.293,z+.344,.783,.232,.037)
  box(tin,x,top-.38,z+.375,.858,.043,.093)
  for(const k of hands){
    const u=x+k*.341
    box(alloy,u,top-.276,z+.362,.066,.305,.066)
    a.stud(nickel,u,top-.206,z+.392,.024)
  }
  // Compressed packing and a high-water telltale on the inspection end.
  box(tide,x-.491,top-.288,z-.001,.034,.302,.403)
  box(brass,x-.512,top-.291,z-.008,.041,.251,.297)
  box(seal,x-.536,top-.287,z-.017,.026,.197,.159)
  box(metal.optic(0x9cc4b4),x-.551,top-.306,z-.022,.018,.097,.077)
  t.pipe(tin,at(x,bottom+.043,z),at(x,bottom-.089,z),.177,10)
  formedTube(t,alloy,[at(x,bottom-.047,z),at(x,bottom-.61,z),
    at(q,bottom-.61,z),at(q,bottom-.61,track-.08)],.106,.228,8)
  for(const k of hands){
    const y=bottom-.185+k*.063
    t.pipe(k<0?iron:brass,at(x,y-.038,z),at(x,y+.039,z),.132,9)
  }
  const y=bottom-.61
  // Take the branch behind a serviceable union bolted through the
  // front plate of the knee. The nut has real flats and a dark seat.
  box(gun,q,y,track+.345,.506,.412,.316)
  t.pipe(tin,at(q,y,track+.461),at(q,y,track+.59),.183,8)
  t.pipe(seal,at(q,y,track+.568),at(q,y,track+.655),.143,8)
  t.pipe(brass,at(q,y,track+.631),at(q,y,track+.745),.168,6)
  for(const k of hands)a.stud(steel,q+k*.211,y,track+.497,.032)
  // Split return for the trough above the hanging shop sign. Dark
  // metal collects under the fall and at the downleg's soldered edge.
  const reach=3.12
  const r=x-reach*.5-.374
  box(iron,r,top-.082,z+.048,reach,.242,.344)
  box(alloy,r+.013,top-.069,z+.203,reach-.012,.169,.131)
  box(tide,r-.055,top-.174,z+.155,reach-.061,.078,.183)
  for(const u of [r+.997,r-.898]){
    box(aquifer,u,top-.07,z+.07,.179,.347,.446)
    box(steel,u,top-.116,z+.246,.092,.187,.126)
  }
  // Open diagonal tension strap behind the elbow and a seated head shoe.
  box(steel,x-.893,top-.086,z-.289,.282,.317,.193)
  t.beam(iron,at(x-.893,top-.144,z-.283),at(q,y+.055,track+.442),.122,.098)
  box(aquifer,q,y,track+.279,.397,.193,.878)
}

// A suspended feeder for the sign rails. One high rigid bus, a
// strain-relieved service loop and a smaller, replaceable inspection
// lead. The recessed work light points down the pavement along -X.
function feed(a:Wing,pier:number){
  const {t,at,box,h,e,track}=a
  const x=pier-1.09,y=h-.96,z=e-.494
  const u=x-3.475
  box(iron,x+.143,y+.542,z-.483,.309,.211,1.955)
  box(copper,x+.121,y+.37,z+.251,.215,.271,.327)
  box(gun,x+.116,y+.034,z-.104,.451,.708,.999)
  box(oxide,x+.151,y+.059,z+.362,.469,.641,.159)
  box(tide,x+.129,y+.081,z+.441,.326,.417,.036)
  box(tin,x+.107,y+.071,z+.464,.223,.182,.037)
  a.stud(brass,x+.109,y+.061,z+.478,.054)
  t.beam(alloy,at(x+.27,y-.244,z-.399),at(pier-.477,h-.336,track-.076),.128,.083)
  // The slide's bottom keeper is also the lamp hanger.
  box(tin,x-.051,y-.291,z-.049,.467,.159,.803)
  box(iron,x-.25,y-.373,z+.05,.144,.23,.423)
  t.loft(oxide,[
    [-.559,.166,.333,.055],[-.474,.167,.332,.056],[-.278,.104,.186,.044],
  ],at(x,y-.457,z+.036),[X,Y,Z])
  box(seal,x-.559,y-.471,z+.031,.059,.218,.534)
  box(metal.optic(0xffbc76),x-.59,y-.493,z+.028,.035,.094,.492)
  box(tin,x-.603,y-.32,z+.03,.171,.033,.662)
  for(const k of hands)box(gun,x-.591,y-.418,z+.032+k*.176,.062,.22,.025)
  // Conduit and weatherhoods over the isolation points. Preserve an
  // open slot between the cable loop and the rigid steel above it.
  box(iron,u,h-.333,z-.232,.429,.332,.966)
  box(oxide,u,h-.563,z-.226,.343,.377,.752)
  const end=y+.297
  t.pipe(copper,at(u+.098,end,z-.211),at(x,end,z-.211),.089,8)
  const band=u+1.222
  box(steel,band,h-.412,z-.101,.136,.691,.481)
  box(copper,band,h-.713,z-.089,.211,.092,.496)
  for(const k of hands){
    const v=z-.104+k*.206
    const d=k>0?.119:0
    const radius=k>0?.037:.055
    t.pipe(brass,at(u+.065,end+.019,v),at(u+.262,end+.019,v),radius+.038,8)
    t.pipe(steel,at(x-.231,y+.089,v),at(x-.039,y+.089,v),radius+.046,8)
    formedTube(t,k>0?cable:seal,[at(u+.163,end+.019,v),at(u+.529,end+.019,v),
      at(u+1.216,y-.406-d,v+.033),at(x-1.332,y-.516-d,v+.047),
      at(x-.589,y+.089,v),at(x-.16,y+.089,v)],radius,.549,6)
  }
  box(steel,x-1.584,y-.552,z-.068,.085,.299,.566)
}
