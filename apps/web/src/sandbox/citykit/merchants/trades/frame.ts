import { indoors } from '../shelter'
import { type Rig, chalk, ebony, flint, grout, gun, jade, linen, oak, oil, oxide, putty, soot, steel } from './kit'
import { storeWindows } from './storeWindows'
import { storeEntry } from './storeEntry'
import { storeBack } from './storeBack'

// Tile grid stays inside the room, staggered plank ends in the softer
// trades. No skin under the sill or on the public pavement.
function floor(b:Rig){
  const {box,p,fine,dry}=b
  const {w,depth:d,use}=p
  const wood=use==='audio'||use==='cloth'||use==='press'
  const tile=wood?(use==='audio'?ebony:oak):use==='instrument'?flint:dry?oxide:steel
  box(fine?grout:tile,w*.5,.009,d*.49,w-.041,.018,.967*d)
  if(!fine)return
  const n=wood?6:4
  const pitch=(d-.124)/n
  for(let j=0;j<n;j++){
    const z=.061+pitch*(j+.5),interval=wood?2.317:d*.39
    const offset=wood?[0,.45,.79][j%3]:0
    const m=Math.ceil((w-.144)/interval)
    const span=(w-.144)/m
    for(let i=0;i<m+(offset?1:0);i++){
      const a=Math.max(0,i-offset),q=Math.min(m,i+1-offset)
      box(tile,.072+span*(a+q)*.5,.0188,z,(q-a)*span-.012,.009,pitch-.009)
    }
  }
}

function lining(b:Rig) {
  const {box,fine,p,ice,dry,wall,field}=b
  const {depth:d,w,use}=p
  const liner=use==='instrument'?linen:use==='press'?oak:use==='cloth'?chalk:
    use==='florist'?jade:use==='audio'?oil:use==='grocer'?putty:steel
  const cap=ice?steel:dry?oxide:wall
  box(grout,w*.5,2.543,.027,w-.008,5.067,.104)
  box(liner,w*.5,1.592,.089,w-.063,3.131,.044)
  box(cap,w*.5,3.235,d*.5,w+.044,.151,d+.117)
  box(soot,w*.5,3.176,d+.029,w-.011,.085,.122)
  box(ice?flint:dry?oxide:gun,w*.5,4.054,.215,w-.083,1.879,.338)
  for(const v of [0,w]){
    box(cap,v,1.622,d*.491,.132,3.203,d*.974)
    box(field,v,3.97,.31,.146,1.588,.527)
    if(fine)box(wall,v,1.615,d*.467,.185,3.065,d*.906)
  }
  if(fine){
    const n=Math.floor(w/1.45)
    for(let i=1;i<n;i++)if(Math.abs(w*i/n-p.door)>.83)
      box(grout,w*i/n,1.639,.11,.019,3.009,.013)
  }
}

export function frame(b:Rig){
  indoors(b.g,()=>floor(b))
  lining(b)
  storeWindows(b)
  storeEntry(b)
  indoors(b.g,()=>storeBack(b))
}
