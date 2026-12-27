import folio
folio.ports[:]=['Approach','Weather gallery','Heat recovery']
folio.climates[:]=['FLIGHT','MET','PLANT']
folio.sites[:]=['snowport']*3
folio.highlight[:]=['#9ebbbe']*3
folio.sheet('outcrop','The Frost escarpment','Flight client  /  35 and 43     Earlier renderer. The first two rows use the same three lenses.','ICE     /     FROST',[
 [(35,'massif','Before     /     Hangar approach'),(35,'eaves','Before     /     Western ledge'),(35,'pump','Before     /     Partly buried ducts')],
 [(43,'massif','High buttress and rock shelf'),(43,'eaves','Recessed observation rooms'),(43,'pump','Return and supply exposed')],
 [(43,'vaults','Freight, flight and cold storage'),(43,'cyclone','Snow gates on the intake roof'),(43,'reservoir','Guarded intake at the lower bend')],
 [(43,'ridgeline','Above the freight lock'),(43,'met','Load transferred to four knees'),(43,'guardwalk','Heated path to the airlock')],
])
