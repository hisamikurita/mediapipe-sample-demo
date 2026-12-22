"""Linked spectator pavilions and two wooded ridgelines beyond the stalls."""
# Three banks of seats on a trestle carried down to the water. Keep the
# entire footprint clear of both decks, even on the inside of a hairpin.
prng=random.Random(804)
stage_sites=[[],[]]
centres=[]
limits=[path(s,side*roadside(s,16)) for s in zones(4) for side in (-1,1)]
for s in zones(25):
    if split(s) or 2950<s<3020:continue
    for side in (-1,1):
        pos=path(s,side*roadside(s,38),-2.6)
        def clear(points,r):
            return all((x-pos[0])**2+(y-pos[1])**2>r*r for x,y,z in points)
        if not clear(limits,18) or not clear(centres,24) or not clear([w[0] for w in wheels],33):continue
        centres.append(pos)
        stage_sites[(s//25+side//2)%2].append((pos,direction(s)-side*1.23,(1,1,prng.uniform(.94,1.19))))

for k,sites in enumerate(stage_sites):
    stand=Model()
    sun=Model()
    led=Model()
    trim=[mint,coral][k]
    for i in (-1,1):
        for x in (-9.9,0,9.9):
            stand.tube('365278',(x,i*4,-36),(x,i*4,3),.53,n=8)
        truss(stand,10*i,3,15)
        for j in [-1,1]:
            stand.tube(cream,(i*10,3,14.7),(i*10,j*6,11.4),.084,n=6)
        # Flown line arrays and cross-braces under the outer wings.
        for j in range(6):
            stand.box('162137',(i*9,-4.8,11-.61*j),(1.65,1.22,.57),rot=(.06*j,0,0))
            led.box(skyblue,(i*9.63,-5.54,11-.61*j),(.13,.05,.1))
        stand.tube(navy,(i*10,3,11),(i*9,-5,11.45),.16,n=7)
    stand.box('254461',(0,1,-17),(20.82,9.5,35))
    stand.box('27355b',(0,0,1.14),(21.45,11,2.5))
    for row in range(6):
        y=-4.2+row*1.61
        h=2.9+row*.73
        stand.box('405077',(0,y,h-1),(20.8,1.73,2))
        stand.box('192746',(0,y-.89,h-.32),(20.73,.16,.45))
        for i in range(18):
            x=(i-8.5)*1.09+prng.uniform(-.15,.15)
            z=h+prng.uniform(.62,1.03)
            pigment=prng.choice([coral,skyblue,cobalt,mint,lemon,violet,cream])
            stand.tube(pigment,(x,y,h),(x,y,z),.36,.24,n=5)
            stand.egg(pigment,(x,y,z),(.399,.335,.372),n=6)
            stand.egg(cream,(x,y-.23,z-.07),(.25,.144,.213),n=6)
            if prng.random()<.51:
                led.tube(prng.choice(colors),(x+.32,y,z-.15),(x+.51,y-.25,z+.58),.057,n=5)
    # A tensioned membrane. Each centre dips between the masts.
    def cloth(u,v):
        return (11*u,6.4*v,12.75-2.35*(1-u*u)+.99*v*v+.53*cos(2*pi*u)*v)
    for j in range(16):
        a=j/8-1
        verts=[cloth(a+dx/32,i/6-1) for i in range(13) for dx in range(5)]
        sun.piece(verts,[(p,p+1,p+6,p+5) for p in range(60) if p%5<4],
                  (trim if j in (0,15) else 'cee2fd' if j%4==0 else cream),True)
    for i in (-1,1):
        lip=[cloth(j/20,i) for j in range(-20,21)]
        sun.stroke(cobalt,lip,.17,6)
        led.stroke(cream,[(x,y,z-.23) for x,y,z in lip],.083,5)
    # Concert screen with the mascot's face and a pair of equalizers.
    stand.box(navy,(0,4.74,16.2),(14.9,1,8.13),.36,steps=2)
    led.box(['0738b1','562398'][k],(0,4.19,16.22),(14.36,.07,7.48))
    for i in (-1,1):
        for j in range(4):
            for b in range([4,8,7,5][j]):
                led.box([mint,lemon,coral][b//3],(i*(4.57+j*.65),4.1,13.67+b*.59),(.46,.055,.42))
    led.ring(skyblue,(0,4.057,16.22),3.54,.074,front,n=48,m=5)
    led.egg('2463ff',(0,4,16.22),(3.22,.19,3.03),n=32)
    led.egg(cream,(0,3.84,15.74),(2.15,.16,1.83),n=28)
    for i in (-1,1):
        led.egg(black,(i*2.77,3.69,17.32),(.95,.18,1.65),(0,-i*.55,0),n=20)
        led.egg(black,(i*.84,3.65,16.44),(.23,.18,.25),n=12)
    led.egg(black,(0,3.63,15.84),(.42,.16,.31),n=14)
    led.egg(coral,(-.28,3.64,14.91),(.22,.12,.43),(0,.23,0),n=12)
    for j in range(-9,10):
        led.box(colors[(j+2*k)%6],(j*1.11,-5.52,1.6),(.98,.06,.81))
    place(stand,'Terrace '+str(k),sites)
    place(sun,'Awning '+str(k),sites,'Canopy')
    place(led,'Stage display '+str(k),sites,'Screen')

# Actual relief behind the stands. Fade from cool ridges into warm mixed
# woodland. Different elevations keep the distant horizon from tiling.
for a,b in [(-100,360),(2400,3250)]:
    for side in (-1,1):
        m=Model()
        prev=None
        for s in range(a,b,4):
            # Keep both summits outside the actual site, including the
            # grandstand wings, taller wheel and offset of each split.
            clearance=max([88]+[side*px+33-.32*abs(s-py) for px,py,pz in centres]
                          +[side*p[0]+54-.32*abs(s-p[1]) for p,_,_ in wheels]
                          +[side*px+28-.32*abs(s-py) for px,py,pz in limits])
            x=side*(clearance+6+4*sin(.059*s)+2*cos(.16*s))
            z=9.3+3.2*sin(s*.054+side)+2.5*cos(s*.17)+prng.uniform(-1,2)
            row=[(x-side*15,s,-23),(x-side*4,s,z-5),(x,s,z),(x+side*12,s,z-4),
                 (x+side*25,s,z*1.12),(x+side*59,s,36+10*sin(s*.037)+5*cos(s*.11)),
                 (x+side*99,s,-24)]
            shades=[color(c) for c in ['0d435c','1a5f66','467958','2c665f','44828a','8eafc2','41608b']]
            if prev:
                m.piece(prev+row,[(i,i+1,i+8,i+7) for i in range(6)],shades*2,True)
            prev=row
            h=prng.uniform(2.5,6)
            m.egg(prng.choice(['317756','256452','397f69','579156']),(x,s,z),(4.7,3.8,h),n=7)
        m.save('Foothills '+str(a)+' '+str(side),'Paving')
