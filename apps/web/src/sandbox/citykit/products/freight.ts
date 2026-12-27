import type { PortTheme } from '../../berths/reserve'
import { type Plate, enamel, lamp, line, pearl, resin, steel, vertical } from './plate'

function seal(p:Plate,x:number,y:number,z:number,side:number) {
  const {t,cover,path}=p
  cover(resin,x,y,z,9,15.7,1.72,1.09)
  cover(steel,x,y+1.9,z+side*.86,7.9,10.83,1.94,1.81)
  cover(enamel,x,y+2.48,z+side*1.94,5.74,4.03,.91,.93)
  t.beam(line,[x-3.4,y-3.12,z+side*2.12],[x+3.4,y-3.12,z+side*2.12],2.44,2.24,.31)
  t.box(lamp,[x,y+3.1,z+side*2.45],[4.2,.78,.48])
  path([[x-3.5,y-3,z+side*3.26],[x+3.5,y-3,z+side*3.26]],.57,1.32,1)
}
function sealCard(p:Plate,x:number,y:number,z:number,d:number) {
  const {cover,path,t}=p
  cover(pearl,x,y,z,19.9,14.11,.74,1.46)
  cover(resin,x,y,z+d*.44,18.76,12.4,.49,1.25)
  // The restricted-sales emblem is a closed lock, never an open case.
  cover(enamel,x-3.8*d,y-1.73,z+d*.79,6.9,5.8,.67,.64)
  const at=x-3.8*d,f=z+d*1.13
  for(const s of [-1,1])
    t.box(line,[at+s*2.05,y+2.17,f],[1.18,3.93,.58])
  t.box(line,[at,y+4.15,f],[5.46,1.13,.61])
  path([[at-2.05,y+.37,f],[at-2.05,y+4.1,f],[at+2.05,y+4.1,f],[at+2.05,y+.37,f]],.53,1.16)
  for(let i=0;i<5;i++)
    t.box(i===4?lamp:pearl,[x+d*(1.62+1.27*i),y,z+d*.904],[i===1?.99:.53,i===0?5.7:8.12,.51])
}
function grip(p:Plate,x:number,y:number,z:number,side:number) {
  const {t,path}=p
  const a=x+side*2.28
  t.box(resin,[x,y,z],[2.32,12.87,20.48],.61)
  for(const k of [-1,1])t.box(steel,[x+side*1.78,y,z+k*7.46],[4.78,7.93,4.26],1.21)
  t.beam(line,[a,y,z-7.33],[a,y,z+7.33],2.42,3.21,.47)
  path([[a,y,z-6.57],[a,y,z+6.57]],.57,1.12)
}

function casework(p:Plate,theme:PortTheme) {
  const {t,ribbon,cover,rim,path}=p
  const polar=theme==='ice',hot=theme==='badlands'
  t.loft(resin,[[-22,15.64,35.74,4.8],[-18,19.64,39.74,6.66],
    [8,19.64,39.74,6.66],[9.52,18.12,38.22,6.27]], [0,0,0],vertical)
  ribbon(line,0,10,0,76,1.7,36,6)
  ribbon(steel,0,13.44,0,81.94,5.62,39.92,6.33)
  t.loft(hot?enamel:pearl,[[16.08,19.4,40.68,6],[20.7,14.78,36.06,4.92]], [0,0,0],vertical)
  ribbon(resin,0,20.86,0,62,1.27,21.99,3.7)
  // Folded lift bail with two pivot wells and alternating hard stops.
  if(!hot){
    for(const side of [-1,1]) {
      t.box(steel,[side*13.78,21.9,-3.9],[8.7,2.41,6.74],.62)
      t.pipe(resin,[side*9.23,22.99,-4.2],[side*18.36,22.99,-4.2],1.52,10)
      t.beam(line,[side*13.78,22.71,-4.2],[side*13.78,22.71,4.4],2.27,2.83,.54)
    }
    t.beam(enamel,[-13.78,22.71,4.61],[13.78,22.71,4.61],3.46,2.85,.51)
    path([[-13.78,23,-4.2],[-13.78,23,4.6],[13.78,23,4.6],[13.78,23,-4.2]],.54,1.19,.51)
  }
  for(const side of [-1,1]){
    grip(p,39.62*side,-4,0,side)
    const z=19.47*side
    cover(steel,0,-5.44,z,52.11,17.51,1.39,2.96)
    sealCard(p,0,-6.66,20.41*side,side)
    for(const sign of [-1,1]){
      const a=sign*12.4
      t.box(resin,[a,8.2,z],[7.46,6.26,2.84],.58)
      for(let j=0;j<3;j++)
        t.box(j===2?lamp:steel,[a+(j-1)*1.73,8.46,z+side*1.43],[.81,3.22,.48])
      t.box(resin,[a,-13.44,z],[5.53,2.42,2.33],.39)
      seal(p,sign*23,9.08,side*20.3,side)
      cover(enamel,sign*14.84,-5.66,20.56*side,4.23,13.86,1.26,1.11)
      t.beam(line,[sign*31,-17,z],[sign*31,16.11,z],4.96,3.81,.69)
      path([[sign*31,-16,z+2.44*side],[sign*31,16,z+2.44*side]],.57,1.23,.97)
    }
    t.beam(pearl,[-27,21.64,side*9],[27,21.64,side*9],2.63,2.9,.56)
  }
  if(polar){
    // Insulated skids and a sealed saddle with load-transfer plates.
    for(const k of [-1,1]){
      const x=k*30
      t.loft(pearl,[[-26,22,7,3.1],[-21.4,22,7,3.1],[-16,18,5.5,2.4]],
        [x,0,0],vertical)
      for(const s of [-1,1]){
        t.beam(steel,[x,-21,s*21],[x,18,s*21],6.19,4.8,.81)
        t.beam(enamel,[x,-20,s*22.86],[x,13,s*22.86],3.31,2.46,.5)
      }
      t.beam(steel,[x,21,-19.8],[x,21,19.8],7.23,4.51,.73)
    }
  } else if(hot) {
    // Deep dust lips with discrete impact shoes on the corners.
    for(const k of [-1,1]){
      t.beam(steel,[k*33,22,-13],[k*33,22,13],5.97,5.38,.69)
      for(const s of [-1,1]){
        const x=k*37.68,z=s*16.36
        t.beam(enamel,[x,-17,z],[x,13,z],7.22,8.33,1.43)
        ribbon(steel,x,-19.92,z,11.1,7.12,12.2,3.59)
      }
    }
    for(let i=0;i<6;i++)t.box(steel,[i*8.26-20.65,22.23,0],[4.69,2.82,14.33],.54)
  } else {
    // A skeletal sling frame surrounds all four handling points.
    for(const k of [-1,1]){
      const x=k*35.2
      for(const d of [-1,1]){
        t.beam(steel,[x,-21,d*18],[x,14,d*18],5.17,5.76,.72)
        t.beam(line,[x,-21,d*19],[x-k*8,-21,d*19],3.58,4.31,.37)
      }
      t.beam(enamel,[x,15,19],[x,15,-19],4.61,5.11,.64)
      t.beam(steel,[x,-22,19],[x,-22,-19],4.22,4.68,.67)
    }
  }
  for(const y of [-17,13.94])rim(0,y,0,20.3,41.35,6.6,.68,1.51,y<0?.16:.85,vertical)
}

