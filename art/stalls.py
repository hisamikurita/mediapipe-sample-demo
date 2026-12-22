"""Small festival traders. One cloth and one shop mesh per linked stall."""
# Different profiles break up the line of identical tent peaks, while all
# four use the same dimensions at the apron. Front looks down local -Y.
wood='9b5436'
oak='e8a766'
gold='f0ac49'
def concession(k,tint,sites):
    tent,shop=Model(True),Model(True)
    deep=['a02c47','1a3596','a86016','0e8071'][k]
    for x in (-2.88,2.88):
        for y in (-2.88,2.88):
            tent.tube(cream,(x,y,-.35),(x,y,3.4),.079,n=12)
            for h in (.1,1.1,2.74):
                tent.tube(gold,(x,y,h),(x,y,h+.097),.116,n=10)
            tent.tube(steel,(x,y,2.24),(x*.68,y*.68,3.43),.041,n=6)
    # Broad, scalloped gores. Each has a raised welt, shaded folds and piping.
    for i in range(16):
        col=tint if i%2 else cream
        def panel(u,t):
            a=TAU*(i+u)/16
            r=4.34-4.24*t
            fold=sin(pi*u)
            h=3.21+(2.32+.46*(k%3))*(.46*t+.54*t*t)-(.18*fold+.03*sin(u*pi*3))*(1-t)
            return (r*cos(a),r*sin(a),h)
        verts=[panel(j/6,v/8) for v in range(9) for j in range(7)]
        # Outward normal on both the roof and the skirt.
        tent.piece(verts,[(p,p+1,p+8,p+7) for p in range(56) if p%7<6],col,True)
        hem=[(x,y,h-.31-.27*sin(pi*j/6)) for j,(x,y,h) in enumerate(verts[:7])]
        tent.piece(verts[:7]+hem,[(j,j+7,j+8,j+1) for j in range(6)],col,True)
        tent.stroke(cream,hem,.031,n=5)
        tent.stroke(cream,verts[::7],.028,n=5)
        if i%2:
            x,y,_=verts[0]
            tent.tube(navy,(x,y,3.14),(x,y,2.39),.018,n=6)
            tent.tube(gold,(x,y,2.29),(x,y,2.45),.106,n=9)
            tent.egg('ffdb76',(x,y,2.23),(.135,.135,.18),n=10)
    tent.tube(cream,(0,0,5.34),(0,0,7.41),.054,n=9)
    tent.egg(lemon,(0,0,7.4),(.14,)*3,n=10)
    pennant=[(i*.28,.145*sin(i*1.51),7.21-.086*i-(.82-.16*i)*j) for i in range(6) for j in range(2)]
    tent.piece(pennant,[(j,j+1,j+3,j+2) for j in range(0,10,2)],tint,True)

    # Timber countertop, recessed shelves, striped fascia, kick rail and steps.
    shop.box(navy,(0,0,-.035),(6.72,6.62,.22),.07,steps=2)
    shop.box(wood,(0,.96,1.61),(5.96,3.68,3.04))
    shop.box('381e34',(0,-.926,1.78),(5.25,.128,1.85))
    for j in range(3):
        h=1.12+j*.62
        shop.box(oak,(0,-1.16,h),(5.35,.55,.066))
        for a in range(14):
            x=(a-6.5)*.355
            label=colors[(a//3+j+k)%6]
            shop.tube(label,(x,-1.22,h+.044),(x,-1.22,h+.33+.03*(a%3)),.112,n=8)
            shop.tube(cream,(x,-1.22,h+.156),(x,-1.22,h+.247),.116,n=8)
    shop.box(deep,(0,-1.83,.58),(5.98,1.5,1.1),.05,steps=1)
    for j in range(20):
        shop.box(tint if j%4 else cream,((j-9.5)*.293,-2.59,.59),(.269,.082,.89))
    for z in (.2,1.06):
        shop.box(oak,(0,-1.91,z),(6.25,1.67,.134),.047,steps=2)
    shop.box(cream,(0,-2.58,1.14),(6.35,.41,.073),.03,steps=2)
    for sign in (-1,1):
        shop.box(oak,(sign*2.65,-1.6,2.02),(.124,.146,1.89))
        shop.box(navy,(sign*2.37,-2.14,1.36),(.46,.34,.45),.055,steps=2)
        shop.box('49dded',(sign*2.37,-2.32,1.4),(.364,.038,.194))
    # Backlit hanging sign and an actual product silhouette on the fascia.
    shop.tube(deep,(0,-3.92,3.32),(0,-4.47,3.32),1.05,n=44)
    shop.tube(navy,(0,-4.46,3.32),(0,-4.53,3.32),.97,n=44)
    shop.ring(gold,(0,-4.5,3.32),.99,.069,front,n=44,m=6)
    for a in range(16):
        shop.egg(cream,(.95*cos(a*pi/8),-4.575,3.32+.95*sin(a*pi/8)),(.044,)*3,n=6)
    if k==0:
        shop.badge(lemon,(0,-4.6,3.33),[(-.58,.41),(.58,.41),(0,-.69)],.09,.03)
        shop.box('ff893d',(0,-4.67,3.8),(1.18,.16,.18),.08)
        for x,z in [(-.21,.21),(.22,.14),(0,-.18)]:
            shop.egg(coral,(x,-4.69,3.33+z),(.12,.06,.12),n=12)
    elif k==1:
        shop.tube(skyblue,(0,-4.6,2.81),(0,-4.6,3.64),.29,.415,n=20)
        shop.tube(cream,(0,-4.6,3.61),(0,-4.6,3.73),.464,n=20)
        shop.stroke(coral,[(0,-4.62,3.69),(.065,-4.62,3.95),(.29,-4.62,4.04)],.05)
        heart(shop,cream,0,-5,3.2,.21)
    elif k==2:
        shop.tube('ffad49',(0,-4.62,2.61),(0,-4.62,3.36),.035,.34,n=18)
        for j in range(3):
            shop.egg([cream,'ff8c9b',cream][j],(.04*j,-4.62,3.43+.2*j),(.42-.09*j,.28,.245),n=16)
    else:
        shop.ring(mint,(0,-4.64,3.34),.49,.205,front,n=36,m=12)
        for i in range(12):
            a=i*TAU/12
            shop.box([lemon,cream,coral][i%3],(.49*cos(a),-4.85,3.34+.49*sin(a)),(.135,.04,.044),rot=(0,a*2,0))
    for j in range(-3,4):
        x=j*.59
        if k in (0,3):
            shop.tube(cream,(x,-2.23,1.14),(x,-2.23,1.22),.262,n=12)
            if k==0:
                shop.tube(gold,(x,-2.23,1.22),(x,-2.23,1.305),.24,n=12)
                for a in range(3):
                    shop.egg(coral,(x+.13*cos(a*2),-2.23+.13*sin(a*2),1.31),(.061,.061,.014),n=6)
            else:shop.ring(colors[(j+4)%6],(x,-2.23,1.34),.149,.085,n=14,m=6)
        else:
            shop.tube(tint if k==1 else gold,(x,-2.23,1.14),(x,-2.23,1.57),.119,.17,n=12)
            if k==1:
                shop.tube(cream,(x,-2.23,1.57),(x,-2.23,1.64),.18,n=12)
                shop.tube(coral,(x,-2.23,1.6),(x+.117,-2.23,1.95),.025,n=6)
            else:shop.egg(colors[(j+4)%6],(x,-2.23,1.69),(.189,.189,.194),n=12)
    place(tent,'Marquee '+str(k),sites,'Festival cloth')
    place(shop,'Kiosk '+str(k),sites,'Kiosk')
