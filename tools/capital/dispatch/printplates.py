from folio import *
def row(n,key,caption):
    return [(n,(p.lower()+'-' if not key.startswith('ad-') else '')+key,caption) for p in ports]
sheet('printedroads','A new face for each city','These are full driving views. The X and the curved bowls are the easiest places to compare contours. The cases here precede the regional hardware revision.','WAYFINDING     /     CIVIC',[
 row(90,'slip','Earlier EXIT'),
 row(91,'slip','Continuous strokes and open counters'),
 row(90,'port','Earlier junction sign'),
 row(91,'port','New civic type and route badge')])
sheet('printedhalls','A shared flight standard','The new white lettering is Public Sans. The segmented stand numbers beside and below these signs have since been replaced in the same type.','WAYFINDING     /     REGULATED',[
 row(84,'departures','Earlier stand and arrivals signs'),
 row(91,'departures','Revised stand and arrivals signs'),
 row(84,'standby','Earlier fleet registration'),
 row(91,'standby','Revised fleet registration')])
sheet('windowsills','Night shift','Actual night frames. The billboards use different campaigns and light their surrounds. The digital sign wipe is being revised.','COMMERCIAL     /     STREET',[
 row(93,'ad-stop','At the transit stop'),
 row(93,'ad-shop-street','Facing the shop lane'),
 row(93,'ad-board','The building campaign'),
 row(93,'ad-tower-street','Office identity from the street')])
sheet('crownlight','The high projections','Each row follows the same product through the three cities. These are distant and street-level views, with the original exposure and occlusion.','COMMERCIAL     /     SKYLINE',[
 row(93,'ad-marlowe','Marlowe • Long after.'),
 row(93,'ad-kern','Kern • M90 orbital refit'),
 row(93,'ad-orsini','Orsini • AX7 optical systems'),
 row(93,'ad-orsini-street','AX7 from below the towers')])
