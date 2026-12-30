import { airport } from '../citykit/letterpress/airport'
import { formedTube } from '../port/metalwork'
import { sentries } from './signal'
import { extractorBanks } from '../extraction/banks'
import { capitalDock } from './drydock'
import { galleries, lining } from '../dockworks/index'
import { crewEntrance,vestibule,inspectionGlass } from './threshold'
import { type Works, tile, aluminium, carbon, steel, cream, coat } from '../port/kit'
import { type Motion, type Yard, truss, handrail, course, slab, fan, facade, conduit } from '../port/fabrication'
import { type V } from '../vessel/geometry'
import { finishes, ink, number, table, floorNumber, type Paint } from './markings'
import { receiving, rise, stands } from './operations'
import type { PortTheme } from './reserve'

const signs=[-1,1]
const down:V=[0,-1,0]
const along:V=[0,0,1]

// A pressure-rated slide has both an outer skin and a structural underside.
// The two leaves on each side nest at different levels over the machinery
// gallery, never outside the reserved footprint.
function shutter(g:Works,paint:Paint,detail:boolean){
  slab(g,paint.spine,[0,0,0],[32.86,3.32,130.2],1.5)
  g.box(paint.shell,[0,1.76,0],[32.26,.87,129.6],.24)
  for(const side of signs) {
    g.box(carbon,[side*16.37,-.32,0],[.61,3.42,130.3])
    g.box(paint.stripe,[side*15.31,2.23,0],[1.77,.11,127.12])
    g.box(aluminium,[side*13.9,-1.94,0],[1.31,.91,127.87])
    for(let k=-2;k<=2;k++){
      const z=24*k
      g.roof(tile.roof,side*7.23,2.214,z,13.38,23.21,paint.shell)
      g.roof(paint.beacon,side*14.22,2.233,z, .45,12)
      g.sheet(tile.light,0xffffff,[
        [side*11-1,-1.697,z+4],[side*11+1,-1.697,z+4],
        [side*11+1,-1.697,z-4],[side*11-1,-1.697,z-4],
      ],down)
      if(detail){
        g.box(steel,[side*12.7,-1.72,z],[.45,.75,20.7])
        for(let j=-1;j<=1;j++){
          const r=z+7.16*j
          g.beam(paint.stripe,[side*12.5,2.286,r-1],[side*15.5,2.286,r+1],.123,.94)
        }
      }
    }
    if(detail){
      g.pipe(steel,[side*15,2.55,-61],[side*15,2.55,61],.31)
      for(const z of [-63,63]){
        g.box(paint.inset,[side*9,.22,z],[11,4.63,4.35],.3)
        g.roof(tile.equipment,side*9,2.55,z,9.4,3.81)
      }
    }
  }
  for(let j=-3;j<=3;j++){
    const z=18.16*j
    g.beam(paint.inset,[-15,-1.83,z],[15,-1.83,z],1.61,1.82)
    if(detail)truss(g,[-14,-2,z],[14,-2,z],[0,-1.31,0],10,.155,aluminium)
  }
}

function winches(g:Works,p:Paint,side:number,z:number,detail:boolean) {
  // Guide rails, reeved lift cable and the two faces of the drive brake.
  const x=side*64
  g.box(steel,[x,46,z],[4.6,92,5.7],.48)
  g.box(p.stripe,[side*61.49,46,z],[.67,91,2.44])
  g.pipe(steel,[side*60.48,92,z],[side*68,92,z],5.43,16)
  g.pipe(p.stripe,[side*60.27,92,z],[side*61,92,z],3.78,16)
  for(const k of signs) {
    g.pipe(aluminium,[side*61.62,0,z+3.81*k],[side*61.62,91,z+3.81*k],.49)
    g.pipe(carbon,[side*65,0,z+4.9*k],[side*65,95,z+4.9*k],.33)
    if(!detail)continue
    for(let j=0;j<9;j++){
      g.box(p.inset,[side*63.45,7+j*9.2,z+3.82*k],[4.8,.54,1.73])
    }
  }
  if(detail) {
    g.face(tile.equipment,side*61.19,12,z,2.18,4.16,-side)
    g.face(p.beacon,side*61.18,35,z,2.02,.86,-side)
    for(let j=0;j<23;j++)g.box(j%5?cream:p.stripe,[side*61.06,2+3.8*j,z],[.067,.36,j%5?.87:1.84])
    g.pipe(carbon,[side*60.11,92,z],[side*62,92,z],1.48,14)
    for(let j=0;j<8;j++) {
      const a=j*Math.PI/4
      g.pipe(aluminium,[side*60.18,92+Math.sin(a)*2.68,z+Math.cos(a)*2.68],[side*60.42,92+Math.sin(a)*2.68,z+Math.cos(a)*2.68],.22,6)
    }
  }
}

