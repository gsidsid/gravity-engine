import {
  type Rig, bronze, ebony, flax, glass, gun, jade, milk, nickel, oak,
  oil, oxide, pair, pearl, putty, seal, soot, steel, warm, zinc,
} from './kit'

// Fixed over-door fixture, baked into the stock as each wall is
// fabricated. The visor cuts light above the opening. Sample only the
// new return and never change exposure, emissive faces or UV metadata.
function wash(b:Rig,first:number,x:number,width:number,cold:boolean){
  const {t,at,box}=b
  const {pos,norm,tint,finish}=t.content()
  const [X,Y,Z]=at(x,2.441,.474)
  const scale=1/(width*width+.135)
  for(let j=first,i=j*3;i<pos.length;i+=3,j++){
    if(finish[j*2+1]===70)continue
    const dx=X-pos[i],dy=Y-pos[i+1],dz=Z-pos[i+2]
    if(dy<=0||dz<=0)continue
    const incidence=dx*norm[i]+dy*norm[i+1]+dz*norm[i+2]
    if(incidence<=0)continue
    const lateral=scale*dx*dx,range=dy*dy+dz*dz
    const a=incidence/Math.sqrt(dx*dx+range+.009)
    const gain=Math.min(.676,1.14*a/(1+.43*range+lateral*(1+lateral)))
    const k=j*4
    tint[k]+=(1-tint[k])*gain*(cold?.482:.781)
    tint[k+1]+=(1-tint[k+1])*gain*(cold?.497:.537)
    tint[k+2]+=(1-tint[k+2])*gain*(cold?.508:.304)
  }
  box(cold?steel:gun,x,2.504,.309,width+.111,.126,.447)
  box(cold?pearl:warm,x,2.449,.454,width,.043,.103)
  box(soot,x,2.461,.53,width+.069,.092,.028)
}

function market(b:Rig){
  const {box,rod,bolt,p,bead,fine,ice}=b
  const {door:x,hand:h,use}=p
  if(use==='florist'){
    // Tall nursery backlight above a waterproof washable kick.
    box(jade,x,1.16,.184,1.214,2.209,.069)
    box(gun,x,1.586,.219,1.056,1.242,.048)
    box(glass,x,1.599,.241,.975,1.115,.031)
    for(const y of [1.253,1.877])box(jade,x,y,.258,1.02,.031,.063)
    box(steel,x,.473,.227,1.103,.652,.044)
    const a=x-h*.839
    rod(ice?nickel:bronze,[a,.056,.169],[a,2.579,.169],.047,10)
    for(const y of [.494,1.474,2.407])box(jade,a,y,.142,.143,.063,.149)
    rod(gun,[a,1.332,.162],[a,1.332,.29],.098,12)
    rod(putty,[a,1.332,.287],[a,1.332,.307],.077,13)
    if(fine)rod(seal,[a,1.332,.31],[a+.035,1.379,.31],.008,8)
    box(ice?steel:bronze,x,.882,.247,1.063,.089,.128)
  }else{
    // Split insulated cold-room door, external latches and steel shoes.
    for(const s of pair){
      const v=x+s*.304,a=x+s*.565
      box(putty,v,1.176,.202,.589,2.185,.106)
      box(zinc,v,.261,.251,.57,.318,.061)
      box(seal,x+s*.044,1.207,.269,.052,2.045,.039)
      for(const y of [.568,1.867]){
        box(nickel,a,y,.259,.174,.098,.091)
        if(fine)bolt(a-s*.036,y,.3045)
      }
      box(bead,x+s*.217,1.693,.262,.103,.681,.057)
    }
    box(gun,x,1.119,.286,.573,.089,.089)
    rod(steel,[x-.176*h,1.118,.321],[x-.176*h,1.409,.391],.032,10)
  }
}

