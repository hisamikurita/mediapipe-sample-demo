"""Common running gear for the three alternative vehicles. Dimensions in metres."""
car=group('Honey')
two_wheels=output in ('bike','tandem')
tandem=output=='tandem'
paint={'buggy':'235aff','bike':'f5fbff','tandem':'ff5769'}[output]
steel='dae3f4'
dark='282438'
rubber='111423'
gold='ffaf18'
frame=car
if two_wheels:
    frame=group('Lean')
    frame.parent=car
body=group('Suspension')
body.parent=frame
shell,trim,chrome,lights,decals,leather=[Model(rounded=True) for _ in range(6)]
hardware=HERE/'hardware.py'
exec(compile(hardware.read_text(),str(hardware),'exec'),globals())

def axle(x,y,r,width,name):
    # The brake rotor and lace turn with the hub. Calipers stay on the fork.
    tyre,rim=Model(),Model(rounded=True)
    w=width/2
    rows=[]
    for u,v in [(-.91,.66),(-1,.74),(-.97,.83),(-.75,.93),(-.44,.986),
                (0,1),(.44,.986),(.75,.93),(.97,.83),(1,.74),(.91,.66),(-.91,.66)]:
        rows.append([(u*w,r*v*cos(i*TAU/56),r*v*sin(i*TAU/56)) for i in range(56)])
    tyre.skin(TYRE,rows,cap=False)
    if two_wheels:
        rim.tube(steel,(-.16,0,0),(.16,0,0),.072,n=32)
        for offset in (-.039,.039):
            tyre.ring('090d16',(offset,0,0),r*.984,.006,side_view,n=56,m=4)
        for side in (-1,1):
            tyre.ring('ebdfc8',(side*w,0,0),r*.772,.016 if tandem else .009,side_view,n=56,m=6)
            rim.ring(steel,(side*.098,0,0),.267,.022,side_view,n=48,m=7)
            rim.ring(steel,(side*.079,0,0),.078,.012,side_view,n=28,m=6)
            for i in range(20):
                t=i*pi/10
                u=t+(.57 if i%2 else -.57)
                rim.tube(steel,(side*.083,.078*cos(t),.078*sin(t)),
                         (side*.068,.269*cos(u),.269*sin(u)),.006,n=6)
            for i in range(32):
                t=i*pi/16
                tyre.stroke('090d11',[(side*dx,rad*sin(t+q),rad*cos(t+q))
                    for dx,rad,q in [(.04,.404,0),(.089,.393,.045),(.129,.358,.067)]],.005,5)
        # A vented ring on the left, six dark cutouts and hex-head fasteners.
        rim.tube('84929f',(-.117,0,0),(-.134,0,0),.174,n=44)
        tyre.tube('343948',(-.134,0,0),(-.138,0,0),.118,n=30)
        for i in range(24):
            t=i*pi/12
            tyre.tube('121720',(-.134,.151*cos(t),.151*sin(t)),(-.136,.151*cos(t),.151*sin(t)),.009,n=7)
            if i%4==0:
                rim.tube(brass,(-.138,.09*cos(t),.09*sin(t)),(-.146,.09*cos(t),.09*sin(t)),.013,n=6)
    else:
        tyre.tube(graphite,(-.15,0,0),(.15,0,0),r*.7,n=36)
        for side in (-1,1):
            face=side*w
            tyre.ring('b9ac8a',(face,0,0),r*.755,.007,side_view,n=40,m=5)
            rim.ring(steel,(face*.94,0,0),r*.628,.027,side_view,n=40,m=7)
            tyre.tube('b87a34',(face*.7,0,0),(face,0,0),.107,n=24)
            rim.tube('b48b5c',(face,0,0),(face*1.07,0,0),.068,n=12)
            for i in range(8):
                t=i*pi/4
                rim.box('b19970',(face*.84,r*.414*sin(t),r*.414*cos(t)),(.061,.077,r*.411),
                        .014,(-t,0,0),steps=2)
                tyre.tube('0c141b',(face,.085*cos(t),.085*sin(t)),(face*1.06,.085*cos(t),.085*sin(t)),.015,n=6)
            for i in range(26):
                t=i*TAU/26+side*.026
                tyre.box('20252c',(face*.42,r*.97*sin(t),r*.97*cos(t)),
                         (w*.93,.085,.063),.009,(-t,0,.28*side),steps=1)
                t+=pi/26
                tyre.box('252930',(face*.84,r*.873*sin(t),r*.873*cos(t)),
                         (w*.33,.066,.059),.008,(-t,.47*side,0),steps=1)
    wheel=tyre.save(name,'Rubber',(x,y,r),frame)
    rim.save('Spokes','Alloy',parent=wheel)

def number(x,y,z,size):
    d=1 if x>0 else -1
    trim.tube(dark,(x-d*.05,y,z),(x,y,z),size,n=36)
    trim.tube(WHITE,(x,y,z),(x+d*.009,y,z),size*.91,n=36)
    paw_roundel(x+d*.016,y,z,size)

def patchy(mount,grip):
    script=HERE/'patchy.py'
    exec(compile(script.read_text(),str(script),'exec'),
         dict(globals(),body=mount,grip=grip,wheel_center=tuple(grip.location)))

script=HERE/('moto.py' if two_wheels else 'buggy.py')
exec(compile(script.read_text(),str(script),'exec'),globals())
for d in (-1,1):thruster(d*pipe_x,pipe_y-.012,pipe_z)
for part,label,material_name in [
    (shell,'Coachwork','Paint'),(trim,'Frame','Candy'),(chrome,'Polished metal','Alloy'),
    (lights,'Lights','Lens'),(decals,'Graphics','Decals'),(leather,'Seat','Upholstery')]:
    part.save(label,material_name,parent=body)

# Keep the shadow's UV-like local positions consistent with the car shader.
ground=Model()
ground.egg('2d234b',(0,0,.018),(1.29,1.992,.014),n=32)
contact=ground.save('Contact','Shadow',parent=car)
contact.scale=(.49 if two_wheels else 1.09,.79 if output=='bike' else .94,1)
jets=Model()
for side in (-1,1):
    x=side*pipe_x
    jets.tube('21d9ff',(x,0,0),(x,-.84,0),.089,.022)
    jets.tube(WHITE,(x,-.02,.028),(x,-.63,.028),.059,.021)
    for dx,y,z,size,c in [(.18,-.79,.094,.12,YELLOW),(.32,-1.19,.17,.064,WHITE),(.5,-.46,.17,.058,TEAL)]:
        jets.star(c,(x+side*dx,y,z),size,.03,(pi/2,0,side*.39))
jets.save('Boost','Decals',(0,pipe_y,pipe_z),frame)
publish(output,(0,0,1.06),5.8)
