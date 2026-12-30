import { metal } from '../../../port/metalwork'
import { type Rig, ahead, glass, gun, nickel, pair, pearl, putty, seal, steel, up, zinc } from './kit'
import { downlight } from './houseWash'

const porcelain=metal.ceramic(0xb9c6bf),slate=metal.enamel(0x334755)
const sky=metal.optic(0xa5d2e1),coil=metal.optic(0xce7652),signal=metal.optic(0x9483cc)

// A split neoprene glazing bar in an insulated shoe. The wide foot
// carries the condensate drain clear of the warmer on either side.
function jamb(b:Rig,x:number,end:boolean){
  const {p,box,at,t,fine,bolt}=b,d=p.depth
  const w=end?.074:.063
  box(seal,x,1.506,d+.067,w*2,2.749,.134)
  box(nickel,x,1.526,d+.133,w*.764,2.138,.037)
  t.loft(slate,[[.013,.121,.103,.012],[.337,.119,.101,.012],
    [.643,.083,w,.008]],at(x,0,d+.085),up)
  box(zinc,x,.714,d+.089,w*2+.012,.211,.159)
  box(porcelain,x,2.428,d+.069,w*2+.031,.439,.166)
  if(!fine)return
  box(steel,x,.188,d+.207,.129,.167,.023)
  box(seal,x,.167,d+.217,.074,.052,.016)
  for(const s of pair)bolt(x,.709+s*.064,d+.1685,.011)
}

// The raised ceramic guard is set in front of a narrow return air slot.
// Only the ends expose the warm supply pipes and the filter access catch.
function bay(b:Rig,x:number,width:number,i:number){
  const {p,box,plate,fine,bolt}=b,d=p.depth,w=width-.201
  const s=(i+p.scheme)%2?-1:1
  box(slate,x,.249,d+.052,w+.056,.369,.149)
  box(seal,x,.228,d+.13,w-.039,.22,.038)
  box(coil,x,.187,d+.148,w-.311,.026,.019)
  box(zinc,x,.123,d+.154,w-.113,.044,.059)
  const centered=x+s*.151
  plate(porcelain,centered,.313,d+.172,w-.419,.204,.086,.026)
  box(slate,x,.432,d+.106,w+.068,.051,.216)
  const v=x-s*(w*.5-.197)
  box(steel,v,.283,d+.144,.221,.224,.078)
  box(putty,v,.343,d+.184,.087,.043,.044)
  if(fine){
    for(const e of pair)box(gun,x,.246+e*.053,d+.163,w-.087,.015,.032)
    box(nickel,centered,.398,d+.213,w-.532,.016,.036)
    for(const e of pair)bolt(v+.068*e,.225,d+.182,.011)
  }

  // Sloping ceramic service leaves. A drain strip is visible under
  // the recessed light on the underside, clear of the glazing line.
  const a=b.at(x,2.88,d)
  b.t.loft(porcelain,[[-.019,w*.5+.022,.29,.012],[.074,w*.5+.019,.29,.012],
    [.173,w*.5-.047,.208,.029,0,.048]],a,ahead)
  box(slate,x,2.654,d+.101,w+.047,.129,.155)
  box(seal,x,2.607,d+.142,w-.125,.041,.093)
  box(sky,x-s*.127,2.596,d+.17,w-.489,.037,.057)
  const hatch=x+s*(w*.5-.347)
  plate(slate,hatch,2.927,d+.172,.414,.294,.048,.036)
  box(zinc,hatch,2.9,d+.196,.278,.064,.028)
  if(fine){
    box(seal,hatch,2.902,d+.211,.225,.021,.016)
    box(steel,x-s*.218,2.82,d+.171,w-.991,.019,.017)
    for(const e of pair)bolt(hatch+e*.151,2.983,d+.196,.011)
  }
}

function crown(b:Rig){
  const {p,box,mid,span}=b,d=p.depth
  // The high insulated header only breaks forward over the seals.
  box(steel,mid,3.156,d+.086,span+.071,.072,.119)
  for(const q of [p.left,...p.bays.map(a=>a.r)]){
    box(gun,q,2.926,d+.094,.153,.54,.144)
    box(zinc,q,2.976,d+.171,.089,.443,.084)
    box(slate,q,2.742,d+.182,.118,.148,.111)
  }
}

