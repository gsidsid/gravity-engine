import type { PortTheme } from '../../berths/reserve'
import { type Plate, enamel, insert, lamp, line, pearl, resin, steel, vertical } from './plate'

// Fictional retail packing. The clear neck, foil crimp, patterned tear
// strip and the stepped glass heel stay readable through the outer sleeve.
function ampoule(p:Plate,x:number,y:number,z:number,r:number) {
  const {t,rim,path,ribbon}=p
  const base:[number,number,number]=[x,y,z]
  t.loft(insert,[
    [-2.33*r,.76*r,.76*r,.34*r],
    [-2.09*r,r,r,.5*r],
    [1.08*r,r,r,.5*r],
    [1.67*r,.41*r,.41*r,.21*r],
    [2.11*r,.41*r,.41*r,.21*r],
  ],base,vertical)
  t.loft(steel,[[-2.24*r,.67*r,.67*r,.31*r],[-2.06*r,.85*r,.85*r,.42*r],
    [.39*r,.85*r,.85*r,.42*r]],base,vertical)
  ribbon(pearl,x,y-.94*r,z,2.09*r,1.21*r,2.09*r,.53*r)
  ribbon(enamel,x,y-1.61*r,z,2.06*r,.13*r,2.06*r,.51*r)
  ribbon(line,x,y+1.91*r,z,1.16*r,.21*r,1.16*r,.35*r)
  t.loft(resin,[[2.01*r,.61*r,.61*r,.36*r],[2.58*r,.61*r,.61*r,.36*r],
    [2.68*r,.51*r,.51*r,.29*r]],base,vertical)
  ribbon(lamp,x,y+2.19*r,z,1.27*r,.13*r,1.27*r,.36*r)
  for(let j=0;j<12;j++){
    const q=(j%3-1)*r*.19,side=Math.floor(j/3)
    const a=side*Math.PI*.5,u=Math.cos(a),v=Math.sin(a)
    t.box(steel,[x+.61*r*u+q*v,y+2.44*r,z+.61*r*v+q*u],[r*.093,r*.23,r*.093])
  }
  for(const side of [-1,1]) {
    const a=x+r*side
    path([[a,y-2.08*r,z],[a,y+1.07*r,z],[x+.419*r*side,y+1.67*r,z],
      [x+.419*r*side,y+1.88*r,z]],.64,1.29)
    const v=z+side*r*1.053
    for(let i=0;i<6;i++) {
      const h=(i%4===0?.45:.27)*r
      t.box(i===1?lamp:resin,[a+side*.012*r,y+(-.14+i*.174)*r,z-r*.23+h*.5],[.039*r,.039*r,h])
    }
    t.box(line,[a+side*.049*r,y-.94*r,z],[.025*r,.66*r,.48*r])
    for(let i=0;i<3;i++)
      t.box(i===0?enamel:pearl,[a+side*.065*r,y+(-.75-i*.17)*r,z],[.021*r,.082*r,.35*r])
    // Split aster: the two halves follow the folded paper.
    t.box(resin,[x,y-.94*r,v],[.73*r,.2*r,.022*r])
    for(const sign of [-1,1])
      t.box(resin,[x,y-.94*r+sign*.243*r,v],[.2*r,.26*r,.021*r])
    path([[x-.31*r,y-.94*r,v],[x+.31*r,y-.94*r,v]],.44,.68,.82)
  }
  for(const q of [-2.015,.95])
    rim(x,y+r*q,z,r,r,.5*r,.43,1.16,0,vertical)
  rim(x,y+r*2.19,z,.64*r,.64*r,.36*r,.61,1.54,1,vertical)
}

// Printed returnable pouch. The distinct card, carrier folds and
// interrupted register marks follow the film all the way around the pack.
function packet(p:Plate,x:number,y:number,z:number,w:number,h:number) {
  const {t,rim,cover,path}=p
  const a=w*.5,b=h*.5
  t.loft(pearl,[[-2.1,a-1,b-1,2.6],[-.8,a,b,3.4],[.8,a,b,3.4],[2.1,a-1,b-1,2.6]],
    [x,y,z],[[0,0,1],[1,0,0],[0,1,0]])
  for(const side of [-1,1]){
    const f=z+2.18*side
    cover(enamel,x,y+h*.35,f,w-2.7,h*.131,.26,.61)
    cover(resin,x,y-h*.302,f,w-3.21,h*.24,.28,1.42)
    const edge=z+2.36*side
    for(let i=0;i<6;i++)t.box(i<3?pearl:resin,[x-a+4+i*1.89,y+h*.35,edge],[1.02,.064*h,.18])
    for(let i=0;i<4;i++){
      const v=y+h*(.172-i*.072)
      t.box(steel,[x+a-3,v,z+2.214*side],[i===0?2.36:1.67,.021*h,.35])
      t.box(line,[x-a+3,v,z+2.214*side],[i===0?2.36:1.67,.021*h,.35])
    }
    t.box(resin,[x+w*.204,y+h*.35,edge],[w*.31,.019*h,.14])
    t.box(enamel,[x,y-h*.438,z+2.13*side],[w*.65,1.07,.21])
    for(const d of [-1,1])
      t.beam(steel,[x+a*d*.87,y-h*.374,edge],[x+a*d*.87,y-h*.232,edge],.56,.48)
    for(let j=0;j<7;j++)
      t.box(j===3?lamp:line,[x+(j-3)*w*.093,y-h*.303,f+.18*side],
        [w*(j===1||j===5?.046:.021),h*(j<5?.136:.11),.12])
    const q=y+.04*h
    cover(steel,x,q,f,w*.59,w*.61,.33,.136*w)
    t.box(pearl,[x,q,f+.27*side],[w*.29,w*.085,.31])
    for(const s of [-1,1])
      t.box(pearl,[x,q+s*w*.111,f+.27*side],[w*.085,w*.113,.31])
    path([[x-w*.18,q,f+.41*side],[x+w*.18,q,f+.41*side]],.73,.88,.07)
    path([[x,q-w*.18,f+.41*side],[x,q+w*.18,f+.41*side]],.73,.88,.07)
    path([[x-a+2,y+h*.35,f],[x+a-2,y+h*.35,f]],.84,1.27,1)
  }
  rim(x,y,z,a,b,3.4,.58,1.18)
}

