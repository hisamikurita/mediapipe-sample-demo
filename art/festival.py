"""FEST SHIFT. Touring sound systems, printed canvas and a heart-shaped stage.
The road kit in harbour.py supplies path, ribbon, place and the colour palette."""
navy='142349'
cobalt='096fca'
coral='ff595d'
skyblue='49d9ff'
lemon='ffce38'
violet='794ad7'
mint='32dec2'
cream='fff7df'
steel='7994be'
black='101932'
colors=[coral,lemon,skyblue,cream,violet,mint]
first=course['startLine']
last=3000
gates=[first,last]
front=(pi/2,0,0)
def at(model,name,s,mat='Scenery'):
    ob=model.save(name,mat,path(s))
    ob.rotation_euler.z=direction(s)
    return ob

def heart(model,col,x,y,z,r,d=.09):
    edge=[(0,.55),(.18,.74),(.43,.84),(.67,.80),(.89,.64),(1,.39),(.99,.1),(.86,-.19),(.51,-.57),(0,-1)]
    model.badge(col,(x,y,z),[(r*u,r*h) for u,h in edge+[(-u,h) for u,h in edge[-2:0:-1]]],d)

def truss(m,x,y,h):
    for i in [-1,1]:
        for j in [-1,1]:
            m.tube(steel,(x+i*.41,y+j*.41,-.38),(x+i*.41,y+j*.41,h),.074,n=7)
    for i in range(int(h)):
        k=.41*(-1 if i%2 else 1)
        m.tube(cream,(x-k,y-.41,i),(x+k,y-.41,i+1),.049,n=5)
        m.tube(steel,(x+.41,y-k,i),(x+.41,y+k,i+1),.05,n=5)
        m.tube(steel,(x-.41,y-k,i),(x-.41,y+k,i+1),.05,n=5)
        if i%3==0:m.box(navy,(x,y,i),(.94,.94,.13))

def speaker(m,x,y,z,r):
    # Road case with aluminium extrusions, inset grips, two vents, and
    # a spun driver. The cone recedes behind its rubber surround.
    m.box('202945',(x,y,z),(2.41*r,1.44*r,2.55*r),.14*r,steps=3)
    m.box('0a142b',(x,y-.728*r,z),(2.21*r,.05*r,2.39*r),.022*r,steps=2)
    def radial(points,material):
        rings=[[(x+r*u*cos(i*pi/20),y-r*v,z+r*u*sin(i*pi/20)) for i in range(40)] for u,v in points]
        m.skin(material,rings,False,True)
    radial([(1.07,.76),(1.06,.81),(1,.87),(.953,.855)],'697f99')
    radial([(.96,.833),(.926,.919),(.868,.956),(.81,.936),(.754,.849)],'1b2942')
    radial([(.77,.856),(.56,.808),(.34,.788),(.23,.81)],'3b4a66')
    m.egg('141b38',(x,y-r*.814,z),(.328*r,.15*r,.328*r),n=20)
    m.ring(coral,(x,y-.878*r,z),.317*r,.024*r,front,n=30,m=5)
    m.ring(skyblue,(x,y-.866*r,z),.996*r,.018*r,front,n=36,m=5)
    for sign in (-1,1):
        m.box(steel,(x,y-.725*r,z+sign*1.224*r),(2.14*r,.047*r,.056*r))
        m.box('11192f',(x+sign*1.208*r,y,z),(.024*r,.786*r,.41*r))
        m.tube(steel,(x+sign*1.225*r,y-.31*r,z),(x+sign*1.225*r,y+.31*r,z),.053*r,n=8)
        for yside in (-1,1):
            for zside in (-1,1):
                m.box('97a9c9',(x+sign*1.092*r,y+yside*.617*r,z+zside*1.163*r),(.228*r,.254*r,.241*r),.054*r,steps=2)
        for t in range(3):
            m.box(black,(x+.316*r*(t-1),y-.773*r,z+sign*1.108*r),(.261*r,.058*r,.074*r))
    for j in range(10):
        a=TAU*(j+.5)/10
        m.tube(cream,(x+1.035*r*cos(a),y-.815*r,z+1.035*r*sin(a)),
               (x+1.035*r*cos(a),y-.867*r,z+1.035*r*sin(a)),.035*r,n=7)

