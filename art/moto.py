"""A short mint road bike and a pink two-up tourer with an extended rear subframe."""
a=1.23 if tandem else .88
shift=a-.76
for y in (a,-a):
    axle(0,y,.409,.308,'Front' if y>0 else 'Rear')

# The front guard, fork tubes, brake and axle turn about the same raked axis.
steering=group('Fork',(0,a,.409))
steering.parent=frame
fork_paint,fork_steel,fork_trim=[Model(rounded=True) for _ in range(3)]

# Sculpted fenders sweep a rounded section over each tyre.
def fender(y,lo,hi):
    rows=[]
    for j in range(37):
        t=lo+(hi-lo)*j/36
        rows.append([(x,y+r*sin(t),.409+r*cos(t)) for x,r in [
            (-.211,.422),(-.208,.465),(-.156,.49),(-.09,.507),(0,.512),
            (.09,.507),(.156,.49),(.208,.465),(.211,.422),(0,.44)]])
    (fork_paint if y>0 else shell).skin(paint,rows)
    for side in (-1,1):
        (fork_trim if y>0 else trim).stroke('1a53e7',[(side*.208,y+.465*sin(t),.409+.465*cos(t))
                           for t in [lo+(hi-lo)*i/30 for i in range(31)]],.011)
fender(a,-.98,1.04)
fender(-a,-1.085,.87)

# Small step-through chassis with a two-tone saddle, luggage rails and side cowls.
front=shift+.286
back=-a+.393
middle=(front+back)*.5
span=front-back
trim.box(graphite,(0,middle,.703),(.213,span,.201),.074,steps=5)
shell.box(paint,(0,middle,.771),(.409,span,.207),.09,steps=7)
leather.box('542739',(0,middle-.122,.837),(.442,span-.184,.157),.078,steps=6)
leather.box('b8513c',(0,middle-.122,.87),(.453,span-.194,.126),.062,steps=6)
if tandem:
    leather.box('823247',(0,-.695,.959),(.47,.784,.15),.074,steps=5)
    leather.box('d95c56',(0,-.695,.993),(.476,.782,.106),.052,steps=6)
    chrome.stroke(steel,[(x,-1.082-.134*cos(x*5.6),1.009) for x in [-.26,-.22,-.15,0,.15,.22,.26]],.031,12)
# Teardrop tank with two enamel cheek panels just behind the headstock.
tank_y=a-.459
shell.egg(paint,(0,tank_y,.994),(.29,.261,.187),(.22,0,0),n=40)
chrome.tube(steel,(0,tank_y,1.159),(0,tank_y,1.186),.075,n=28)
trim.tube(graphite,(0,tank_y,1.186),(0,tank_y,1.192),.055,n=24)
for s in (-1,1):
    trim.egg(WHITE,(s*.236,tank_y,.995),(.062,.205,.106),(.22,0,0),n=30)
    trim.tube(enamel,(s*.292,tank_y,.995),(s*.302,tank_y,.995),.072,n=32)
    heart_badge(decals,(s*.312,tank_y,.996),.056,'ff6367',(pi/2,0,s*pi/2))
    # The pair of blue panniers echo Patchy's hanging ears.
    trim.box('1e50dd',(s*.29,-a+.19,.745),(.255,.575,.415),.119,steps=7)
    trim.box(WHITE,(s*.29,-a+.192,.904),(.268,.59,.14),.069,steps=7)
    trim.tube(WHITE,(s*.402,-a+.19,.745),(s*.42,-a+.19,.745),.127,n=28)
    paw_roundel(s*.425,-a+.19,.745,.128)
    heart_badge(decals,(s*.29,-a-.101,.75),.089,'ff6960')
    chrome.stroke(steel,[(s*.186,shift+.19,.397),(s*.157,a-.406,.815),(s*.109,a-.314,1.126)],.033,12)
    trim.stroke(graphite,[(s*.192,.29+shift,1.184),(s*.297,a-.257,1.137),
                   (s*.294,a-.192,1.022),(s*.209,a-.163,.932)],.011)
pipe_x,pipe_y,pipe_z=.335,-a-.291,.374
front_sole=.784
rear_sole=.924

def seated_leg(part,tint,side,sole,forward,scale=1):
    # One continuous outline from the flat sole and round toe up to the hip.
    # The seats have nearly the same width, even for the smaller passenger.
    rows=[]
    for z,x,y,w,d in [
        (0,.325,.015,.073,.098),(.008,.325,.016,.094,.12),
        (.035,.325,.018,.108,.139),(.066,.321,.018,.113,.144),
        (.097,.317,.011,.11,.14),(.121,.312,-.005,.106,.128),
        (.15,.305,-.031,.105,.117),(.18,.284,-.054,.111,.124),
        (.218,.249,-.085,.119,.126),
        (.264,.206,-.131,.115,.109),(.297,.166,-.159,.089,.085),
        (.314,.126,-.175,.043,.044)]:
        rows.append([(side*x+scale*w*cos(i*TAU/28),forward+scale*(y+d*sin(i*TAU/28)),
                      sole+scale*z) for i in range(28)])
    part.skin(tint,rows)

def footrest(side,y,z,size):
    chrome.tube(steel,(side*.159,y,z-.084),(side*.327,y,z-.038),.024,n=16)
    trim.box(dark,(side*.319,y,z-.022),(.225*size,.30*size,.047),.022,steps=5)

