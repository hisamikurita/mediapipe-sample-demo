"""Air-cooled twin with swept headers, dry sump and a visible final drive."""
motor=Model(rounded=True)
block='39444b'
fins='a4adb5'
cy=shift-.116
cz=.428
motor.tube(block,(-.266,cy,cz),(.266,cy,cz),.194,n=40)
for index in [-1,1]:
    # Fins are individual tapered plates normal to each cylinder bore.
    axis=Vector((0,index*.484,.875))
    p=Vector((0,cy,cz))
    motor.tube(graphite,p,p+axis*.349,.109,.129,n=24)
    for i in range(7):
        start=p+axis*(.15+.028*i)
        motor.tube(fins,start,start+axis*.009,.143,.14,n=22)
    motor.tube('5e646b',p+axis*.341,p+axis*.377,.14,.113,n=20)
    for side in (-1,1):
        top=p+axis*.31+Vector((side*.122,0,0))
        motor.tube(steel,top-axis*.163,top,.012,n=8)
        trim.stroke('3b2921',[top,(side*.154,cy+index*.21,.76),(side*.092,cy,.807)],.012)
    # Left pipe comes from the front cylinder, right pipe from the rear.
    s=-index
    elbow=cy+index*.158
    motor.stroke('bd9462',[(s*.075,elbow,.687),(s*.168,elbow+.04,.662),
        (s*.245,elbow+.075,.612),(s*.278,elbow+.089,.549),
        (s*.291,elbow+.076,.381),(s*.31,elbow+.043,.328),(s*.328,elbow-.041,.301),
        (s*.335,-a+.515,.304)],.041,16)
for s in (-1,1):
    def cover(d):return (s*d,cy,cz)
    motor.tube('696f73',cover(.251),cover(.287),.163,.141,n=36)
    motor.tube(steel,cover(.286),cover(.303),.117,.099,n=36)
    motor.tube(graphite,cover(.302),cover(.305),.079,n=28)
    motor.ring(brass,cover(.306),.071,.006,side_view,n=32,m=5)
    for j in range(8):
        t=TAU*j/8
        motor.tube('2f333a',(s*.284,cy+.135*cos(t),cz+.135*sin(t)),
                  (s*.298,cy+.135*cos(t),cz+.135*sin(t)),.012,n=6)
    for k in range(-1,2):
        motor.box(steel,(s*.312,cy,cz+k*.023),(.007,.089-abs(k)*.022,.009))
    # Rubber gaiters, jam nut and a cast caliper behind the left fork leg.
    for j in range(7):
        h=.755+j*.026
        mid=a-(h-.409)*.361
        fork_trim.tube('141d27',(s*.209,mid,h),(s*.209,mid-.006,h+.017),.061,.056,n=14)
    fork_steel.tube(steel,(s*.209,a-.127,.756),(s*.209,a-.118,.735),.066,n=18)
    fork_steel.tube(graphite,(s*.262,a,.409),(s*.277,a,.409),.047,n=6)
    # The rolled outer skins and seam bands follow the rise of the silencer.
    for u in (.065,.154,.605):
        h=pipe_z-u*.069/.817
        motor.tube('94989b',(s*pipe_x,pipe_y+u,h),(s*pipe_x,pipe_y+u+.024,h-.002),
                   .104+u*.024,n=24)
    motor.box('9a9d9e',(s*.445,pipe_y+.338,.355),(.019,.475,.088),.009,(-.081,0,0))
    for i in range(5):
        motor.box(graphite,(s*.456,pipe_y+.21+i*.063,.37-i*.005),(.005,.022,.047),.002,(-.26,0,0))
    # Double seam around the seat and side stand pivot.
    leather.stroke('e8ad76',[(s*.223,back+.047,.881),(s*.23,middle,.881),
                   (s*.218,front-.246,.881)],.009)
    motor.tube(steel,(s*.181,-a,.409),(s*.254,-a,.409),.054,n=10)
