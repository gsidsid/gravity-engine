import type { Coating } from '../../../vessel/geometry'
import type { Lite } from './plan'
import {
  type Rig, bronze, edge, ebony, flax, gun, jade, milk, nickel, oak,
  oil, oxide, pair, pearl, putty, seal, soot, steel, warm, zinc,
} from './kit'

function post(b:Rig,x:number,end:boolean,m:Coating){
  const {box,p,wall,field,ice,fine,dry,bolt}=b
  const {depth:d,use}=p
  const heavy=use==='dispatch'||use==='repair',wet=use==='grocer'||use==='florist'
  const w=end?.154:heavy?.145:use==='press'?.13:ice?.12:.087
  box(end?field:m,x,1.636,d-.021,w,3.259,end?.209:.156)
  if(heavy){
    box(steel,x,1.272,d+.076,w*.68,2.47,.082)
    box(use==='repair'?oxide:gun,x,.451,d+.119,w+.012,.783,.046)
    if(fine)for(const y of [.169,.743])bolt(x,y,d+.142,.015)
  }else if(wet){
    const height=p.bays[0].lintel
    box(seal,x,(height+.119)*.5,d+.068,w*.67,height-.068,.069)
    if(use==='florist'){
      b.rod(ice?nickel:bronze,[x,.093,d+.108],[x,height+.054,d+.108],.026,9)
      for(const y of [.285,height-.177])box(jade,x,y,d+.107,.087,.093,.072)
    }else if(fine){
      box(ice?nickel:m,x,1.391,d+.103,w*.328,1.766,.023)
    }
  }else{
    const sound=use==='audio'
    box(sound?oil:m,x,1.584,d+.061,w*.783,3.062,.073)
    if(sound||ice)box(sound?bronze:steel,x,.321,d+.093,w+.019,.569,.047)
    if(use==='instrument'){
      for(const y of [.875,2.199]){
        box(nickel,x,y,d+.098,.161,.094,.046)
        bolt(x,y,d+.121,.018)
      }
    }else if(use==='press')box(dry?bronze:m,x,1.517,d+.103,.037,2.863,.041)
    else if(fine)box(wall,x,1.788,d+.097,w*.244,2.32,.014)
  }
}

