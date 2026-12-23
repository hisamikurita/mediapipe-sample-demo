"""PAW BEAT roof concert. Run in factory-startup Blender, independent of the race."""
import sys
from pathlib import Path
from math import cos, sin, pi
import random
import bpy

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
import build
from build import Model, group, publish, TAU

build.premium = False
build.reset()
rng = random.Random(788)
ink, steel, violet, purple = '16132d', '9384c3', '453877', '7456da'
aqua, pink, gold, ice = '38edff', 'ff4086', 'ffc247', 'fffbdb'
blue = '276bff'
front = (pi/2,0,0)


def child(name, parent, pos):
    obj = group(name, pos)
    obj.parent = parent
    return obj


def disk(model, col, x, y, z, r, depth, n=32):
    model.tube(col, (x,y+depth/2,z), (x,y-depth/2,z), r, n=n)


def paw(m, col, x, y, z, size):
    for dx, dz, r in [(-.55,.32,.184),(0,.61,.207),(.55,.32,.184),
                      (-.22,-.3,.315),(.22,-.3,.315),(0,-.12,.34)]:
        m.egg(col, (x+size*dx,y,z+size*dz), (size*r,.012,size*r), n=14)


def dancer():
    dancer = group('Dancer')
    torso = child('Bounce', dancer, (0,0,.43))
    head = child('Head', torso, (0,0,.67))
    # Re-use our own head, without linking the race, its materials or its seat rig.
    with bpy.data.libraries.load(str(here/'racer.blend'),link=False) as (src,dst):
        dst.meshes = ['Patchy '+part for part in ['coat','ears','muzzle','eyes and nose','catchlights']]
    for mesh in dst.meshes:
        obj = bpy.data.objects.new(mesh.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = head
        obj.rotation_euler.z = pi
    band = Model()
    for y in [-.042,.042]:
        band.stroke(ink, [(.687*cos(pi*i/48),y,.055+.472*sin(pi*i/48)) for i in range(49)],.039)
        band.stroke(steel, [(.687*cos(pi*i/48),y-.037,.055+.472*sin(pi*i/48)) for i in range(49)],.011)
    band.save('Headband','Paint',parent=head)
    jacket = Model()
    jacket.egg(blue,(0,0,0),(.291,.229,.365),n=36)
    jacket.egg('2b36d7',(.199,.02,-.074),(.104,.151,.165),n=20)
    jacket.ring('2320b8',(0,0,.206),.236,.038,n=42)
    jacket.save('Jacket','Plush',parent=torso)
    for s, tag, col in [(-1,'L',aqua),(1,'R',pink)]:
        cup = child('Headset'+tag,head,(s*.59,-.158,.011))
        cup.rotation_euler.z = s*.82
        shell, led = Model(True), Model()
        disk(shell,ink,0,0,0,.172,.147)
        shell.ring(violet,(0,-.061,0),.154,.023,front,n=40)
        disk(shell,steel,0,-.087,0,.152,.029)
        disk(shell,ink,0,-.109,0,.143,.03)
        led.ring(col,(0,-.127,0),.116,.012,front,n=40)
        paw(led,col,0,-.126,0,.10)
        shell.save('Pads'+tag,'Paint',parent=cup)
        led.save('Signal'+tag,'Neon',parent=cup)
        # One rounded leg with a soft toe and a flat sole, pivot at the hip.
        leg = Model()
        profile = [(-.19,.105,.138,.051),(-.18,.135,.157,.055),(-.14,.15,.17,.06),
                   (-.098,.14,.159,.049),(-.05,.124,.126,.018),(.05,.128,.12,0),(.10,.107,.117,0)]
        leg.skin(blue,[[(rx*cos(i*TAU/28),ry*sin(i*TAU/28)-dy,z) for i in range(28)]
                       for z,rx,ry,dy in profile])
        leg.save('Foot'+tag,'Plush',(s*.158,0,.19),dancer)
        arm = child('Arm'+tag,torso,(s*.21,0,.09))
        sleeve = Model()
        sleeve.egg(blue,(s*.092,-.105,-.08),(.106,.207,.109),(.55,0,s*.66),n=24)
        sleeve.egg(blue,(s*.169,-.236,-.13),(.145,.115,.149),n=24)
        sleeve.save('Mitts'+tag,'Plush',parent=arm)
        patch = Model()
        patch.ring(col,(s*.169,-.3,-.13),.119,.015,front)
        paw(patch,col,s*.169,-.35,-.13,.116)
        patch.save('Paw'+tag,'Neon',parent=arm)
    tail = child('Tail',torso,(.15,.124,-.09))
    cord = Model()
    cord.stroke(ink,[(.735*sin(t*1.49),.20*t,-.126*sin(t*pi)+.31*t*t)
                     for t in (i/32 for i in range(33))],.011)
    cord.save('Cord','Velvet',parent=tail)
    heart = Model()
    # Rounded heart section, tapered in depth.
    rows=[]
    for j in range(17):
        v=3.125*(j/16-.5)
        row=[]
        for i in range(48):
            t=i*TAU/48
            x=16*sin(t)**3
            z=13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)
            row.append((.737+.011*x*cos(v),.2+.094*sin(v),.445+.011*z*cos(v)))
        rows.append(row)
    heart.skin('ff365f',rows)
    heart.save('Heart','Balloon lacquer',parent=tail)


