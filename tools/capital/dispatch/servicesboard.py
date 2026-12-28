from folio import sheet
def service(key,title):
    return [(69,x+'-'+y,z) for x,y,z in zip(['range','frost','copper'],key,title)]
sheet('engineering','Supply and transfer','Flight client   /   69     Vehicle lifts, process plant and service galleries. Full frames with the weather of each port.','HOMEWORLD     /     SERVICES',[
 service(['bunkers','brine','cracking'],['Fuel bunkers','Brine recovery','Process tower']),
 service(['bunker-reels','separators','purge'],['Distribution reels','Separation vessels','Purge gallery']),
 service(['traction','traction','transfer'],['Traction machinery','Polar lift plant','Freight elevator']),
 service(['traction-switchgear','lock','conveyor'],['Switchgear','Ice lock','Ore conveyor']),
 service(['stores','vapour','vent'],['Service stores','Vapour management','Exhaust plant'])
])