// Service machinery belongs below the sill. Keep the sightline between
// .95 and 2.12 m open in every trade and climate.
function apron(b:Rig,lite:Lite,i:number,shoe:Coating){
  const {box,rod,p,bead,wall,field,ice,dry,fine,bolt}=b
  const {depth:d,use}=p
  const {l,r,sill:h}=lite,w=r-l-.188,x=(l+r)*.5
  box(shoe,x,h*.5+.004,d-.072,w+.103,h-.003,.213)
  if(use==='florist'){
    // A continuous drainage pan lands between the two feed risers.
    box(gun,x,.068,d+.055,w+.082,.082,.137)
    box(ice?nickel:jade,x,.104,d+.115,w+.054,.04,.087)
    box(steel,x,.067,d+.14,w*.331,.048,.043)
    if(fine)for(let j=-2;j<=2;j++)box(seal,x+j*w*.05,.067,d+.161,w*.028,.023,.012)
    return
  }
  if(use==='cloth'){
    // A narrow brush seal on the low display light, with a broad kick.
    box(ebony,x,.103,d+.043,w+.017,.146,.083)
    box(bead,x,h-.018,d+.075,w+.064,.052,.087)
    return
  }
  box(seal,x,.098,d+.034,w+.095,.149,.06)
  const top=use==='press'?oak:use==='audio'?bronze:ice?steel:bead
  box(top,x,h-.019,d+.013,w+.099,.062,.185)
  switch(use){
    case 'press':{
      const n=Math.max(2,Math.round(w/.915))
      const size=w/n
      for(let j=0;j<n;j++){
        const a=l+.094+(j+.5)*size
        box(j===i?ebony:oak,a,.183,d+.06,size-.019,.181,.09)
        box(bronze,a,.198,d+.113,.221,.042,.034)
        if(fine)box(gun,a,.189,d+.134,.154,.022,.026)
      }
      break
    }
    case 'audio':{
      box(ebony,x,.274,d+.061,w,.251,.088)
      // A protected low-frequency return behind two vent lips.
      box(oil,x,.266,d+.117,w*.838,.113,.04)
      box(soot,x,.257,d+.141,w*.591,.048,.023)
      if(fine)for(const s of pair)box(bronze,x+s*w*.345,.273,d+.136,.014,.129,.026)
      break
    }
    case 'instrument':{
      const center=x+(i%2?1:-1)*w*.122
      box(ice?steel:putty,x,.473,d+.048,w,.553,.066)
      box(steel,center,.491,d+.087,w*.602,.257,.052)
      box(field,center,.489,d+.122,w*.565,.204,.034)
      box(nickel,center,.552,d+.139,w*.296,.028,.026)
      if(fine)for(const s of pair)bolt(center+s*w*.239,.485,d+.139,.012)
      break
    }
    case 'repair':{
      box(wall,x,.428,d+.052,w,.443,.101)
      for(const s of pair){
        const v=x+s*(w*.5-.131)
        box(zinc,v,.391,d+.099,.164,.513,.072)
        if(fine)bolt(v,.594,d+.135,.019)
      }
      box(gun,x,.362,d+.135,w-.19,.217,.106)
      box(seal,x,.364,d+.183,w-.224,.146,.043)
      if(fine)box(dry?oxide:field,x,.568,d+.106,w*.613,.043,.022)
      break
    }
    case 'grocer':{
      const y=.298
      box(steel,x,y,d+.059,w,.244,.113)
      box(soot,x-w*.115,y,d+.106,w*.634,.167,.067)
      const n=fine?5:2
      for(let j=0;j<n;j++)box(ice?nickel:zinc,x-w*.115,y+.138*((j+.5)/n-.5),d+.142,
        w*.603,fine?.014:.033,.034)
      box(bead,x+w*.327,.294,d+.122,w*.161,.143,.043)
      if(fine)box(gun,x+w*.331,.314,d+.145,w*.091,.025,.022)
      break
    }
    case 'dispatch':{
      box(steel,x,.398,d+.07,w,.456,.117)
      const door=i===Math.min(p.scheme,p.bays.length-1)
      if(door){
        box(soot,x,.417,d+.121,w*.736,.184,.055)
        box(nickel,x,.439,d+.148,w*.705,.105,.025)
        box(bead,x,.343,d+.164,w*.812,.043,.087)
        if(fine)rod(gun,[x+.261*w,.437,d+.156],[x+.261*w,.437,d+.175],.033,8)
      }else for(const s of pair){
        const a=x+s*w*.248
        box(field,a,.414,d+.133,w*.463,.34,.047)
        if(fine)box(bead,a,.533,d+.161,w*.173,.018,.027)
      }
    }
  }
}

