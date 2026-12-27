import { tile } from '../../port/kit'
import { ink, up } from '../../urban/admiralty/works'
import type { Coating, V } from '../../vessel/geometry'
import { octagon, roll, type Plate } from './platen'

/** Plant lives in the dry patch between the outer channel and the
 * skylight. Leave the narrow end plates entirely clear for rigging. */
export function recovery(f: Plate) {
  const {d,back,rear,w,at,key,use}=f
  const span=back-rear
  if(w<41||span<11.6||(use==='operations'&&key%3===1))return
  const count=w>=128&&use!=='platform'?2:1
  for(let i=0;i<count;i++) {
    const u=w*(count===1?key%2?.317:.646:i===0?.213:.731)
    const v=back-span*(i===1?.326:.418)
    const x=Math.min(w*(count>1?.123:.209),d.ice?16.87:13.46)
    const z=Math.min(span*.231,d.ice?5.29:d.dry?8.34:7.43)
    const a=u-x,b=u+x,l=v-z,r=v+z
    const skin: Coating=i===0?d.spine:d.p.frame

    if(d.dry){
      // Duplex dust recovery boxes. The grille lies down inside the
      // return. Each blade terminates in a closed triangular end plate.
      const cut=Math.min(x,z)*.417
      const shoe=octagon(f,a,b,l,r,cut)
      const head=octagon(f,a+.417,b-.417,l+.417,r-.417,cut-.244,.726)
      roll(f,shoe,head,skin,d.lip)
      const left=a+cut,right=b-cut,low=l+cut,high=r-cut
      const base=[at(left,low,.281),at(right,low,.281),at(right,high,.281),at(left,high,.281)]
      for(let j=0;j<4;j++) {
        const q=(j+1)%4,k=j*2
        d.quad(j===0?d.lip:d.p.frame,head[k],head[k+1],base[q],base[j],up)
        d.t.face([head[k+1],head[(k+2)%8],base[q]],ink,up)
      }
      d.g.sheet(tile.vent,0x52423a,base,up)
      const n=d.fine?6:3
      for(let j=0;j<n;j++) {
        const start=left+(right-left)*(j+.208)/n
        const end=start+Math.min(.859,(right-left)*.586/n)
        const p=at(start,low,.281),q=at(start,high,.281)
        const m=at(end,low,.879),t=at(end,high,.879)
        d.quad(j%3===0?d.service:d.lip,p,q,t,m,up)
        const heel=at(end+.167,low,.281),toe=at(end+.167,high,.281)
        d.quad(d.p.frame,m,t,toe,heel,up)
        d.t.face([p,m,heel],ink,[0,0,-1])
        d.t.face([q,t,toe],ink,[0,0,1])
      }
    } else if(d.ice){
      // Heated snow splitter with a central meltwater gutter. Twin
      // ridges leave the outboard carrier free for a removable grate.
      for(const sign of [-1,1]){
        const section=(u: number)=>[
          at(u,v+sign*z*.071),at(u,v+sign*z*.242,.763),at(u,v+sign*z*.518,.913),
          at(u,v+sign*z*.908,.342),at(u,v+sign*z),
        ]
        const start=section(a),finish=section(b)
        const m=[ink,d.lip,skin,d.service]
        for(let j=0;j<4;j++)
          d.quad(m[j],start[j],finish[j],finish[j+1],start[j+1],up)
        d.t.face(start,d.p.frame,[-1,0,0])
        d.t.face(finish,d.p.frame,[1,0,0])
      }
    } else {
      // Valley condensers have folding rain hoods with open returns.
      // The outboard edge of the hood discharges into the rain channel.
      const n=d.fine?5:3
      for(let j=0;j<n;j++) {
        const start=a+(b-a)*j/n
        const width=(b-a)*.896/n
        const section=(q: number): V[]=>[
          at(start,q),at(start+.46,q,.422),at(start+width-.63,q,.976),at(start+width,q),
        ]
        const low=section(l),high=section(r)
        for(let k=0;k<3;k++)
          d.quad(k===1?(j%2?skin:d.lip):ink,low[k],high[k],high[k+1],low[k+1],up)
        d.t.face(low,d.service,[0,0,-1])
        d.t.face(high,d.p.frame,[0,0,1])
      }
    }
  }
}
