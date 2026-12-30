import type { PortTheme } from '../../berths/reserve'

// The lease and the maker are separate. Lease names still control the
// equipment, cash desk, sponsored products and power connection. These
// are the trading names on the public side of those same thresholds.
export type Letter = 'mill'|'book'|'fine'|'optic'|'press'|'hire'|'bus'|'coil'|'job'
export type Device = 'aurora'|'gantry'|'stylus'|'meter'|'fan'|'floe'|'heartwood'|'ember'|'split'|'crescent'|'escapement'|'tidal'|'clevis'|'grain'|'malt'|'seed'|'water'|'mast'|'portage'|'quay'|'rime'|'sunray'|'kiln'|'fold'|'warp'|'forge'|'comb'|'cell'|'arc'|'inductor'|'cross'|
  'leaf'|'page'|'beam'|'press'|'pin'|'hall'|'dial'|'gate'|'kite'|'seal'
export type Finish = 'lacquer'|'cement'|'ceramic'|'sheet'|'bronze'|'glass'|'canvas'
type Stamp = [title:string,cut:Letter]
type Workshop = [device:Device,finish:Finish,ground:number,ink:number,edge:number,...makers:Stamp[]]
const tenancy = {
  // The first three leases in each row are independent local shops.
  // A further name on a long street keeps unrelated trades distinct.
  loaf:['grain','canvas',0x633327,0xffd68b,0xb98044,['Orme','mill'],['Talvi','job'],['Suria','fine']],
  mill:['grain','bronze',0x393528,0xf2dfba,0x9c783c,['Cassin','book'],['Bratt','mill'],['Coria','job']],
  galley:['kiln','lacquer',0x812f1f,0xffd8a1,0xc48848,['Matsu','job'],['Yori','fine'],['Sael','mill']],
  dining:['kiln','bronze',0x472e2a,0xf5bf85,0xc58452,['Moran','mill'],['ENN','press'],['Carola','book']],
  coffee:['press','ceramic',0x37453b,0xf6e2b4,0xad9664,['Idris','job'],['FJELL','hire'],['Niva','optic']],
  tea:['fan','canvas',0x3a4840,0xffeaca,0xb3965f,['Memel','book'],['Eira','fine'],['Soko','mill']],
  spa:['fold','ceramic',0x2a5458,0xaeebdf,0x8bb5a9,['Aven','optic'],['KIVI','coil'],['Tala','book']],
  textile:['warp','bronze',0x452637,0xffce93,0xc4895a,['Mirel','book'],['Yrsa','mill'],['Seijo','fine']],
  loom:['warp','canvas',0x353e58,0xf1dbc2,0x9f7867,['Sorin','fine'],['Strand','job'],['Risco','book']],
  lease:['forge','sheet',0x493914,0xffc35f,0xb38533,['BRANT','hire'],['KORVEN','hire'],['SELCO','press']],
  shop:['forge','cement',0x264445,0xaddaec,0x8a9e99,['VOSSEN','press'],['ILT','bus'],['DUVAL','hire']],
  metal:['pin','sheet',0x613b24,0xfcd7a5,0xa67142,['RENK','bus'],['KALDER','hire'],['OSSA','coil']],
  wash:['comb','sheet',0x233c59,0xb2e5f7,0x839ba4,['LAREN','bus'],['VARL','press'],['ZAHN','hire']],
  cells:['cell','ceramic',0x2a473a,0xcced91,0x93ab6e,['NAL','coil'],['VYRE','bus'],['OSE','press']],
  medical:['cross','glass',0x16463e,0x9ff1ce,0x69a99c,['Alder','optic'],['Isen','fine'],['Saffron','optic']],
  dispensary:['cross','ceramic',0x2e4356,0xd2f2ea,0x8baba9,['Rue','fine'],['Lahti','optic'],['Alma','job']],
  produce:['leaf','lacquer',0x304032,0xe3db9b,0x868f4b,['Valon','mill'],['Ottes','job'],['Prado','fine']],
  nursery:['leaf','ceramic',0x2a4940,0xe2ebbe,0x8c9b68,['Cress','fine'],['Viggo','book'],['Sira','mill']],
  bindery:['page','bronze',0x293749,0xffe7bd,0xb59065,['Ruiz','book'],['Veld','mill'],['Machin','job']],
  news:['page','lacquer',0x642d2b,0xf9d3b3,0xb36549,['Arlen','job'],['Sund','fine'],['SOLA','press']],
  optics:['beam','glass',0x203c4b,0xb3e6f0,0x83a5bd,['TOL','bus'],['Norden','optic'],['VEL','coil']],
  sound:['beam','sheet',0x3a2b48,0xefc0ac,0xb98976,['PASE','coil'],['Runa','optic'],['ADAR','bus']],
  theatre:['hall','bronze',0x571e28,0xeec08f,0xaf7167,['Coda','mill'],['Elsi','book'],['Opera','fine']],
  keys:['dial','glass',0x393a39,0xf4e3bb,0xbfa475,['Lask','job'],['ASKE','coil'],['Kiro','optic']],
  supply:['gate','sheet',0x303a40,0xe4ce95,0xb09260,['WESTAL','hire'],['IVIK','bus'],['DORSA','press']],
  courier:['kite','lacquer',0x253b48,0xfee1a7,0x968e6c,['VANE','press'],['KARST','coil'],['LADO','hire']],
  bank:['seal','lacquer',0x282522,0xf1bc71,0xb48752,['Darley','job'],['Darley','job'],['Lorca','mill']],
} as const satisfies Record<string,Workshop>
export type Business = keyof typeof tenancy
export type Merchant = {
  name:string, cut:Letter, device:Device, finish:Finish, ground:number, ink:number,
  edge:number, theme:PortTheme, business:Business
}

