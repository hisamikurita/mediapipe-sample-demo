"""Two crossings on the bay. Cable heights follow the actual banked road at each station."""
bridge=list(range(552,815,8))+list(range(2050,2250,8))
ivory='efece0'
cool='94a9b4'
dark_steel='505e6b'
oxide='c13d28'
red='e35632'
pylon=Model()
for side in (-1,1):
    x=side*7.22
    pylon.box('596873',(x,0,.077),(2.31,3.25,2.04),.11,steps=2)
    pylon.box(cool,(x,0,11.8),(1.39,2.07,23.8),.057,steps=2)
    pylon.box(ivory,(x,-.11,11.8),(1.2,2.13,23.8),.047,steps=2)
    pylon.box(ivory,(x,0,23.21),(1.68,2.44,.78),.04,steps=2)
    pylon.tube(dark_steel,(x,0,23.4),(x,0,24.23),.055,n=8)
    pylon.egg('ed3b21',(x,0,24.23),(.149,.149,.18),n=10)
    for z in (10,20):
        pylon.tube(ivory,(x,0,z-2.6),(side*4.63,0,z),.42,n=8)
    for j in range(4):
        pylon.box(dark_steel,(x,-1.191,9.2+j*.31),(.65,.03,.129))
for z in (10,20):
    pylon.box(cool,(0,0,z),(14.32,1.73,1.53))
    pylon.box(ivory,(0,-.85,z),(14.34,.21,1.26))
    for i in range(-4,5):pylon.box('c9d1ce',(i*1.38,-.968,z),(.089,.11,1.28))
place(pylon,'Festival span',[(path(s),direction(s),(1,)*3) for s in (596,768)])

for side in (-1,1):
    wires=Model()
    def height(s):
        if s<596:return 1+(s-552)*.5
        if s>768:return 1+(812-s)*.5
        return 3.6+19.4*((s-682)/86)**2
    for x in (7.035,7.405):
        wires.stroke(ivory,[path(s,side*x,height(s)) for s in range(552,813,2)],.119,n=7)
    for s in range(556,812,4):
        if s in (596,768):continue
        h=height(s)
        wires.tube('708392',path(s,side*7.22,-.4),path(s,side*7.22,h),.045,n=6)
        wires.tube(dark_steel,path(s,side*6.94,h),path(s,side*7.51,h),.132,n=7)
        wires.tube(cool,path(s,side*7.22,-.12),path(s,side*7.22,.69),.19,n=8)
    wires.save('Suspension cables','Scenery')
