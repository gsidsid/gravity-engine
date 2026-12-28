import { type V, Y, X, Z } from '../../../vessel/geometry'
import { type Car, sides, iron, steel, seal, alloy, fibre } from '../../../urban/fleet/schedule'
import { black, wax, cool, bronze, lining, white, obsidian } from './die'

function chair(b:Car, x:number, z:number, front:number) {
  const {t,model,fine}=b
  const shuttle=model===3, estate=model===4
  const leather=model===0?wax:fibre
  const y=shuttle?.977:estate?.763:.702
  const h=shuttle?.503:estate?.481:.371
  if (shuttle) {
    // The chairs sit over the axle crowns. Carry each on an offset
    // pedestal in the central spine, clear of the full steering sweep.
    const u=Math.sign(x)*.351
    t.box(black,[u,.689,z],[.191,.445,.316],.014)
    t.box(iron,[x,.912,z],[.397,.04,.342],.009)
  } else t.box(black,[x,y-.15,z],[.314,.31,.283])
  t.box(leather,[x,y,z],[.454,.111,.439],fine?.039:0)
  t.loft(leather,[
    [0,.185,.071,.039],
    [h*.63,.214,.064,.042,0,-.047*front],
    [h,.174,.043,.029,0,-.079*front],
  ],[x,y,z-.135*front],[Y,X,Z])
  if(!fine)return
  for(const q of sides){
    const y0=y+h
    t.pipe(steel,[x+q*.057,y0-.029,z-.209*front],[x+q*.057,y0+.111,z-.209*front],.011,8)
    t.beam(lining,[x+q*.198,y+.043,z+.111*front],[x+q*.196,y+.142,z-.151*front],.051,.048)
  }
  t.box(leather,[x,y+h+.098,z-.201*front],[.257,.126,.109],.033)
  t.box(iron,[x,y+h*.47,z-.233*front],[.334,h*.553,.042],.015)
}

function control(b:Car) {
  const {t,model,fine}=b
  const estate=model===4, z=estate?.886:.783, y=estate?.969:.855
  t.box(black,[0,estate?.667:.62,z+.021],[.895,estate?.279:.187,.218],.038)
  t.box(fibre,[0,y-.087,z],[1.414,.242,.359],.044)
  t.box(iron,[-.337,y+.014,z-.185],[.429,.151,.096],.024)
  if(!fine)return
  t.box(obsidian,[-.337,y+.019,z-.229],[.381,.118,.028],.011)
  for(let i=0;i<8;i++){
    const rise=[.017,.031,.029,.05,.047,.043,.033,.022][i]
    t.box(i<6?cool:white,[-.477+.039*i,y+rise/2,z-.243],[.021,rise,.005])
  }
  const hub:V=[-.337,y-.034,z-.413]
  t.pipe(steel,[-.337,y-.106,z-.166],hub,.046,12)
  t.box(seal,hub,[.139,.072,.071],.016)
  for(const s of sides){
    const u=hub[0]+s*.132
    t.beam(steel,[hub[0]+s*.027,hub[1],hub[2]],[u,hub[1]-.012,hub[2]],.026,.031)
    t.beam(black,[u,hub[1]-.086,hub[2]-.022],[u,hub[1]+.075,hub[2]+.025],.038,.045,.011)
    t.box(seal,[s*.516,y+.034,z+.014],[.234,.013,.082])
    for(const i of [-1,0,1])t.box(alloy,[s*.516,y+.041,z+.003+.023*i],[.188,.009,.008])
  }
  t.box(iron,[0,y-.178,z-.421],[.219,.188,.651],.043)
  t.box(lining,[0,y-.071,z-.617],[.188,.051,.254],.019)
}

export function salon(b:Car) {
  if(!b.mid)return
  const {t,model,fine}=b
  if(model!==3) {
    control(b)
    for(const s of sides) {
      chair(b,s*.337,.111,1)
      chair(b,s*.337,model===0?-.736:-.844,1)
    }
    return
  }
  // Full-width step between the wheel boxes, narrow aisle past them.
  t.box(fibre,[0,.443,0],[1.504,.096,2.814],.027)
  for(const s of sides) {
    t.box(fibre,[0,.441,s*1.849],[.922,.101,.926],.019)
    for(const q of sides)chair(b,.506*s,1.695*q,-q)
    const u=.507*s
    t.pipe(steel,[u,2.167,-1.911],[u,2.167,1.911],.021,fine?12:8)
    t.box(white,[.251*s,2.242,0],[.061,.097,3.818],.009)
    for(const z of [-.923,.923]){
      t.pipe(bronze,[u,.443,z],[u,2.345,z],.024,fine?12:8)
      if(!fine)continue
      for(const j of [-1,1]){
        const a=z+j*.24
        for(const k of sides)
          t.beam(lining,[u,2.167,a+.016*k],[u,1.984,a+.064*k],.022,.018)
        t.pipe(black,[u,1.984,a-.078],[u,1.984,a+.078],.016,8)
      }
    }
  }
}
