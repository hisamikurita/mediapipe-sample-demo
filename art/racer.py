"""Honey, a compact roadster. Each axle, the rolling shell and boost jets have independent pivots."""
two_wheels=False
YELLOW='f4f6ff'
hardware=HERE/'hardware.py'
exec(compile(hardware.read_text(),str(hardware),'exec'),globals())
car=group('Honey')
body=group('Suspension')
body.parent=car
shell=Model(rounded=premium)
trim=Model(rounded=premium)
glass=Model()
flat=Model(rounded=premium)
alloy=Model()
lens=Model()
gasket=Model()
chrome,lights,decals=alloy,lens,flat

# Sample superellipse sections by radial direction so spacing stays even at the axes.
def profile(section,a,delta=0):
    z,w,d,y=section
    p=2/.42
    r=(abs(cos(a))**p+abs(sin(a))**p)**(-1/p)
    return ((w+delta)*r*cos(a),y+(d+delta)*r*sin(a),z)

def loft(model,tint,sections):
    steps=3 if premium else 1
    count=128 if premium else 40
    rows=[]
    for i in range(len(sections)-1):
        a,b,c,d=[Vector(sections[min(max(j,0),len(sections)-1)]) for j in range(i-1,i+3)]
        for k in range(steps):
            t=k/steps
            row=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
            rows.append([profile(row,j*TAU/count) for j in range(count)])
    rows.append([profile(sections[-1],j*TAU/count) for j in range(count)])
    model.skin(tint,rows)
    if model is shell:
        stations=[(r[0][2],r[0][0],r[count//4][1],0) for r in rows if r[0][2]>=.83]
        for d in [-1,1]:
            racing_stripe(stations+[(1.06,.744,1.032,-.054),(1.064,.733,.936,-.075)] if premium else stations,d)

# Paint follows the crown of the loft and rolls over the leading edge.
def racing_stripe(sections,direction):
    for lo,hi,tint in [(-.475,-.428,scarlet),(-.401,-.134,WHITE),(-.376,-.159,enamel)]:
        verts=[]
        for z,w,d,y in sections:
            for x in (lo,hi):
                t=d*(1-abs(x/w)**(2/.42))**(.42/2)
                extra=.006 if tint==enamel else .003
                verts.append((x,y+direction*(t+extra),z+extra))
        faces=[(i,i+2,i+3,i+1) for i in range(0,len(verts)-2,2)]
        trim.piece(verts,faces if direction==1 else [f[::-1] for f in faces],tint,True)

enamel='1b49dd'
loft(shell,YELLOW,[(.26,.85,1.51,0),(.29,.98,1.65,0),(.38,1.04,1.73,0),(.63,1.09,1.77,0),(.84,1.072,1.74,0),(.96,1,1.61,0),(1.03,.865,1.44,0),(1.045,.75,1.24,0)])
if premium:
    for file in ('cabriolet.py','patchy.py'):
        source=HERE/file
        exec(compile(source.read_text(),str(source),'exec'),globals())
    gasket.stroke('172d54',[profile((.962,1.005,1.617,0),pi+.351+i*(pi-.702)/72) for i in range(73)],.007)
else:
    # The open traffic shell shares the player's seat, glass and driver at load time.
    shell.f.pop()
    shell.smooth.pop()
    rows=[(1.045,.75,1.24,0),(1.058,.744,1.036,-.056),(1.063,.731,.925,-.078)]
    shell.skin(YELLOW,[[profile(row,i*TAU/40) for i in range(40)] for row in rows],cap=False)
    gasket.stroke('252237',[profile(rows[-1],i*TAU/40) for i in range(41)],.023,6)
    trim.stroke(WHITE,[(t*.741,.705-.123*t*t,1.436-.047*t*t) for t in [i/16 for i in range(-16,17)]],.031)
    for side in (-1,1):
        shell.stroke(YELLOW,[(side*.813,.772,1.029),(side*.741,.582,1.389)],.062)
trim.box(graphite,(0,0,.257),(1.94,3.36,.215),.098)
# Concave black grille, flush number panel and a blade bumper on rubber mounts.
trim.box(graphite,(0,1.746,.644),(1.002,.076,.367),.037,steps=1)
for i in range(-6,7):
    trim.box('38424e',(i*.071,1.785,.641),(.012,.008,.286))
for j in range(6):
    alloy.box('acb7bd',(0,1.792,.507+.054*j),(.893,.015,.013))
for d in (-1,1):
    alloy.stroke(steel,[(d*.451,1.788,.474),(d*.478,1.788,.493),(d*.48,1.788,.779),
                 (d*.45,1.788,.806),(0,1.788,.806)],.012)
trim.box(graphite,(0,-1.757,.68),(1.474,.053,.219),.023,steps=1)
for z in [.605,.749]:
    alloy.box('acb5be',(0,-1.787,z),(1.376,.017,.015))
for end in (-1,1):
    if premium:
        emblem(trim,0,end*1.797,.661,.102,end)
    else:
        trim.tube(steel,(0,end*1.785,.66),(0,end*1.803,.66),.078,n=20)
    # The ends turn inwards at each wing, following the plan of the body.
    for i in (-1,1):
        path=[(i*x,end*y,.36) for x,y in [((0 if end>0 else .337),1.77),(.48,1.77),(.794,1.729),
              (.91,1.673),(.964,1.591),(.979,1.512)]]
        alloy.stroke(steel,path,.048,10)
        trim.stroke('27303b',[(x,y+end*.043,z) for x,y,z in path],.013,6)
        trim.box('242934',(i*.482,end*1.756,.36),(.093,.119,.191),.025 if premium else 0,steps=1)
registration(-1.787,.397,.591,'PATCH' if premium else 'BAY')

for side in (-1,1):
    x=side
    shell.box(YELLOW,(x*1.018,0,.348),(.14,1.45,.208),.061)
    trim.box(enamel,(x*1.074,0,.372),(.044,1.309,.081),.016 if premium else 0,steps=1)
    alloy.box(steel,(x*1.085,0,.316),(.024,1.302,.019))
    # Fair each lamp into the fender instead of leaving a flat-backed can.
    for sign,cx,r in [(-1,.726,.216),(1,.736,.234)]:
        rings=[]
        for d,scale in [(1.237,1.13),(1.421,1.125),(1.554,1.109),(1.642,1.071),(1.742,.967)]:
            rings.append([(x*cx+r*scale*cos(t*TAU/40),sign*d,.699+r*scale*sin(t*TAU/40))
                         for t in range(40)])
        trim.skin('2454e6',rings,inside=sign>0)
    if premium:
        lamp(x*.726,-1.766,.704,.189,True)
        lamp(x*.736,1.745,.701,.207)
        for sign in [-1,1]:
            trim.box(graphite,(x*.733,sign*1.709,.448),(.224,.064,.085),.023,steps=1)
            lens.box('ff8a12',(x*.733,sign*1.741,.448),(.195,.023,.06),.01,steps=1)
            for j in range(-3,4):
                lens.box('ffbb54',(x*.733+j*.023,sign*1.754,.448),(.006,.005,.045))
        # Fuel filler with a hinged cap and brass bonnet catches.
        if x==-1:
            alloy.tube(steel,(-.837,-.82,1.022),(-.837,-.82,1.056),.082,n=18)
            trim.tube(graphite,(-.837,-.82,1.056),(-.837,-.82,1.063),.064,n=16)
            alloy.box(steel,(-.837,-.82,1.071),(.121,.027,.018),.007,steps=1)
        for k in range(3):
            trim.box(graphite,(x*.534,1.126+k*.068,1.054),(.159,.032,.015),.007,(-.19,0,0),steps=1)
        alloy.tube(steel,(x*.655,1.352,1.018),(x*.655,1.352,1.043),.04,n=12)
        alloy.ring(steel,(x*.655,1.377,1.047),.024,.006,n=10,m=3)
        alloy.ring(steel,(x*1.114,0,.695),.23,.009,side_view,n=20,m=4)
    else:
        for sign in (-1,1):
            trim.tube(graphite,(x*.727,sign*1.622,.699),(x*.727,sign*1.759,.699),.223,n=24)
            alloy.tube(steel,(x*.727,sign*1.758,.699),(x*.727,sign*1.783,.699),.206,n=24)
            trim.tube('e02121' if sign<0 else 'fff7dd',(x*.727,sign*1.782,.699),
                      (x*.727,sign*1.802,.699),.178,n=24)
    alloy.tube('8a939c',(x*.617,-1.579,.216),(x*.617,-1.776,.244),.103,n=16)
    trim.tube('080c14',(x*.617,-1.776,.244),(x*.617,-1.793,.244),.081,n=16)
    alloy.ring(steel,(x*.617,-1.792,.244),.09,.012,front_view,n=16,m=4)
    # Wing, door pillars, mirrors, doors and an enamel race-number badge.
    trim.box(INK,(x*.62,-1.411,1.038),(.098,.161,.19),.026)
    shell.box(YELLOW,(x*.923,-1.475,1.141),(.065,.309,.167),.031)
    if premium:
        for sign in [-1,1]:
            gasket.stroke('233651',[(x*width,sign*y,z) for width,y,z in [
              (.917,.567,1.024),(1.001,.59,.96),(1.054,.57,.89),(1.068,.546,.84),
              (1.085,.539,.72),(1.087,.536,.63),(1.081,.532,.54),
              (1.076,.52,.49),(1.072,.48,.456),(1.079,.39,.44),(1.083,0,.44)]],.009)
        alloy.box('c7d1dc',(x*1.081,-.398,.893),(.04,.193,.034),.015)
    trim.box(INK,(x*1.046,.603,1.047),(.328,.095,.073),.033)
    trim.egg('141b36',(x*1.188,.6,1.1),(.17,.105,.133),(0,x*.62,0))
    trim.egg('1c4de8',(x*1.18,.627,1.115),(.17,.1,.124),(0,x*.62,0))
    glass.egg('435175',(x*1.187,.526,1.1),(.118,.037,.098))
    trim.box(COCOA,(x*1.053,-.398,.888),(.04,.211,.064),.022)
    trim.tube(INK,(x*1.065,0,.695),(x*1.099,0,.695),.25,n=32)
    trim.tube(WHITE,(x*1.099,0,.695),(x*1.105,0,.695),.227,n=32)
    if premium:
        paw_roundel(x*1.112,0,.695,.237)
        thruster(x*.617,-1.794,.244)
    else:
        trim.tube(scarlet,(x*1.105,0,.695),(x*1.112,0,.695),.139,n=28)
source=HERE/'roadwheel.py'
exec(compile(source.read_text(),str(source),'exec'),globals())
trim.box('194ce7',(0,-1.468,1.126),(1.879,.271,.089),.039)
flat.box('ed3023',(0,-1.604,1.134),(.594,.021,.034),.009)
alloy.save('Polished edging','Alloy',parent=body)
if premium:
    lens.save('Red lenses','Lens',parent=body)

gasket.save('Window seals','Rubber',parent=body)
shell.save('Lemon paint','Paint',parent=body)
trim.save('Enamel trim',parent=body)
glass.save('Tinted glass','Glass',parent=body)
flat.save('Badges','Decals',parent=body)
ground=Model()
ground.egg('2d234b',(0,0,.018),(1.29,1.992,.014),n=32)
ground.save('Contact','Shadow',parent=car)
jets=Model()
for x in [-.617,.617]:
    jets.tube('21d9ff',(x,0,0),(x,-.794,0),.102,.025)
    jets.tube(WHITE,(x,-.02,.038),(x,-.56,.038),.076,.036)
    jets.star('ffda32',(x*1.56,-.84,.079),.125,.041,(pi/2,0,x))
    jets.star('fffce2',(x*1.98,-1.33,.149),.073,.026)
    jets.star('75ffed',(x*2.24,-.6,.225),.058,.026)
jets.save('Boost','Decals',(0,-1.79,.244),car)

# The driver's wheel, built in the vertical XZ plane, facing -Y.
if premium:
    source=HERE/'steering.py'
    exec(compile(source.read_text(),str(source),'exec'),globals())
publish('racer',(0,0,.95),5.8)
