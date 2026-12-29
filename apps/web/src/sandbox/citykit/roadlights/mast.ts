import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { cartridge } from './heads'
import { crosshead } from './mastArm'
import { tower } from './mastTower'
import { zincChart } from './zincChart'
import { type Mast, dark, edge, steel, works } from './mastShop'

// The six optical faces are always complete downward quads. The
// Expressway night switch turns the installed lenses into dark glass
// and withdraws their real sources from the atmosphere at dawn.
export function spanLight(g: Works, theme: PortTheme, lod: number, underpass: boolean) {
  const a=works(g,theme,lod,underpass)
  const first=g.g.pos.length/3,flat=g.g.flats.length
  tower(a)
  if(lod)zincChart(g,theme,true,first,flat)
  crosshead(a)
  for(const s of [-1,1])for(let i=0;i<3;i++)bank(a,s,i)
}

function bank(a:Mast,s:number,i:number){
  const {g,t,p,h,lod,ice,dry,near,underpass,lens}=a
  const z=s*[2.48,6.135,9.987][i],outer=i===2
  const x=(i===1?-s:s)*(dry?.235:ice?.133:.181)
  const w=(ice?2.322:dry?2.568:2.484)+(outer?.619:0)
  const depth=[1.393,1.69,2.02][i]
  const y=h-(underpass?2.208:2.559)
  const size=underpass?.534:.797
  const color=ice?p.frame:dry?p.flank:p.rib
  cartridge(g,lod,x,y,z,w,depth,size,lens,color)
  // The isolated mount bridges the driver fins and keys into the
  // lower cross member. The shorter cartridge retains its glass throw.
  const low=y+size-.021
  t.box(p.frame,[x,(low+h-1.162)*.5,z],[1.193,h-1.162-low,.919],lod?.071:0)
  if(!lod)return
  t.box(p.trim,[x,y+size+.061,z],[1.394,.143,1.162],.028)
  t.box(steel,[x,y+size+.322,z],[w*.883,.158,.272],near?.03:0)
  for(const q of [-1,1]){
    const u=x+q*(w*.434)
    t.box(dark,[u,y+size-.112,z],[.169,.294,.746],near?.035:0)
    t.beam(steel,[u,y+size-.043,z],[u-.413*q,y+size+.37,z],.128,.258,near?.027:0)
    if(!near)continue
    t.pipe(edge,[u,y+size-.113,z-.421],[u,y+size-.113,z+.421],.067,8)
    for(const d of [-1,1]){
      t.box(p.frame,[u,y+size-.029,z+d*.339],[.161,.229,.116],.019)
      t.pipe(dark,[u,y+size-.113,z+d*.406],[u,y+size-.113,z+d*.454],.039,6)
    }
  }
}