export function clinic(p:Plate,theme:PortTheme,foil:boolean) {
  const {t,cover,ribbon,rim,path}=p
  const cold=theme==='ice',dry=theme==='badlands'
  if(!foil) {
    if(cold) {
      // A single large ampoule, hard end caps and a slotted thermal case.
      ampoule(p,0,-1,0,14.3)
      ribbon(resin,0,-36.2,0,41,8.2,39,8)
      ribbon(line,0,-40.4,0,36,1.3,34,7)
      ribbon(pearl,0,36.2,0,40,10.9,38,6)
      for(const d of [-1,1]){
        t.loft(steel,[[-35,7,4,2.3],[-18,7,4,2.3],[0,5,4,2.3],[23,5,4,2.3],
          [33,8,5,2.3]],[d*19.6,0,0],vertical)
        for(const f of [-1,1]){
          const u=14.46*d
          t.beam(enamel,[u,-34,f*14.6],[u,-7,f*14.6],5.3,4.4,.7)
          t.beam(enamel,[u,21,f*14.6],[u,34,f*14.6],5.3,4.4,.7)
        }
        path([[d*18,-36,13],[d*22,-32,9],[d*22,32,9],[d*18,36,13]],.75,1.3,1)
      }
      for(const h of [-37,40])rim(0,h,0,19,20.5,6,.81,1.26,.25,vertical)
    } else if(dry) {
      // Abrasion guards bridge a narrow sealed flask and the shade card.
      packet(p,-17,0,-4,34,74)
      ampoule(p,20,-3,3,11.6)
      for(const q of [-1,1]){
        t.beam(steel,[-4.17,q*23,-5.39],[7.11,q*23,-5.39],2.47,1.83,.28)
        t.beam(steel,[6,-30,3+q*9],[6,29,3+q*9],2.2,2.6,.62)
        t.beam(line,[34,-30,3+q*9],[34,29,3+q*9],2.2,2.6,.62)
        ribbon(resin,20,q*30,3,32,6,30,5.7)
        rim(20,q*30,3,15,16,5.7,.76,1.22,.12,vertical)
      }
      for(let i=0;i<5;i++){
        const y=6+i*4.22
        t.beam(enamel,[6,y,16.19],[34,y,16.19],2.1,2.36,.31)
        for(const x of [6,34])t.beam(line,[x,y,12],[x,y,16.8],1.52,1.86)
      }
    } else {
      // The alpine carton is opened at the front. The second flask is
      // staggered in its pressure formed tray, both labels visible.
      cover(resin,0,-1,-14,57,79,4.9,7.6)
      for(const d of [-1,1]){
        t.beam(line,[d*20,-34,-17],[d*20,27,-17],3.76,2.33,.41)
        for(const k of [-1,1]){
          t.beam(steel,[d*10,k*29,-15],[d*10,k*29,-6],4.19,5.78,.53)
          t.beam(pearl,[d*25,k*25,-11],[d*25,k*25,-1],4.13,2.29,.41)
        }
      }
      rim(0,-1,-11.5,28.5,39.5,7.6,.64,1.17)
      for(const d of [-1,1]){
        ampoule(p,d*13.2,d*3,1,11.5)
        t.beam(steel,[d*27,-31,-11],[d*27,30,-11],4.73,5.64,.52)
        ribbon(pearl,d*13.2,-29+d*3,1,25,7.3,27,4)
        ribbon(enamel,d*13.2,30+d*3,1,22.6,5,26,6)
        path([[d*23,30+d*3,11],[d*20,30+d*3,14],[d*6,30+d*3,14],[d*3,30+d*3,11]],.74,1.22,1)
      }
    }
    return
  }
  if(cold) {
    packet(p,6,0,0,43,68)
    // Reinforced perimeter with recessed thermal breaks at the spine.
    for(const d of [-1,1]){
      t.beam(steel,[-19,d*34,0],[21,d*34,0],7.3,11.2,.83)
      t.beam(pearl,[-22,d*3,0],[-22,d*32,0],8.8,10.1,.75)
      t.beam(resin,[-25,d*18,0],[-30,d*18,0],15.1,12.8,.72)
    }
    t.beam(enamel,[29,-26,-1],[29,26,-1],3.83,8.7,.91)
    rim(4,0,0,29,38,4,.65,1.17,.12)
  } else if(dry){
    packet(p,-15,0,-6,39,69)
    for(const d of [-1,1])
      t.beam(steel,[.25,d*26,-6],[.25,d*26,4],4.26,3.86,.52)
    packet(p,14,-3,4,42,62)
    for(const d of [-1,1]){
      t.beam(steel,[-33,d*31,-6],[-2,d*31,-6],4.28,6.4,.6)
      t.beam(resin,[-4,-4+d*27,4],[33,-4+d*27,4],4.11,6.2,.7)
    }
  } else {
    packet(p,-10,1,-2,46,78)
    ampoule(p,24,1,1,8.44)
    for(const d of [-1,1]){
      ribbon(steel,22,d*21,1,24,3.41,19,5)
      path([[10,d*21,3],[14,d*21,9],[30,d*21,9]],.52,1.12,.67)
    }
  }
}
