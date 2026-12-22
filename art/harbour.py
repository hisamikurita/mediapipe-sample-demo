"""Blender master layout of the festival grounds, including the traversable 3 km circuit."""
layout=HERE/'route.py'
exec(compile(layout.read_text(),str(layout),'exec'),globals())

def passage(start,end):
    water=sea_start<=start<sea_end
    warm=start<sea_start
    road=Model()
    edge=Model()
    # Each branch has its own bank, with a flush seam before the split.
    for side in (-1,1):
        for i in range(6):
            c=('03bde5' if i<5 else '36e5f2') if water else ('eadffe' if warm else '1747af')
            road_strip(road,start,end,side*i*.96,0,side*(i+1)*.96,0,c)
        if water:
            for i in range(start,end,6):
                road_strip(edge,i,i+6,side*5.68,.03,side*5.7,.206,'ffc038' if i%12 else WHITE)
                road_strip(edge,i,i+6,side*5.7,.206,side*5.92,.206,'ff7050' if i%12 else WHITE)
                edge.tube('fd4b29',path(i,roadside(i,side*5.78),.03),path(i+.65,roadside(i+.65,side*5.78),.03),.245,n=12)
        else:
            for x,w,h,c in [(5.74,.08,-.47,'204fba'),(5.26,.48,.018,'194fc8' if warm else '228eff'),
                             (5.54,.09,.034,'58ffff'),(5.08,.09,.024,WHITE),(2.4,.038,.021,WHITE)]:
                road_strip(edge,start,end,side*x,h,side*(x+w),.013,c)
            for i in range(start,end,8):
                road_strip(edge,i,i+4,side*5.25,.037,side*5.75,.037,'ff5c47' if warm else 'ffae32')
                road_strip(edge,i,i+2,side*1.81,.02,side*1.88,.02,'358cff' if warm else '59dcff')
    road.save('Causeway %04d'%start,'Surf' if water else 'Opal' if warm else 'Midnight')
    edge.save('Buoy %04d'%start if water else 'Lip %04d'%start,'Decals')

# Road, painted lines, bevelled edge rails and chevrons are all baked in track space.
for start in range(-120,3240,120):
    seg=Model()
    end=start+120
    if entry<=start<exit_gate:
        passage(start,end)
        continue
    for i in range(-3,3):
        road_strip(seg,start,end,i*1.93,0,(i+1)*1.93,0,'455576')
    for side in [-1,1]:
        for a,b,c in [(.78,1.14,'465679'),(2.55,2.94,'435373'),(4.59,4.86,'425277'),(4.97,5.12,'fffbe6')]:
            road_strip(seg,start,end,a*side,.008,b*side,.008,c,step=2)
        for i in range(start,end,12):
            if not split(i+2):
                road_strip(seg,i,i+4,side*1.84,.013,side*1.96,.013,WHITE)
        for i in range(start,end,2):
            road_strip(seg,i,i+2,side*5.13,.014,side*5.78,.068,'ff7162' if i%4 else WHITE)
        # Shaded concrete curb, corrugated metal beam and small amber reflectors.
        for x,h,x2,h2,c in [(5.72,-.45,5.72,.18,'2a4589'),(5.72,.18,5.72,.45,'18366d'),
            (5.72,.45,5.72,.53,'347ce4'),(5.72,.53,5.72,.68,'ff7566'),
            (5.72,.68,6.13,.68,'f7f4e6'),(5.72,.15,6.52,.15,'d3d4c9'),
            (6.13,-.12,9.8,-.12,'79bc86'),(6.13,-.1,6.13,.68,'1c4095')]:
            road_strip(seg,start,end,side*x,h,side*x2,h2,c,step=2 if h<0 else 1)
        for i in range(start,end,6):
            road_strip(seg,i,i+.078,side*5.698,.18,side*5.698,.679,'70828a')
            road_strip(seg,i+.22,i+.52,side*5.699,.53,side*5.699,.668,'f7a21f')
        for i in range(start+21,end,30):
            road_strip(seg,i,i+.107,side*.017,.012,side*5.13,.012,'434952')
            road_strip(seg,i+.13,i+.17,side*.017,.012,side*5.13,.012,'848887')
    # Raised bends are visible in profile from the opposite side of the bay.
    # Continue the outside edge under the lawn and carry the deck down to piers.
    for side in (-1,1):
        road_strip(seg,start,end,side*9.8,-.12,side*9.8,-.85,'435a98',step=3)
        road_strip(seg,start,end,side*9.8,-.85,side*8.6,-1.24,'64738c',step=3)
        road_strip(seg,start,end,0,-1.24,side*8.6,-1.24,'65768c',step=3)
    for s in range(start+15,end,30):
        yaw=direction(s)
        x,y,z=path(s)
        if not split(s):
            seg.box('8292ab',(x,y,z-1.9),(2*road_edge(s)+3,2.65,1.36),.16,(0,0,yaw),steps=1)
        for sign in (-1,1):
            px,py,pz=path(s,road_edge(s)*.58*sign)
            if split(s):
                seg.box('8292ab',(px,py,pz-1.9),(road_edge(s),2.65,1.42),.16,(0,0,yaw),steps=1)
            seg.tube('b1bac9',(px,py,-15.4),(px,py,(pz if split(s) else z)-2.32),1.12,1.42,n=10)
    seg.save('Causeway %04d'%start,'Road')

