"""A continuous mitten with an integrated thumb, sculpted flat and wrapped around
the grip. X runs across the palm and Z runs from heel to fingertips. The mirror
instance shares topology and shape keys, but has its own pose at runtime.
"""
from math import exp

# Tangent-continuous outline of Patchy's paw. The small scallops at the tip
# merge into one broad palm. The thumb grows out of the inside edge.
outline=[
    (.012,-.283),(.098,-.267),(.169,-.217),(.212,-.126),(.233,-.019),
    (.238,.089),(.226,.179),(.19,.255),(.132,.29),(.093,.29),
    (.04,.318),(-.029,.318),(-.088,.29),(-.139,.282),(-.184,.23),
    (-.207,.151),(-.206,.082),(-.217,.057),(-.264,.087),(-.312,.083),
    (-.338,.05),(-.337,-.006),(-.309,-.071),(-.245,-.14),(-.188,-.211),
    (-.104,-.265)]
def cubic(points,i,t):
    a,b,c,d=[Vector(points[k%len(points)]) for k in range(i-1,i+3)]
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))

contour=[cubic(outline,i,k/4) for i in range(len(outline)) for k in range(4)]
# Concentric sections close at two poles. The contour retreats as the palm
# thickens. Width varies across the arch and tapers out at the thumb.
def sample(x,z,facing):
    thumb=exp(-((x+.296)/.077)**2-((z-.012)/.072)**2)
    depth=(.114-.018*z/.32)*facing
    return x,z,depth-.031*thumb

def pose(coord,amount):
    x,z,d=coord
    # An arc-length bend keeps the heel below the bar and curls the far end
    # behind it. Cross sections follow the normal of the cylindrical grip.
    if amount==0:return (x,-.205+d,z)
    length=z*1.56+.064
    angle=length*amount/.244
    radius=.244/amount
    y=-.244+(1-cos(angle))*radius+d*cos(angle)
    h=(radius-d)*sin(angle)
    return (x*(1+.036*amount),y,h)

sections=15
count=len(contour)
skin=Model()
coords=[sample(0,0,-1)]
faces=[]
for k in range(1,sections*2):
    t=pi*k/(2*sections)
    radius=sin(t)
    for x,z in contour:
        coords.append(sample(x*radius,z*radius,-cos(t)))
end=len(coords)
coords.append(sample(0,0,1))
for j in range(count):
    a=1+j
    b=1+(j+1)%count
    faces.append((0,a,b))
    for k in range(sections*2-2):
        faces.append((a,a+count,b+count,b))
        a+=count
        b+=count
    faces.append((a,end,b))
# Bake subtle contact shading along the edge and in the thumb crease.
def dye(coord):
    x,z,d=coord
    shade=1-.14*exp(-((x+.212)/.035)**2-((z-.054)/.053)**2)-.09*max(0,-z/.29)
    r,g,b,_=color('3678ff')
    return (r*shade,g*shade,b*shade,1)

skin.piece([pose(p,1) for p in coords],faces,[dye(p) for p in coords],True)
paw=skin.save('DriverPawR','Plush',parent=control)
paw.shape_key_add(name='Grip')
for name,amount in [('Uncurl',.51),('Release',0)]:
    key=paw.shape_key_add(name=name)
    key.data.foreach_set('co',[v for p in coords for v in pose(p,amount)])

# Follow the exact open surface with a fine, flush ink layer. The asymmetric
# pad and the little side mark echo the sole markings on the turnaround sheet.
from mathutils.bvhtree import BVHTree
open_surface=BVHTree.FromPolygons([pose(p,0) for p in coords],faces)
ink=Model()
def pigment(x,z):
    p,_,_,_=open_surface.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))
    if p is None:raise ValueError((x,z))
    # Clear the maximum error of the coarser ink quads over the thumb crease.
    return (x,p.y-.006,z)
def print_shape(points):
    edge=[cubic(points,i,k/4) for i in range(len(points)) for k in range(4)]
    mid=sum(edge,Vector((0,0)))/len(edge)
    verts=[pigment(*mid)]
    polygons=[]
    for layer in range(1,5):
        for point in edge:verts.append(pigment(*mid.lerp(point,layer/4)))
        for j in range(len(edge)):
            a=1+(layer-1)*len(edge)+j
            b=1+(layer-1)*len(edge)+(j+1)%len(edge)
            polygons.append((0,a,b) if layer==1 else (a-len(edge),a,b,b-len(edge)))
    ink.piece(verts,polygons,'2929cf',True)
print_shape([(-.137,-.074),(-.094,-.131),(-.013,-.153),(.079,-.124),
             (.122,-.071),(.117,-.024),(.08,.003),(.036,.034),
             (-.019,.067),(-.073,.05),(-.108,.004)])
for x,z,w,h,tilt in [(-.122,.14,.039,.057,.29),(-.018,.192,.045,.059,.04),
                     (.091,.179,.043,.058,-.24),(.166,.09,.025,.032,-.34)]:
    print_shape([(x+w*cos(a)*cos(tilt)-h*sin(a)*sin(tilt),
                  z+w*cos(a)*sin(tilt)+h*sin(a)*cos(tilt)) for a in [k*pi/4 for k in range(8)]])
# Keep the ink tucked under the skin in the clenched pose. It emerges
# through the surface as the palm unfurls, following the same shape keys.
flat=ink.v
ink.v=[pose((x,z,0),1) for x,y,z in flat]
pattern=ink.save('PalmPrintR','Plush',parent=paw)
pattern.shape_key_add(name='Grip')
for name,verts in [('Uncurl',[pose((x,z,y+.22),.51) for x,y,z in flat]),('Release',flat)]:
    key=pattern.shape_key_add(name=name)
    key.data.foreach_set('co',[v for p in verts for v in p])
origin=(1.426,0,.129) if two_wheels else (.952,0,.306)
paw.location=origin
paw.rotation_euler.y=0 if two_wheels else pi/2-.31
other=duplicate(paw,'DriverPawL',(-origin[0],0,origin[2]),scale=(-1,1,1))
other.rotation_euler.y=-paw.rotation_euler.y
duplicate(pattern,'PalmPrintL',(0,0,0)).parent=other
