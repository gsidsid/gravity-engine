import { metal } from '../../port/metalwork'
import { roll } from '../../vessel/geometry'
import { type Stand, charcoal, iron, rubber, sizes, tin } from './merchStand'
import { blue, carbon, cell, flex, gun, glass, ledger, wax } from './boxDesk'

const navy=metal.enamel(0x293842)
const frost=metal.grit(0x818a85)
const waxed=metal.satin(0x667d80)
const pearl=metal.satin(0xa3a494)
const signal=metal.enamel(0x9d4c26)

// Off-hour pass exchange. A gasketed drawer and reader replace a second
// teller. The customer reaches the drawer, not the dry cassette behind it.
function collect(q:Stand,h:number){
  const {box,pipe,t,at}=q
  const x=-3.218
  box(navy,x,.983,-1.418,2.297,1.741,.434)
  box(iron,x,.401,-1.016,2.106,.576,.613)
  for(const s of sizes){
    const u=x+s*.979
    box(waxed,u,.946,-.981,.193,1.667,.496)
    box(frost,u,.965,-.775,.141,1.415,.158)
    box(iron,u,h+.18,-.823,.224,.398,.401)
    box(tin,u,1.741,-.924,.238,.131,.429)
  }
  box(waxed,x,1.865,-1.044,2.378,.177,1.099)
  t.box(navy,at(x,1.806,-.548),[2.293,.174,.272],0,roll(.205))
  box(gun,x,1.721,-.627,1.437,.078,.273)
  cell(q,blue,x,1.705,-.4905,.735,.015)
  const a=x+.204
  box(rubber,a,.774,-1.107,1.136,1.146,.312)
  box(frost,a,.751,-.942,1.058,.994,.159)
  box(navy,a,.871,-.853,.683,.47,.183)
  box(glass,a,.914,-.756,.578,.31,.069)
  // Silkscreened outline of the concert pass, with one punched corner.
  box(gun,a-.089,.911,-.721,.221,.151,.017)
  box(tin,a-.121,.917,-.717,.129,.105,.022)
  box(carbon,a-.041,.911,-.715,.014,.126,.024)
  cell(q,blue,a+.161,.941,-.7215,.124,.023)
  cell(q,blue,a+.122,.896,-.7215,.047,.013)
  box(navy,a,.363,-.819,.851,.264,.173)
  box(carbon,a,.376,-.716,.751,.183,.116)
  box(gun,a,.269,-.613,.781,.071,.368)
  t.box(pearl,at(a,.297,-.481),[.793,.089,.133],0,roll(.262))
  for(const s of sizes)box(charcoal,a+s*.387,.371,-.652,.069,.223,.271)
  box(ledger,a-.128,.318,-.59,.151,.033,.236)
  box(blueGrey,a-.12,.336,-.598,.096,.008,.044)
  // Hinged service raceway with the two insulated return pipes exposed
  // between it and the condenser. Both collars bite into the plinth.
  const k=x-.626
  box(iron,k,1.101,-1.084,.32,.752,.399)
  for(const s of sizes){
    const u=k+s*.082
    pipe(waxed,[u,h-.014,-.947],[u,.856,-.947],.049,8)
    pipe(tin,[u,.608,-.947],[u,.714,-.947],.066,9)
  }
  box(carbon,k,1.062,-.891,.246,.49,.063)
  box(signal,k,1.066,-.851,.095,.267,.079)
  for(const y of [.92,1.202])box(gun,k,y,-.827,.137,.047,.113)
  for(const s of sizes)
    pipe(iron,[a+s*.473,.91,-.898],[a+s*.473,.91,-.836],.029,6)
}
const blueGrey=metal.grit(0x394657)

// Side wall of the booth, behind a dry counter. Air can circulate through
// the heel and over the inside of the return. A gooseneck feeds the reader.
function returnCase(q:Stand){
  const {box,t,at,pipe}=q
  const x=3.464
  box(waxed,x,.278,-.978,2.069,.318,.929)
  box(gun,x,.427,-.807,2.129,.116,.875)
  box(navy,x,.297,-.482,1.939,.126,.097)
  for(const s of sizes)box(iron,x+s*.74,.307,-.427,.258,.053,.053)
  const u=x+.689
  box(iron,u,1.156,-1.258,.65,1.922,.706)
  box(frost,u,1.179,-.909,.512,1.469,.203)
  box(gun,u,1.182,-.743,.167,1.204,.194)
  for(const s of sizes){
    const k=u+s*.154
    box(navy,k,1.23,-.779,.101,.981,.169)
    pipe(tin,[k,.817,-.69],[k,1.704,-.69],.023,7)
  }
  box(gun,x+.047,1.975,-1.184,1.859,.157,.678)
  box(iron,x+.034,1.906,-.883,1.852,.117,.286)
  box(waxed,x-.784,1.288,-1.35,.072,1.711,.114)
  // Upright reader on a stalk, swung away from the lights. A dark tablet
  // and the waiting vouchers sit on separate planes to catch the return.
  const a=x-.285
  box(charcoal,a,.51,-.978,.409,.098,.349)
  pipe(tin,[a,.53,-1.039],[a,1.126,-1.039],.037,9)
  box(iron,a,.973,-.986,.17,.268,.187)
  box(navy,a,.976,-.857,.385,.498,.137)
  box(glass,a,1.011,-.771,.324,.371,.087)
  box(waxed,a,1.052,-.733,.221,.149,.027)
  box(tin,a,1.059,-.719,.157,.098,.014)
  cell(q,blue,a-.04,.886,-.7275,.123,.019)
  box(wax,a+.116,.78,-.781,.082,.051,.055)
  flex(q,.014,.072,[a-.093,.879,-.898],[a-.18,.782,-1.062],
    [a-.22,.714,-1.185],[a-.327,.463,-1.1])
  box(iron,a-.042,.54,-.605,.46,.123,.238)
  box(navy,a-.063,.62,-.567,.359,.084,.17)
  box(ledger,a-.082,.672,-.559,.208,.044,.152)
  // The heater returns terminate above, clear of the counter trim.
  box(gun,x+.875,.717,-.851,.122,.274,.222)
}

export function elsi(q:Stand,h:number){
  collect(q,h)
  returnCase(q)
}