function interior(g:Works,p:Paint,detail:boolean){
  lining(g,p)
  for(const side of signs){
    for(const t of signs) winches(g,p,side,t*57,detail)
    g.box(aluminium,[0,96.43,side*67.8],[210,3.1,12])
    g.box(carbon,[0,98.22,side*64.22],[208,.74,2.36])
    truss(g,[-59,88.2,side*62.71],[59,88.2,side*62.71],[0,6.34,0],14,.81,p.inset)
  }
}

// Leave a continuous 120 x 120 m prism unobstructed from the sill to
// the sky. Each region builds a different structural system around it.
function structure(g:Works,theme:PortTheme,fine:boolean){
  const p=finishes[theme]
  interior(g,p,fine)
  // The pit floor stays below the moving table and returns into the walls.
  // No geology is exposed between the frame and the lift when it rises.
  g.heatedFloor(()=>{
    slab(g,carbon,[0,-6,0],[138,2.4,138],1.1)
    for(const t of signs) {
      g.box(p.spine,[t*64,-2.75,0],[6,5.5,133])
      g.box(p.inset,[0,-2.75,t*64],[124,5.5,6])
    }
  })
  for(const s of signs){
    for(const k of signs) {
      const x=85*s, z=82*k
      slab(g,p.spine,[x,15,z],[42,30,39],5.33)
      if(theme==='alpine'){
        course(g,p.shell,[x,0,z],[25,20,18,5],[86,16,15,5],[132,12,11,4,-s*4,k*3])
        slab(g,p.spine,[x-s*4,126,z-k*3],[30,10,26],5.41)
        g.face(tile.glazing,s*96.09,126,z-k*3,17.56,6.2,s)
        g.box(p.stripe,[x+15*s,72,z],[3.2,81,11])
        for(const q of [-1,1]){
          g.beam(steel,[s*105,2,z+q*11],[s*91,122,z+q*9],1.97,3.1)
        }
      } else if(theme==='ice'){
        g.pipe(p.shell,[x,17,z],[x,114,z],20,16,15.65)
        g.pipe(p.stripe,[x,107,z],[x,114,z],16.84,16)
        g.pipe(p.shell,[x,114,z],[x,133,z],16.45,16,4.27)
        for(const h of [36,64,89])g.pipe(p.inset,[x,h,z],[x,h+2.7,z],19,16)
      }else{
        truss(g,[s*73,11,z],[s*73,127,z],[s*23,0,0],8,2.71,p.stripe)
        g.pipe(p.inset,[s*93,17,z-k*10],[s*93,116,z-k*10],7.2,10,5.88)
        g.pipe(p.spine,[s*93,18,z+k*7],[s*93,114,z+k*7],6.12,10)
        slab(g,p.shell,[x,125,z],[36,7.81,31.6],4.25)
        if(fine)conduit(g,[[s*102,4,z],[s*102,109,z],[s*102,109,z-k*18],[s*92,126,z-k*18]],.86,steel)
      }

    }
    for(let b=-2;b<=2;b++){
      const z=b*24.36
      if(theme==='ice'){
        const q:V=[s*82,0,z]
        // Preserve the outer rake. A symmetric extrusion here buried
        // the transfer doors and cut through the 120 m flight envelope.
        course(g,p.shell,q,[0,19.43,12,2.4,s*4],[27,19.8,12,2.4,s*4],[61,16.81,12,3.2,s],[97,8,12,2.3,-s*3])
        g.beam(p.stripe,[105*s,12,z-11.6],[s*91,95,z-11.6],1.11,1.77)
        g.face(tile.door,s*105.89,11.38,z,18.13,18.34,s)
      }else{
        slab(g,p.inset,[s*84,38.7,z],[31.6,77.4,24],1.41)
        g.face(b%2?tile.metal:tile.cladding,s*99.86,41,z,23.23,40.81,s)
        g.face(tile.door,s*99.84,10,z,20.34,17.89,s)
        g.face(tile.windows,s*99.89,68,z,21.8,5.31,s)
        g.beam(p.shell,[s*104,3.6,z-11.25],[s*99.15,73,z+11.25],1.71,3.15)
        if(theme==='badlands'){
          // Steam risers return into the upper utility header and shoulder
          // of the stair spine, above the personnel door lintel.
          formedTube(g.g,coat(p.stripe),[[s*97,29.5,z],[s*105,29.5,z],[s*105,93,z],[s*93,93,z]],1.873,3.614,fine?24:12)
          g.pipe(steel,[s*99.5,29.5,z],[s*100.4,29.5,z],2.541,24)
          g.pipe(p.spine,[s*100.3,29.5,z],[s*100.7,29.5,z],2.131,24)
          if(fine)for(let k=0;k<16;k++){
            const a=k*Math.PI/8
            const y=29.5+2.286*Math.sin(a),q=z+2.286*Math.cos(a)
            g.pipe(aluminium,[s*100.32,y,q],[s*100.59,y,q],.108,6)
          }
          for(const y of [36,53,72,86]){
            g.pipe(p.spine,[s*105,y-.461,z],[s*105,y+.461,z],2.069,16)
            g.box(steel,[s*101.26,y,z],[4.17,.681,2.3],.133)
          }
          g.box(p.spine,[s*92,93,z],[5,6,20])
        }else{
          g.box(p.shell,[s*97,77.68,z],[18,3.15,24])
          g.box(p.spine,[s*83,84.79,z],[28,17.61,23.11])
          g.face(tile.vent,s*97.12,85,z,21.83,12.4,s)
        }
      }
      if(fine){
        // On the ore lift the diagonal service spine crosses the left
        // third of the door lintel. Keep the letters in its clear span.
        if(theme==='ice'||theme==='badlands'){
          const polar=theme==='ice'
          // The close wall fittings add 295 mm of vertical channels.
          airport(g,'bay',[s*(polar?105.92:100.455),23,z+(polar?0:3.92)],'x',s,polar?13.2:12.58,3.41,undefined,theme)
        }else g.face(tile.terminal,s*99.95,23,z,13.2,3.41,s)
        g.lamp([s*106,19.1,z],p.light,3.12)
      }
    }
    const z=86*s
    if(s>0) {
      // Carry the upper hall over a full-depth personnel airlock. Neither
      // the exposed inner doorway nor its light well is a pasted-on face.
      for(const q of signs){
        g.box(p.inset,[31.716*q,1.687,z],[60.568,3.374,19.89])
        g.box(p.inset,[28.7*q,1.687,z+12.9],[54.52,3.374,6.2])
        g.box(p.inset,[28.7*q,1.687,z-12.9],[54.52,3.374,6.2])
      }
      g.box(p.inset,[0,1.687,z-2.162],[2.92,3.374,27.66])
    }
    course(g,p.inset,[0,0,z],[s>0?3.37:0,62,16,6],[54,62,16,6],[71,60,12,5],[95,60,11,5])
    for(let j=-2;j<=2;j++){
      const x=j*22.57
      if(j===0&&s>0) {
        facade(g,tile.cladding,[0,17.24,102.03*s],21,22.16,'z',s)
        facade(g,tile.metal,[0,4.769,102.03],21,2.667,'z',1)
        for(const q of signs)facade(g,tile.metal,[6.34*q,1.692,102.03],8.27,3.375,'z',1)
        g.box(p.spine,[0,6.21,102.38*s],[21.7,.48,.91],.093)
        g.box(p.shell,[0,6.52,102.399*s],[21.74,.211,.962],.069)
      }else facade(g,tile.door,[x,13.61,102.03*s],21,25.41,'z',s)
      facade(g,tile.glazing,[x,45.2,102.04*s],22.41,8.7,'z',s)
      facade(g,tile.light,[x,28.16,102.07*s],11,.71,'z',s)
      g.box(p.shell,[x,54.21,s*97],[22.4,2.3,9.23])
      if(fine){
        fan(g,x,95,z,6.01)
        handrail(g,[x-10.46,55.46,s*100],[x+10.46,55.46,s*100],6)
      }
    }
    g.box(p.spine,[s*84,95.4,0],[39,4.3,124])
    g.box(aluminium,[s*84,97.78,0],[41,.64,123])
  }
}

