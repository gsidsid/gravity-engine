import type { Film } from './matineeFilm'

// Range's poster commemorates the first suspended crossing, before the
// rail double-deck was enclosed. The two piers cast a single long shade.
function crossing(f:Film){
  const {disc,cut,line,range,block,bisque,gold,slate,carbon,fir,taupe,pearl,fine}=f
  disc(bisque,.65,.702,.291)
  range(taupe,.003,.505,.642,.552,.457,.299,.486,.69,.741)
  range(fir,.009,.491,.429,.221,.115,.171,.37,.323,.504)
  cut(slate,[.269,.022],[.579,.347],[.771,.014])
  line(gold,.413,.016,.56,.293,.018)
  line(carbon,.019,.368,.979,.426,.081)
  line(slate,.022,.404,.981,.453,.032)
  for(const [u,h] of [[.41,.595],[.736,.887]]){
    const w=u<.5?.013:.026
    cut(carbon,[u-w,.141],[u+w,.141],[u+w*.72,h],[u-w*.72,h])
    block(carbon,u-w*1.37,h-.028,w*2.74,.055)
    block(gold,u-w*.417,h+.015,w*.834,.024)
    for(const s of [-1,1])for(let j=0;j<(fine?4:2);j++){
      const end=u+s*(.155-j*(fine?.033:.062))
      line(carbon,u,h-.056-.017*j,end,.403+end*.046,.011)
    }
  }
  block(carbon,.518,.414,.138,.063)
  if(fine)for(let i=0;i<4;i++)block(pearl,.526+.032*i,.444,.022,.011)
  range(carbon,.002,.312,.276,.129,.094,.146,.117,.22,.317)
}

// Frost's negative. Painted metal against polar night, a wet red boot
// stripe, working lights and fractured ice in front of the bow.
function drift(f:Film){
  const {cut,disc,line,range,block,carbon,pearl,frost,slate,tide,lake,rose,gold,fine}=f
  disc(frost,.809,.698,.218)
  range(tide,.006,.338,.562,.451,.382,.348,.403,.595,.489,.686)
  range(lake,.003,.493,.485,.201,.294,.323,.249,.505)
  block(slate,.007,.011,.981,.225)
  cut(carbon,[.28,.476],[.891,.329],[.853,.164],[.395,.164])
  cut(rose,[.339,.279],[.887,.247],[.847,.181],[.385,.18])
  block(carbon,.505,.389,.307,.148)
  block(pearl,.529,.511,.157,.103)
  block(carbon,.533,.525,.154,.045)
  block(frost,.515,.6,.192,.071)
  block(gold,.523,.624,.161,.033)
  block(carbon,.508,.662,.203,.024)
  block(carbon,.627,.678,.013,.21)
  line(carbon,.577,.751,.688,.774,.015)
  line(slate,.63,.845,.697,.666,.009)
  block(rose,.734,.529,.054,.202)
  block(carbon,.723,.704,.075,.045)
  line(frost,.492,.487,.447,.619,.037)
  block(pearl,.437,.61,.036,.023)
  if(fine){
    block(gold,.63,.873,.008,.018)
    for(let i=0;i<7;i++)block(lake,.529+.024*i,.612,.005,.057)
    for(let i=0;i<5;i++)block(pearl,.458+.036*i,.369,.014,.018)
    line(tide,.33,.55,.436,.623,.015)
  }
  cut(frost,[.003,.201],[.226,.15],[.431,.068],[.197,.021],[.003,.045])
  cut(pearl,[.217,.187],[.318,.254],[.41,.189],[.332,.167])
  cut(frost,[.503,.018],[.67,.111],[.994,.155],[.98,.028])
}

// Copper's first cross-cut oreway. The long triangular stacker has an
// offset counterweight and a discharge conveyor at the head of the pile.
function ore(f:Film){
  const {block,disc,cut,line,range,carbon,slate,plum,clay,bisque,taupe,gold,fine}=f
  disc(bisque,.642,.593,.447)
  range(taupe,.002,.465,.486,.448,.302,.374,.432,.675,.56)
  range(clay,.009,.32,.286,.241,.14,.317,.215,.334,.463)
  for(let i=0;i<3;i++){
    const a=.091+.136*i
    block(plum,a,.031,.016,.439)
    line(slate,a,.133,a+.124,.431,.024)
    block(carbon,a-.016,.447,.047,.039)
  }
  block(slate,.028,.465,.46,.041)
  cut(carbon,[.558,.124],[.664,.669],[.743,.669],[.83,.124])
  cut(clay,[.635,.108],[.695,.494],[.758,.112])
  block(plum,.599,.58,.202,.12)
  block(carbon,.624,.686,.153,.058)
  block(gold,.648,.643,.117,.023)
  line(carbon,.433,.437,.934,.833,.098)
  line(slate,.423,.479,.944,.884,.022)
  line(slate,.52,.483,.646,.901,.026)
  line(slate,.643,.896,.684,.642,.064)
  line(plum,.64,.895,.925,.866,.013)
  block(carbon,.871,.687,.097,.159)
  block(plum,.432,.373,.048,.129)
  if(fine){
    for(let j=0;j<8;j++)line(carbon,.46+.06*j,.441+.048*j,.498+.06*j,.546+.048*j,.013)
    line(plum,.454,.399,.45,.251,.021)
    block(bisque,.641,.883,.009,.021)
  }
  range(carbon,.005,.232,.175,.076,.159,.304,.214,.14,.113,.23,.187)
}

