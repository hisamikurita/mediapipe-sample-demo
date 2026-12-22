"""Patchy sits in the open Honey. Head pivot is its centre; the tail pivots at the seat."""
from math import asin
import json

FUR='3678ff'
SPOT='2929cf'
SNOW='fffdfb'
EAR='16151b'
NOSE='19171e'
CORAL='ff837f'
mascot=group('Patchy')
mascot.parent=body
head=group('PatchyHead',(0,-.13,1.822))
head.parent=mascot

# Smooth low-cost surfaces, independent of the car's high-detail wheel tessellation.
def bead(part,tone,center,scale,angles=(0,0,0),n=16,m=10):
    mat=Euler(angles).to_matrix()
    x,y,z=scale
    rings=[]
    for j in range(m+1):
        v=(j/m-.5)*3.128
        rings.append([Vector(center)+mat@Vector((x*cos(v)*cos(i*TAU/n),
                    y*cos(v)*sin(i*TAU/n),z*sin(v))) for i in range(n)])
    part.skin(tone,rings)

def smooth_profile(rows,steps):
    points=list(map(Vector,rows))
    for i in range(len(points)-1):
        a,b,c,d=[points[min(len(points)-1,max(0,k))] for k in range(i-1,i+3)]
        for j in range(steps):
            t=j/steps
            yield b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    yield points[-1]

def head_point(angle,h,lift=0):
    # The broad cheeks taper towards the crown. Angle zero looks along the road.
    radius=sqrt(max(.0001,1-h*h))*(1-.102*h)
    return ((.521*radius+lift)*sin(angle),(.435*radius+lift)*cos(angle),.444*h)

def marking(part,tint,point,n=60,m=14):
    # Rings follow the curvature, keeping the outline crisp without image textures.
    points=[point(0,0)]
    for j in range(1,m+1):
        points.extend(point(j/m,i*TAU/n) for i in range(n))
    faces=[(0,1+(i+1)%n,1+i) for i in range(n)]
    for j in range(m-1):
        for i in range(n):
            a=1+j*n+i
            b=1+j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    part.piece(points,faces,tint,True)

fur=Model()
fur.skin(FUR,[[head_point(-i*TAU/72,sin((j/42-.5)*3.133)) for i in range(72)] for j in range(43)])
def bib(r,a):
    h=-.25+.637*r*sin(a)
    x=.342*r*cos(a)*(1-.135*sin(a)*r)
    radius=.521*sqrt(1-h*h)*(1-.102*h)
    return head_point(asin(x/radius),h,.0045+.004*(1-r*r))
marking(fur,SNOW,bib,64,18)

def large_patch(r,a):
    h=-.155+.765*r*sin(a)
    return head_point(-1.85+.624*r*cos(a)+.41*r*sin(a)-.10*r*r*sin(2*a),h,.006)
marking(fur,SPOT,large_patch,52,18)
marking(fur,SPOT,lambda r,a:head_point(.843+.386*r*cos(a)+.112*r*sin(a),.557+.288*r*sin(a),.004),40,12)
for side in (-1,1):
    tone=SPOT if side<0 else FUR
    for i in range(2):
        bead(fur,tone,(side*(.516-i*.018),.004,-.117-i*.054),(.069,.037,.028),
             (0,side*(.13+.23*i),0),n=14,m=8)
fur.save('Patchy coat','Plush',parent=head)

# Hanging lobes have a convex tip and a bend where each ear drapes over the temple.
ears=Model()
for side in [-1,1]:
    rows=[]
    for z,x,y,w,d in smooth_profile([
        (-.045,.557,.064,.016,.032),(-.036,.555,.064,.097,.15),
        (.006,.544,.068,.14,.226),(.079,.519,.075,.176,.254),
        (.146,.471,.091,.167,.25),(.223,.424,.091,.163,.23),
        (.318,.388,.091,.152,.214),(.377,.345,.089,.124,.17),
        (.406,.321,.084,.077,.109),(.417,.323,.082,.013,.018)],3):
        rows.append([(side*x+w*cos(i*TAU/32),y+d*sin(i*TAU/32),
                      z-.07*side*w*cos(i*TAU/32)) for i in range(32)])
    ears.skin(EAR,rows)
ears.save('Patchy ears','Velvet',parent=head)