# Light the outline first. A separate red, inset heart takes over from
# the player's balloon at the very end of the return journey.
for s in gates:
    extra=road_edge(s)-5.7
    m=Model(True)
    led=Model()
    for sign in (-1,1):
        truss(m,sign*(6.68+extra),.36,9)
        for j in range(3):
            speaker(m,sign*(8.14+extra),-.23,1.44+2.63*j,1)
        for j in range(5):
            h=9.7-j*1.08
            x=sign*(9.85+extra+j*.94)
            m.box([cobalt,coral,lemon,violet,mint][j],(x,.32,h*.5),(.91,1.5,h),.21,steps=2)
            led.box(cream,(x,-.451,h-.57),(.48,.06,.55))
        for j in range(9):
            led.box([cream,lemon,coral][j%3],(sign*(6.68+extra),-.108,j+.51),(.67,.12,.23))
        m.box(navy,(sign*(4.34+extra*.5),0,6.53),(4.4+extra,1.2,2.72),.42,steps=3)
        # Bank of individual LED VU columns, height driven in the shader.
        for i in range(13):
            x=sign*(2.59+i*.287)
            for j in range(8):
                led.box([skyblue,mint,lemon,coral][j//2],(x,-.63,5.53+j*.279),(.218,.092,.213))
    m.box(cobalt,(0,.15,6.04),(13.46+extra*2,.87,2.72),.18)
    m.tube(navy,(0,.67,7.15),(0,-.71,7.15),2.31,n=64)
    for k,col in enumerate([cobalt,cream,coral,lemon]):
        m.ring(col,(0,-.67,7.15),2.11+.195*k,.116,front,n=64,m=7)
    for i in range(32):
        a=TAU*i/32
        led.egg(cream,(2.01*cos(a),-.759,7.15+2.01*sin(a)),(.088,)*3,n=7)
    heart(m,cream,0,-.763,7.15,1.68)
    heart(m,'1e2854',0,-.824,7.15,1.49)
    at(m,'Arch '+str(s),s).scale.z=.85
    at(led,'Meter '+str(s),s,'Meter').scale.z=.85
    if s==last:
        lamp=Model()
        heart(lamp,coral,0,-.90,7.15,1.43,.13)
        at(lamp,'Heart receiver',s,'Receiver').scale.z=.85

# A ring and twin chevrons on the intermediate timing gates replace km text.
for s in (1000,2000):
    m=Model()
    for sign in (-1,1):
        m.tube(navy,(sign*(road_edge(s)+.3),0,-.2),(sign*(road_edge(s)+.3),0,5.66),.15)
        m.tube(skyblue,(sign*(road_edge(s)+.3),0,.62),(sign*(road_edge(s)+.3),0,4.92),.168)
        for j in range(4):
            x=sign*(1.81+j*.93)
            m.badge(cream,(x,0,5.88),[(sign*u,z) for u,z in [(-.52,0),(-.08,.53),(.34,.53),(-.1,0),(.34,-.53),(-.08,-.53)]],.08)
    m.box(navy,(0,.28,5.86),(road_edge(s)*2+1,.44,1.62),.16,steps=2)
    m.ring(skyblue,(0,-.14,5.92),1.04,.165,front)
    heart(m,coral,0,-.2,5.98,.73)
    at(m,'Arch '+str(s),s)

# Sign face shares the same two-arrow symbol and lightning bolt as the HUD.
approaches=[]
for fork in forks:
    # Clear the opening bend and the ice in each tunnel before showing a choice.
    s=fork['start']-({318:94,1224:79,2436:81}.get(fork['start'],146))
    approaches.append(s)
    m=Model()
    span=road_edge(s)+.84
    m.tube(navy,(-span,.19,6.7),(span,.19,6.7),.146)
    for sign in (-1,1):
        m.tube(steel,(sign*span,.19,-.4),(sign*span,.19,6.77),.11)
        m.box(navy,(sign*1.96,0,6.64),(3.82,.48,2.61),.255,steps=3)
        m.badge(coral if sign<0 else mint,(sign*2.11,-.285,6.64),
            [(sign*u,h) for u,h in [(-1.05,-.52),(.05,.44),(-.53,.44),(-.53,.94),(1,.94),(1,-.48),(.51,-.48),(.51,.09),(-.67,-.91)]],.08)
    at(m,'Route board '+str(fork['start']),s)

# Keep stage wings and the openings through the banner canopy clear.
crossings=[46,78,111,147,212,256,293,2690,2738,2788,2840,2890,2930,2962,3033,3078,3120]
bridge=gates+crossings
lamp_sites=[]
bend_sites={-1:[],1:[]}
for side in [-1,1]:
    sign=Model()
    sign.box(navy,(0,0,1.05),(.1,.13,2.12))
    sign.box(navy,(0,0,1.76),(1.84,.204,1.22),.105)
    for x in [-.36,.36]:
        sign.badge(lemon,(x,-.146,1.76),[(side*a,b) for a,b in [(.32,.367),(.045,.367),(-.32,0),(.045,-.367),(.32,-.367),(-.021,0)]],.045,.016)
    bend_sites[side]=[s for s in range(30,3170,11) if side*curvature(s+9)<-.009
        and not split(s) and all(abs(s-q)>4 for q in bridge+approaches)]
    place(sign,'Bend marker',[(path(s,side*roadside(s,6.27)),direction(s),(1,1,1)) for s in bend_sites[side]])

# Strings of suspended lanterns and cotton pennants. Each attachment follows
# a parabolic catenary, with a little slack in the printed triangle.
pole=Model()
line=Model()
cloth=Model()
for side in (-1,1):
    pole.tube(navy,(side*7.08,0,-.31),(side*7.08,0,8.32),.094,n=8)
    pole.egg(lemon,(side*7.08,0,8.42),(.2,)*3,n=9)
for row in range(2):
    def cable(x):
        return (x,row*.58,6.22+.92*row+.022*x*x)
    line.stroke(navy,[cable(x*.59) for x in range(-12,13)],.037,5)
    for i in range(15):
        x=(i-7)*.92
        a,y,z=cable(x)
        if row:
            line.tube(navy,(x,y,z),(x,y,z-.16),.043,n=5)
            line.egg(cream if i%2 else lemon,(x,y,z-.24),(.128,.128,.17),n=8)
        else:
            verts=[cable(x-.391),cable(x+.391),(x+.06,.04,z-1.05),(x,-.14,z-.28)]
            cloth.piece(verts,[(0,1,3),(1,2,3),(2,0,3)],colors[(i*5)%6])
sites=[(path(s),direction(s),(roadside(s,7.08)/7.08,1,1)) for s in crossings]
place(pole,'Festival span',sites)
place(line,'Fairy lights',sites,'Bulbs')
place(cloth,'Pennants',sites,'Canvas')


# Turf terraces behind the crowd, with the infield visible through the forks.
for s in [-80,40,160,280,2400,2520,2640,2760,2880,3000,3120]:
    lawn=Model()
    for side in [-1,1]:
        for x,h,u,z,col in [(9.78,-.14,15,-.35,'65af85'),(15,-.35,22,-.54,'61a37b'),
                (22,-.54,25,-1.62,'468374'),(25,-1.62,28,-6,'377782'),(28,-6,29,-16,'23598e')]:
            road_strip(lawn,s,min(360,s+120) if s<360 else s+120,x*side,h,u*side,z,col,2)
    lawn.save('Park '+str(s),'Paving')

# Four families of carnival tents with bowed, striped gores, a scalloped
# valance, service counter, hand painted medallion and a little flying flag.
rand=random.Random(142)
def zones(step):
    return list(range(-36,350,step))+list(range(2413,3200,step))
def free(s,margin):
    return all(abs(s-q)>margin for q in gates)
speaker_sites=(33,102,218,279,2468,2569,2640,2746,2854,2935,2980,3024,3060,3131)
tent_sites=[[] for i in range(4)]
# Test the full footprint, including the next bend where an oblique booth
# can sit much closer to the ramp than its own mounting point suggests.
road_samples=[(path(q,d*road_edge(q)/2),road_edge(q)/2) for q in zones(1) for d in (-1,1)]
def clear_road(p,r):
    return all((p[0]-x)**2+(p[1]-y)**2>(w+r+.46)**2 for (x,y,z),w in road_samples)
for side in (-1,1):
    last_spot=None
    for s in zones(13):
        s+=3*side
        if not free(s,11) or abs(curvature(s))>.024 or (s//50+side)%4==0:continue
        p=path(s,side*roadside(s,15.6),-.42)
        if any(abs(s-q)<4 for q in speaker_sites) or not clear_road(p,6.52):continue
        if last_spot and (Vector(p)-Vector(last_spot)).length<10:continue
        last_spot=p
        h=rand.uniform(.85,1.22)
        tent_sites[rand.randrange(4)].append((p,direction(s)-side*1.19,(1,1,h)))
district('stalls.py')
for k,tint in enumerate([coral,cobalt,lemon,mint]):
    concession(k,tint,tent_sites[k])

# A raised audience of Patchies. One linked row per palette, heads turned
# towards the approaching driver. Keep the raised glow sticks in the mesh.
spectators=[[],[],[]]
for side in (-1,1):
    for s in zones(7):
        if not free(s,7) or any(abs(s-q)<3 for q in speaker_sites) or any(abs(s-q)<3 for q in crossings+approaches+bend_sites[side]):continue
        if abs(curvature(s))>.018 and curvature(s)*side>0:continue
        spectators[rand.randrange(3)].append((path(s,side*roadside(s,7.82),-.22),direction(s)-side*1.31,(.94,)*3))
for k,sites in enumerate(spectators):
    groupies=Model()
    for i in range(4):
        col=[cobalt,coral,lemon,violet,mint,'ff8db5'][(i*5+k*2)%6]
        x=(i-1.5)*1.36
        # Sculpt the suit as tapered cross sections. Anchor feet on the
        # grass and vary the scarf and the waving arm between spectators.
        z=1.54+.078*sin(i*4+k)
        scarf=[cream,lemon,coral,mint][(i+k)%4]
        def suit(tint,levels,n=16):
            rings=[[(x+dx+r*cos(j*TAU/n),y+d*sin(j*TAU/n),h) for j in range(n)]
                   for dx,y,h,r,d in levels]
            groupies.skin(tint,rings,True,True)
        suit(col,[(0,0,.27,.19,.18),(0,0,.37,.32,.28),(0,0,.59,.35,.29),
                  (0,0,.88,.315,.25),(0,0,1.11,.22,.2)])
        for band,tint in enumerate([scarf,cobalt,scarf]):
            groupies.tube(tint,(x,0,.866+.047*band),(x,0,.915+.047*band),.327-.007*band,n=12)
        groupies.egg(col,(x,0,z),(.573,.499,.523),n=28)
        groupies.egg('fff8ed',(x,-.375,z-.046),(.38,.165,.324),n=22)
        groupies.egg('170f22',(x,-.59,z-.025),(.075,.056,.055),n=14)
        for sign in (-1,1):
            groupies.egg(col,(x+sign*.156,-.049,.26),(.16,.235,.19),n=14)
            groupies.egg(cream,(x+sign*.16,-.075,.146),(.164,.239,.068),n=12)
            groupies.egg('ff9f90',(x+sign*.244,-.496,z-.072),(.061,.013,.032),n=10)
            groupies.egg(cream,(x+.148*sign-.012,-.563,z+.064),(.011,)*3,n=6)
            groupies.egg(cream,(x+sign*.067,-.529,z-.071),(.102,.064,.086),n=9)
            groupies.egg('120e1a',(x+.148*sign,-.524,z+.049),(.042,)*3,n=8)
            groupies.egg('1b1924',(x+.466*sign,-.258,z+.222),(.174,.163,.287),(0,-sign*.62,0),n=20)
            if sign==(-1)**(i+k):
                groupies.egg(col,(x+sign*.39,-.104,.891),(.123,.13,.28),(.45,sign*.67,0),n=9)
                # Glow sticks lean away from neighbouring hands.
                groupies.tube(cream,(x+sign*.49,-.27,1.04),(x+sign*.615,-.41,1.69),.037,n=7)
                groupies.egg(lemon,(x+sign*.615,-.41,1.69),(.052,)*3,n=7)
            else:
                groupies.egg(col,(x+sign*.325,-.174,.679),(.119,.138,.235),(-.91,-sign*.35,0),n=9)
        # Knitted scarf tails, enamel pins and four different silhouettes.
        for j in range(3):
            groupies.box([scarf,cream,scarf][j],(x+.175+.025*j,-.299,.861-.089*j),(.144,.059,.105),.019,(0,-.24,0),steps=1)
        heart(groupies,scarf,x-.113,-.304,.727,.078,.037)
        if i==0:
            for sign in (-1,1):
                groupies.ring('191a29',(x+.154*sign,-.541,z+.045),.126,.019,front,n=20,m=6)
            groupies.tube('191a29',(x-.041,-.548,z+.043),(x+.041,-.548,z+.043),.016,n=8)
        if i==1:
            for j in range(6):
                groupies.egg(cream,(x+.307+.075*cos(j*pi/3),-.32,z+.361+.075*sin(j*pi/3)),(.057,.043,.058),n=9)
            groupies.egg(lemon,(x+.307,-.365,z+.361),(.063,.039,.065),n=10)
        if i==2:
            groupies.egg(scarf,(x,.01,z+.437),(.394,.369,.169),n=18)
            groupies.egg(scarf,(x,-.333,z+.401),(.374,.244,.042),(.08,0,0),n=20)
            groupies.egg(cream,(x,0,z+.599),(.048,)*3,n=9)
        if i==3:
            groupies.stroke(scarf,[(x+.57*cos(j*pi/14),0,z+.12+.48*sin(j*pi/14)) for j in range(15)],.047,7)
            for sign in (-1,1):
                groupies.egg(navy,(x+.597*sign,-.104,z+.113),(.118,.188,.21),n=14)
                groupies.egg(scarf,(x+.674*sign,-.104,z+.113),(.069,.138,.156),n=14)
        if (k+i)%2:
            groupies.egg('ff5d60',(x-.071,-.531,z-.187),(.042,.025,.084),(0,.24,0),n=7)
    place(groupies,'Fans '+str(k),sites,'Audience')

# Sail banners and arrays of woofers mark stretches between the camps.
for i,tint in enumerate([coral,cobalt,violet,lemon]):
    sail=Model(True)
    sail.tube(navy,(0,0,-.3),(0,0,6.24),.064,n=8)
    sail.badge(tint,(0,0,5),[(0,-2.04),(1.27,-1.56),(1.28,.93),(1.13,1.61),(.68,2.04),(0,2.18)],.06)
    heart(sail,cream,.612,-.064,5.74,.482)
    # Reinforced hem, pole fasteners and a two-row racing check.
    for h in (3.18,4.71,6.11):
        sail.tube(steel,(0,0,h-.09),(0,0,h+.09),.088,n=10)
    for a,b in [((0,2.96),(1.27,3.44)),((1.27,3.44),(1.28,5.93)),
                ((1.28,5.93),(1.13,6.61)),((1.13,6.61),(.68,7.04)),((.68,7.04),(0,7.18))]:
        sail.tube(lemon,(a[0],0,a[1]),(b[0],0,b[1]),.044,n=6)
    for col in range(6):
        for row in range(2):
            if (col+row)%2:
                sail.badge(cream,(.126+col*.185,0,3.73+.07*col+.185*row),
                           [(0,0),(.185,.07),(.185,.255),(0,.185)],.078)
    place(sail,'Sail '+str(i),[(path(s,side*roadside(s,9.12),-.22),direction(s)-side*.37,(1,1,1))
        for s in zones(15) if s//15%4==i and free(s,5) and all(abs(s-q)>2 for q in crossings+list(speaker_sites))
        for side in [-1,1]],'Festival cloth')
stack=Model(True)
for i in range(3):speaker(stack,0,0,1.35+i*2.69,1.024)
stack.box(coral,(0,0,8.21),(2.39,1.36,.33),.08,steps=2)
place(stack,'Sound system',[(path(s,side*roadside(s,9.97),-.31),direction(s)-side*.71,(1,1,1))
    for s in speaker_sites for side in [-1,1] if clear_road(path(s,side*roadside(s,9.97)),2.14)],'Cabinet')

# Visible from both the paddock and the downhill run to the finish.
# Gondolas remain upright. The illuminated ring chases around the hub.
wheel=Model(True)
rim=Model()
for sign in [-1,1]:
    wheel.tube(cream,(sign*11,0,-2),(0,0,24),.65,n=10)
wheel.box(cobalt,(0,0,0),(24,6.6,3.15),.28)
for r,c in [(16.8,cobalt),(17.6,cream),(14.4,coral),(8.85,lemon)]:
    wheel.ring(c,(0,0,24),r,.194,front,n=72,m=6)
for j in range(20):
    a=TAU*j/20
    x,z=17*cos(a),24+17*sin(a)
    wheel.tube(cream,(0,0,24),(x,0,z),.115,n=6)
    wheel.tube(skyblue,(8.85*cos(a+.28),0,24+8.85*sin(a+.28)),(x,0,z),.09,n=5)
    # Suspended gondola, curved glazing, safety rails, hinge and roof cap.
    wheel.box(colors[j%6],(x,-.94,z-.9),(2.58,2.16,3.09),.51,steps=4)
    wheel.box(cream,(x,-.94,z+.48),(2.73,2.31,.27),.12,steps=2)
    wheel.tube(navy,(x,-1.22,z+.89),(x,.21,z+.89),.141,n=12)
    wheel.tube(cream,(x,-.94,z+.42),(x,-.94,z+.9),.13,n=10)
    wheel.box('4a82b8',(x,-2.092,z-.48),(2.28,.049,.74))
    for post in [-1,0,1]:
        wheel.box(cream,(x+post*1.05,-2.146,z-.69),(.096,.142,1.59))
    for h in [-1.43,-1.79]:
        wheel.tube(cream,(x-1.16,-2.067,z+h),(x+1.16,-2.067,z+h),.069,n=8)
    nxt=TAU*(j+1)/20
    wheel.tube(cream,(14.4*cos(a),0,24+14.4*sin(a)),(17.6*cos(nxt),0,24+17.6*sin(nxt)),.083,n=7)
    wheel.box(navy,(x,-.92,z-.69),(2.63,2.25,1.45),.56,steps=2)
    for k in range(6):
        rim.egg(cream,(17.61*cos(a+k*TAU/120),-.27,24+17.61*sin(a+k*TAU/120)),(.217,)*3,n=7)
wheel.tube(cobalt,(0,.3,24),(0,-1.85,24),3.8,n=48)
heart(wheel,cream,0,-1.97,24,2.61,.24)
wheels=[((64,93,-8),.4,(.92,)*3),((-74,198,-6),-.63,(1.18,)*3),
        ((83,2510,-5),.52,(1.1,)*3),((130,2815,-1),.6,(1.38,)*3),
        ((-7,3042,-4),-.45,(1.12,)*3)]
place(wheel,'Sky wheel',wheels)
place(rim,'Wheel lights',wheels,'Bulbs')

district('grandstand.py')

# A second line of printed peaks along the skyline.
for i,col in enumerate([coral,violet,cobalt]):
    balloon=Model()
    for j in range(12):
        a=j*pi/6
        balloon.egg(cream if j%2 else col,(2.44*sin(a),2.44*cos(a),0),(1.08,1.08,3.6),n=12)
    balloon.tube(col,(0,0,-5.02),(0,0,-1.98),.72,2.92,n=12)
    balloon.box('af5d35',(0,0,-6.44),(1.52,1.52,1.18),.17,steps=2)
    for x in (-.6,.6):balloon.tube(navy,(x,0,-6.28),(x,0,-4.84),.058,n=6)
    place(balloon,'Balloon',[(path(s,(-1)**i*(9+i*7),18+3*i),0,(1.12,)*3)
          for s in (74+i*26,236+i*19,2500+i*23,2710+i*19,2920+i*17,3060+i*23)])

# Tall clumps of foliage break up the tent line. The linked foliage and
# petals use the same painted meshes as the earlier orchard.
district('planting.py')

# The finish wing carries fan-shaped banks of searchlights. Vertex colour
# fades each translucent cone along its length.
for side in (-1,1):
    beam=Model()
    for i,tint in enumerate([skyblue,cream,lemon,coral]):
        a=side*(i*.29-.24)
        root=Vector((side*(9.75+i*.93),.31,9.74-1.08*i))
        ray=Vector((sin(a),.34,cos(a)))
        tangent=Vector((cos(a),0,-sin(a)))
        for j in range(8):
            p,q=TAU*j/8,TAU*(j+1)/8
            def v(r,t):
                return root+ray*r+(.18+r*.073)*(tangent*cos(t)+Vector((0,sin(t),0)))
            beam.piece([v(0,p),v(0,q),v(42,q),v(42,p)],[(0,1,2,3)],tint)
    at(beam,'Beam '+str(side),last,'Beam')

# A pyrotechnic shell is a set of tapered ballistic trails, not a sprite.
burst=Model()
for j in range(64):
    a=TAU*(j*.618034)
    l=rand.uniform(.64,1.09)
    ray=Vector((cos(a),.5*sin(7*a),sin(a)))*l
    tangent=Vector((-sin(a),0,cos(a)))
    tint=colors[j%6]
    for p,q,b,c in [(.28,.71,.002,.007),(.71,.99,.007,.013),(.99,1.03,.018,.004)]:
        burst.piece([ray*p-tangent*b,ray*p+tangent*b,ray*q+tangent*c,ray*q-tangent*c],
            [(0,1,2,3)],cream if q>1 else tint)
place(burst,'Firework',[(path(s,x,h),direction(s),(r,)*3) for s,x,h,r in [
    (2927,-24,19,9),(2952,26,17,8),(2987,-34,22,14),(3015,22,15,9),
    (3034,-18,25,11),(3065,33,18,14),(3088,-30,27,13),(3140,25,17,10)]],'Firework')
