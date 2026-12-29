import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, gun, nickel, pair, seal, steel, up, zinc } from './kit'
import { aluminium, amber, cream, marine, mint, oxideRed, resin, safety } from './watchTask'

const sail=metal.cord(0xb49c71),canvas=metal.cord(0x7d8b81)
const leather=metal.cord(0x653625),paper=metal.grit(0xe6dcbe),fibre=metal.cord(0x41474b)
const lacquer=metal.enamel(0x304b5e),boiler=metal.enamel(0xb56742)
const opal=metal.optic(0xd5c39f),cold=metal.optic(0xa0cace)

// A canvas transfer bag under a pair of webbing loops. Its turned cuff
// and squeezed neck distinguish it from the rigid tote on the other run.
function mailBag(b:Rig,x:number,h:number){
  const {box,at,t,ice,fine}=b
  const z=.468,skin=ice?canvas:sail
  t.loft(skin,[[0,.134,.23,.051],[.061,.157,.292,.085],
    [.222,.147,.273,.063],[.377,.058,.229,.041,-.022],
    [.404,.048,.202,.033,-.022]],at(x,h,z),up)
  box(leather,x,h+.386,z-.018,.521,.052,.137,.013)
  box(paper,x+.034,h+.157,z+.15,.209,.106,.024)
  if(fine){
    box(resin,x+.005,h+.16,z+.162,.099,.041,.007)
    box(boiler,x+.096,h+.154,z+.163,.019,.074,.006)
  }
  for(const s of pair){
    const u=x+s*.179
    t.beam(fibre,at(u,h+.034,z+.14),at(u,h+.218,z+.151),.043,.029)
    t.beam(fibre,at(u,h+.209,z+.149),at(u,h+.423,z+.008),.043,.023)
    box(sail,u,h+.348,z+.069,.061,.053,.05)
    b.bolt(u,h+.349,z+.094,.009)
    if(fine){
      t.beam(leather,at(u,h+.394,z+.016),at(x+s*.129,h+.527,z+.014),.027,.021)
    }
  }
  if(fine)box(leather,x,h+.521,z+.013,.278,.039,.036,.007)
}

function tote(b:Rig,x:number,h:number){
  const {box,plate,dry,rod}=b
  const skin=dry?marine:boiler
  box(resin,x,h+.041,.473,.617,.098,.396)
  plate(skin,x,h+.196,.48,.666,.289,.381,.027)
  box(aluminium,x,h+.339,.478,.716,.058,.419,.012)
  box(steel,x,h+.19,.665,.242,.119,.042)
  box(paper,x,h+.198,.687,.192,.078,.018)
  for(const s of pair){
    const a=x+s*.23
    box(gun,a,h+.228,.669,.044,.239,.046)
    box(nickel,a,h+.304,.695,.068,.063,.027)
    rod(resin,[a,h+.303,.701],[a,h+.303,.717],.019,8)
  }
}

// Vertical despatch conveyor. The perforated tray runs on guides in a
// recessed shaft. Both lifting belts wrap over actual return sheaves.
// The transparent side is open only while the hoist is docked.
export function transfer(b:Rig,x:number){
  const {box,plate,rod,at,t,bolt,fine,ice,dry,p}=b
  const shell=ice?cream:dry?safety:aluminium
  const trim=ice?marine:dry?resin:lacquer
  const h=p.scheme===1?1.232:1.345
  plate(trim,x,1.699,.148,1.249,1.823,.098,.047)
  box(gun,x,1.663,.191,.872,1.569,.046)
  for(const s of pair){
    const u=x+s*.545
    const rail=x+s*.481
    // Each guide slides through the two keeper blocks on its carriage.
    box(shell,u,1.721,.401,.12,1.817,.469)
    box(resin,u,1.718,.628,.04,1.532,.035)
    box(nickel,rail,1.637,.488,.042,1.619,.062)
    box(steel,x+s*.431,h+.178,.406,.063,.513,.501)
    box(trim,x+s*.423,h+.306,.66,.091,.244,.064)
    for(const y of [h+.008,h+.336]){
      box(aluminium,x+s*.462,y,.491,.109,.086,.147)
      bolt(x+s*.428,y,.6565)
    }
    // Drive axis lands on the shaft plate. The upper roller is proud
    // of the guard so the black supply and return tracks can be read.
    const v=x+s*.355
    rod(steel,[v,2.331,.184],[v,2.331,.427],.107,14)
    rod(ice?oxideRed:bronze,[v,2.331,.421],[v,2.331,.461],.094,13)
    rod(nickel,[v,2.331,.452],[v,2.331,.485],.039,8)
    for(const d of pair){
      const a=v+d*.094
      const low=d===s?h+.312:.913
      box(seal,a,(low+2.332)*.5,.382,.021,2.341-low,.069)
      if(d!==s){
        rod(aluminium,[a,1.013,.151],[a,1.013,.421],.071,12)
        rod(seal,[a,1.013,.397],[a,1.013,.437],.033,8)
      }
    }
    if(fine){
      t.band(steel,at(v,2.331,.444),.008,.026,.08,.067,.003,18,ahead)
      for(const y of [1.063,2.251]){
        box(shell,u,y,.649,.076,.13,.048)
        bolt(u,y,.673,.015)
      }
      for(let j=0;j<5;j++)box(aluminium,x+s*.145,1.132+.234*j,.216,.133,.013,.016)
    }
  }
  box(steel,x,h-.041,.487,.926,.095,.589)
  box(trim,x,h-.064,.776,.909,.088,.045)
  box(nickel,x,h-.056,.8,.746,.025,.011)
  for(const s of pair)box(ice?mint:amber,x+.401*s,h-.065,.799,.037,.041,.011)
  if((p.index+p.scheme)%2)mailBag(b,x,h)
  else tote(b,x,h)
  // Interlocked split guard retracts above the parcel. The strip
  // beneath its teeth casts a warm line on the carrier.
  box(steel,x,2.551,.411,1.238,.156,.537)
  box(shell,x,2.55,.686,1.177,.117,.057)
  box(ice?cold:opal,x,2.472,.538,.894,.028,.158)
  box(resin,x,2.541,.716,.456,.081,.023)
  for(let j=0;j<3;j++)box(j===p.scheme?mint:zinc,x+(j-1)*.113,2.548,.729,.071,.028,.013)
  if(fine){
    for(let j=-2;j<=2;j++)box(iron,x+.167*j,2.432,.647,.132,.109,.038)
    for(const s of pair)bolt(x+s*.487,2.562,.7145,.015)
  }
}

const iron=metal.enamel(0x798585)