muzzle=Model()
features=Model()
glints=Model()
for side in [-1,1]:
    bead(muzzle,SNOW,(side*.065,.412,-.088),(.099,.086,.082),n=24,m=14)
    bead(features,NOSE,(side*.136,.422,.044),(.039,.032,.04),n=20,m=12)
    bead(glints,'efefff',(side*.136-.011,.45,.058),(.008,.005,.008),n=10,m=6)
bead(features,NOSE,(0,.495,-.036),(.067,.045,.049),n=24,m=12)
bead(glints,'f5f1ef',(-.017,.534,-.019),(.012,.004,.006),n=10,m=6)
bead(muzzle,'f5695d',(.044,.451,-.184),(.038,.031,.083),(.13,-.23,0),n=18,m=10)
muzzle.save('Patchy muzzle','Plush',parent=head)
features.save('Patchy eyes and nose','Onyx',parent=head)
glints.save('Patchy catchlights','Decals',parent=head)

suit=Model()
seated=Model()
arms=group('Patchy paws',-Vector(wheel_center))
arms.parent=grip
bead(suit,FUR,(0,-.14,1.178),(.283,.211,.387),n=32,m=18)
bead(suit,SPOT,(.177,-.159,1.041),(.103,.163,.2),n=16,m=10)
for side in [-1,1]:
    if two_wheels:
        seated_leg(seated,FUR,side,front_sole-mount.location.z,.023)
    else:
        bead(seated,FUR,(side*.139,.036,.891),(.133,.171,.097),n=16,m=8)
    # Elbow and thumb curve around a real steering rim.
    rows=[]
    for y,z,x,r in smooth_profile([
        (-.204,1.266,.168,.026),(-.124,1.268,.211,.084),(.015,1.219,.249,.084),
        (.099,1.188,.263,.079),(.242,1.159,.261,.075),(.314,1.152,.248,.081),
        (.371,1.15,.246,.059),(.398,1.148,.248,.015)],3):
        rows.append([(side*x+r*cos(i*TAU/16),y,z-r*sin(i*TAU/16)) for i in range(16)])
    # Keep the paw on the driver's controls at rest, pivot at the shoulder on release.
    shoulder=Vector((side*.211,-.124,1.268))
    arm=Model()
    arm.skin(FUR,[[Vector(v)-shoulder for v in row] for row in rows])
    bead(arm,FUR,Vector((side*.194,.295,1.171))-shoulder,(.046,.055,.039),n=14,m=8)
    arm.save('RiderPaw'+('L' if side<0 else 'R'),'Plush',shoulder,arms)
suit.save('Patchy at the wheel','Plush',parent=mascot)
# Retract only the seated feet into the hip when changing stance.
hip=Vector((0,-.14,.94))
seated.v=[Vector(v)-hip for v in seated.v]
seated.save('SeatedFeet','Plush',hip,mascot)

# A rounded heart balloon with its black cord emerging behind the seat.
tail=group('PatchyTail',(0,-.322,1.04) if two_wheels else (0,-.67,1.128))
tail.parent=mascot
cord=Model()
# The runtime binds the existing tube to these same centre-line samples.
guide=json.loads((HERE/'tails.json').read_text())['tandem' if output=='tandem' else 'short']
points=guide['points']
anchor=guide['anchor']
rotation=(-.13,.23,.38) if output=='tandem' else (-.13,-.26,-.17)
cord.stroke('211c29',list(smooth_profile(points,8)),.009,8)
cord.save('Patchy cord','Velvet',parent=tail)
heart=Model()
shape=[(0,.133),(.079,.178),(.158,.163),(.206,.102),(.211,.015),
        (.172,-.067),(.081,-.156),(0,-.207),(-.081,-.156),(-.172,-.067),
        (-.211,.015),(-.206,.102),(-.158,.163),(-.079,.178)]
loop=list(smooth_profile([shape[-1],*shape,*shape[:2]],4))[4:-5]
mat=Euler(rotation).to_matrix()
rings=[]
for j in range(23):
    angle=(j/22-.5)*3.134
    s=cos(angle)
    rings.append([Vector(anchor)+mat@Vector((s*x,-.116*sin(angle),
                  s*(z+.037*(1-s)))) for x,z in loop])
heart.skin(CORAL,rings,inside=True)
heart.save('Heart balloon','Balloon lacquer',parent=tail)
