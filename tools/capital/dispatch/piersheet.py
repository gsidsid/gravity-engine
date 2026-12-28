from folio import *
def row(stem,title):
    return [(92,p.lower()+'-'+stem,title) for p in ports]
sheet('thresholds','The last fifty metres','Straight from the client at the shop threshold. These frames include the new lettering. The municipal equipment layer will follow.','AT WALKING HEIGHT    /    04',[
    row('column-walk','Along the shop fronts'),
    row('fork-corner','Looking back at the overhang'),
    row('column-leader','Service access on the pier'),
    row('column-return','The corner of the arcade'),
])
sheet('precincts','Reading the block','Three different ports. The second and third rows follow the walking route below the main facade.','PORT TO STREET    /    05',[
    [(92,'grand','Looking over the transfer deck') for p in ports],
    row('column-boulevard','Above the shop canopies'),
    row('fork-approach','Approaching the service counter'),
    row('column-arcade','Wayfinding at pedestrian height'),
])