const trades:Record<string,Business>={}
function ledger(b:Business,list:string){
  for(const name of list.split('|')) trades[name]=b
}
ledger('loaf','DAY BREAD|BREAD|BAKEHOUSE|BAKERY')
ledger('mill','GRAIN|MILL|HEARTH')
ledger('galley','BROTH')
ledger('dining','DINER|BISTRO|DINING|GRILL|PANTRY|BOWL')
ledger('coffee','COFFEE|CAFE|APRICOT|DAILIES|CIDER|BREW')
ledger('tea','TEA|JUICE|FILTER BAR|SPRING|INTERVAL|WATER')
ledger('spa','BATHS|RILL BATHS|LOCKERS')
ledger('textile','STEAM PRESS|DYE HOUSE|TREADLE|MENDING|SILK|LINEN|SPINDLE|DYES')
ledger('loom','THREAD WORKS|LEATHER MARKET|CORDAGE|CLOTH|STRAPS|CLOTHING|LOOM|CANVAS|BLUE SLIP|COATS|SLEEVES')
ledger('lease','TOOL HIRE|TOOLS|TOOLSMITH')
ledger('wash','FLEET WASH')
ledger('cells','CHARGE')
ledger('metal','FITTINGS|FORGE|METALS|VALVES|CLAY|SLIPWARE|PARTS|CHAIN|TACKLE|FITTING')
ledger('shop','REPAIRS|REPAIR|WORKS|YARD|FIRING|WELD|HANGAR|TIMBER|CHAIN FERRY|BLUE RUN')
ledger('medical','FIRST AID|HOSPITAL|CLINIC|RECOVERY|WATER LAB')
ledger('dispensary','PHARMACY|RUE CLINIC|THERAPY|SAMPLES')
ledger('produce','FRUIT|GROCER|MARKET|HARVEST|RIVER TRADE|BRIDGE KEEP')
ledger('nursery','GARDENS|CRESS|FLORA|HERBS|FLOWERS|SEEDS|CLOVER|SILVER LEAF')
ledger('bindery','BINDING|BINDERY|SCORES|FOLIO|FOLIOS|CHARTS|RIVER MAPS|DECK MAPS|BOOKS|GUIDES')
ledger('news','PROGRAMMES|POSTERS|RECORDS|PRINT SHOP|PRINT|INK|PRINTS|PRESS|SHEET PRESS')
ledger('theatre','CODA|WEIR STUDIOS|STAGE|STUDIO|FITNESS|HABITAT')
ledger('optics','OPTICS|STILL LAB|LOUPE|EDIT')
ledger('sound','RADIO|AUDIO|RELAY|CABLE|ORBIT')
ledger('keys','KEYS|WATCHES|HOURGLASS|WICKS|GEM HOUSE')
ledger('supply','STORES|THE STORE|SUPPLY|PLANT|DEPOT|ORDERS')
ledger('courier','PARCELS|TRAVEL|PACKING|FREIGHT')
ledger('bank','BANK|TRADING|CREDIT|EXCHANGE|ECHO BANK')
// Same ledger controls the smaller shuttered street counters at the
// base of the commercial estates. These names are internal use codes.
ledger('loaf','BAKE|LOAF')
ledger('mill','FINCH|MALT|SILO|NUTRIENT')
ledger('galley','MALLOW|CORNER|POTS')
ledger('dining','BLUE OAK|PLATES|SALT')
ledger('coffee','SIDECAR|SOUTH|ROAST|TERRACE')
ledger('tea','LARK|LANE')
ledger('loom','HIDES|FELT|WOOL|SPOOL|KNOT|WARP')
ledger('textile','NEEDLE|VEIL|WEAVE')
ledger('produce','FIG AND FIR|ROOT|VINE|BLOOM')
ledger('nursery','SPROUT|CEDAR|ROOFTOP')
ledger('bindery','STUDY|ARCHIVE|MAPS|SCRIBE|FILES')
ledger('news','PROOF|GEO')
ledger('theatre','MIX|GUILD')
ledger('bank','RESERVE|LAW|OPAL')
ledger('courier','OWLS|OWLET|BAGS|VANE|MISSION|BAGGAGE|DROP|PARCEL')
ledger('keys','TIME|LOCK|COMPASS|GILT')
ledger('optics','LENS|COVE|MIXER')
ledger('sound','DECIBEL|AIR|MUSIC|EMF|OHM|ARC')
ledger('cells','ELECTRO|GRID|PHASE|PURGE')
ledger('wash','GRIT')
ledger('lease','GEAR|RIG|CLAMP')
ledger('metal','BRAZE|CNC|MINE|KEEL')
ledger('shop','DOCK|ELEMENT|SLATE')
ledger('supply','TAIL|PLATE|SWIFT')
ledger('mill','BREAD ROOM|STONE MILL|MILL KITCHEN')
ledger('textile','SAIL LOFT|TAILOR|CUTTING ROOM|THE LINEN SHOP|DYE WORKS')
ledger('loom','SPINNERS|CLOTH HALL')
ledger('sound','LUTHIER')
ledger('nursery','GROWERS|NURSERY|SEED BANK|POLLEN HOUSE')
ledger('produce','FISH MARKET|PRODUCE')
ledger('spa','COPPER BATHS|SALT BATH|STEAM')
ledger('tea','TEA ROOM')
ledger('news','DAILY PRESS|EDITIONS')
ledger('bindery','BOOKBINDERS')
ledger('medical','DAY CLINIC|MED BAY|MEDIC')
ledger('supply','CHANDLERY|PORTER')
ledger('shop','LENS REPAIR|WORKSHOP|RIGGING')
ledger('galley','CANTEEN|THE MESS|MEALS')
ledger('dining','OAK KITCHEN|SUPPER')
const defaults:Record<string,Business>={
  textile:'loom', paper:'news', produce:'produce', repair:'shop', coffee:'coffee',
  garden:'nursery', cafe:'coffee', kitchen:'dining', reader:'bindery', tailor:'textile',
  counter:'supply', clinic:'dispensary', ticket:'theatre', parts:'metal',
  post:'courier', deli:'dining', supply:'supply', nursery:'nursery', mill:'mill', radio:'optics',
}