def melody():
    # A pair of enamel eighth notes over the cabinets, pivot at the stem.
    for s,tag,col in [(-1,'L',aqua),(1,'R',pink)]:
        note = Model(True)
        note.egg(col,(-.055,0,-.071),(.083,.041,.061),(0,-.35,0),n=24)
        note.box(col,(0,0,.065),(.052,.062,.266),.023)
        note.badge(col,(0,0,.116),[(-.025,.084),(.046,.063),(.098,.008),
                   (.101,-.046),(.084,-.062),(.049,-.018),(-.016,.01)],.055,.009)
        note.star(gold,(.238*s,.132,.153),.093,.048,(pi/2,0,.29))
        note.save('Chime'+tag,'Paint',(s*1.094,.11,1.43))


def monitors():
    for s, tag, col in [(-1,'L',aqua),(1,'R',pink)]:
        box = group('Stack'+tag,(s*1.47,.32,0))
        box.rotation_euler.z = -s*.18
        cabinet, rim, light = Model(True), Model(True), Model()
        cabinet.box(ink,(0,0,.655),(.69,.56,1.31),.058,steps=5)
        rim.box(violet,(0,-.276,.66),(.66,.043,1.259),.021)
        cabinet.box('211e46',(0,-.298,.66),(.624,.022,1.223),.01)
        cabinet.box(ink,(0,-.317,1.184),(.523,.025,.089),.01)
        for i in range(14):
            light.box(col if i<10 else gold if i<12 else pink,
                      ((i-6.5)*.034,-.331,1.183),(.024,.007,.032))
        for x in [-.284,.284]:
            for z in [.078,.62,1.232]:
                disk(rim,steel,x,-.313,z,.013,.015,10)
            light.box(col,(x*1.196,0,.655),(.012,.022,1.08))
        for i,z in enumerate([.333,.876]):
            disk(cabinet,ink,0,-.309,z,.272,.024,48)
            rim.ring(steel,(0,-.324,z),.251,.012,front,n=48)
            light.ring(col,(0,-.332,z),.235,.008,front,n=48,m=6)
            cabinet.ring('100e22',(0,-.34,z),.201,.026,front,n=48)
            cone = Model()
            cone.skin('4a3e7c',[[(r*cos(j*TAU/48),depth,r*sin(j*TAU/48)) for j in range(48)]
                        for depth,r in [(0,.20),(-.026,.176),(-.013,.122),(-.011,.067)]],cap=False,inside=True)
            cone.egg('15102e',(0,-.02,0),(.091,.054,.091),n=28)
            cone.ring(col,(0,-.045,0),.085,.007,front,n=36,m=6)
            cone.save('Bass'+tag+str(i),'Candy',(0,-.325,z),box)
        cabinet.save('Cabinet'+tag,'Candy',parent=box)
        rim.save('Hardware'+tag,'Alloy',parent=box)
        light.save('Trim'+tag,'Neon',parent=box)


