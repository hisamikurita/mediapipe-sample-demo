"""Hand-lettered direction boards. Numbered exits mark the side with a turbo pad."""
# Stroke skeletons on a ten-unit square. Each glyph is part of the sign mesh.
lettering={
    '台':'5,0 1,4 9,3.5/7,1.5 10,4.5/2,10 2,6 8,6 8,10/2,9 8,9',
    '場':'0,3 3.5,3/1.8,0 1.8,7/0,8 3.4,6.5/4.5,0 4.5,3.6 9,3.6 9,.3 4.5,.3/4.5,2 9,2/3.2,5 10,5/5.5,5 3,8/4.7,6.4 9.5,6.4 9,10 8,10/6.5,6.5 4,9.4/8,6.5 6.1,10',
    '有':'0,1.8 10,1.8/4.7,0 3.1,3.5 0,6.5/2.8,10 2.8,3.9 8.5,3.9 8.5,10 7,10/3,5.8 8,5.8/3,7.8 8,7.8',
    '明':'0,9 0,1 3.5,1 3.5,8.3 0,8.3/0,4.7 3.5,4.7/4,10 5.8,7 5.8,.5 9.7,.5 9.7,10 8.1,10/5.8,3.4 9.7,3.4/5.8,6.3 9.7,6.3',
    '大':'0,3.5 10,3.5/5,0 5,3.6 3.3,7.5 0,10/5,3.5 7.2,7.5 10,10',
    '井':'0,2.8 10,2.8/0,6.7 10,6.7/3,0 3,6 2.6,8.4 1,10/7.4,0 7.4,10',
    '芝':'0,1.3 10,1.3/3,0 3,2.8/7,0 7,2.8/4.7,2.7 5.4,4.3/1,4.6 8.5,4.6 3,8.7/0,10 1.9,7.8 4.6,9.4 10,9.5',
    '浦':'0,0 1.8,1.4/0,3.4 1.8,4.8/0,10 1.9,6.9/2.5,2 10,2/6.1,0 6.1,10/7.8,0 9.3,1.1/3.1,10 3.1,3.7 9.4,3.7 9.4,10 8.4,10/3.1,5.7 9.4,5.7/3.1,7.6 9.4,7.6'
}

def glyph(model,char,x):
    for stroke in lettering[char].split('/'):
        coords=[tuple(map(float,p.split(','))) for p in stroke.split()]
        for (a,b),(c,d) in zip(coords,coords[1:]):
            dx,dz=c-a,b-d
            length=sqrt(dx*dx+dz*dz)
            model.box(WHITE,(x+.061*(a+c-10),-.453,7.55-.061*(b+d)),
                      (.122*length+.085,.039,.11),0,(0,-atan2(dz,dx),0))

from math import atan2
approaches=[]
for i,(fork,(jp,en)) in enumerate(zip(forks,[('台場','Daiba'),('有明','Ariake'),('芝浦','Shibaura'),('大井','Oi')])):
    s=fork['start']-146
    approaches.append(s)
    side=next(lane for k,lane in enumerate(course['boostLanes']) if fork['start']<98+303*k<fork['end'])
    board=Model()
    for x in (-6.57,6.57):
        board.tube('8b989d',(x,0,-.81),(x,0,7.24),.169,n=12)
        board.tube('65747d',(x,0,-.19),(x,0,1.15),.282,n=12)
        board.tube('667381',(x,0,4.01),(x*.72,0,6.11),.122,n=8)
    for h in [5.95,7.04]:
        board.tube('b2b9ba',(-6.67,0,h),(6.67,0,h),.136,n=10)
    for k in range(-6,7):
        board.tube('afb9ba',(k-.5,0,5.95),(k+.5,0,7.04),.062,n=6)
    board.box('46535a',(0,-.216,6.58),(7.44,.345,2.99),.083,steps=1)
    board.box(WHITE,(0,-.392,6.58),(7.32,.046,2.87),.016,steps=1)
    board.box('006352',(0,-.416,6.58),(7.15,.033,2.71),.014,steps=1)
    for x,ch in zip((-.72,.72),jp):glyph(board,ch,x)
    board.text(WHITE,(0,-.452,5.881),en,.716)
    board.box(WHITE,(-side*2.54,-.447,6.61),(1.33,.044,1.16),.02,steps=1)
    board.box('005648',(-side*2.54,-.475,6.61),(1.202,.023,1.032))
    board.text(WHITE,(-side*2.54,-.5,6.61),'0'+str(i+1),.827)
    board.badge(WHITE,(side*2.545,-.46,6.602),[(side*x,h) for x,h in [
        (-.68,-.427),(.152,.41),(-.288,.41),(-.288,.795),(.786,.795),
        (.786,-.274),(.401,-.274),(.401,.147),(-.414,-.678)]],.034)
    board.save('Bay exit '+str(fork['start']),'Scenery',path(s)).rotation_euler.z=direction(s)

# Flat luminaires on swan-neck steel arms. Banners only flank the start and finish.
lamp=Model()
lamp.tube('607480',(0,0,0),(0,0,5.18),.12,.082,n=12)
lamp.tube('3e5059',(0,0,0),(0,0,1.26),.182,.139,n=12)
lamp.stroke('657a84',[(0,0,5.1),(.035,0,5.36),(.166,0,5.59),(.352,0,5.743),
            (.567,0,5.814),(1.536,0,5.989)],.083,10)
lamp.box('526575',(1.696,0,5.993),(1.201,.467,.177),.068,(0,-.087,0))
lamp.box('fff9df',(1.707,0,5.91),(1.097,.394,.079),.038,(0,-.087,0))
lamp_sites=[s for s in range(41,3210,27) if all(abs(s-b)>8 for b in bridge+approaches+[1000,2000,3000])]
place(lamp,'Luminaire',[along(s,side,6.35) for s in lamp_sites for side in (-1,1)])
flag=Model()
flag.tube(ivory,(0,0,4.46),(-1.206,0,4.46),.043)
flag.box('0b50f9',(-.611,0,3.56),(1.048,.051,1.78))
for y in (-.036,.036):
    for row in range(2):
        for j in range(5):
            flag.box(WHITE if (j+row)%2 else '1542be',(-.611+.209*(j-2),y,2.78+.209*row),(.21,.022,.21))
    patch_heart(flag,-.611,y,3.77,.37)
place(flag,'Race pennant',[along(s,side,6.35) for s in lamp_sites if s<120 or 2890<s<3195 for side in (-1,1)])