// Rounded atmospheric disc behind an orbital ferry. The habitat rail
// is lit diffusely while only a narrow edge catches the docking lights.
function freighter(f:Film){
  const {block,line,disc,cut,c,d,carbon,slate,light,gold,fine}=f
  disc(light,.722,.609,.421)
  line(d,.091,.512,.934,.237,.047)
  line(c,.163,.207,.841,.025,.011)
  cut(c,[.012,.092],[.37,.178],[.981,.236],[.981,.011],[.012,.011])
  cut(slate,[.182,.383],[.38,.511],[.816,.719],[.928,.645],[.848,.46],[.367,.332])
  cut(carbon,[.198,.37],[.591,.508],[.919,.583],[.841,.422],[.441,.294])
  cut(c,[.426,.506],[.653,.789],[.755,.804],[.713,.514])
  cut(slate,[.643,.801],[.754,.866],[.79,.84],[.755,.745])
  line(light,.274,.43,.446,.511,.027)
  line(carbon,.457,.53,.822,.638,.096)
  line(gold,.598,.601,.796,.655,.016)
  cut(carbon,[.383,.34],[.722,.199],[.807,.243],[.665,.427])
  cut(c,[.491,.338],[.713,.223],[.77,.241],[.632,.331])
  block(slate,.849,.539,.103,.133)
  block(light,.942,.555,.015,.101)
  line(light,.937,.584,.988,.57,.014)
  if(fine){
    for(let j=0;j<6;j++)block(light,.462+j*.021,.413+.014*j,.009,.019)
    line(c,.156,.303,.221,.369,.013)
    line(slate,.232,.244,.278,.356,.021)
    block(carbon,.478,.255,.091,.076)
  }
}

function relay(f:Film){
  const {block,line,disc,range,c,d,carbon,slate,light,gold,fine,w,cut}=f
  disc(light,.496,.641,.21)
  range(d,.003,.611,.454,.379,.421,.296,.418,.388,.49,.522)
  range(c,.008,.437,.362,.207,.253,.289,.103,.225,.396)
  const dish=(u:number,h:number,r:number)=>{
    const span=r/w
    cut(slate,[u-span*.48,.041],[u-.017,h],[u+.017,h],[u+span*.58,.041])
    block(carbon,u-.011,h-.009,.022,.113)
    const cx=u+.032,cy=h+.142
    // A deep receiving bowl in profile and feed held at the prime focus.
    let x=cx-span,y=cy+.189*r
    for(let j=1;j<=8;j++){
      const a=j*.25-1,v=cx+span*a,t=cy+r*(a*.337+a*a*.526)
      line(carbon,x,y,v,t,r*.105)
      if(j===1||j===7)line(slate,v,t,cx-.102*r,cy+.619*r,.013)
      x=v;y=t
    }
    block(carbon,cx-.102*r-.009,cy+.596*r,.018,.055)
    block(gold,cx-.102*r-.005,cy+.637*r,.011,.021)
  }
  dish(.69,.316,.472)
  if(fine)dish(.307,.185,.172)
  line(carbon,.812,.146,.851,.649,.037)
  line(slate,.829,.477,.877,.481,.022)
  range(carbon,.004,.093,.148,.132,.082,.149,.228,.17)
}