function entry(b:Rig,u:number){
  const {p,t,box,rod,plate,fine,at,bolt}=b
  const {depth:d,door:x,entry:e,hand:h}=p
  // The inner and outer seals have a long dark pocket between them.
  // The air knife and pull rails travel no farther than the gasket.
  for(const s of pair){
    const a=x+s*(e*.5-.096)
    box(slate,a,1.311,d-.292,.131,2.579,.79)
    for(const z of [d-.527,d+.094]){
      box(seal,a,1.291,z,.198,2.519,.134)
      box(nickel,a,1.22,z+.043,.134,2.265,.113)
      if(fine)box(steel,a-s*.068,1.246,z+.036,.043,2.284,.076)
    }
    plate(porcelain,a,.433,d+.139,.206,.776,.112,.026)
    box(slate,a,1.639,d+.177,.107,1.709,.068)
    box(signal,a,1.942,d+.21,.026,.439,.015)
    rod(putty,[a,.943,d+.235],[a,1.519,d+.235],.026,12)
    for(const y of [.973,1.484])box(steel,a,y,d+.205,.087,.071,.079)
  }
  box(slate,x,2.492,d-.236,e-.11,.321,.933)
  box(gun,x,2.354,d-.266,e-.319,.081,.654)
  for(const s of pair){
    box(sky,x,2.313,d-.264+.24*s,e-.45,.018,.081)
    if(fine)box(zinc,x,2.315,d-.265+.114*s,e-.418,.033,.071)
  }
  plate(porcelain,x,2.77,d+.093,e+.021,.526,.215,.093)
  plate(slate,x,2.818,d+.188,e-.268,.191,.074,.054)
  box(pearl,x,2.834,d+.226,.73,.034,.033)
  box(zinc,x,3.082,d+.048,e+.081,.141,.173)
  if(fine){
    box(seal,x,2.428,d+.24,e-.285,.104,.031)
    for(const s of pair)box(nickel,x,2.423+s*.028,d+.26,e-.328,.011,.015)
    for(const s of pair)bolt(x+.506*s,2.823,d+.225,.017)
  }

  // Sheltered ticket scan. An angled visor protects the lens from
  // blowing ice. The large latch can be pressed with a gloved hand.
  const first=t.pos.length
  box(slate,u,1.6,d+.027,.614,3.127,.137)
  plate(porcelain,u,.536,d+.087,.585,.891,.161,.048)
  box(steel,u,.374,d+.165,.392,.248,.059)
  for(const s of pair)box(seal,u,.369+.054*s,d+.196,.309,.038,.038)
  plate(zinc,u,1.417,d+.105,.572,.775,.131,.062)
  const y=1.481,q=at(u,y,d+.168)
  t.band(gun,q,-.024,.042,.191,.126,0,fine?24:12,ahead)
  rod(glass,[u,y,d+.161],[u,y,d+.183],.139,21)
  box(sky,u,y+.021,d+.185,.201,.018,.014)
  const v=u+.117*h
  box(steel,v,1.165,d+.17,.242,.137,.081)
  plate(putty,v,1.166,d+.213,.184,.075,.058,.018)
  if(fine){
    box(signal,u-.123*h,1.167,d+.17,.103,.026,.024)
    for(const s of pair)bolt(u+s*.211,1.73,d+.17,.011)
  }
  t.loft(porcelain,[[.083,.283,.172,.031],[.242,.291,.094,.026,0,-.043]],
    at(u,1.956,d),ahead)
  box(pearl,u,1.814,d+.214,.431,.026,.049)
  plate(porcelain,u,2.595,d+.091,.544,.929,.123,.057)
  box(slate,u,2.577,d+.151,.127,.566,.029)
  box(signal,u,2.58,d+.166,.051,.404,.015)
  downlight(b,first,u,1.799,d+.234,.432)
}

export const elsi={jamb,bay,crown,entry}