function study(b:Rig){
  const {box,p,rod,fine,bolt,bead,wall}=b
  const {door:x,hand:h,use}=p
  if(use==='audio'){
    box(ebony,x,1.153,.196,1.227,2.158,.102)
    // Graduated felt wedges on the recording-room side of the door.
    for(let i=0;i<6;i++){
      const v=x+(i-2.5)*.18
      const depth=.072+.034*((4+i)%3)
      box(i===3?wall:oil,v,1.387,.219+depth*.5,.164,1.578,depth)
    }
    box(seal,x,.284,.253,1.143,.307,.062)
    box(bronze,x-h*.427,1.056,.318,.104,.526,.115)
    box(soot,x,2.192,.243,.875,.064,.086)
    box(milk,x+h*.256,2.195,.279,.196,.022,.034)
  }else{
    // Linen changing curtain with a central overlap. The hanging
    // material is gathered on a rod above the service opening.
    rod(bronze,[x-.725,2.248,.253],[x+.725,2.248,.253],.028,11)
    for(const s of pair)box(steel,x+s*.673,2.252,.196,.087,.115,.212)
    for(let i=0;i<10;i++){
      const a=x+(i-4.5)*.122
      const z=.25+.018*(i%2)
      const y=.036+.004*(i%3)
      box(i===5?bead:i%2?flax:wall,a,1.133+y*.5-.006*(i%2),z,.134,2.247-y,.041)
      if(fine)bolt(a,2.176,z+.0205,.009)
    }
    box(bronze,x+.042,1.218,.297,.069,.178,.039)
  }
}

function catalogue(b:Rig){
  const {box,p,rod,fine,field}=b
  const {door:x,hand:h,use}=p
  if(use==='instrument'){
    box(putty,x,1.162,.211,1.241,2.162,.094)
    box(steel,x+h*.263,1.528,.248,.336,1.154,.081)
    box(glass,x+h*.263,1.533,.289,.262,1.066,.036)
    box(pearl,x+h*.363,1.526,.31,.017,.941,.023)
    const a=x-h*.483
    rod(gun,[a,.89,.373],[a,1.663,.373],.024,10)
    for(const y of [.913,1.631])rod(nickel,[a,y,.246],[a,y,.391],.021,9)
    box(field,x,.228,.263,1.159,.238,.045)
    return
  }
  box(oak,x,1.177,.192,1.216,2.177,.049)
  for(const s of pair)box(ebony,x+s*.511,1.168,.225,.063,2.11,.061)
  box(ebony,x,1.738,.228,.97,.792,.043)
  box(field,x,1.756,.249,.889,.687,.022)
  box(gun,x,1.112,.212,.713,.174,.063)
  box(bronze,x,1.126,.233,.641,.091,.051)
  box(bronze,x,1.017,.29,.763,.042,.171)
  if(fine)box(ebony,x,1.021,.373,.782,.059,.033)
  box(steel,x,.197,.216,1.161,.192,.052)
}

function freight(b:Rig){
  const {box,p,rod,bolt,ice,field,bead,fine}=b
  const {door:x,hand:h,use}=p
  if(use==='dispatch'){
    // Secure two-level turning hatch with a carrier rail.
    box(field,x,1.156,.192,1.19,2.204,.083)
    box(seal,x,1.341,.241,.861,.728,.083)
    box(steel,x,1.397,.267,.797,.563,.064)
    box(nickel,x,1.343,.294,.682,.072,.046)
    box(ice?zinc:bead,x,1.019,.322,.918,.067,.218)
    box(gun,x-h*.477,1.764,.247,.084,.297,.073)
    if(fine)box(warm,x-h*.477,1.848,.279,.048,.026,.026)
  }else{
    box(ice?steel:oxide,x,1.149,.191,1.171,2.172,.079)
    box(seal,x,1.887,.236,.982,.486,.065)
    for(let i=0;i<5;i++)box(zinc,x,1.754+i*.073,.275,.922,.042,.087)
    for(const y of [.33,.598]){
      const v=x-h*.641
      box(bead,v,y,.229,.186,.131,.163)
      if(fine)bolt(v,y,.3105,.023)
    }
    rod(gun,[x-.426,1.192,.308],[x+.426,1.192,.308],.044,12)
    for(const s of pair)box(steel,x+s*.374,1.196,.269,.115,.168,.127)
  }
}

export function storeBack(b:Rig){
  const {box,p,t}=b
  const {door:x,hand:h,use}=p
  const first=t.pos.length/3
  box(soot,x,1.162,.134,1.337,2.291,.092)
  if(use==='audio'||use==='cloth')study(b)
  else if(use==='instrument'||use==='press')catalogue(b)
  else if(use==='grocer'||use==='florist')market(b)
  else freight(b)
  const task=use==='instrument'||use==='dispatch'||use==='grocer'
  const offset=task?.348:use==='audio'||use==='cloth'?-.224:0
  wash(b,first,x+h*offset,task?.43:offset?.769:1.136,task)
  if(b.fine){
    // Non-slip interior landing, kept well clear of the rear leaf.
    box(task?seal:oil,x,.025,.658,1.132,.024,.466)
    for(const s of pair)box(task?steel:bronze,x+s*.547,.037,.651,.022,.011,.423)
  }
}
