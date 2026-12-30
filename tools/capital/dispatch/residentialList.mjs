// Hosted with ticket30 or later. Count leased dwellings, prove packed words
// decode to signed stock and select street poses with a clear view within each ward.
// THEMES=alpine ALIASES=1 node tools/capital/dispatch/residentialList.mjs seatplan/live.json seatplan/alternate.json
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {library} from '../terrace/load.mjs'
const {address,building,dimensions,fitsFrontage}=await library('../urban/chart.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const aliases=process.env.ALIASES==='1'
const first=172
if(aliases) {
  assert.ok(familyLimit<=first)
  let runs=0
  for(let code=16;code<first+9;code++)for(let turn=0;turn<4;turn++)for(const [a,b] of [[-291,-143],[292,145],[0,-1],[-2,76],[3,42]]){
    const f=code<first?code:Math.floor((code-first)/3),k=code<first?0:(code-first)%3
    const size=dimensions(f,k)
    if(!size)continue
    const word=(code<<21)|(turn<<19)|((a+512)<<9)|(b+256)
    const u=Math.abs(a)+size[turn&1],v=Math.abs(b)+size[1-(turn&1)]
    assert.equal(fitsFrontage(word,u,v),true)
    assert.equal(fitsFrontage(word,u-1,v),false)
    assert.equal(fitsFrontage(word,u,v-1),false)
    const row=[a,b,...size,f,k,turn],c={houses:[],frontage:[word]}
    assert.deepEqual(address(c,0),row)
    const into=new Array(8).fill(-9)
    assert.equal(address(c,0,into),into)
    assert.deepEqual(into,row)
    assert.deepEqual(building([943,-621,334,178,128,46,.8,.6],into),building([943,-621,334,178,128,46,.8,.6],row))
    runs++
  }
  for(const code of [-1,0,3,10,15,first+9,first+11,2048,2048+first,2**20])
    assert.equal(fitsFrontage(code*2**21+512*512+256,334,178),false)
  console.log('Packed address cases',runs)
}
const names=['maisonettes','wintergarden','arcade']
const secondary=['Cress Yard','Treadle','Apricot Court']
const types=['alpine','badlands','ice']
const source=process.argv.slice(2).filter(p=>p.endsWith('.json'))
for(const file of source) {
  const r=JSON.parse(readFileSync(file,'utf8')),c=r.capital??r.site?.capital??r,theme=types[c.gate[6]]
  if(!themes.includes(theme))continue
  const token=['range','copper','frost'][types.indexOf(theme)]
  const plazas=plazaPlan(c),sums=new Map(),poses=new Map(),perUse=new Map()
  let leased=0,packed=0,prior=0,total=0,small=0,low=0
  for(let f=0;f<3;f++)for(let k=0;k<3;k++)
    sums.set(f+'/'+k,{name:names[f],size:dimensions(f,k),direct:0,frontage:0})
  for(let j=0;j<c.wards.length;j++){
    const w=c.wards[j],p=plazas.at.get(w),lots=[]
    for(let i=w[8];i<w[8]+w[9];i++){
      if(retired(p,i))continue
      const a=address(c,i),[x,z,u,v,h,f,k,t]=a
      const key=f+'/'+k,via=i>=c.houses.length,estate=(f>=16&&f<46||f>=124&&f<familyLimit)?clients[estateIndex(f)]:null
      const mixed=f>=90&&f<=92,domestic=f<=2||estate?.use===0
      lots.push({a,i,x,z,u,v,h,f,k,t,key,via})
      leased++
      if(via){
        packed++
        const word=c.frontage[i-c.houses.length],raw=word>>>21
        assert.ok(fitsFrontage(word,w[2],w[3]),'Bounds '+i+' at '+j)
        if(raw>=first){
          assert.equal(f*3+k,raw-first)
          assert.ok(f<=2)
        } else assert.equal(f,raw)
      }
      if(!mixed&&!domestic)continue
      assert.deepEqual([u,v,h],dimensions(f,k))
      if(!sums.has(key))sums.set(key,{name:estate?.name??secondary[f-90],size:[u,v,h],direct:0,frontage:0})
      sums.get(key)[via?'frontage':'direct']++
      if(domestic){
        total++
        if(h<40)low++
        if(f<=2)small++
        if(via)prior++
        const use=perUse.get(w[10])??[0,0,0,0]
        use[0]++;if(f<=2)use[1]++
        if(h<=24)use[2]++;if(h<40)use[3]++
        perUse.set(w[10],use)
      }
    }
    for(const q of lots){
      const {a,i,x,z,u,v,h,f,t,key,via}=q
      if(f>2)continue
      const A=[0,1,0,-1][t],B=[1,0,-1,0][t]
      let clear=(A?w[2]:w[3])-x*A-z*B-v
      for(const other of lots)if(other!==q){
        const D=(other.x-x)*A+(other.z-z)*B,T=(other.x-x)*B-(other.z-z)*A,swapped=(t^other.t)&1
        if(D>0&&Math.abs(T)<u+(swapped?other.v:other.u)+1)clear=Math.min(clear,D-v-(swapped?other.u:other.v))
      }
      if(clear<7)continue
      const [wx,wz,,,y,,cs,sn]=building(w,a)
      const score=(via?20:0)+Math.min(clear,25)-Math.hypot(wx-c.gate[0],wz-c.gate[1])/30000
      if((poses.get(key)?.score??-1e9)>score)continue
      const world=(X,Y,Z)=>[wx+X*cs+Z*sn,y+Y,wz-X*sn+Z*cs]
      const length=Math.min(clear-1.7,Math.max(14,h*.97))
      const view={name:token+'-home-'+key.replace('/','-'),metric:true,from:world(-u*.628,1.635,v+length),at:world(.73,Math.min(8,h*.398),v-3.77),fov:.997,wait:195}
      poses.set(key,{key,j,i,via,clear,score,view})
    }
  }
  console.log('File',file,theme,{leased,packed,domestic:total,packedDomestic:prior,shortUnder40:low,compact:small})
  for(const [k,r] of [...sums].sort((a,b)=>parseInt(a[0])-parseInt(b[0])))
    console.log(k,r.name,r.size.join('/'),'explicit',r.direct,'packed',r.frontage)
  console.log('Use: domestic / small homes / <=24 / <40',Object.fromEntries(perUse))
  const list=[...poses.values()].sort((a,b)=>a.key.localeCompare(b.key))
  console.log('Selected [family/edition,ward,address,packed,clear]',list.map(q=>[q.key,q.j,q.i,q.via,q.clear]))
  const name='residential-'+theme+'-'+file.split('/').pop()
  writeFileSync(name,JSON.stringify(list.map(q=>q.view),null,2))
}