function locker(p:Plate,theme:PortTheme) {
  const {t,cover,ribbon,path,rim}=p
  const hot=theme==='badlands',polar=theme==='ice'
  // A tall bonded locker, weighing on its own skids. Deep split doors
  // and inboard grips are separate from the disposable freight seal.
  ribbon(steel,0,0,0,52,73,38,7)
  ribbon(resin,0,36.7,0,51,4.6,37,6.6)
  ribbon(steel,0,39.12,0,40,1.69,26,4.18)
  for(const k of [-1,1]){
    t.pipe(resin,[9*k,40.39,-9],[9*k,40.39,9],1.36,10)
    t.beam(line,[9*k,40.68,-7],[0,40.68,-7],2.37,1.86,.39)
    t.beam(enamel,[9*k,40.68,7],[0,40.68,7],2.34,1.89,.46)
  }
  rim(0,40,0,13,20,4.18,.62,1.19,.17,vertical)
  for(const d of [-1,1]){
    t.beam(resin,[d*16,-37,-19.47],[d*16,-37,19.47],8.06,5.87,.72)
    for(const side of [-1,1]){
      const x=d*12.28,z=side*19.44
      cover(polar?pearl:resin,x,0,z,22.98,66,2.27,3.72)
      cover(steel,x,7.28,z+side*1.36,18.89,43.62,1.97,2.85)
      for(let j=0;j<4;j++){
        const v=z+side*2.53
        t.beam(j===3?line:resin,[d*5.4,-9+j*2.35,v],[d*14,-9+j*2.35,v],1.13,1.47,.31)
      }
      cover(resin,d*12.44,16.09,z+2.47*side,5.37,16.39,1.47,1.6)
      t.beam(line,[d*12.44,10.22,z+3.42*side],[d*12.44,21.96,z+3.42*side],1.98,2.17,.31)
      t.beam(enamel,[d*18,-24,z+2.32*side],[d*18,26,z+2.32*side],2.88,2.76,.53)
      for(const y of [-27,26])t.box(line,[d*22.8,y,side*17.11],[5.74,6.3,9.48],.83)
      path([[x,30,z+side*1.23],[d*20,30,z+side*1.23],[d*22,28,z+side*1.23],
        [d*22,-30,z+side*1.23]],.74,1.31,.15)
    }
    sealCard(p,0,-18,d*21.81,d)
    seal(p,0,13.02,d*22.29,d)
    if(polar){
      for(const y of [-18.6,10.6])cover(pearl,d*25,y,0,10.2,27,32,3.58)
      t.beam(enamel,[d*29,-26,0],[d*29,22,0],2.56,6.91,.64)
    } else if(hot) {
      for(let j=0;j<8;j++)t.box(enamel,[d*26,j*7.47-25,0],[8.12,4.85,28.71],1.03)
    } else {
      for(const k of [-1,1]){
        t.beam(steel,[d*(29+k*.26),8,k*12],[d*(29+k*.26),26,0],3.37,3.36,.77)
        t.beam(steel,[d*28,-32,k*12],[d*28,30,k*12],5,6.6,.67)
        t.beam(line,[d*(29+k*.26),-27,k*12],[d*(29+k*.26),-3,-k*12],3.24,3.67,.83)
      }
    }
  }
  for(const y of [-32,33]){
    ribbon(enamel,0,y,0,55,3.3,44,5.68)
    rim(0,y,0,22,27.5,5.68,.71,1.48,.98,vertical)
  }
}

export function locked(p:Plate,theme:PortTheme,vault:boolean){
  if(vault)locker(p,theme)
  else casework(p,theme)
}