def stage():
    floor, edge, trim = Model(), Model(True), Model()
    floor.box('2b1d52',(0,1,-.18),(28,8,.16))
    floor.save('Tiles','Deck')
    # Rail behind the stage, illuminated along both edges.
    for x in range(-11,12):
        edge.tube(ink,(x,3.3,-.11),(x,3.3,.48),.025,n=8)
        edge.tube(violet,(x,3.3,.44),(x+1,3.3,.01),.012,n=6)
    for z in [.47,.04]:
        edge.tube(ink,(-12,3.3,z),(12,3.3,z),.04)
        trim.tube(aqua if z<.1 else pink,(-12,3.262,z),(12,3.262,z),.012,n=8)
    edge.tube(ink,(0,0,-.105),(0,0,-.012),.944,n=96)
    top = Model()
    top.tube('483680',(0,0,-.012),(0,0,0),.93,n=96)
    top.save('Turntable','Deck')
    trim.ring(pink,(0,0,-.032),.95,.014,n=96,m=6)
    trim.ring(aqua,(0,0,.001),.852,.008,n=96,m=6)
    edge.ring(steel,(0,0,-.001),.926,.012,n=96,m=6)
    for i in range(64):
        a=i*TAU/64
        trim.box(aqua if sin(a)<0 else pink,(.804*sin(a),.804*cos(a),.002),
                 (.008,.054 if i%4==0 else .023,.003),rot=(0,0,-a))
    edge.save('Railing','Paint')
    trim.save('RunningLights','Neon')
    # An LED level meter runs along the back edge.
    for s,tag,col in [(-1,'L',aqua),(1,'R',pink)]:
        eq = Model()
        for i in range(72):
            for j in range(8):
                x,z=s*(.92+.095*i),.006+j*.055
                eq.piece([(x+u,1.81,z+v) for u,v in
                          [(-.039,-.017),(.039,-.017),(.039,.017),(-.039,.017)]],
                         [(0,1,2,3)],col if j<6 else gold)
        eq.save('Levels'+tag,'Meter')
        tower = group('Truss'+tag,(s*3.12,1.05,-.1))
        tubes, light = Model(True),Model()
        for x in [-.128,.128]:
            for y in [0,.20]:
                tubes.tube(steel,(x,y,0),(x,y,3.95),.025,n=10)
            light.tube(col,(x,-.026,.06),(x,-.026,3.95),.009,n=8)
        for i in range(15):
            z=.264*i
            tubes.tube(violet,(-.13,0,z),(.13,0,z+.264),.017,n=8)
            tubes.tube(violet,(-.13,.2,z+.264),(.13,.2,z),.017,n=8)
            tubes.tube(steel,(-.13,0,z),(-.13,.2,z+.264),.015,n=6)
            tubes.tube(steel,(.13,0,z),(.13,.2,z+.264),.015,n=6)
        for i in range(3):
            z=1.79+.255*i
            disk(tubes,ink,0,-.106,z,.113,.275,18)
            tubes.ring(steel,(0,-.244,z),.10,.009,front,n=24,m=6)
            disk(light,ice,0,-.253,z,.087,.018,20)
            light.ring(col,(0,-.252,z),.089,.008,front,n=24,m=6)
        tubes.box(ink,(-s*.48,-.30,.054),(.425,.36,.103),.027)
        tubes.tube(violet,(-s*.48,-.30,.06),(-s*.48,-.30,.201),.087)
        tubes.save('Rig'+tag,'Alloy',parent=tower)
        light.save('Marquee'+tag,'Neon',parent=tower)
        # Moving heads on the stage floor. Beam alpha is evaluated in local space.
        lamp=child('Spot'+tag,tower,(-s*.48,-.3,.255))
        housing = Model()
        housing.tube(ink,(0,0,-.176),(0,0,.012),.165,.13,n=22)
        housing.ring(steel,(0,0,.016),.122,.016,n=22,m=6)
        housing.save('Light'+tag,'Paint',parent=lamp)
        shaft=Model()
        shaft.tube(col,(0,0,.025),(0,0,5),.116,.599,n=24)
        shaft.save('Beam'+tag,'Beam',parent=lamp)
        lamp.rotation_euler.y=-s*.45


