import { metal } from '../../port/metalwork'
import type { Axes } from '../../vessel/geometry'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { linen, pair, edge, oxide, seal, soot, zinc } from '../tenants/workbench'

const brick=metal.grit(0xa75d35),embers=metal.optic(0xcc6938),cinder=metal.grit(0x372623)
const brass=metal.satin(0xb17d45),lard=metal.grit(0xe7bc7d)
const flour=metal.grit(0xc79c66),bake=metal.grit(0x885128),tile=metal.ceramic(0x364e50)
const straw=metal.grit(0xb39972),reclaim=metal.enamel(0x56665a)
const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// Vary the irregular rim, the firing marks and the scorched underside.
// Each cake is supported by a tray or by the one below it.
function round(b:Bay,u:number,v:number,z:number,k:number,hot=false){
  const {at,t,fine}=b
  const r=.094+.007*Math.cos(k*3.791)
  t.turn(hot?flour:lard,at(u,v,z),[[-.003,0],[-.003,r-.011],[.003,r],
    [.016,r*.983],[.021,r*.84],[.023,0]],fine?18:10,vertical)
  if(!fine)return
  for(let i=0;i<4;i++){
    const a=3.614*i+k*1.07,x=u+.062*Math.sin(a),y=z+.046*Math.cos(a)
    t.pipe(hot?bake:flour,at(x,v+.017,y),at(x,v+.0238,y),.006+.003*Math.cos(a),6)
  }
}

export function flatTop(b:Bay){
  const {x,base,box,w,at,t,fine,lod,top,bolt,wear}=b
  // Old masonry oven emerges through a shallow service wall. Salvaged
  // laths, a fired lintel and a separate soot-black iron door surround it.
  const width=w-.077
  box(cinder,x,(base+top)*.5,.022,width,top-base-.017,.082)
  const left=x-w*.5+.081
  for(let j=0;j<3;j++){
    const count=j%2?6:7,d=(w-.155)/count
    for(let i=0;i<count;i++){
      const u=left+d*(i+.5)
      box((i+j)%4===1?oxide:brick,u,base+.124+j*.196,.088,d-.015,.181,.141)
    }
  }
  const y=base+.825
  box(soot,x,y,.049,width-.029,.511,.161)
  b.pan(bake,x,y,.118,width-.203,.462,.113,.073)
  b.pan(seal,x,y,.162,width-.329,.339,.082,.053)
  box(embers,x,y-.055,.21,width-.463,.047,.027)
  box(oxide,x,y+.172,.202,width-.351,.049,.062)
  if(lod)for(let i=0;i<12;i++){
    const a=x+(i-5.5)*(width-.463)/12
    box(i===5?brick:cinder,a,y-.039,.226,.038,.212,.028)
  }
  box(brass,x,y-.247,.094,width-.093,.068,.173)
  shelf(b,1.963,x,w-.047,.219)
  const hot=x-.429,cold=x+.403
  box(soot,hot,1.987,.117,.754,.062,.245)
  box(oxide,hot,2.018,.126,.698,.034,.208)
  box(linen,cold,1.985,.117,.781,.059,.222)
  for(let j=0;j<3;j++){
    const u=hot+(j-1)*.214
    round(b,u,2.035,.124,j+1,true)
    const v=cold+(j-1)*.227,count=lod?3+j*2:2
    for(let k=0;k<count;k++)round(b,v+.006*Math.sin(k),2.014+k*.021,.117+.006*Math.cos(k),j*17+k)
  }
  for(const s of pair){
    const a=x+s*(w*.5-.081)
    box(reclaim,a,1.881,.108,.101,1.824,.176)
    if(lod){
      box(brass,a,1.915,.196,.092,.137,.079)
      bolt(a,1.918,.235,.018)
    }
  }
  const v=top-.279
  box(reclaim,x,v,.034,w-.071,.517,.126)
  box(rail,x,v-.131,.108,w-.309,.115,.097)
  box(embers,x,v-.154,.154,w-.383,.03,.031)
  t.pipe(brass,at(x-w*.444,v+.086,.113),at(x+w*.444,v+.086,.113),.047,lod?12:6)
  for(let i=0;i<4;i++){
    const a=x+(i-1.5)*.384
    box(strap,a,v+.072,.077,.079,.251,.174)
    if(lod)box(i%2?straw:tile,a,v-.009,.172,.166,.184,.038)
  }
  if(fine){
    wear(x,v+.208,.097,w-.173,.051,13,3.81)
    wear(x,y+.194,.233,width-.528,.024,9,2.231)
  }
}

const strap=metal.satin(0x58534a),rail=metal.carbon(0x28251f)
// A small ceramic crock, wrapped order packets and a ventilated tin bin.
// Nothing here shares the massing or the dispenser tooling of the Frost case.
export function dryBins(b:Bay){
  const {x,w,base,top,at,t,lod,fine,box}=b
  box(oxide,x,(top+base)*.5,.025,w-.069,top-base-.019,.088)
  for(let i=0;i<2;i++){
    const y=base+.252+i*.404
    box(i?tile:reclaim,x,y,.106,w-.081,.347,.187)
    box(rail,x,y+.026,.212,w-.17,.098,.03)
    box(brass,x,y+.041,.227,w-.251,.024,.017)
    if(fine)for(const s of pair)b.bolt(x+s*w*.273,y-.077,.1995)
  }
  const bench=base+.911
  shelf(b,bench)
  for(const s of pair){
    const a=x+s*.184
    const h=bench+(s<0?.084:.117)
    box(straw,a,h,.112,.266,.239,.152)
    box(s<0?tile:brick,a,h+.08,.118,.271,.04,.163)
    box(brass,a,h+.13,.118,.257,.033,.136)
    if(lod)box(ream,a,h-.017,.192,.063,.146,.019)
  }
  const y=top-.795
  shelf(b,y)
  for(const s of pair){
    const u=x+s*.168
    t.turn(s<0?tile:brick,at(u,y,.122),[[-.006,0],[-.006,.067],[.107,.111],[.296,.097],
      [.359,.045],[.405,.047],[.405,0]],fine?22:lod?14:9,vertical)
    t.pipe(straw,at(u,y+.393,.122),at(u,y+.426,.122),.04,10)
    if(lod)t.pipe(s<0?brass:edge,at(u,y+.328,.122),at(u,y+.345,.122),.069,14)
  }
  box(seal,x,top-.102,.063,w-.074,.16,.128)
  box(zinc,x,top-.105,.134,w-.159,.046,.043)
}

const ream=metal.grit(0xc9bc9f)
