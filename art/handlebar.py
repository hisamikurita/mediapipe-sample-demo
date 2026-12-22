"""Handlebar, lever housings and an analogue speed dial for the two-wheel HUD."""
bars=Model(rounded=True)
bright=Model(rounded=True)
for side in (-1,1):
    x=side
    bars.stroke('a9b5d1',[(x*.33,.062,-.12),(x*.52,0,-.12),(x*.66,0,-.09),(x*.868,0,.1),
                        (x*.965,0,.129),(x*1.75,0,.129)],.078,16)
    bars.tube(INK,(x*.94,0,.129),(x*1.77,0,.129),.116,n=28)
    bars.tube('bac8d0',(x*1.754,0,.129),(x*1.817,0,.129),.097,n=24)
    bars.box('423859',(x*1.021,0,.128),(.224,.318,.332),.06,steps=5)
    bars.box(scarlet if x<0 else 'db9b1a',(x*1.021,-.166,.169),(.131,.049,.087),.024)
    bars.box(WHITE,(x*1.021,-.166,.044),(.109,.04,.023),.011)
    bars.stroke('dae4f5',[(x*.97,.025,.157),(x*1.106,.144,.34),(x*1.274,.165,.374),
                          (x*1.736,.165,.366)],.025,12)
    bars.egg('dae4f5',(x*1.736,.165,.366),(.054,.045,.04))
    for i in range(12):
        bars.tube('314155',(x*(1.144+i*.05),0,.129),(x*(1.162+i*.05),0,.129),.124,n=26)
    bright.tube(steel,(x*1.738,0,.129),(x*1.792,0,.129),.124,n=28)
    bright.tube(steel,(x*.95,0,.129),(x*.902,0,.129),.126,n=28)
    bars.stroke('131d29',[(x*.296,.104,.201),(x*.523,.124,.218),(x*.827,.092,.179),(x*.968,.03,.19)],.018)
    bars.box('373550',(x*.512,0,-.12),(.194,.217,.235),.042)
    bars.egg('f2e4ca',(x*.512,-.109,-.12),(.039,.022,.039))
bars.box(INK,(0,.124,-.392),(1.27,.3,.506),.142,steps=6)
for radius,y,tint in [(.422,0,INK),(.38,-.047,'dbdded'),(.344,-.072,'25213f')]:
    bars.tube(tint,(0,y+.084,0),(0,y,0),radius,n=64)
for i in range(25):
    angle=-2.16+i*.18
    bars.box(WHITE if i<20 else PINK,(.282*sin(angle),-.081,.282*cos(angle)),
             (.025 if i%3==0 else .012,.02,.083 if i%3==0 else .047),0,(0,angle,0))
bright.ring(steel,(0,-.051,0),.396,.038,front_view,n=56,m=10)
bright.ring('a7a9ab',(0,-.073,0),.346,.009,front_view,n=52,m=7)
for j in range(5):
    t=-2.16+j*1.08
    bars.text(WHITE,(.177*sin(t),-.1,.177*cos(t)),str(j*60),.066,weight=.005,spacing=1.07)
emblem(bars,0,-.112,-.182,.086,-1)
bars.tube(TEAL,(0,-.138,0),(0,-.124,0),.054,n=28)
control=bars.save('BikeController','Candy',(3.8,0,1.25))
bright.save('Dial bezel','Alloy',parent=control)
source=HERE/'paws.py'
exec(compile(source.read_text(),str(source),'exec'),globals())
needle=Model()
needle.stroke('ff4220',[(0,-.112,-.056),(0,-.112,.249)],.016,10)
needle.save('SpeedNeedle','Decals',parent=control)