function pelmet(b:Rig,lite:Lite,i:number,m:Coating){
  const {box,plate,rod,bolt,p,ice,dry,fine,field,wall,bead}=b
  const {l,r,lintel:h}=lite,w=r-l-.186,x=(l+r)*.5
  const {depth:d,use}=p
  const depth=3.147-h,y=h+depth*.5
  box(wall,x,(3.251+h)*.5,d-.076,w+.1,3.283-h,.199)
  box(m,x,h+.026,d+.004,w+.102,.069,.139)
  if(use==='audio'){
    // Fin bank and a recessed amber band across the acoustic box.
    box(soot,x,y,d+.047,w,depth-.079,.156)
    const count=Math.ceil(w/(fine?.156:.31))
    for(let j=0;j<count;j++){
      const u=x+w*((j+.5)/count-.5)
      box(j%4===1?m:oil,u,y+.023,d+.14,.031,depth-.199,.086)
    }
    box(bronze,x,h+.091,d+.148,w-.029,.072,.116)
    box(warm,x,h+.067,d+.19,w*.566,.048,.039)
  }else if(use==='press'){
    box(ebony,x,y,d+.057,w,depth-.086,.096)
    box(oak,x,h+.093,d+.109,w+.047,.079,.137)
    const n=Math.ceil(w/1.096)
    for(let j=0;j<n;j++){
      const u=x+w*((j+.5)/n-.5)
      box(ice?field:oak,u,y+.026,d+.112,w/n-.027,depth-.178,.047)
      if(fine)box(bronze,u,h+.172,d+.134,.292,.031,.029)
    }
  }else if(use==='cloth'){
    // A gathered valance on a continuous sliding bar. Individual
    // folded returns produce real grazing shadows inside the window.
    const s=.092+depth*.34
    rod(ice?nickel:bronze,[x-w*.5,y+.029,d+.061],[x+w*.5,y+.029,d+.061],.046,10)
    const n=Math.max(3,Math.round(w/(fine?.431:.69)))
    for(let j=0;j<n;j++){
      const u=x+w*((j+.5)/n-.5),v=d+.09+.019*(j%2)
      plate(j===0&&i===0?flax:field,u,y+.022-s*.5,v,w/n-.004,s+.058,.061,.019)
      if(fine)box(bead,u,y+.032-s,v+.033,w/n-.021,.018,.018)
    }
    box(wall,x,y+.018,d+.013,w+.097,.087,.094)
  }else if(use==='florist'){
    const z=d+.086
    box(ice?nickel:jade,x,h+.082,d+.032,w+.065,.095,.123)
    rod(ice?steel:bronze,[x-w*.5-.039,h+.079,z],[x+w*.5+.039,h+.079,z],.03,10)
    for(const s of pair){
      const u=x+s*w*.336
      box(steel,u,h+.061,z,.084,.068,.105)
      if(fine)rod(nickel,[u,h+.055,z+.039],[u,h-.025,z+.039],.029,7,.011)
    }
  }else if(use==='instrument'){
    plate(soot,x,y,d+.036,w,depth-.118,.092,.064)
    plate(putty,x,y,d+.099,w-.089,depth-.199,.059,.04)
    const k=i%2?-1:1
    box(field,x+k*.13*w,y+.038,d+.138,w*.39,.069,.028)
    box(pearl,x-k*.216*w,h+.106,d+.123,w*.342,.044,.086)
    if(fine)for(const sign of pair)bolt(x+sign*(w*.5-.153),y,d+.1285,.018)
  }else if(use==='grocer'){
    box(ice?nickel:steel,x,y,d+.05,w+.031,depth-.047,.122)
    box(ice?jade:field,x,y+.018,d+.131,w-.053,depth-.135,.068)
    box(pearl,x,h+.063,d+.135,w*.795,.038,.091)
    if(fine)box(oil,x,y+.061,d+.167,w*.77,.039,.018)
  }else if(use==='repair'){
    // Exposed shutter cassette in a bearing yoke.
    box(gun,x,y,d+.044,w,depth-.041,.164)
    rod(steel,[x-w*.5+.052,y,d+.087],[x+w*.5-.052,y,d+.087],.105,14)
    for(const sign of pair){
      const u=x+sign*(w*.5-.067)
      plate(dry?oxide:bead,u,y,d+.101,.148,depth-.097,.211,.019)
      bolt(u,y,d+.2065,.021)
    }
    box(ice?nickel:field,x,h+.045,d+.097,w*.903,.065,.133)
  }else{
    const main=i===Math.min(p.scheme,p.bays.length-1)
    box(steel,x,y,d+.035,w,depth-.072,.148)
    const n=fine?5:3
    for(let j=0;j<n;j++)
      box(j===0&&main?bead:gun,x,y+(depth-.122)*((j+.5)/n-.5),d+.122,w-.09,.027,.057)
    if(main)box(milk,x,h+.074,d+.147,w*.442,.037,.101)
  }
}

export function storeWindows(b:Rig){
  const {p,field,bead,fine,dry,ice,box}=b
  const {depth:d,use,bays}=p
  const base=use==='florist'?jade:use==='instrument'?putty:use==='press'?oak:
    use==='audio'?ebony:use==='cloth'?flax:use==='repair'?steel:field
  const m=use==='press'?oak:use==='cloth'?bronze:ice?nickel:dry?steel:bead
  for(let j=0;j<=bays.length;j++)post(b,j?bays[j-1].r:p.left,j===0||j===bays.length,m)
  for(const [i,lite] of bays.entries()){
    apron(b,lite,i,base)
    pelmet(b,lite,i,m)
    if(!fine)continue
    const {l,r,sill:y,lintel:h}=lite
    box(seal,(l+r)*.5,y+.008,d,r-l-.065,.029,.051)
    box(seal,(l+r)*.5,h-.005,d,r-l-.067,.031,.049)
    if(ice||dry)box(ice?pearl:edge,(l+r)*.5,h-.016,d-.079,r-l-.31,.038,.087)
  }
}
