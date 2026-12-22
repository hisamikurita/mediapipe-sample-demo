"""Surf on the shoulder of breaking waves. Curl alternates from side to side."""
def wave(s,side):
    swell=.5+.5*sin(s/39+side*1.7)
    peak=swell**2*(.76+.24*cos(s/11+side))
    ramp=min(1,(s-sea_start)/52,(sea_end-s)/52)
    y=.01+ramp*(2.2+peak*10.6+.32*sin(s*.52+side))
    curl=peak*5.5*ramp
    # Cross section goes up the face, over the foamy lip and down its back.
    profile=[(5.73,-.09,'43efff'),(7.7,.06,'08cdeb'),(9.2,.14*y,'0084db'),
            (10.7,.34*y,'005fb9'),(11.4,.58*y,'018ede'),(11.45,.78*y,'13bfee'),
            (11.2-.38*curl,.92*y,'39e5ed'),(11.1-.81*curl,.99*y,'a9ffff'),
            (11.2-curl,.954*y,'ffffff'),(11.1-curl,.865*y,'f6ffff'),
            (11.16-curl,1.02*y,'e1ffff'),(11.53-.65*curl,1.083*y,'dbffff'),
            (12.49-.22*curl,1.05*y,'5ce6eb'),(14,.88*y,'12c8df'),(17,.36*y,'0381d0'),
            (21,-1.6,'004495'),(26+28*(1-ramp),-17,'073986')]
    return [(roadside(s,x),z,c) for x,z,c in profile]

for s in range(sea_start,sea_end,60):
    foam=Model()
    wall=Model()
    for side in (-1,1):
        prev=None
        # Join cross-sections into a continuous curling sheet. The red channel
        # of the spray ribbons is a coverage mask, feathered at both margins.
        for i in range(61):
            q=s+i
            section=wave(q,side)
            row=[path(q,side*x,h) for x,h,c in section]
            shades=[color(c) for _,_,c in section]
            if prev:
                wall.piece(prev+row,[(j,j+1,j+1+len(row),j+len(row)) for j in range(len(row)-1)],
                           last+shades,True)
            prev,last=row,shades
        for layer in range(3):
            verts=[]; shades=[]
            for i in range(121):
                q=s+i*.5
                x,h,c=wave(q,side)[8]
                flutter=sin(q*1.73+side)+.7*sin(q*2.21+layer)
                depth=.61+.22*flutter+.21*cos(q*.54+side)
                for j in range(5):
                    t=j/4
                    a=x+(.3+.11*layer)-(.88+.63*layer)*t+.086*flutter
                    z=h*(1.05+.036*layer)+.54*sin(t*pi)-depth*t*t*(1+layer*.84)
                    verts.append(path(q,side*a,z))
                    shades.append(color(['000000','c0c0c0','ffffff','7e7e7e','000000'][j]))
            foam.piece(verts,[(j,j+1,j+6,j+5) for j in range(600) if j%5<4],shades,True)
    wall.save('Barrel '+str(s),'Surf')
    foam.save('Whitewater '+str(s),'Foam')
    # Water visible down in the split and out at the horizon.
    sea=Model()
    sea.box('0282cc',(0,s+30,-16.8),(480,60,.14))
    sea.save('Lagoon '+str(s),'Bay')

def beach_ball(m):
    for i in range(8):
        tint=[cream,coral,cream,cobalt,cream,'ffa820',cream,'0fd4de'][i]
        rows=[]
        for j in range(16):
            a=pi*(j/15-.5)*.999
            for k in range(6):
                b=(i+k/5)*TAU/8
                rows.append((cos(a)*cos(b),cos(a)*sin(b),sin(a)))
        m.piece(rows,[(j,j+1,j+7,j+6) for j in range(90) if j%6!=5],tint,True)
    m.egg(cream,(0,0,1),(.18,.18,.045))

for i,q in enumerate(range(sea_start+25,sea_end-12,29)):
    side=(-1)**i
    x,h,c=wave(q,side)[8]
    place_part('Beach ball',beach_ball,path(q,x*side,h+2.18),(q*.17,.72,q*.09),1.25+.4*cos(q))
