import { caisson } from './caisson'
import { transport } from './transport'
import { receiving, stands } from './operations'
import { carriage, displacement, track } from './carriage'
import { type Yard, type Motion, slab } from '../port/fabrication'
import { type PortTheme } from './reserve'
import { finishes } from './markings'
import { extractorBanks } from '../extraction/banks'
import { carbon } from '../port/kit'

export function capitalDock(yard:Yard,theme:PortTheme,state:ReturnType<typeof receiving>){
  const stand=stands(theme).find(b=>b.capital)
  if(!stand?.capital)return
  const c=stand.capital
  const {x,z,depth,hoist,u,v}=c, i=stand.ordinal-1
  const p=finishes[theme], name=stand.id+' • '
  const lane=()=>state.at(i)
  const lift:Motion=()=>[x,-depth+hoist*lane().lift,z]
  extractorBanks(yard,stand,lift)
  transport(yard,name,c,p,lift)
  caisson(yard,name,c,p)
  yard.order(name+'sump',g=>g.heatedFloor(()=>slab(g,carbon,[0,-9.5,0],[u*2+69,7.82,v*2+62],1)),[x,-depth,z])
  for(let j=0;j<c.leaves;j++){
    const pack=name+'retracting bridge '+(j+1)
    const steps=[-1,1].map((s):Motion=>()=>[x+s*displacement(c,j,lane().open),track(c,j),z,s>0?0:2])
    yard.motion(pack,g=>carriage(g,c,p,j,false),...steps)
    yard.detail(pack,g=>carriage(g,c,p,j,true),c.v*.93)
  }
}
