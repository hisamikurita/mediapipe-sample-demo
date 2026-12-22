"""Small metalwork shared by the four coachbuilders. +Y points towards the grille."""
steel='d8e0e6'
graphite='192330'
enamel='103775'
scarlet='ed4025'
brass='c9832d'
front_view=(pi/2,0,0)
side_view=(0,pi/2,0)

def emblem(part,x,y,z,r,sign):
    # The balloon silhouette is also pressed into each grille badge.
    part.tube(WHITE,(x,y-sign*.003,z),(x,y,z),r,n=20)
    part.tube('2151d5',(x,y,z),(x,y+sign*.004,z),r*.9,n=20)
    heart_badge(part,(x,y+sign*.009,z),r*.68,'ff625a')

def heart_badge(part,centre,r,tint,rot=front_view):
    outline=[(0,.53),(.22,.78),(.49,.85),(.77,.78),(.96,.55),(1,.22),(.91,-.1),
             (.72,-.39),(.42,-.67),(0,-1)]
    points=outline+[(-u,v) for u,v in reversed(outline[1:-1])]
    part.badge(tint,centre,[(x*r,y*r) for x,y in points],r*.12,0,rot)

def paw_roundel(x,y,z,r):
    for u,v,w,h in [(0,-.24,.49,.36),(-.52,.24,.15,.195),(-.19,.53,.17,.208),
                    (.19,.53,.17,.208),(.52,.24,.15,.195)]:
        decals.egg('234ae1',(x,y+u*r,z+v*r),(.006,w*r,h*r),(-u*.6,0,0),n=12)

def thruster(x,y,z):
    chrome.tube('d5e6ff',(x,y+.08,z),(x,y-.022,z),.117,.106,n=18)
    trim.tube('0b2063',(x,y-.023,z),(x,y-.039,z),.099,.086,n=18)
    decals.tube('10ccff',(x,y-.039,z),(x,y-.04,z),.069,n=18)
    decals.tube('c7fbff',(x,y-.04,z),(x,y-.041,z),.042,n=18)

def lamp(x,y,z,r,back=False,amber=False):
    # Sealed beam, fluted reflector and stepped bright rim, mounted on a rubber boot.
    sign=-1 if back else 1
    def pos(t):return (x,y+sign*t*r,z)
    def sleeve(part,c,start,end,a,b):
        part.tube(c,pos(start),pos(end),r*a,r*b,n=18 if premium else 36)
    sleeve(trim,graphite,-.44,.01,1.03,1.13)
    sleeve(chrome,steel,0,.132,1.09,1.01)
    sleeve(trim,'4a0d14' if back else '243040',.13,.16,.98,.95)
    rim='aa111c' if back else 'df7710' if amber else '8fabb8'
    center='ff2521' if back else 'ffcb40' if amber else 'fff5ce'
    sleeve(lights,rim,.16,.238,.9,.82)
    sleeve(lights,center,.238,.267,.8,.58)
    sleeve(lights,'ff4d31' if back else 'ffe380' if amber else 'fffbed',.267,.28,.55,.51)
    chrome.ring('faf9f0',pos(.125),r*1.008,r*.051,front_view,n=16 if premium else 32,m=4 if premium else 7)
    for i in range(-5,6):
        t=i*.135
        h=r*sqrt(.76**2-t*t)
        yy=y+sign*r*(.284-.061*t*t)
        lights.tube('ef3724' if back else 'ffc535' if amber else 'd0dcd8',
                    (x+t*r,yy,z-h),(x+t*r,yy,z+h),r*.019,n=3 if premium else 6)
    decals.egg('ffba98' if back else WHITE,(x-.225*r,y+sign*r*.30,z+.33*r),(.32*r,.022*r,.097*r),n=10)
    if back:
        heart_badge(decals,(x,y-r*.34,z),r*.61,'ffdbbf')
        lights.ring('ff8960',pos(.26),.693*r,.044*r,front_view,n=14 if premium else 28,m=3 if premium else 6)

def registration(y,z,width,code):
    # Bolts just inside the top corners. The plate faces -Y.
    trim.box(graphite,(0,y+.024,z),(width+.052,.061,width*.45+.04),.019,steps=1)
    trim.box('fff6da',(0,y-.009,z),(width,.017,width*.45),.008,steps=1)
    decals.text('134539',(0,y-.029,z-.012),code,width*.316,weight=.006,spacing=1.13)
    for side in (-1,1):
        chrome.tube(steel,(side*width*.42,y-.016,z+width*.15),
                    (side*width*.42,y-.029,z+width*.15),width*.023,n=6)
