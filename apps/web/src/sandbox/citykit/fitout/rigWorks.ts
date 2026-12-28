import type { Site } from '../../urban/fronts/site'
import type { V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { bench, type WorksBench, dark, oxidised, edge, seal, brass, darkBrass, duo, ivory } from './rigWorksBench'
import { sampleDeck } from './rigWorksWet'
import { insulatedBay } from './rigWorksCold'
import { clarifier } from './rigWorksDry'

export function millCoating(b:Site,trim:boolean){
  if(trim)return b.ice?metal.satin(0x55646b):b.dry?darkBrass:metal.enamel(0x355556)
  return b.ice?metal.ceramic(0x8e9b9d):b.dry?metal.grit(0x765c50):metal.grit(0x66706a)
}

// On the kiln and maintenance hall the old store and bridge sit directly
// in front of the test wing. Keep its working hardware inside the reveal.
function secondary(q:WorksBench){
  const {b,w,h,rise,pitch,rows,columns,d,block,fore,close}=q
  const kiln=b.id===9
  const step=kiln?3:4
  const m=kiln?brass:oxidised
  for(let k=step;k<columns;k+=step){
    const x=k*pitch
    block(m,x,h*.5,.127,.213,h-.076,.267)
    if(b.fine)block(dark,x+.036,h*.49,.269,.067,h*.933,.035)
  }
  if(!fore)return
  if(kiln){
    for(let i=1;i<rows;i++){
      const y=i*rise-.31
      block(oxidised,w*.5,y,d*.51,w-.132,.157,d-.09)
      if(close)block(brass,w*.5,y+.041,d-.038,w-.374,.043,.092)
    }
  }else{
    for(let k=1;k<columns;k+=8){
      const x=k*pitch
      block(dark,x,h*.5,.238,.348,h-.162,.492)
      if(close)for(const s of duo)block(edge,x+s*.131,h*.5,.491,.031,h-.416,.051)
    }
  }
}

// The signed atlas index is floor(4u)+4*floor(8v). Translating by (+k,
// -k/8) preserves both that exact index and its fractional coordinates.
// It provides an opt-in material address without changing the original
// four vertices, the lighting survey, the UV2 stock or the instance seed.
export function millWindow(b:Site,corners:V[],out:V,d:number,index:number){
  const {g,mid}=b,first=b.t.pos.length/3
  g.sheet(tile.ribbon,mid?0xbab6aa:0xd3d4ca,corners,out)
  const {uv}=b.t.content(),k=b.id-8
  for(let j=first;j<first+4;j++){
    uv[2*j]+=k
    uv[2*j+1]-=k/8
  }
  const q=bench(b,corners,out,d,index)
  const {w,h,fore,block,rows,rise}=q
  if(!mid){
    if(!fore)return
    const width=b.ice?.741:b.dry?.124:.341
    const material=b.ice?metal.ceramic(0x9faaa8):b.dry?darkBrass:oxidised
    for(let j=1;j<rows;j++)block(material,w/2,rise*j-.206,.118,w-.216,width,.263)
    if(b.id===10){
      if(b.ice){
        for(const s of duo)block(oxidised,w*(.5+s*.241),h/2,.273,1.76,h-.133,.384)
      }else if(b.dry){
        for(let j=0;j<6;j++)block(material,(j+.5)*w/6,h/2,.298,.237,h-.163,.617)
      }else{
        block(dark,w/2,rise*Math.round(rows*.4)-.188,.85,w-.151,.58,1.733)
        block(material,w*.126,h/2,.377,1.667,h-.237,.786)
      }
    }
    return
  }

  // Folded perimeter boots and a two-piece insulated cover on the slab
  // edge. A lower sill receives the maintenance rig in each climate.
  for(const s of duo){
    const x=s<0?.057:w-.057
    block(dark,x,h*.5,.107,.138,h-.013,.241)
    if(b.fine)block(oxidised,x,h*.5,.237,.079,h-.108,.051)
  }
  block(seal,w*.5,.052,.142,w-.053,.136,.317)
  block(oxidised,w*.5,h-.07,.127,w-.084,.158,.283)
  for(let j=1;j<rows;j++){
    const y=rise*j
    block(dark,w*.5,y-.171,.083,w-.097,.283,.191)
    if(b.fine){
      block(b.ice?b.slab:oxidised,w*.5,y-.078,.196,w-.224,.073,.072)
      if(fore)block(edge,w*.5,y-.121,.22,w-.348,.025,.048)
    }
  }
  if(b.id!==10)return secondary(q)
  if(index===2)return
  if(b.ice)insulatedBay(q)
  else if(b.dry)clarifier(q)
  else sampleDeck(q)
  if(!q.close)return
  // Incident light is tucked behind a lip on each end of the head.
  for(const s of duo){
    const x=w*(.5+.312*s)
    block(dark,x,h-.119,d*.446,2.813,.238,d*.914,.031)
    block(ivory,x,h-.238,d*.742,2.29,.061,.087,.012)
  }
}