def skyline():
    # Observatory and office towers on three city blocks. The facade shader
    # reads the local face orientation to wrap its window grid around corners.
    buildings, tops, signs = Model(), Model(), Model()
    for layer, y in enumerate([48,26,13]):
        x=-y*1.68
        while x<y*1.68:
            w=rng.uniform(.55,1.24)*y*.095
            x+=w*.54
            angle = rng.uniform(-.38,.38)
            h=1.39+y*(rng.uniform(-.086,.058)-.081*layer)
            if abs(x/y)<.285: h-=y*.10
            if rng.random()<.21 and abs(x/y)>.23:h+=.066*y
            color = rng.choice(['351958','211950','48346d','38226f','432058'])
            depth=w*rng.uniform(.75,1.16)
            buildings.box(color,(x,y,h-.43*y),(w,depth,.86*y),rot=(0,0,angle))
            tops.box(color,(x,y,h+w*.086),(w*.72,depth*.77,.18*w),rot=(0,0,angle))
            if rng.random()<.47:
                tops.tube(ink,(x,y,h),(x,y,h+w*.78),w*.018,n=6)
                signs.egg('ff506f',(x,y,h+w*.78),(w*.023,)*3,n=8)
            if layer and rng.random()<.67:
                col=rng.choice([aqua,pink,gold,'ac77ff'])
                signs.box(col,(x,y,h-.058*w),(w*1.009,depth*1.009,.035*w),rot=(0,0,angle))
                if layer==2:
                    signs.box(col,(x-w*.34,y-depth*.506,h-.746*w),
                              (.04*w,.056*w,1.21*w))
            x+=w*.56+rng.uniform(.07,.29)
    buildings.save('Skyline','Windows')
    tops.save('Crowns','Masonry')
    signs.save('Beacon','Distant')
    # Landmarks in front of the city.
    wheel = group('Wheel',(6.85,9.2,.684))
    steelwork, bulbs = Model(), Model()
    for r in [1.435,1.63]:
        steelwork.ring('342059',(0,0,0),r,.057,front,n=76,m=6)
        bulbs.ring('ffbea4' if r<1.5 else pink,(0,-.057,0),r,.02,front,n=76,m=6)
    for j in range(24):
        a=TAU*j/24
        x,z=sin(a),cos(a)
        steelwork.tube(violet,(0,0,0),(x*1.64,0,z*1.64),.019,n=6)
        bulbs.tube(gold,(x*.38,-.015,z*.38),(x*1.43,-.015,z*1.43),.009,n=5)
        disk(steelwork,ink,x*1.68,0,z*1.68,.129,.14,12)
        disk(bulbs,[pink,ice,aqua,gold][j%4],x*1.68,-.081,z*1.68,.092,.025,12)
    disk(steelwork,violet,0,0,0,.436,.21)
    paw(bulbs,ice,0,-.115,0,.44)
    steelwork.save('Spokes','Masonry',parent=wheel)
    bulbs.save('Bulbs','Distant',parent=wheel)
    support=Model()
    for s in [-1,1]:support.tube(ink,(6.85,9.23,.68),(6.85+s*1.28,9.23,-3.9),.075,.186,n=10)
    support.save('Support','Masonry')
    # Lattice broadcast spire with striped warning lights.
    mast, bands = Model(), Model()
    x,y=-6.07,8.3
    def width(i):return .1+.009*(10-i)**2
    for j in range(10):
        w,r=width(j),width(j+1)
        z=-2+.465*j
        for s in [-1,1]:
            mast.tube('fa4e72',(x+s*w,y,z),(x+s*r,y,z+.47),.033,n=7)
            mast.tube('c13d7c',(x+s*w,y,z),(x-s*r,y,z+.47),.021,n=6)
        bands.box(gold,(x,y,z),(2*w,.05,.034))
    for z,w in [(1.2,.888),(2.4,.584)]:
        mast.box(ink,(x,y,z),(w,.52,.245))
        bands.box('ff906b',(x,y,z),(w+.015,.53,.089))
    mast.tube(pink,(x,y,2.42),(x,y,3.26),.065,.019)
    bands.egg(ice,(x,y,3.26),(.042,)*3,n=8)
    mast.save('Radio','Masonry')
    bands.save('Strip','Distant')
    sky=Model()
    sky.box(ice,(0,82,0),(360,.12,170))
    sky.save('Sky','Twilight')


skyline()
stage()
monitors()
dancer()
melody()
publish('rooftop',(0,0,.8),4)