// Keep civic and residential labels on multi-use streets. A tenant
// unknown to the commission keeps its existing identity and type.
export function commission(theme:PortTheme,lease:string):Merchant|undefined{
  return trades[lease]?merchant(theme,lease):undefined
}

export const publicOffice=(word:string)=>/^(POST|FERRY|WINTER POST|OUTPOST|INTERLINE|TICKETS|ISOLATION)$/.test(word)

// The painted leases follow their firms when they move to another bay.
// The substrate belongs to the installer, unaffected by civic sign tint.
const special:Record<string,[Finish,number,number,number]>={
  Yori:['canvas',0x202e46,0xffc898,0xb38965],
  Sael:['cement',0x4b3523,0xeaca8d,0xb07e4a],
  KIVI:['glass',0x2d4244,0x9bebef,0x94acb2],
  Tala:['bronze',0x533622,0xffce86,0xaa7c54],
  Yrsa:['canvas',0x394641,0xdbe7c5,0xb5a77d],
  Seijo:['lacquer',0x224146,0xffdaa7,0x8dad99],
  KORVEN:['sheet',0x29384a,0xc8dae9,0xbf7142],
  SELCO:['lacquer',0x5c291e,0xf3cba1,0xad6246],
  VYRE:['glass',0x1c3343,0x9ac9f4,0x638b9f],
  OSE:['cement',0x392823,0xffbb58,0xa05c36],
  VARL:['sheet',0x22272c,0xefcb9f,0xb48156],
  ZAHN:['sheet',0x2c4341,0xa7e6dc,0x7e958c],
  Talvi:['ceramic',0x193441,0x86d8dd,0x91aeae],
  Suria:['canvas',0x803b1f,0xffc467,0xa26c46],

  // Independent metal and appliance shops. Chromate stripes, acid-
  // etched glass and furnace enamel come from their repair trades.
  Bratt:['sheet',0x324547,0xc3c057,0x6a8c86],
  Coria:['canvas',0x772b26,0xf2b080,0x92806c],
  ILT:['sheet',0x40432b,0xc9e371,0x8c9e63],
  DUVAL:['cement',0x292625,0xf4893f,0x995338],
  KALDER:['bronze',0x183540,0xdbb668,0xd07f42],
  OSSA:['lacquer',0x1e2422,0xe3ae36,0xa66327],
  ASKE:['sheet',0x2c1830,0xe1a0ca,0xbe8592],
  Kiro:['ceramic',0x164d45,0x98dec5,0x5ba290],
  IVIK:['lacquer',0x52242b,0xf89878,0xc09776],
  DORSA:['cement',0x433024,0xd7de90,0xaca187],
  KARST:['sheet',0x192d3b,0x86e1ed,0x326a91],
  LADO:['bronze',0x2f372a,0xc9db7e,0x837c44],

  // Light-sensitive trades. The sign colours follow their stock,
  // contact papers, filter glass, hand-woven tape or glazed tile.
  Sund:['cement',0x202e3e,0xbedaee,0x8eacbe],
  SOLA:['bronze',0x502422,0xff7a45,0x985336],
  Norden:['lacquer',0x2b2d52,0xbaaff3,0x7c789b],
  VEL:['sheet',0x283931,0x71d6bf,0x619388],
  Runa:['glass',0x172b38,0x68e3e7,0x428f9b],
  ADAR:['bronze',0x462335,0xfd8869,0xbd685f],
  Elsi:['lacquer',0x28203f,0xe7b9e1,0xa085ab],
  Opera:['canvas',0x512634,0xf4a777,0x874441],
  Veld:['canvas',0x273b30,0xb1d789,0x8ba87a],
  Machin:['cement',0x40342f,0xf8c683,0x966246],
  Strand:['canvas',0x382f3e,0xe1aada,0xbb8da7],
  Risco:['lacquer',0x184647,0x8dd5c4,0x83a69e],
  Lorca:['bronze',0x114446,0xbfe7d3,0x679b99],

  // The public cross remains optically distinct from the practice.
  Isen:['ceramic',0x1a3446,0x86dae9,0x438695],
  Saffron:['sheet',0x293f37,0xaedf9e,0xab8b4c],
  Lahti:['glass',0x23483d,0x8edbc3,0xa4b6ac],
  Alma:['lacquer',0x39315a,0xd0c3ff,0x746687],
  Estuary:['glass',0x254543,0x8bdbbd,0x76a195],

  // Vegetation and food stalls, resins, tea cloths and fruit crates.
  Ottes:['ceramic',0x463034,0xf1b68e,0xcaa279],
  Prado:['canvas',0x254238,0xc7dc8b,0x779262],
  Viggo:['bronze',0x35422c,0xb6d498,0x85a071],
  Sira:['canvas',0x46351f,0xffc960,0xca8343],
  Eira:['canvas',0x513135,0xe49271,0xc38a66],
  Soko:['ceramic',0x4e3323,0xe9ba49,0x957437],
  FJELL:['sheet',0x344249,0x97cdcf,0x738c82],
  Niva:['lacquer',0x573633,0xff9165,0xbb6251],
  ENN:['ceramic',0x253540,0xa9c9dd,0x7691ac],
  Carola:['canvas',0x3e4329,0xe4d873,0x91934f],
}
const independent:Record<string,Stamp>={
  'RUE CLINIC':['Rue','optic'], 'DAY CLINIC':['Estuary','fine'],
  'RILL BATHS':['Rill','book'], 'WEIR STUDIOS':['WEIR','bus'],
}
export function bankMerchant(theme:PortTheme,owner:'Darley'|'Lorca'):Merchant{
  const [device,finish,ground,ink,edge]=tenancy.bank
  if(owner==='Lorca'){
    const [finish,ground,ink,edge]=special.Lorca
    return {name:owner,theme,business:'bank',device:'quay',cut:'mill',finish,ground,ink,edge}
  }
  return {name:owner,theme,business:'bank',device,cut:'job',finish,ground,ink,edge}
}
// Lease codes buy equipment. Neighbourhood dining rooms also have an
// operator. A bistro needn't carry the truck-stop griddle's name, or its
// manufacturer's stamping. Keep devices and ink in the same lookup as
// every other appearance of the operator, including the little side flag.
type House=[string,Letter,Device,Finish,number,number,number]
const tables:House[]=[
  ['Arden','book','fold','bronze',0x243b34,0xffe8bd,0x97734b],
  ['Vaasa','fine','rime','glass',0x213248,0xe0dabc,0xa88858],
  ['Orza','mill','sunray','lacquer',0x273640,0xffbd7e,0xc26c3c],
]
const late:House[]=[
  ['BECK','press','gate','sheet',0x343635,0xf2b972,0xb26232],
  ['Norra','job','beam','ceramic',0x314346,0xcfead9,0x628383],
  ['Favre','optic','arc','bronze',0x492720,0xf0bd93,0xab6441],
]
const millers:House[]=[
  ['Senna','optic','seed','ceramic',0x323b32,0xe1e1ad,0xaa8a59],
  ['KASK','bus','malt','sheet',0x293c46,0xe3b980,0xa37450],
  ['Mina','book','grain','canvas',0x5f3325,0xffdc9e,0xba6638],
]
const houses:Record<string,House[]>={BISTRO:tables,SALT:tables,PLATES:tables,SUPPER:tables,
  SIDECAR:late,TERRACE:late,SOUTH:late,ROAST:late,BAKE:millers,BAKEHOUSE:millers}
