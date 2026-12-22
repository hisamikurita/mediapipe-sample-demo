"""Interchangeable expressions and fitted parts for the four race outfits."""
source=HERE/'hardware.py'
exec(compile(source.read_text(),str(source),'exec'),globals())
ink='12121a'
white='fffefd'
face,eyes,joy,shine,nose=[Model(True) for _ in range(5)]
for d in (-1,1):
    face.egg(white,(d*.065,.412,-.088),(.099,.086,.082),n=26)
    eyes.egg(ink,(d*.136,.422,.044),(.039,.032,.04),n=20)
    shine.egg('efefff',(d*.136-.011,.45,.058),(.008,.005,.008),n=10)
    joy.stroke(ink,[(d*x,y,z) for x,y,z in [(.17,.42,.086),(.117,.431,.057),(.109,.435,.048),
        (.116,.433,.04),(.172,.424,.01)]],.011,12)
nose.egg('17151b',(0,.495,-.036),(.067,.045,.049),n=26)
for m,name,finish in [(face,'Muzzle','Plush'),(eyes,'Eyes','Onyx'),(nose,'Nose','Onyx'),
                        (joy,'Squeeze','Onyx'),(shine,'Spark','Decals')]:
    m.save(name,finish)
tongue=Model(True)
tongue.skin('ff5447',[[(.037*sin(i*pi/12)*w+.034*t,.014*cos(i*pi/12)*w+.027*sin(t*2.6),-.145*t)
              for i in range(24)] for t,w in [(0,.64),(.34,.86),(.67,1),(.81,.94),(.91,.74),(.98,.41),(1,.06)]])
tongue.save('Tongue','Candy',(0,.447,-.124))

glasses=Model(True)
for d in (-1,1):
    glasses.ring(ink,(d*.153,.472,.04),.091,.009,front_view,n=48,m=10)
    glasses.stroke(ink,[(d*.244,.47,.045),(d*.27,.456,.046),(d*.338,.344,.054),
                       (d*.419,.26,.068),(d*.466,.139,.071)],.012,10)
    glasses.box('343340',(d*.253,.472,.046),(.025,.014,.023),.005)
glasses.stroke(ink,[(x,.475,.053-.018*(x/.062)**2) for x in [i*.0062 for i in range(-10,11)]],.01,12)
glasses.save('Spectacles','Onyx')
# Mesh the jacket directly over the curvature of the plush belly.
def chest(x,z,lift=0,side=1):
    return (x,-.14+side*(.211*sqrt(max(0,1-(x/.283)**2-((z-1.178)/.387)**2))+lift),z)
coat=Model(True)
def cloth(tint,rows,h):
    strips=[]
    for z,l,r in rows:
        strips.extend(chest(l+(r-l)*j/12,z,h) for j in range(13))
    coat.piece(strips,[(i,i+1,i+14,i+13) for i in range(len(strips)-13) if i%13!=12],tint,True)
cloth('fffefa',[(1.425,-.153,.153),(1.35,-.113,.113),(1.22,-.065,.065),(1.14,-.003,.003)],.009)
cloth('1648eb',[(1.38,-.03,.03),(1.35,-.038,.038),(1.31,-.017,.017),(1.18,-.042,.042),(1.137,0,.001)],.016)
for d in (-1,1):
    def order(rows):return [(z,min(a*d,b*d),max(a*d,b*d)) for z,a,b in rows]
    cloth('282935',order([(1.41,.099,.18),(1.35,.085,.22),(1.318,.072,.145),
                           (1.29,.059,.19),(1.19,.024,.095),(1.105,0,.004)]),.024)
    cloth('f9faff',order([(1.416,.003,.134),(1.36,.043,.109),(1.306,.076,.08)]),.033)
    coat.stroke('30303a',[chest(d*x,1.092,.01) for x in [.09,.132,.165,.195]],.009)
coat.egg('1b1b26',chest(0,1.065,.019),(.022,.012,.022))
heart_badge(coat,chest(-.137,1.257,.044),.044,'2359ff')
coat.save('Lapels','Upholstery')
bones=Model(True)
for side in (-1,1):
    for z in [1.32,1.244,1.168]:
        bones.stroke(white,[chest(x,z+.018*(x/.136)**4,.012,side) for x in [i*.015 for i in range(-10,11)]],.021)
    bones.stroke(white,[chest(0,z,.01,side) for z in [1.37,1.32,1.244,1.168,1.11,1.068]],.022)
    for d in [-1,1]:
        bones.stroke(white,[chest(d*(.071+.057*cos(a)),1.055+.042*sin(a)-.016*cos(a),.014,side)
                  for a in [j*pi/14 for j in range(29)]],.023)
bones.save('Ribs','Plush')
# Creased paper, folded down the centre so the two lobes catch different light.
paper=Model()
for side in (-1,1):
    arc=[(0,.57),(.2,.82),(.47,.89),(.74,.81),(.94,.61),(1,.32),(.95,.07),
         (.8,-.18),(.54,-.49),(0,-1)]
    paper.piece([(side*x*.068,x*.017,z*.068) for x,z in arc],
                [(0,i,i+1) if side>0 else (0,i+1,i) for i in range(1,len(arc)-1)],'ffffff')
paper.save('Paper heart','Decals')
publish('crew',(0,0,.61),2.8)