for side in (-1,1):
    x=side
    trim.stroke(graphite,[(x*.188,-a,.409),(x*.189,-a+.211,.369),(x*.192,shift+.022,.321),
                         (x*.182,a-.542,.644),(x*.158,a-.465,.839),(x*.131,a-.303,1.006)],.039,12)
    fork_steel.tube(steel,(x*.209,a,.409),(x*.209,a-.254,1.112),.043,n=18)
    fork_steel.tube('c59153',(x*.209,a,.409),(x*.209,a-.129,.766),.059,n=20)
    fork_steel.tube(steel,(x*.172,a,.409),(x*.269,a,.409),.071,n=16)
    trim.tube(dark,(x*.196,-a,.409),(x*.196,-a+.138,.839),.039,n=16)
    chrome.stroke(steel,[(x*.211,-a+.14*t+.055*sin(t*TAU*7),.409+.44*t+.017*cos(t*TAU*7))
                        for t in [i/84 for i in range(85)]],.015)
    footrest(x,shift+.038,front_sole,1)
    if tandem:footrest(x,-.462,rear_sole,.81)
    chrome.tube(steel,(x*pipe_x,pipe_y,pipe_z),(x*pipe_x,-a+.526,.305),.098,.118,n=28)
    trim.tube(rubber,(x*pipe_x,pipe_y-.012,pipe_z),(x*pipe_x,pipe_y+.012,pipe_z),.075,n=24)
    chrome.ring(steel,(x*pipe_x,pipe_y-.009,pipe_z),.087,.013,front_view)
    chrome.tube(steel,(x*.129,-a-.24,.888),(x*.312,-a-.24,.888),.026)
    trim.egg(graphite,(x*.283,-a-.248,.888),(.07,.06,.059))
    lights.egg('ff8e08',(x*.283,-a-.267,.888),(.069,.063,.049))
    chrome.tube(steel,(x*.181,a-.142,1.012),(x*.318,a-.142,1.012),.022)
    lights.egg('ff9a08',(x*.317,a-.123,1.012),(.056,.066,.053))
    # Outboard mirrors on a pair of swept stalks.
    chrome.stroke(steel,[(x*.247,shift+.417,1.224),(x*.349,shift+.462,1.328),
                        (x*.449,shift+.456,1.429)],.017,10)
    shell.egg(paint,(x*.481,shift+.464,1.448),(.107,.046,.077),n=24)
    chrome.egg('96accb',(x*.481,shift+.437,1.448),(.087,.032,.067),n=20)
# Two-piece nacelle, speedometer and a coloured centre stripe on the mudguard.
shell.egg(paint,(0,a-.216,1.15),(.254,.191,.24),n=36)
trim.tube(graphite,(0,a-.298,1.297),(0,a-.351,1.357),.096,n=24)
chrome.ring(steel,(0,a-.351,1.357),.096,.012,(.72,0,0))
for width in [.035,-.035]:
    fork_trim.stroke(WHITE,[(width,a+.511*sin(t),.409+.511*cos(t))
                for t in [-.97+i*.055 for i in range(37)]],.012)
if tandem:
    pane=Model()
    rows=[[(x,a-.092-.64*x*x,1.315),(x*.869,a-.212-.64*x*x,1.62-.99*x*x)]
           for x in [i*.02 for i in range(-14,15)]]
    pane.piece([p for row in rows for p in row],[(i,i+1,i+3,i+2) for i in range(0,56,2)],'b8dfea',True)
    pane.save('Touring screen','Windscreen',parent=body)
    chrome.stroke(steel,[row[1] for row in rows],.011)
    for row in (rows[0],rows[-1]):
        chrome.stroke(steel,[(row[0][0]*.85,a-.205,1.18),*row],.014)
lamp(0,a-.038,1.15,.196)
shell.egg(paint,(0,-a-.216,.85),(.196,.141,.128),n=24)
lamp(0,-a-.358,.85,.115,True)
chrome.tube(steel,(0,-a-.365,.724),(0,-a-.471,.663),.037)
registration(-a-.478,.632,.383,'DUO' if tandem else 'PAW')
engine=HERE/'powertrain.py'
exec(compile(engine.read_text(),str(engine),'exec'),globals())

for s in (-1,1):
    fork_steel.stroke(steel,[(s*.212,a-.079,.645),(s*.212,a+.177,.783),
            (s*.21,a+.214,.796)],.015,10)
    fork_steel.tube(steel,(s*.212,a-.188,.951),(0,a-.188,.951),.042,n=12)
    fork_trim.tube(graphite,(s*.187,a+.183,.812),(s*.229,a+.183,.812),.024,n=6)
for part,label,finish in [(fork_paint,'Front mudguard','Paint'),(fork_steel,'Fork sliders','Alloy'),
                           (fork_trim,'Brake and gaiters','Candy')]:
    part.save(label,finish,-steering.location,steering)

mount=group('Rider',(0,shift,.064))
mount.parent=body
grip=group('PatchyGrip',(0,.33,1.135))
grip.parent=mount
bar=Model()
bar.stroke(steel,[(-.392,0,0),(-.195,0,0),(-.108,.142,.012),(0,.177,.016),
                  (.108,.142,.012),(.195,0,0),(.392,0,0)],.031,12)
for x in (-1,1):
    bar.tube(dark,(x*.175,0,0),(x*.377,0,0),.044,n=20)
    bar.tube(gold,(x*.375,0,0),(x*.396,0,0),.046,n=20)
    bar.stroke(steel,[(x*.178,0,0),(x*.249,.084,.02),(x*.411,.091,.022)],.011)
    bar.egg(steel,(x*.411,.091,.022),(.019,)*3,n=12)
bar.save('Handlebar','Candy',parent=grip)
patchy(mount,grip)

if tandem:
    script=HERE/'passenger.py'
    exec(compile(script.read_text(),str(script),'exec'),globals())

# One camera-space controller shared by the two bikes. It lives outside Honey
# so a traffic clone never brings its own dashboard.
if not tandem:
    source=HERE/'handlebar.py'
    exec(compile(source.read_text(),str(source),'exec'),globals())
