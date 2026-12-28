import type { Drawing } from '../../urban/estates/drawing'
import { type Bench, bench, brass, felt, gun, hands, iron, nickel, seal, steel, porcelain } from './supportsKit.ts'

// The frontage remains clear right up to the original 1240 × 1310 mm
// supports. The head passes through the folded soffit at 5095 and seats
// on the weather edge. The service riser follows the lease's handedness.
export function estatePier(site:Drawing,x:number,z:number,hand:number){
  const b=bench(site.g.g,site.theme,site.lease.name,x,z,site.near)
  const {shoe,box,fine}=b
  const {p,lease,cold,hot,lining,core}=site
  const service=hand===lease.direction
  const heavy=lease.use===3, hall=lease.use===1
  const plinth=cold?.872:heavy?.592:hot?.438:hall?.613:.472
  const head=5.095-(cold?.614:heavy?.514:service?.37:.296)
  const corner=hot?.081:cold?.144:hall?.134:.116
  shoe(heavy?core:site.concrete,0,-.031,1.24,1.248,0,plinth,corner)
  shoe(cold?site.ceramic:hot?p.frame:site.concrete,0,-.017,1.193,1.249,head,5.22,corner*.79)
  if(fine){
    box(steel,0,plinth+.033,-.021,1.153,.116,1.206)
    box(core,0,head-.012,-.014,1.132,.159,1.174)
    box(hall?brass:lining,0,head+.132,-.003,1.217,.063,1.274)
    // Recessed forklift bumper cast into the base, with a replaceable
    // brass wear witness used on public halls and industrial leases.
    box(gun,0,.216,.559,.844,.174,.123)
    box(hall||heavy?brass:steel,0,.232,.625,.623,.079,.06)
  }
  const pier={...b,site,hand,plinth,head,service,heavy,hall}
  if(cold)thermal(pier)
  else if(hot)hoist(pier)
  else leader(pier)
}

type Pier=Bench&{site:Drawing;hand:number;plinth:number;head:number;service:boolean;heavy:boolean;hall:boolean}

// A replaceable bronze leader sits outside a load-bearing concrete
// leaf. Opposite it a dry cabinet has a folded frame and a winding key.
function leader(a:Pier){
  const {site,box,t,shoe,at,stud,panel,hand,plinth,head,fine,service,hall}=a
  const {p,core,concrete}=site
  const q=hand*(hall?.323:.351)
  const mid=(plinth+head)*.5,h=head-plinth
  const leaf=-hand*(service?.118:.054)
  shoe(hall?site.ceramic:concrete,leaf,-.048,service?.768:.913,.996,plinth-.051,head+.034,.082)
  box(core,q,mid,-.039,.238,h+.051,.716)
  box(p.flank,-q,mid,.431,.172,h+.084,.184)
  if(!fine){
    box(gun,0,head-.011,-.016,1.103,.152,1.153)
    box(steel,0,plinth+.037,-.027,1.142,.128,1.158)
    if(service){
      box(brass,q,mid,.412,.191,h+.084,.222)
      box(gun,q,plinth+.183,.427,.304,.289,.332)
      box(iron,q,mid+.368,.349,.281,.147,.464)
    }else{
      box(p.frame,q,mid,.371,.214,h-.091,.186)
      box(iron,0,1.767,.464,.46,1.473,.151)
      box(hall?brass:site.lining,0,1.771,.534,.348,.896,.082)
    }
    return
  }
  for(const x of [q,-q]){
    box(gun,x,head-.156,.458,.264,.347,.226)
    stud(hall?brass:nickel,x,head-.218,.561,.052)
  }
  if(service){
    t.pipe(brass,at(q,plinth+.153,.442),at(q,head-.068,.442),.107,9)
    box(iron,q,plinth+.187,.411,.309,.304,.374)
    stud(steel,q,plinth+.192,.592,.084)
    for(const y of [1.237,2.863,head-.523]){
      box(gun,q,y,.342,.312,.129,.194)
      t.pipe(nickel,at(q,y-.048,.442),at(q,y+.046,.442),.139,7)
    }
    // Raised seam on the access cover, clear of the cleanout.
    panel(site.lining,leaf,1.611,.46,.294,1.588,.134,.032)
    box(steel,leaf,1.193,.531,.174,.071,.043)
  }else{
    box(p.frame,q,mid,.392,.229,h-.124,.207)
    panel(core,0,1.772,.464,.471,1.491,.177,.056)
    box(site.lining,0,1.885,.543,.399,1.011,.089)
    box(seal,0,2.113,.588,.284,.194,.037)
    box(hall?brass:steel,0,2.121,.609,.209,.047,.036)
    stud(nickel,hand*.104,1.574,.579,.039)
    box(gun,0,1.209,.542,.298,.156,.087)
  }
}

