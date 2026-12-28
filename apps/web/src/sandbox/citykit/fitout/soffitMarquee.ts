import type { PortTheme } from '../../berths/reserve'
import type { stock } from '../../urban/terminal/profiles'
import { metal } from '../../port/metalwork'
import { type Coating, type Shell, X, Y, Z } from '../../vessel/geometry'
import { brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'

type Mast={t:Shell;theme:PortTheme;id:number;p:(typeof stock)[PortTheme];ink:Coating}
const orange=metal.amber(0xd67930),oxblood=metal.enamel(0x633342)
const blue=metal.enamel(0x253e5a),pine=metal.enamel(0x224f50)

// The first model on screen can be a street silhouette even within
// ten metres. Keep the cabinet door, fuse indicator and weather cap.
// The two street faces share a single battery and an isolator bar.
export function streetCabinet(b:Mast,outline:boolean){
  const {t,id,p,ink,theme}=b
  const cold=theme==='ice',dry=theme==='badlands'
  const colour=id===2?p.frame:id===1?blue:id===3?oxblood:cold?blue:pine
  const trim=id===2?orange:id===0?p.shell:id===3&&cold?steel:brass
  if(outline){
    const w=id===2?1.02:id===1?.79:.862
    t.loft(p.rib,[[0,w,.732,.164],[.174,w,.732,.164]], [0,0,0],[Y,X,Z])
    t.loft(colour,[[.16,.654,.537,0],[.357,.654,.537,0],[.51,.582,.446,0],
      [2.122,.582,.446,0]],[0,0,0],[Y,X,Z])
    t.box(trim,[0,2.126,0],[1.157,.144,.927])
  }
  for(const s of hands){
    t.box(gun,[0,1.241,s*.442],[.887,1.372,.074])
    t.box(cold?p.flank:dry?iron:p.frame,[0,1.244,s*.473],[.788,1.291,.049])
    if(id===0){
      t.box(seal,[0,1.407,s*.497],[.547,.502,.067])
      t.box(ink,[0,1.444,s*.538],[.283,.129,.038])
    }else{
      t.box(felt,[0,.797,s*.503],[.521,.221,.049])
      t.box(steel,[0,1.697,s*.501],[.526,.137,.051])
      t.box(ink,[s*.143,1.694,s*.528],[.132,.044,.019])
    }
    t.box(nickel,[s*.344,1.224,s*.514],[.044,.239,.086])
    if(!outline){
      t.box(steel,[-s*.419,.76,s*.464],[.081,.137,.054])
      t.box(steel,[-s*.419,1.742,s*.464],[.081,.137,.054])
      if(id>0)for(let i=-1;i<=1;i++)
        t.box(nickel,[0,.8+i*.063,s*.531],[.473,.024,.03])
    }
  }
}

// ARC's twin load rails fit the sockets of the foundry drawing. The
// cross ties are behind the case and never enter the sign painter's
// plane. A steel race protects the incoming feed on the kerb side.
export function foundryRails(b:Mast){
  const {t,p,theme}=b
  const frost=theme==='ice',desert=theme==='badlands'
  const rail=desert?brass:frost?p.flank:p.rib
  t.box(iron,[0,4.131,0],[.149,4.013,.198])
  t.box(steel,[0,3.475,0],[1.812,.155,.247])
  for(const s of hands){
    const x=s*.908
    t.loft(p.frame,[
      [.118,.104,.374,0,s*.87],[.819,.104,.374,0,s*.87],
      [2.612,.093,.307,0,x],[12.37,.093,.277,0,x],
    ],[0,0,0],[Y,X,Z])
    t.box(rail,[s*.969,6.919,0],[.123,10.447,.294])
    t.box(iron,[s*.791,.357,0],[.458,.294,.873])
    t.box(frost?p.rib:gun,[s*.868,1.161,0],[.311,1.574,.81])
    t.box(orange,[s*.956,1.941,0],[.133,.183,.831])
    t.box(rail,[s*.986,1.152,0],[.109,1.163,.58])
    t.box(frost?gun:steel,[s*.997,1.122,0],[.119,.427,.437])
    t.box(desert?iron:frost?steel:p.frame,[s*1.033,1.153,0],[.021,.152,.286])
    t.beam(p.frame,[x,3.49,0],[s*.086,2.668,0],.149,.205)
    t.box(orange,[s*.878,6.347,0],[.332,.375,.773])
    t.box(steel,[s*.901,11.366,0],[.268,.261,.656])
    // The lower socket keys into the transverse race as well as the leg.
    if(frost){
      t.box(p.shell,[x,2.694,0],[.269,1.267,.79])
      t.box(gun,[s*1.031,2.742,0],[.064,.611,.492])
    }else{
      t.box(desert?p.trim:brass,[x,3.983,s*.302],[.088,4.361,.083])
      t.box(iron,[x,4.621,0],[.259,.123,.776])
    }
  }
  t.box(orange,[0,12.309,0],[2.106,.467,.84])
}

