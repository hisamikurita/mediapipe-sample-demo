"""Two linked pairs of dished wheels. Each copy keeps its own steering/roll pivot."""
for side in (-1,1):
    x=side
    tire,rim=Model(),Model(rounded=True)
    # Closed shoulder around the full diameter. The centre is open to the brake drum.
    section=[(-.177,.287),(-.201,.306),(-.212,.337),(-.201,.376),(-.175,.402),
             (-.139,.415),(-.084,.418),(.084,.418),(.139,.415),(.175,.402),
             (.201,.376),(.212,.337),(.201,.306),(.177,.287),(-.177,.287)]
    n=52 if premium else 28
    tire.skin('171b22',[[(u,r*cos(t*TAU/n),r*sin(t*TAU/n)) for t in range(n)]
                         for u,r in section],cap=False)
    tire.tube('252b34',(0,0,0),(x*.167,0,0),.302,n=25)
    tire.tube('64594f',(x*.167,0,0),(x*.172,0,0),.238,n=24)
    tire.tube('272c33',(x*.172,0,0),(x*.178,0,0),.218,n=24)
    rim.tube('ccced0',(x*.167,0,0),(x*.192,0,0),.127,n=18)
    rim.ring(steel,(x*.197,0,0),.281,.024,side_view,n=20,m=4)
    rim.ring('f8f6ea',(x*.19,0,0),.25,.012,side_view,n=18,m=4)
    for i in range(8):
        a=TAU*i/8
        rim.box('a4a9a9',(x*.189,.18*sin(a),.18*cos(a)),(.044,.063,.173),
                .013 if premium else 0,(-a,x*.061,0),steps=1)
        if premium:
            tire.tube(graphite,(x*.201,.093*sin(a),.093*cos(a)),(x*.211,.093*sin(a),.093*cos(a)),.015,n=4)
            rim.tube(steel,(x*.21,.093*sin(a),.093*cos(a)),(x*.223,.093*sin(a),.093*cos(a)),.011,n=3)
    rim.tube('d0934d',(x*.187,0,0),(x*.226,0,0),.077,.066,n=16)
    tire.tube(enamel,(x*.226,0,0),(x*.229,0,0),.052,n=16)
    if premium:
        for u in (-.107,-.043,.043,.107):
            tire.ring('070a10',(u,0,0),.415,.006,side_view,n=21,m=3)
        for i in range(36):
            a=TAU*i/36
            tire.box('24272d',(x*.198,.385*sin(a),.385*cos(a)),(.019,.032,.041),0,(-a,0,0))
        tire.ring('b5ae95',(x*.209,0,0),.324,.005,side_view,n=24,m=3)
    suffix='L' if x<0 else 'R'
    front=tire.save('Front'+suffix,'Rubber',(x*.952,1.091,.418),car)
    metal=rim.save('Polished rim','Alloy',parent=front)
    rear=duplicate(front,'Rear'+suffix,(x*.952,-1.091,.418))
    duplicate(metal,'Polished rim',(0,0,0)).parent=rear
    for y in (-1.091,1.091):
        for c,dx,r,t in [(graphite,1.067,.432,.051),(YELLOW,1.046,.493,.062)]:
            (shell if c==YELLOW else trim).ring(c,(x*dx,y,.418),r,t,(pi/2,0,pi/2),0,pi,n=26,m=6)