export function elevators(yard:Yard,theme:PortTheme){
  const p=finishes[theme], lanes=stands(theme).filter(b=>b.type==='bay'&&!b.capital)
  const state=receiving(theme)
  if(!lanes.length)return state
  const assembly='Arrival • '+theme
  yard.order(assembly,g=>structure(g,theme,false),...lanes.map(({x,z}):[number,number,number]=>[x,0,z]))
  yard.detail(assembly,g=>structure(g,theme,true),564)
  const crew=assembly+' • pressure lock'
  const each = lanes.map(({x,z}):[number,number,number]=>[x,0,z+102.087])
  yard.order(crew,g=>crewEntrance(g,p,false),...each)
  yard.detail(crew,g=>crewEntrance(g,p,true),93)
  yard.order(crew+' • inner gate',g=>vestibule(g,p,false),...each)
  yard.detail(crew+' • inner gate',g=>vestibule(g,p,true),57)
  yard.order(crew+' • inspection glass',inspectionGlass,...each)
  for(const primer of lanes)yard.imprints.push([primer.x,0,primer.z+102.29,0,5.17,1.79,.83],[primer.x,0,primer.z+102.69,0,2.01,.673,.81])
  const panels:Motion[]=[], lifts:Motion[]=[]
  for(const [i,{x,z,ordinal}] of lanes.entries()){
    for(const s of signs)for(const j of [0,1]){
      panels.push(()=>[x+s*(16.5+33*j+(67.5-33*j)*state.at(i).open),102+7*j,z,s<0?2:0])
    }
    const lift:Motion=()=>[x,rise*state.at(i).lift,z]
    extractorBanks(yard,lanes[i],lift)
    lifts.push(lift)
    yard.motion(assembly+' • deck '+ordinal,g=>g.heatedFloor(()=>floorNumber(g,ordinal,0,.16,0)),lift)
  }
  yard.order(assembly+' • lane identifiers',g=>{
    for(const {x,z,ordinal} of lanes){
      for(const s of signs){
        number(g,ordinal,[x,66.4,z+61.42*s],[-s,0,0],down,18)
        number(g,ordinal,[x+s*84,98.18,z],[0,0,-s],[s,0,0],22)
        g.box(p.spine,[x,76,z+s*97.81],[43.3,29.41,2.36],1.04)
        number(g,ordinal,[x,76,z+99.01*s],[s,0,0],down,19.4)
        for(const side of signs){
          const centre:V=[x+s*85,98.21,z+side*39]
          ink(g,centre,along,[-1,0,0],21,2.4,p.stripe)
        }
      }
    }
  },[0,0,0])
  yard.motion(assembly+' • nested shutters',g=>shutter(g,p,false),...panels)
  yard.detail(assembly+' • nested shutters',g=>shutter(g,p,true),451)
  yard.motion(assembly+' • elevator',g=>g.heatedFloor(()=>table(g,theme,true,false)),...lifts)
  yard.detail(assembly+' • elevator',g=>g.heatedFloor(()=>table(g,theme,true,true)),439)
  galleries(yard,theme,state)
  capitalDock(yard,theme,state)
  sentries(yard,theme,state)
  return state
}

export function apronsAndPads(yard:Yard,theme:PortTheme){
  const pads=stands(theme).filter(b=>b.type==='pad')
  const key='Arrival • '+theme+' • landing tables'
  yard.order(key,g=>table(g,theme,false,false),...pads.map(({x,z}):[number,number,number]=>[x,0,z]))
  yard.detail(key,g=>table(g,theme,false,true),305)
  yard.order(key+' • stand identifiers',g=>{
    for(const {x,z,ordinal} of pads)floorNumber(g,ordinal,x,.16,z)
  },[0,0,0])
}