function rim(f:Film){
  const {block,line,cut,c,d,light,pearl,slate,carbon,gold,range,fine}=f
  // Terraced spillway, reservoir and the shallow parapet of the gallery.
  range(d,.007,.521,.462,.543,.389,.461,.642,.497,.528)
  cut(light,[.006,.371],[.995,.343],[.992,.11],[.006,.118])
  cut(c,[.031,.159],[.974,.46],[.877,.035],[.03,.009])
  line(slate,.038,.393,.964,.505,.111)
  for(let i=0;i<6;i++){
    const u=.175+i*.136,y=.401+i*.016
    cut(slate,[u-.02,.019],[u,y],[u+.036,y],[u+.061,.02])
    block(carbon,u+.037,y-.203,.092,.201)
    line(i===4?gold:pearl,u+.061,y-.127,u+.104,.084,.072)
  }
  block(carbon,.618,.473,.211,.183)
  block(c,.646,.642,.089,.175)
  block(slate,.63,.793,.182,.056)
  line(slate,.775,.52,.775,.82,.026)
  block(light,.641,.555,.17,.043)
  line(carbon,.063,.431,.969,.545,.037)
  if(fine)for(let j=0;j<6;j++)block(c,.655+j*.024,.541,.009,.062)
  range(carbon,.002,.179,.125,.024,.053,.041,.079,.114,.247)
}

function recital(f:Film){
  const {block,disc,line,cut,slate,c,carbon,light,gold,fine}=f
  // Mechanical action of a pipe choir seen from the gallery.
  disc(c,.691,.601,.433)
  block(slate,.021,.136,.965,.288)
  for(let i=0;i<11;i++){
    const u=.304+i*.058,h=.376+.046*i+(i%4)*.033
    const m=i%2?carbon:slate
    cut(m,[u,.292],[u,h],[u+.044,h+.021],[u+.044,.259])
    block(i%2?gold:light,u+.005,h-.094,.033,.019)
    if(fine&&i>2)line(light,u+.014,h-.069,u+.014,.371,.011)
  }
  line(carbon,.213,.317,.846,.144,.059)
  cut(c,[.031,.077],[.477,.222],[.862,.069],[.642,.023],[.247,.023])
  for(let i=0;i<4;i++)line(light,.062,.12+i*.044,.546,.023+i*.007,.013)
}

function gallery(f:Film){
  const {block,disc,line,cut,carbon,d,c,light,gold,fine}=f
  // Empty stage, illuminated fly loft and old tracking spots.
  block(carbon,.012,.015,.968,.198)
  cut(d,[.617,.854],[.651,.837],[.857,.181],[.441,.181])
  cut(c,[.847,.908],[.867,.871],[.713,.192],[.357,.192])
  disc(light,.637,.193,.389,.131)
  line(carbon,.503,.867,.98,.928,.04)
  line(gold,.522,.818,.962,.871,.021)
  for(let i=0;i<4;i++){
    const u=.62+.078*i,h=.837+.011*i
    block(carbon,u,h,.057,.089)
    line(light,u+.011,h,u+.048,h+.004,.034)
  }
  line(carbon,.706,.213,.689,.624,.028)
  line(carbon,.619,.511,.739,.524,.02)
  block(carbon,.612,.462,.122,.071)
  block(light,.62,.503,.086,.014)
  if(fine)for(let j=0;j<4;j++)block(gold,.044+j*.054,.058,.036,.013)
}

function eclipse(f:Film){
  const {block,disc,line,cut,carbon,slate,c,light,gold,fine}=f
  disc(light,.67,.552,.491)
  disc(c,.692,.521,.47)
  disc(carbon,.719,.513,.457)
  line(gold,.244,.23,.932,.766,.018)
  disc(light,.415,.362,.046)
  line(slate,.213,.111,.904,.577,.029)
  cut(carbon,[.016,.144],[.179,.163],[.72,.079],[.983,.009],[.016,.009])
  if(fine)for(let j=0;j<11;j++){
    const x=.379+.031*j,y=.146+.031*(j%3)
    block(light,x,y,j%4?.005:.011,.012)
  }
}

function transfer(f:Film){
  const {block,disc,line,carbon,slate,c,light,d,gold,fine,w}=f
  // Negative and positive tracks of a stereophonic mix, over the
  // enlarged plan of an optical reproducer. All tracks end on the hub.
  disc(d,.74,.478,.525)
  disc(carbon,.74,.478,.476)
  for(let j=0;j<5;j++){
    const a=j*2*Math.PI/5+.27
    disc(c,.74+.316*Math.cos(a)/w,.478+.251*Math.sin(a),.128)
  }
  disc(light,.74,.478,.128)
  disc(slate,.74,.478,.047)
  line(gold,.062,.443,.74,.467,.029)
  const n=fine?23:13
  for(let i=0;i<n;i++){
    const h=.031+Math.abs(Math.sin(i*.416))*Math.sin(Math.PI*i/n)*.284
    block(i%3?light:gold,.068+.478*(i+.5)/n,.445-.5*h,.008,h)
  }
  line(light,.078,.249,.467,.263,.011)
}
const pictures={crossing,drift,ore,freighter,relay,rim,recital,gallery,eclipse,transfer}
export function expose(f:Film){pictures[f.poster.show](f)}