// Heavy heat-loss protection over the boot. The steel uprights flank
// the insulated plenum, with a low intake and a separate high diffuser.
function thermal(a:Pier){
  const {site,box,shoe,stud,panel,plinth,head,fine,service,hall}=a
  const {p,core}=site
  const mid=(plinth+head)*.5,h=head-plinth
  shoe(p.rib,0,-.108,.982,.928,plinth-.111,head+.084,.139)
  for(const s of hands)box(site.ceramic,s*.377,mid,.212,.227,h+.114,.608)
  box(core,0,mid,.399,.576,h+.011,.194)
  if(!fine){
    box(steel,0,plinth+.03,-.017,1.124,.177,1.183)
    box(gun,0,head-.51,.483,.56,.747,.156)
    box(service?felt:site.lining,0,service?plinth+.581:1.818,.468,.479,service?.613:1.191,.171)
    box(p.shell,0,head-.492,.557,.453,.227,.078)
    return
  }
  const vent=(y:number,n:number)=>{
    const height=n*.118+.143
    panel(steel,0,y,.489,.554,height,.168,.054)
    box(felt,0,y,.565,.411,height-.099,.066)
    for(let j=0;j<n;j++)
      box(j===0&&hall?brass:porcelain,0,y+.118*(j-(n-1)*.5),.601,.383,.047,.079)
  }
  vent(head-.534,4)
  if(service)vent(plinth+.584,5)
  else{
    panel(site.lining,0,1.816,.457,.467,1.278,.181,.059)
    box(seal,0,1.973,.558,.224,.421,.061)
    stud(nickel,0,1.414,.544,.074)
  }
  for(const s of hands){
    box(iron,s*.376,1.176,.503,.191,.231,.104)
    stud(nickel,s*.376,1.174,.547,.041)
    box(p.flank,s*.367,head-.253,.488,.157,.36,.129)
  }
}

// Paired freight stanchions, with top and bottom transverse keepers.
// Fewer channels are needed at apartments. The inner service side of
// each pair has exposed hydraulic lines and the load side a dust guard.
function hoist(a:Pier){
  const {site,box,t,at,stud,panel,plinth,head,fine,service,heavy}=a
  const {p,lining}=site
  const mid=(plinth+head)*.5,h=head-plinth
  const spread=heavy?.289:.254
  for(const d of hands){
    const x=d*spread
    box(iron,x,mid,-.061,heavy?.178:.122,h+.109,.916)
    box(lining,x,mid,.382,heavy?.406:.314,h+.088,.128)
  }
  box(p.frame,0,mid,-.487,.816,h+.056,.12)
  if(!fine){
    box(gun,0,plinth+.131,.326,1.073,.261,.318)
    box(steel,0,head-.17,.312,.981,.182,.348)
    if(service){
      box(brass,0,mid,.217,.132,h-.177,.141)
      box(p.flank,0,1.538,.329,.893,.313,.367)
    }else{
      box(iron,0,2.032,.418,.691,1.424,.213)
      box(felt,0,2.124,.518,.491,.986,.124)
    }
    return
  }
  const plate=heavy?1.051:.926
  for(const y of [plinth+.171,head-.212]){
    box(gun,0,y,.333,plate,.269,.321)
    box(p.rib,0,y,.478,plate-.086,.202,.092)
    for(const d of hands)stud(nickel,d*spread,y,.519,.061)
  }
  if(service){
    for(const d of hands)t.pipe(d<0?brass:seal,at(d*.093,plinth+.169,.229),
      at(d*.093,head-.174,.229),.057,8)
    for(const y of [1.56,3.291])box(p.frame,0,y,.302,.516,.109,.348)
    panel(iron,0,1.582,.483,.404,.349,.114,.04)
    stud(brass,0,1.584,.538,.104)
  }else{
    panel(p.frame,0,2.071,.428,.719,1.486,.207,.097)
    box(felt,0,2.11,.537,.488,1.079,.063)
    for(const y of [1.734,2.034,2.334])box(steel,0,y,.57,.555,.119,.077)
  }
}
