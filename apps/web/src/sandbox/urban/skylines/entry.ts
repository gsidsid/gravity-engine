import { core, windows } from '../../headhouses/section'
import { type V, X, Z } from '../../vessel/geometry'
import { corporateFace } from '../../citykit/companies/face'
import { reveal } from '../plaza'
import { tile } from '../../port/kit'
import { facade } from '../../port/fabrication'
import { metal, milled, press, captive } from '../../port/metalwork'
import { type Site, sides, shadow, seal, alloy, canopy, rooms, lumen } from './stock'
import { castText } from '../../citykit/letterpress/cast'

const names=['ORA','AXIS','EON','VENT','VEIL']
export function letters(b:Site,x:number,y:number,z:number,height:number){
  // The highrise shell stays in the scene beneath the extra detail mesh.
  // Keep all returns with the shell so the counters never double up.
  if(b.detail)return
  if(b.role===5){
    corporateFace(b.g,3,[x,y,z],X,Z,height*6.2,height,b.lod)
    return
  }
  const word=names[b.role], stand=Math.min(.29,height*.061)
  castText(b.g.g,b.theme,word,height*(word.length-.16),height,metal.optic(b.ink),Z,
    (u,v,k)=>[x+u,y+v,z+stand+k],stand+.027,alloy,true)
}

function panel(b:Site,id:number,at:V,width:number,h:number,depth:number){
  facade(b.g,id,at,width,h,'z',1)
  reveal(b.g,seal,at,width,h,depth)
}

function vestibule(b:Site,x:number,z:number){
  const {g,cold,paint}=b
  const center:V=[x,2.17,z]
  const px=cold?3.16:3.62
  if(!b.detail){
    g.g.box(shadow,[x,2.15,z],[px*2+.83,4.38,1.66])
    for(const s of sides) {
      panel(b,tile.door,[x+s*px*.5,1.88,z+.872],px-.032,3.74,.046)
      g.g.beam(paint,[x+s*(px+.21),-.01,z+1.1],[x+s*(px+.21),4.3,z+1.1],.83,.46)
    }
    lumen(b,x,4.013,z+.89,px*1.87,.113)
    reveal(g,alloy,[x,4.013,z+.89],px*1.87,.113,.064)
    return
  }
  // Returned pressure reveal, split leaves, retained seals and a key panel.
  press(g.g,alloy,center,[
    [.81,px*2+.22,4.21,.21],[1.45,px*2+.22,4.21,.21],[1.53,px*2+.06,4.05,.18],
    [1.53,px*2-.2,3.92,.14],[1.47,px*2-.31,3.81,.13,seal],[.855,px*2-.31,3.81,.13,seal],
  ],4)
  milled(g.g,paint,[x+px+.65,1.35,z+.21],.43,.7,1.11,.087,.042,3)
  g.g.box(seal,[x+px+.65,1.36,z+.78],[.32,.55,.08])
  g.g.box(metal.optic(b.ink),[x+px+.65,1.49,z+.831],[.27,.113,.03])
  for(const s of sides){
    captive(g.g,[x+px+.65+s*.13,1.115,z+.812],.041,false)
    g.g.box(alloy,[x+s*.081,1.97,z+.875],[.12,3.3,.132])
  }
}

export function street(b:Site){
  const {g,u,v,base,role,detail,frame,paint,basalt,ink}=b
  const main=role===2||role===4
  const x=[0,-15,0,-24,0,13][role]
  const z=v-[15,12,20,16,23,16][role]
  const eave=main?8.8:6.9
  const gap=[22,15,26,14,32,18][role]
  const port=role===1||role===3
  if(!detail) {
    // A continuous western service core, two occupied street wings and
    // an inset public entrance. Stagger their footings 10–80 mm into
    // the 350 mm transfer deck, keeping the approach from +Z level.
    core(g,0,(z-v+3)*.5,[
      [-.08,u-6,(z+v-3)*.5,3.8,shadow],
      [eave-.7,u-6,(z+v-3)*.5,3.8,windows(tile.offices,tile.windows,0,frame)],
    ])
    for(const s of sides){
      const end=s*(u-2.4),start=x+gap*s,w=Math.abs(end-start)/2
      const depth=(v-z+8-s*1.8)*.5
      core(g,(end+start)*.5,z+depth-10.6,[
        [-.06,w,depth,2.2,frame],[.71,w,depth,2.2,paint],
        [eave-.55,w,depth,2.2,windows(tile.glazing,tile.glazing,port?tile.offices:tile.glazing,basalt)],
      ])
      const width=gap-6.78
      panel(b,tile.glazing,[x+s*(gap-width/2-.41),eave*.42,z+.054],width,eave*.71,.058)
      const px=x+(gap+1.4)*s
      g.g.box(frame,[px,.92,v-7.5],[3.16,1.88,3.58])
      g.g.beam(basalt,[px,1.08,v-7.5],[px+2.2*s,eave-.42,v-3.1],2.54,2.56)
      lumen(b,px,1.41,v-5.68,2.29,.36,1,ink)
      reveal(g,alloy,[px,1.41,v-5.68],2.29,.36,.034)
    }
    // The extremities of this weather lip are the surveyed building line.
    core(g,0,0,[
      [eave-1.47,u-4,v-4,5,shadow],[eave-.62,u,v,5.83,paint],[eave,u,v,5.83,frame],
    ])
    g.g.box(shadow,[x,eave-1.45,v-1.83],[20,1.89,3.15])
  }else{
    for(const s of sides){
      const d=gap-6.81
      const n=Math.ceil(d/2.26)
      for(let i=0;i<=n;i++){
        const px=x+s*(gap-.43-d*i/n)
        g.g.beam(alloy,[px,.24,z+.19],[px,eave-.81,z+.19],.42,.12)
      }
      const up=z+(v-z)*.36
      milled(g.g,frame,[x+8.1*s,eave-1.43,up],.57,.49,v-z-1.35,.096,.034,3)
      g.g.box(metal.optic(ink),[x+8.1*s,eave-1.66,up],[.36,.11,v-z-2])
    }
  }
  letters(b,x,eave-1.45,v-.255,1.32)
  vestibule(b,x,z+.02)
  const w=port?u-9.46:u-6.33
  rooms(b,0,-1.93,w,v-6.43,eave-.2,base-1.18,main?tile.glazing:tile.windows,basalt)
  canopy(b,0,-1.93,w+1.98,v-3.55,base,1.89,paint)
}
