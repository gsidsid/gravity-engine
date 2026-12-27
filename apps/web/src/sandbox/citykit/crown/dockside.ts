import { metal } from '../../port/metalwork'
import { type Shop, sides, iron, zinc, charcoal, seal, cast, caution, steel } from './shop'
import { store } from './cargo'
import { type Landing, paving } from './landing'

// A flush cargo lift beside the deck. The field and the lift share a butt
// joint at u=-width/2, so surface checks can follow both handling rails
// onto the deck without clipping a raised sill.
function transfer(a:Shop,d:Landing,left:number,right:number) {
  const { h, block, near, lod }=a
  const { z,gate,track,medical }=d
  const u=(left+right)*.5,l=right-left,top=h-.617,table=left+(medical?3.968:3.414)
  const x=(table+left)*.5
  block(a.seam,x,top*.5,z,table-left-.23,top,gate-.193)
  block(iron,table+(right-table)*.5,top-.215,z,right-table+.38,.431,gate-.417)
  if(!lod) {
    block(zinc,u,h-.3085,z,l,.617,gate)
    block(iron,right-.79,top*.5,z,1.293,top,gate-.356)
    return
  }
  block(iron,right-.731,top*.5,z,1.248,top,gate-.5)
  const b=gate*.5
  for(const s of sides){
    const edge=z+b*s
    const arm=right-1.067
    a.bar(cast,[table-.296,.596,edge-s*.341],[arm+.336,top-.299,edge-s*.341],.328,.277)
    block(a.paint,u,top+.159,edge-s*.059,l,.334,.118)
    block(steel,u,top+.313,edge-s*.028,l-.126,.097,.162)
    if(!near)continue
    block(charcoal,u,top+.19,edge,l-.184,.149,.066)
    for(let i=0;i<6;i++) {
      const q=left+(.5+i)*l/6
      block(i%3?a.band:caution,q,top+.187,edge+s*.027,.219,.116,.061)
    }
    // Guide channel on each side of the lift carriage.
    for(const q of [left+.206,table-.209]){
      block(iron,q,top*.5,edge-s*.09,.214,top-.076,.223,.035)
      block(steel,q,top*.51,edge,.097,top-.293,.161)
    }
  }
  const cover=h-.284
  // Expose only the four vertical edges of the top plate. Its wear surface
  // and removable rollers are cut into adjacent pieces at deck height.
  const { g,at }=a
  const lo=z-b,hi=z+b
  const rim=[at(left,cover,lo),at(right,cover,lo),at(right,cover,hi),at(left,cover,hi)]
  g.face(rim,iron,[0,-1,0])
  for(let i=0;i<4;i++){
    const v=rim[i],p=rim[(i+1)%4]
    g.face([v,p,[p[0],p[1]+.284,p[2]],[v[0],v[1]+.284,v[2]]],cast,[p[2]-v[2],0,v[0]-p[0]])
  }
  const tile=paving(a,d)
  const L=left-d.x,R=right-d.x,T=table-d.x
  const marker=medical?metal.stripe(0x9faba6):metal.stripe(0xbc843f)
  const p=medical?.174:.212
  for(const s of sides){
    const y=s*track
    const rail=(u:number,v:number)=>s>0?[u,v]:[-v,-u]
    const [f,F]=rail(track+p,b-.251)
    const [j,J]=rail(b-.251,b)
    tile(iron,L,T,f,F)
    tile(a.seam,T,R,f,F)
    const tags=near?15:7
    for(let i=0;i<tags;i++)tile(i%4===1?seal:marker,L+i*l/tags,L+(i+1)*l/tags,j,J)
    tile(iron,L,R,y-p,y-p*.53)
    tile(iron,L,R,y+p*.53,y+p)
    tile(zinc,L,T,y-p*.53,y+p*.53)
    tile(steel,T,R,y-p*.53,y+p*.53)
  }
  const e=track-p
  tile(charcoal,L,T,-e,e)
  const bays=near?medical?8:19:5
  const step=(R-T)/bays
  for(let i=0;i<bays;i++) {
    const u=T+i*step
    tile(iron,u,u+step*.241,-e,e)
    tile(i%5?zinc:cast,u+step*.241,u+step*.817,-e,e)
    tile(steel,u+step*.817,u+step,-e,e)
  }
}

export function dockside(a:Shop,d:Landing){
  const { medical,z,gate }=d
  const right=d.x-d.width*.5,left=medical?-19.196:-15.628
  transfer(a,d,left,right)
  for(const s of sides){
    const span=medical?s===1?10.76:9.853:s===1?6.742:3.633
    const mid=z+s*(gate*.5+.197+span*.5)
    const l=right-left-.928,x=(left+right)*.5-.088
    const y=medical?s===1?2.863:3.349:s===1?1.845:3.713
    store(a,{x,z:mid,l,d:span,y,s},medical)
  }
}
