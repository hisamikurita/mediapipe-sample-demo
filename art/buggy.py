"""Open-wheel desert racer with exposed wishbones, coilovers and a tubular hoop."""
for s in [-1,1]:
    for end in [-1,1]:
        y=end*1.083
        axle(s*1.048,y,.468,.481,('Front' if end>0 else 'Rear')+('L' if s<0 else 'R'))
        for offset in [-.168,.168]:
            trim.tube(dark,(s*.429,y+offset,.358),(s*.877,y,.468),.052)
        chrome.tube(steel,(s*.805,y,.474),(s*.483,y,.96),.044,n=20)
        trim.stroke(gold,[(s*(.773-.255*t+.059*cos(t*TAU*7)),y+.066*sin(t*TAU*7),
                           .523+.39*t+.039*cos(t*TAU*7)) for t in [i/98 for i in range(99)]],.018,8)
        trim.tube('282535',(s*.717,y,.468),(s*.94,y,.468),.073)
    # Side intrusion bars, number roundels and reinforced roll cage.
    trim.stroke(dark,[(s*.517,-.772,.56),(s*.824,-.446,.395),(s*.872,-.374,.368),
                (s*.872,.385,.368),(s*.834,.449,.409),(s*.517,.729,.557)],.066,12)
    shell.box(paint,(s*.621,0,.681),(.246,1.316,.482),.109,steps=6)
    trim.box(WHITE,(s*.742,.033,.687),(.022,1.052,.179),.01)
    trim.box(enamel,(s*.744,.032,.607),(.024,1.053,.061),.01)
    for j in range(3):
        chrome.box(graphite,(s*.754,-.329-.073*j,.77),(.019,.038,.136),.009,(.29,0,0))
    number(s*.759,0,.688,.238)
    chrome.stroke(steel,[(s*.705,-.608,.542),(s*.731,-.462,.884),
        (s*.731,-.37,.991),(s*.731,-.269,1.029),(s*.731,.361,.91),(s*.69,.682,.57)],.041,12)
    trim.tube(dark,(s*.603,-1.347,.806),(s*.515,-.74,1.405),.047)
    shell.box(paint,(s*.561,-1.454,1.126),(.064,.332,.169),.025)
    trim.tube('272436',(s*.399,-1.315,.806),(s*.452,-1.426,1.075),.047)
    trim.egg(dark,(s*.408,1.219,.953),(.181,.126,.181),n=28)
    lamp(s*.408,1.333,.953,.137,amber=True)
    # A welded guard on each lamp and a quick-release bonnet latch.
    for off in [-.05,.05]:
        trim.tube(graphite,(s*.408+off,1.383,.832),(s*.408+off,1.383,1.074),.008,n=8)
    trim.tube(graphite,(s*.299,1.384,.953),(s*.517,1.384,.953),.008,n=8)
    chrome.tube(steel,(s*.258,1.286,.912),(s*.258,1.286,.928),.036,n=16)
    chrome.ring(steel,(s*.258,1.305,.934),.026,.005,n=16,m=5)
    # Exposed cooler lines run over the tail, inside the tubular roll hoop.
    chrome.stroke('b48851',[(s*.42,-1.309,.816),(s*.393,-1.226,.992),
        (s*.345,-1.141,1.039),(s*.277,-.944,1.028),(s*.266,-.837,.891)],.041,12)
    trim.tube(graphite,(s*.268,-.926,.83),(s*.268,-.906,1.149),.088,n=20)
    chrome.tube(steel,(s*.268,-.906,1.149),(s*.268,-.906,1.18),.101,n=20)
    for j in range(4):
        chrome.ring('808897',(s*.268,-.916,1.039+.027*j),.091,.007,n=18,m=5)
    for x in [.312,.489]:
        lamp(s*x,-1.528,.748,.075,True)
    for end in [-1,1]:
        chrome.stroke(steel,[(s*.47,end*1.312,.383),(s*.645,end*1.524,.307),
            (s*.636,end*1.584,.292),(s*.528,end*1.591,.29),(0,end*1.591,.29)],.05,12)
    chrome.stroke(steel,[(s*.74,.377,.9),(s*.86,.435,1.029),(s*.942,.436,1.062)],.022)
    shell.box(paint,(s*.944,.45,1.088),(.199,.12,.138),.059,steps=6)
    chrome.box('96adc2',(s*.944,.39,1.088),(.163,.02,.106),.009)
