// Entry sill for the contamination gates. All three sit on the same two
// floor sleeves. Walking level is 144 mm above the host slab. The centre
// metre stays clear, including clamps, indicator strips and both ramps.
import { add, Y, type V } from '../../../vessel/geometry'
import { metal, formedTube } from '../../../port/metalwork'
import { alloy, carbon, front, seal, shade, sides, socketHead, steel } from '../form.ts'
import { scuff } from '../wear.ts'
import {
  type Bench, black, bronze, dim, dust, frost, gum, iron, oiled, ox, slate, wall,
} from './fixtures.ts'

const trench=metal.grit(0x353736)
const slick=metal.ceramic(0x556260)
const bank=metal.enamel(0x4e5750)
const rubber=metal.elastic(0x2c3331)
const hearth=metal.satin(0x625e51)

export function scour(b:Bench){
  const {g,theme,fine}=b
  const finish=theme==='alpine'?bank:theme==='ice'?slick:hearth
  // Open collection tray below the walk. Ramps overlap its nose but do
  // not cross the top of the clean side or the dirty side.
  g.box(trench,[0,.029,0],[1.471,.058,1.827],.008)
  for(const s of sides){
    const x=s*.641
    g.box(black,[x,.083,0],[.227,.106,1.823],.006)
    g.box(finish,[x,.127,0],[.194,.034,1.808],.005)
    for(const t of sides){
      const p:V=[x,.145,t*.776]
      g.box(seal,p,[.087,.008,.185],.004)
      g.box(s<0?dim:frost,add(p,[0,.005,0]),[.024,.005,.152],.002)
      if(fine){
        for(let j=0;j<5;j++)g.box(iron,add(p,[0,.007,(j-2)*.024]),[.031,.003,.006])
        for(const u of sides)socketHead(g,add(p,[.032*u,.004,.081*t]),Y,.005)
      }
    }
    const threshold:V=[0,.001,0]
    const direction=s===1?front:wall
    g.loft(iron,[
      [.912,.749,.071,.006,0,.071],[1.008,.737,.071,.005,0,.071],
      [1.429,.689,.014,.004,0,.014],[1.511,.646,.006,.002,0,.006],
    ],threshold,direction)
    const n=fine?13:6
    for(let j=0;j<n;j++){
      const u=(j+.5)/n,z=1.008+.421*u
      const y=.143-.114*u
      g.box(j===0?ox:theme==='ice'?rubber:slate,[0,y,z*s],[1.174,.009,.015],.002)
      if(fine&&j%3===0)scuff(g,[-.173,y+.0045,z*s],[-.017,y+.0045,z*s],Y,.009,5+j,dust)
    }
    if(fine){
      for(let j=0;j<5;j++){
        const u=j/5
        socketHead(g,[s*.713,.144,-.868+u*1.63],Y,.009)
        for(const t of sides)socketHead(g,[.632*t,.143-.114*u,s*(1.008+.421*u)],Y,.007)
      }
    }
  }
  if(theme==='alpine')drain(b)
  else if(theme==='ice')radiant(b)
  else shaker(b)
}

function drain(b:Bench){
  const {g,fine}=b
  // Debris screen divides into two lift-out halves. The round crossbars
  // hold it together above the slotted channel and the return pipes.
  const n=fine?19:10
  for(const z of [-.74,-.44,-.03,.389,.71]){
    g.pipe(oiled,[-.542,.079,z],[.543,.079,z],.023,fine?12:6)
  }
  for(let i=-n;i<=n;i++){
    const w=.518/(n+.5)
    const u=i*w
    g.box(i===8?oiled:iron,[u,.117,0],[w*.574,.054,1.811],.003)
    if(!fine)continue
    for(const s of sides){
      g.box(i%4===0?bronze:shade(steel,.76),[u,.144,s*.534],[w*.511,.004,.016])
    }
    if(i%3===0)scuff(g,[u,.144,-.266],[u+.001,.144,.115],Y,.008,78+i)
  }
  if(!fine)return
  for(const s of sides){
    g.pipe(bronze,[s*.247,.073,-.903],[s*.247,.073,.904],.018,14)
    for(let i=-7;i<=7;i++)g.pipe(iron,[s*.224,.072,i*.114],[s*.274,.072,i*.114],.016,10)
  }
}

function radiant(b:Bench){
  const {g,fine}=b
  // Insulated trays can be individually lifted without taking the
  // tracing loop off-line. The steel return is visible between mats.
  g.box(iron,[0,.081,0],[1.074,.076,1.796],.005)
  for(let i=-2;i<=2;i++){
    const z=i*.364
    g.box(i===1?gum:rubber,[0,.123,z],[1.048,.042,.343],.009)
    for(const s of sides)g.box(black,[s*.482,.135,z],[.029,.022,.317],.004)
    for(let j=-2;j<=2;j++){
      g.box(i===2&&j===2?dust:slate,[0,.143,z+j*.061],[.869,.006,.023],.001)
      if(!fine)continue
      for(let t=-7;t<=7;t++)g.box(rubber,[t*.056,.146,z+j*.061],[.039,.003,.014])
    }
    if(!fine)continue
    for(const s of sides)for(const t of sides){
      socketHead(g,[s*.482,.146,z+t*.12],Y,.008)
    }
    if(i===2)continue
    g.pipe(alloy,[-.551,.119,z+.182],[.554,.119,z+.182],.009,9)
    g.pipe(bronze,[-.552,.124,z+.182],[.558,.124,z+.182],.004,7)
  }
}

function shaker(b:Bench){
  const {g,fine}=b
  for(const s of sides){
    g.box(carbon,[s*.461,.086,0],[.093,.081,1.791],.007)
    g.box(iron,[0,.091,s*.699],[.975,.065,.153],.008)
    // Flexible under-deck dust traps. Only the high spots carry a shoe.
    const path:V[]=[[s*.422,.064,-.855],[s*.383,.066,.518],[s*.291,.061,.678],[s*.216,.068,.571]]
    formedTube(g,seal,path,.026,.054,fine?11:6)
  }
  const n=fine?13:7
  for(let i=-n;i<=n;i++){
    const pitch=.912/(n+.58)
    g.loft(i===-2?oiled:hearth,[
      [-.49,.022,.336*pitch,.003],[0,.022,.373*pitch,.003,0,.202*pitch],
      [.49,.022,.336*pitch,.003],
    ],[0,.122,i*pitch])
    if(!fine)continue
    for(const s of sides){
      socketHead(g,[.461*s,.144,i*pitch],Y,.007)
      scuff(g,[s*.082,.144,i*pitch+.007],[s*.301,.144,i*pitch+.003],Y,.008,3+i,bronze)
    }
  }
}