for fork in forks:
    a,b=fork['start'],fork['end']
    divider=Model()
    water=sea_start<=a<sea_end
    for side in (-1,1):
        tint='e5472e' if side<0 else '119d9b'
        if not water:
            # A broken guide between passing lanes, clear of the turbo tile.
            for s in range(a+9,b-9,10):
                if any(abs(s-98-j*303)<13 for j in range(len(course['boostLanes']))):continue
                road_strip(divider,s,s+3,side*2.61,.025,side*2.66,.025,WHITE)
        if water:
            # A spillway at the inner edge, with a foamy lip and a deep blue drop.
            for x,h,u,v,col in [(.02,-15,.07,-.9,'0065ad'),(.07,-.9,.18,.038,'23cadd'),
                               (.18,.038,.34,.082,'ecfffe'),(.34,.082,.59,.029,'5cf9ff')]:
                ribbon(divider,a,b,side*x,h,side*u,v,col,step=1,side=side)
            continue
        # A solid inner face and an illuminated stripe on each separate deck.
        for x,h,u,v,col in [(0,-1.24,0,.59,'566588'),(0,.59,.16,.59,WHITE),
                            (.16,.59,.16,.37,tint),(.16,.37,.16,0,'fff0b9'),(.28,.02,.39,.02,WHITE)]:
            ribbon(divider,a,b,side*x,h,side*u,v,col,step=2,side=side)
        for s in range(a,b,8):
            ribbon(divider,s,s+4,side*.4,.026,side*.72,.026,tint)
        # Approach arrows are painted on the shared stretch before the nose.
        for s in (a-32,a-18,a-6):
            for j in (-1,1):
                def tip(x,y):
                    return (s+y,side*(road_edge(s+y)*.5+x+.29*y),.04)
                quad(divider,tint,tip(1.28*j,-1.7),tip(1.28*j,-.5),tip(0,1.25),tip(0,.05))
    divider.save('Split '+str(a),'Surf' if water else 'Road')
    marker=Model()
    marker.box(INK,(0,0,1.06),(1.48,.3,1.08),.15,steps=2)
    for side in (-1,1):
        marker.badge('ed492f' if side<0 else '28c9bd',(side*.34,-.166,1.06),
            [(side*x,h) for x,h in [(-.24,.35),(.04,.35),(.29,0),(.04,-.35),(-.24,-.35),(.01,0)]],.04,.012)
    sign=marker.save('Fork sign '+str(a),'Scenery',path(a))
    sign.scale.x=.72
    sign.rotation_euler.z=direction(a)

for distance in [course['startLine'],3000]:
    grid=Model()
    tile=(road_edge(distance)-.588)/14
    for i in range(-14,14):
        for j in range(3):
            ribbon(grid,distance+j*.475,distance+(j+1)*.475,i*tile,.02,(i+1)*tile,.02,INK if (i+j)%2 else WHITE)
    grid.save('Chequered line '+str(distance),'Road')

for idx,side in enumerate(course['boostLanes']):
    s=98+idx*303
    # The paired plates share one scoring station on the two decks.
    for branch in ([side,-side] if split(s) else [side]):
        x=branch*((road_edge(s)+.2)/2 if split(s) else lane)
        pad=Model()
        for dx,h,c in [(1.58,.047,WHITE),(1.53,.056,'0863b7'),(1.42,.066,'1ad6ed')]:
            ribbon(pad,s-3,s+9,x-dx,h,x+dx,h,c,.5)
        for j in range(4):
            t=s-2.95+j*3
            for d in [-1.26,1.26]:
                quad(pad,WHITE,(t,x+d,.089),(t+1,x+d,.089),(t+2.76,x,.089),(t+1.76,x,.089))
        pad.save('Turbo '+str(s)+(' alternate' if branch!=side else ''),'Road')

# Shared, linked Blender mesh data keeps all districts editable without a huge download.
def place(model,name,locations,mat='Scenery'):
    original=None
    for pos,angle,scale in locations:
        if course['orbit']['start'] <= pos[1] < exit_gate:continue
        if original is None:
            original=model.save(name,mat,pos)
            original.rotation_euler.z=angle
            original.scale=scale
        else:
            duplicate(original,name,pos,angle,scale)

def along(s,side,offset,size=1):
    return path(s,side*roadside(s,offset),-.16),direction(s)+(pi if side>0 else 0),(size,)*3

def district(file):
    source=HERE/file
    exec(compile(source.read_text(),str(source),'exec'),globals())

district('festival.py')

sea=Model()
sea.box('2ea4b9',(0,1570,-15.6),(1500,4500,1.8))
sea.save('Bay','Bay')

# A gradient-painted sky dome and cloud banks, parented to the horizon.
sky=group('Sky')
dome=Model()
rows=[]
shades=[]
for angle,tint in [(-1.52,'fed1ba'),(-.15,'ffdcbe'),(.0,'fff5cd'),(.09,'d2e6f0'),(.24,'83c8ee'),(.51,'498fd1'),(.88,'346bb3'),(1.565,'425ccc')]:
    rows.append([(615*cos(angle)*cos(i*pi/48),615*cos(angle)*sin(i*pi/48),615*sin(angle)) for i in range(96)])
    shades.extend([color(tint)]*96)
dome.skin(shades,rows,True,True,True)
dome.save('Sky dome','Skywash',parent=sky)

# Atmospheric cloud banks are lit and advected on the dome in WebGL.

publish('harbour',(0,62,5),81)