fork_trim.box('b82f1a',(-.163,a-.106,.492),(.077,.092,.133),.026,(-.56,0,0))
fork_trim.stroke('171a1e',[(-.184,a-.107,.55),(-.224,a-.143,.741),
              (-.261,a-.213,.952),(-.245,a-.28,1.139),(-.19,a-.396,1.22)],.009)
# Rear sprocket and return run inside a half chain guard on the right.
motor.tube('5c5f5d',(.141,-a,.409),(.165,-a,.409),.146,n=32)
motor.ring(brass,(.165,-a,.409),.131,.014,side_view,n=40,m=6)
for h in [-1,1]:
    trim.tube('191c21',(.17,-a,.409+h*.14),(.17,cy,.42+h*.098),.018,n=10)
motor.save('Air cooled twin','Alloy',parent=body)

if tandem:
    # Pair of fitted leather panniers hung from the pillion rail.
    shell.box(paint,(0,-.339,.632),(.447,.864,.311),.103,steps=6)
    for s in (-1,1):
        trim.box(WHITE,(s*.219,-.32,.65),(.033,.637,.119),.017,steps=4)
        trim.box(enamel,(s*.234,-.32,.627),(.016,.609,.019),.007,steps=2)
        chrome.stroke(steel,[(s*.205,-.868,.55),(s*.229,-.491,.432),
                      (s*.23,-.308,.397),(s*.199,cy,.356)],.036,12)
        trim.tube(graphite,(s*.229,-.563,.733),(s*.229,-.307,.413),.025,n=10)
        for j in range(4):
            chrome.box('4a575a',(s*.232,-.159-.041*j,.651),(.015,.023,.057),.005,(.28,0,0))
    bags=Model(rounded=True)
    for s in (-1,1):
        y=-a+.133
        bags.box('76361e',(s*.322,y,.694),(.211,.595,.359),.061,steps=5)
        bags.box('ac512a',(s*.333,y,.82),(.227,.602,.137),.044,steps=5)
        bags.stroke('e0a969',[(s*.442,y+dy,z) for dy,z in [
             (-.254,.807),(-.254,.618),(-.22,.581),(.22,.581),(.254,.618),(.254,.807)]],.007)
        for dy in [-.167,.167]:
            bags.box('4e251d',(s*.451,y+dy,.738),(.023,.063,.266),.01,steps=2)
            bags.box('49271c',(s*.341,y+dy,.891),(.209,.063,.012),.006,steps=2)
            chrome.box('dfad55',(s*.466,y+dy,.738),(.016,.083,.058),.008)
            bags.box('633222',(s*.476,y+dy,.738),(.005,.05,.026))
        bags.box('ed4529',(s*.329,y-.301,.716),(.129,.019,.056),.009)
        chrome.stroke(steel,[(s*.209,-.999,.95),(s*.263,-1.106,1.008),
            (s*.263,-1.414,1.008),(s*.229,-1.444,1.008),(0,-1.444,1.008)],.019)
    for j in range(3):
        chrome.tube(steel,(-.258,-1.21-.085*j,1.008),(.258,-1.21-.085*j,1.008),.014)
    # A rolled canvas blanket secured with two belts to the carrier.
    bags.tube('bf7636',(-.297,-1.274,1.152),(.297,-1.274,1.152),.135,n=36)
    for s in (-1,1):
        bags.tube('46291e',(s*.167,-1.274,1.152),(s*.213,-1.274,1.152),.14,n=36)
        chrome.box('ebc476',(s*.19,-1.413,1.149),(.061,.013,.049),.006)
        for radius in [.054,.09,.125]:
            bags.ring('83431e',(s*.299,-1.274,1.152),radius,.006,side_view,n=28,m=5)
    bags.save('Saddlebags and blanket','Upholstery',parent=body)
else:
    # The solo bike has a short ribbed ducktail behind the seat.
    shell.egg(paint,(0,-a+.219,.836),(.262,.281,.149),n=36)
    for s in (-1,1):
        trim.egg(WHITE,(s*.212,-a+.166,.77),(.07,.248,.103),n=24)
        for j in range(3):
            trim.box(graphite,(s*.28,-a+.133+j*.051,.77),(.012,.024,.093),.005,(-.29,0,0))