trim.stroke(dark,[(-.654,-.663,.618),(-.576,-.694,1.28),(-.551,-.73,1.416),
                  (-.456,-.738,1.52),(-.306,-.74,1.55),(.306,-.74,1.55),
                  (.456,-.738,1.52),(.551,-.73,1.416),(.576,-.694,1.28),(.654,-.663,.618)],.055,16)
trim.box(dark,(0,0,.419),(1.157,2.83,.306),.111,steps=5)
shell.box(paint,(0,1.018,.671),(1.017,1.051,.489),.157,steps=7)
shell.box(paint,(0,-1.066,.701),(1.287,.857,.466),.152,steps=7)
trim.box(dark,(0,-1.47,.742),(1.113,.099,.244),.049,steps=5)
trim.box(graphite,(0,1.524,.637),(.813,.081,.221),.038,steps=4)
for i in range(-7,8):
    chrome.box('626b72',(i*.049,1.566,.633),(.013,.009,.161))
for j in range(4):
    trim.box('414f56',(0,1.571,.572+j*.04),(.767,.009,.009))
for i in range(-3,4):
    chrome.box(steel,(i*.056,-1.525,.739),(.018,.02,.145),.006)
# Two pressed ribs and cooling ports in the aluminium skid plate.
chrome.box('a2aab1',(0,1.469,.376),(.883,.096,.334),.029,(-.465,0,0))
for i in range(-3,4):
    trim.box(graphite,(i*.089,1.532,.408),(.056,.029,.102),.014,(-.465,0,0))
for s in (-1,1):
    chrome.stroke(steel,[(s*.47,1.581,.291),(s*.458,1.587,.414),
                  (s*.386,1.592,.491),(0,1.592,.491)],.033,10)
    chrome.box(steel,(s*.361,1.532,.351),(.047,.043,.209),.012,(-.451,0,0))
    trim.box(WHITE,(s*.139,1.004,.916),(.088,.743,.007),.003)
    trim.box(enamel,(s*.202,1.004,.916),(.026,.743,.008),.003)
    for j in range(4):
        trim.box(graphite,(s*.279,.857+.063*j,.918),(.086,.034,.016),.006,(-.22,0,0))
# Tow eye, intakes and fan shroud.
trim.ring('e44a19',(.289,1.604,.389),.059,.016,front_view,n=24,m=6)
chrome.box('4c545e',(0,-1.066,.939),(.354,.429,.076),.022)
for j in range(7):
    trim.box(graphite,(0,-1.213+j*.049,.981),(.317,.026,.016),.007)
for s in (-1,1):
    trim.box(WHITE,(s*.543,-1.443,1.134),(.073,.385,.243),.036)
    heart_badge(decals,(s*.584,-1.443,1.145),.096,'ff4243',(pi/2,0,s*pi/2))
shell.box(paint,(0,-1.448,1.084),(1.15,.291,.081),.036)
decals.text(WHITE,(0,-1.599,1.083),'P A T C H Y',.092)
registration(-1.522,.493,.402,'PAW')
pipe_x,pipe_y,pipe_z=.415,-1.559,.537
for s in [-1,1]:
    chrome.tube(steel,(s*pipe_x,pipe_y,pipe_z),(s*pipe_x,-1.342,.532),.093,n=24)
    trim.tube(rubber,(s*pipe_x,pipe_y-.007,pipe_z),(s*pipe_x,pipe_y+.01,pipe_z),.074,n=24)
leather.box(dark,(0,-.137,.68),(1.03,.907,.282),.12,steps=6)
leather.box('44283a',(0,-.507,1.033),(.941,.209,.616),.103,(-.13,0,0),steps=6)
leather.box('b84535',(0,-.464,1.025),(.689,.197,.559),.097,(-.13,0,0),steps=6)
trim.box(dark,(0,.607,.916),(1.086,.249,.246),.091,steps=5)
trim.tube(dark,(0,.635,.945),(0,.33,1.135),.063)
grip=group('PatchyGrip',(0,.33,1.135))
grip.parent=body
wheel=Model()
wheel.ring(dark,(0,0,0),.246,.035,(pi/2-.27,0,0),n=44,m=12)
wheel.tube(steel,(-.25,0,0),(.25,0,0),.033)
wheel.tube(gold,(0,-.041,0),(0,.04,0),.078,n=24)
wheel.save('Cockpit wheel','Candy',parent=grip)
patchy(body,grip)
