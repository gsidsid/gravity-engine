from folio import sheet
def row(flight,key,caps):
    return [(flight,n+'-'+key,t) for n,t in zip(['range','frost','copper'],caps)]
sheet('alleys','From the lobby to the line','Flight client   /   70     Ground and roof connections before the expressway refit.','HOMEWORLD     /     STREET LEVEL',[
 row(70,'junction',['Street crossing','Below the upper city','Power and signal gantries']),
 row(70,'home',['Building entrance','Sheltered frontage','Residential arcade']),
 row(70,'headhouse',['Metro entrance','Lift to the line','Transit lobby']),
 row(70,'block',['The apartment block','The high district','Space between towers']),
 row(70,'roof-landing',['Roof pad','Upper landing','Executive pickup'])
])
sheet('transferhall','Arriving by air','Flight client   /   72     The upper spaceport, inside and out. Three sites still share a concourse design.','HOMEWORLD     /     TRANSFERS',[
 row(72,'taxi-basin',['Stands over the valley','Snow apron','Freight side of the city']),
 row(72,'airlock',['Apron to terminal','Pressure lobby','Gate under the deck']),
 row(72,'concourse',['Passenger corridor','Heated concourse','Concourse lighting']),
 row(72,'transfer',['Metro transfer','Lift lobby','Change for the rail line']),
 row(72,'standby',['Liftcraft at rest','Ready at Frost','Taxi at the Copper stand'])
])
