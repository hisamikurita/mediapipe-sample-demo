"""Twin waterjet foil. Local +Y is the nose and Z=0 is the waterline."""
board=group('Surfboard')
hull,drive,light,plume,wake=[Model(True) for _ in range(5)]
blue='124ae5'
navy='0c1941'
# Variable beam, a flat standing pad, and continuous rocker at the nose.
def section(t):
    a=t*pi
    y=.09-1.82*cos(a)
    w=.685*sin(a)**.49*(1-.19*max(0,y))
    z=.182+.225*max(0,(y-.43)/1.48)**2+.082*max(0,-(y+1)/.73)**2
    return y,w,z

def point_on(t,u,h):
    y,w,z=section(t)
    return (w*u,y,z+h*(w/.68)**.45)
def strip(model,c,u,h,v,k):
    vertices=[]
    for i in range(65):
        t=.001+.998*i/64
        vertices.extend([point_on(t,u,h),point_on(t,v,k)])
    model.piece(vertices,[(j,j+1,j+3,j+2) for j in range(0,128,2)],c,True)
for side in (-1,1):
    sections=[(0,.157,blue),(.135,.157,'ebfaff'),(.163,.157,blue),(.218,.157,'f5faff'),
              (.82,.146,'dae9ff'),(.95,.112,'b9d7ff'),(1,.064,blue),(.99,.01,navy),
              (.955,-.07,'1e54c1'),(.819,-.13,navy),(0,-.19,navy)]
    for (u,h,c),(v,k,_) in zip(sections,sections[1:]):
        p,q=(u,v) if side>0 else (v,u)
        strip(hull,c,side*p,h if side>0 else k,side*q,k if side>0 else h)
    def chine(start,end,r,tint):
        light.stroke(tint,[point_on(i/64,side*.986,-.012) for i in range(start,end+1)],r)
    chine(9,37,.016,'59f7ff')
    chine(41,55,.013,'3eeaff')
    for j in range(6):
        t=.415+j*.026
        y,w,z=section(t)
        drive.box(navy,(side*.72*w,y,z+.153),(.122,.031,.014),.006,(0,0,-side*.3))
    x=side*.265
    for c,a,b,r,r2 in [(navy,-1.14,-1.66,.177,.208),('6b86ac',-1.66,-1.74,.206,.191),
                      ('162751',-1.74,-1.86,.193,.164),('809dc6',-1.86,-1.9,.17,.154)]:
        drive.tube(c,(x,a,.225),(x,b,.225),r,r2,n=32)
    light.tube('1179ff',(x,-1.9,.225),(x,-1.91,.225),.14,n=32)
    light.tube('51ffff',(x,-1.912,.225),(x,-1.928,.225),.111,.084,n=32)
    for c,z,r,length in [('079dff',0,.079,1.33),('69faff',.039,.052,1.04),('ffffff',.07,.026,.69)]:
        plume.tube(c,(x,0,z),(x,-length,-.085),r,.004,n=16)
    # Fine fans of spray peel outwards along the planing rails.
    for j in range(4):
        verts=[]; shades=[]
        for i in range(33):
            t=i/32
            for k in range(5):
                u=k/4
                r=.51+t*(.35+j*.235+u*.79)+.032*sin(19*t+j)
                z=.053+(.125+j*.083)*sin(t*pi)**1.35*sin(pi*u)+.034*sin(t*21+j+u)
                verts.append((side*r,.33-t*(3.62-j*.246)-j*.25,z))
                shades.append(color(['000000','c2c2c2','ffffff','656565','000000'][k]))
        wake.piece(verts,[(k,k+1,k+6,k+5) for k in range(160) if k%5<4],shades,True)
hull.save('Porcelain','Ceramic',parent=board)
drive.save('Impellers','Alloy',parent=board)
light.save('Running lights','Decals',parent=board)
plume.save('Pulse','Decals',(0,-1.92,.225),board)
wake.save('Wake','Spindrift',parent=board)

# Short, slightly staggered paws. Keep the soles flat on the standing pad.
stance=Model()
for d in (-1,1):
    rows=[]
    for h,x,w,y,l in [(0,.147,.098,.034,.133),(.009,.147,.116,.036,.151),
                      (.028,.147,.124,.037,.159),(.056,.147,.125,.032,.158),
                      (.079,.146,.122,.022,.149),(.099,.144,.119,.011,.137),
                      (.126,.141,.122,.004,.135),(.166,.133,.128,0,.139),
                      (.21,.119,.112,0,.124),(.253,.096,.075,0,.092)]:
        rows.append([(d*x+w*cos(j*pi/16),y+l*sin(j*pi/16)+d*.055,h-.243) for j in range(32)])
    stance.skin('3678ff',rows)
stance.save('Stance','Plush',(0,-.14,.58),board)
