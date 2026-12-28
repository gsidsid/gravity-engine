from folio import *
def row(n,stem,title):
    return [(n,(p.lower()+'-' if not stem.startswith('fleet-') and stem!='grand' else '')+stem,title) for p in ports]
sheet('closeofbusiness','Under the arcade','Full frames from the flight client. The shopfronts and vehicles here precede the lettering and equipment revisions.','STREET LEVEL     /     01',[
    row(87,'glass-market','Across the pavement by day'),
    row(88,'glass-market','Same approach at night'),
    row(88,'glass-display','Light inside the display'),
    row(88,'glass-office','The floors above the street'),
])
sheet('nightapproach','Night approaches','Each pair uses the same camera. The upper image shows the earlier night lighting. These views predate the lettering revision.','DRIVER LEVEL     /     02',[
    row(79,'gantry','Earlier lighting'),
    row(85,'gantry','Pavement response to the mast lights'),
    row(79,'security-in','Earlier checkpoint'),
    row(85,'security-in','Canopy and lane lighting'),
])
sheet('crossquarters','Where the routes meet','Three streets and the transfer to the flight deck. Full game frames before the typography pass.','GROUND TO PORT     /     03',[
    row(83,'zebra','Crossing'),
    row(83,'stop','Transit stop'),
    row(80,'orbital','The interchange from above'),
    row(84,'concourse','Transfer concourse'),
])