export function merchant(theme:PortTheme,lease:string,stock='deli'):Merchant {
  const business=trades[lease] || defaults[stock] || 'supply'
  if(business==='bank')return bankMerchant(theme,theme==='badlands'?'Lorca':'Darley')
  const local=houses[lease]
  if(local){
    const [name,cut,device,finish,ground,ink,edge]=local[theme==='ice'?1:theme==='badlands'?2:0]
    return {theme,business,device,name,cut,finish,ground,ink,edge}
  }
  const [symbol,finish,ground,ink,edge,...names]=tenancy[business]
  const device=business==='tea'?(theme==='ice'?'floe':theme==='badlands'?'heartwood':symbol):
    business==='theatre'?(theme==='ice'?'aurora':theme==='badlands'?'gantry':symbol):
    business==='sound'?(theme==='ice'?'stylus':theme==='badlands'?'meter':symbol):
    business==='dining'?(theme==='ice'?'split':theme==='badlands'?'crescent':'ember'):
    business==='galley'?(theme==='ice'?'rime':theme==='badlands'?'sunray':symbol):
    business==='loaf'?(theme==='ice'?'malt':theme==='badlands'?'seed':symbol):
    business==='cells'?(theme==='ice'?'arc':theme==='badlands'?'inductor':symbol):
    business==='courier'?(theme==='ice'?'mast':theme==='badlands'?'portage':symbol):symbol
  const [name,cut]=independent[lease] ?? names[theme==='alpine'?0:theme==='ice'?1:2]
  const order=special[name]
  if(order)return {theme,business,device,name,cut,finish:order[0],ground:order[1],ink:order[2],edge:order[3]}
  return {theme,business,device,finish,ground,ink,edge,name,cut}
}
