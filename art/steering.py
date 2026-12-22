"""Three-spoke rally wheel, wrapped leather, turned hub and enamel horn cap."""
wheel=Model(rounded=True)
metalwork=Model(rounded=True)
stitch=Model()
night='151e2a'
wheel.ring(night,(0,0,0),1,.119,front_view,n=60,m=10)
# Moulded grips and a double row of contrasting hand stitching.
for side in (-1,1):
    start=0 if side>0 else pi
    wheel.ring('293749',(0,0,0),1,.136,front_view,start-.539,start+.539,n=18,m=8)
    for a in (start-.54,start+.54):
        wheel.ring('a4a49d',(0,0,0),1,.137,front_view,a-.014,a+.014,n=2,m=7)
    for k in range(7):
        a=start+.072*(k-3)
        wheel.ring('18242e',(0,0,0),1,.14,front_view,a-.012,a+.012,n=2,m=6)
for k in range(116):
    a=TAU*k/116
    if abs(cos(a))<.133 or abs(sin(a))<.516:continue
    for row in (-1,1):
        r=.948+.014*row
        stitch.box('d6b78b' if row>0 else 'ad7361',(r*cos(a),-.11+row*-.006,r*sin(a)),
                   (.011,.011,.034),0,(0,pi/2-a+row*.32,0))
for a,b,c in [(-.102,.102,'ffc131'),(-.142,-.117,WHITE),(.117,.142,WHITE)]:
    wheel.ring(c,(0,0,0),1,.126,front_view,pi/2+a,pi/2+b,n=5,m=10)
for s in (-1,1):
    metalwork.badge('bcc7cf',(0,-.023,0),[(s*x,z) for x,z in [
        (.192,.117),(.84,.24),(.975,.289),(.993,-.074),(.825,-.026),(.192,-.122)]],.083,.018)
    wheel.badge('233343',(0,-.072,0),[(s*x,z) for x,z in [
        (.355,.069),(.746,.157),(.807,.115),(.748,.028),(.347,-.036)]],.026,.01)
    for i in range(3):
        x=s*(.442+i*.099)
        z=.028+i*.018
        metalwork.tube('788390',(x,-.085,z),(x,-.097,z),.039,n=10)
        wheel.tube('101823',(x,-.097,z),(x,-.103,z),.027,n=10)
    metalwork.tube('c8d3d9',(s*.791,-.054,.095),(s*.791,-.106,.095),.083,n=16)
    wheel.tube(scarlet if s>0 else enamel,(s*.791,-.107,.095),(s*.791,-.131,.095),.064,n=14)
    metalwork.tube('828e9b',(s*.113,0,-.963),(s*.151,-.047,-.201),.057,.071,n=10)
for c,y,r,part in [(night,.043,.376,wheel),('b2bdc6',-.075,.34,metalwork),
                    ('253246',-.107,.31,wheel),('d6d8d7',-.132,.239,metalwork),(night,-.146,.218,wheel)]:
    part.tube(c,(0,y+.087,0),(0,y,0),r,n=36)
for i in range(6):
    x=.273*sin(i*pi/3)
    z=.273*cos(i*pi/3)
    metalwork.tube(steel,(x,-.101,z),(x,-.131,z),.026,n=6)
    wheel.tube('1a222f',(x,-.132,z),(x,-.138,z),.012,n=3)
emblem(wheel,0,-.152,0,.187,-1)
control=wheel.save('Controller','Upholstery',(3.8,0,1.25))
metalwork.save('Brushed spokes','Alloy',parent=control)
stitch.save('Saddle stitch','Candy',parent=control)
source=HERE/'paws.py'
exec(compile(source.read_text(),str(source),'exec'),globals())
