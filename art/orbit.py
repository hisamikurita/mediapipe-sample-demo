"""The relay in low orbit. Geometry in metres, forward along Blender +Y."""
from mathutils.bvhtree import BVHTree
source=HERE/'route.py'
exec(compile(source.read_text(),str(source),'exec'),globals())
start=course['orbit']['start']
# Distant meshes are camera-relative. Curved blue limb below the roadway,
# amber satellite in the opposite corner, pinpoints across the middle.
backdrop=group('Celestial')
def globe(name,loc,r,n,mat):
    m=Model()
    m.egg('ffffff',(0,0,0),(r,r,r),n=n)
    return m.save(name,mat,loc,parent=backdrop)
globe('Night',(0,0,0),415,48,'Night')
globe('Earth',(114,142,-215),228,112,'Earth')
globe('Dawn',(114,142,-215),234,80,'Dawn')
luna=globe('Satellite moon',(-66,160,10),15,64,'Luna')
# Dark impact basins, a shallow rim and powder blasted out around the rim.
basins=[]
for k in range(46):
    p=Vector((rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-1,1))).normalized()
    basins.append((p,rng.uniform(.055,.235)))
for v in luna.data.vertices:
    p=v.co.normalized()
    d=min((p-c).length/r for c,r in basins)
    v.co *= 1 + .016*exp(-((d-1)/.24)**2) - .017*exp(-(d/.83)**4)
    v.co *= 1 + rng.uniform(-.003,.003)

# Linked solar observatories. The dish faces the player. Rows of indigo
# photovoltaic cells are separated by gold collectors.
probe=Model(True)
silver='e4eef9'
foil='f5ad58'
ink='132344'
coral='ff6859'
probe.box(silver,(0,0,0),(1.61,1.52,1.65),.19)
probe.box(foil,(0,0,.43),(1.72,1.56,.47),.08)
probe.box(ink,(0,.03,-.43),(1.72,1.58,.16),.06)
probe.tube(silver,(0,0,.77),(0,0,1.43),.052,n=10)
probe.egg(coral,(0,0,1.46),(.133,)*3,n=14)
for sign in [-1,1]:
    probe.tube(foil,(sign*.79,0,0),(sign*1.34,0,0),.14,n=12)
    probe.box('cad7e4',(sign*3.2,0,0),(3.96,.15,1.96),.06,steps=2)
    for i in range(12):
        for j in range(6):
            probe.box(['2043a8','182e79','244fca'][(i+j*2)%3],
                (sign*(1.42+i*.324),-.087,(j-2.5)*.316),(.31,.028,.299))
    for j in [-1,1]:
        probe.tube(foil,(sign*1.19,-.09,j*.969),(sign*5.19,-.09,j*.969),.031,n=6)
# Flared porcelain antenna, with a coral heart on the receiver.
profile=[(.08,-.77),(.45,-.85),(.78,-1.03),(1.02,-1.25),(1.02,-1.32),(.77,-1.14),(.44,-.96),(.08,-.90)]
probe.skin(silver,[[(u*cos(TAU*j/48),y,u*sin(TAU*j/48)) for j in range(48)] for u,y in profile],inside=True)
probe.ring(foil,(0,-1.30,0),1.029,.046,(pi/2,0,0),n=48)
for j in range(3):
    a=TAU*j/3
    probe.tube(ink,(cos(a),-1.30,sin(a)),(0,-1.83,0),.024,n=7)
heart=[(0,.2),(.14,.31),(.31,.25),(.37,.09),(.3,-.079),(0,-.35),(-.3,-.079),(-.37,.09),(-.31,.25),(-.14,.31)]
probe.badge(coral,(0,-1.85,0),heart,.18,.037)
probe.save('Relay station','Scenery',(0,0,0))
for k in range(3):
    m=Model()
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1)
    for v in bm.verts:
        x,y,z=v.co
        v.co*=1+.12*sin(4*x+k)*cos(5*z+2*y)+rng.uniform(-.064,.064)
    m.solid(bm,['918aa2','506594','beabac'][k],(0,0,0))
    m.save('Meteor '+str(k),'Scenery',(16+k*4,0,0))

# The wide divided road is replaced in 120 m sections. Magnetic strips
# occupy the same collision boundary as the steel rails in the city.
decks=[]
for s in range(start,entry,120):
    # The harbour's Split mesh already closes the centre of both branches.
    # Duplicating its inner wall would leave coplanar, flickering faces.
    floor=Model()
    edge=Model()
    for sign in (-1,1):
        for x,u in [(0,1.92),(1.92,3.84),(3.84,5.72)]:
            road_strip(floor,s,s+120,sign*x,0,sign*u,0,'425583')
        for t in range(s,s+120,6):
            exposed=any(a<=t<b for a,b in course['orbitalDrops'])
            # The luminous shoulder and undertray continue across each gap.
            for x,h,u,v,c in [(5.34,.012,5.72,.012,ink),(5.72,0,5.9,-.6,'11265d'),(5.9,-.6,0,-.6,'263362')]:
                road_strip(floor,t,t+6,sign*x,h,sign*u,v,c)
            if not exposed:
                for x,h,u,v,c in [(5.72,0,5.72,.52,'34466d'),(5.72,.52,5.9,.52,'c9ecff'),
                                  (5.9,.52,5.9,-.6,'11265d')]:
                    road_strip(floor,t,t+6,sign*x,h,sign*u,v,c)
                for x,h,u,v,c in [(5.706,.33,5.706,.45,'63efff'),(5.912,.3,5.912,.41,'4b9bff'),
                                  (5.91,-.39,5.91,-.32,'ff7f66')]:
                    road_strip(edge,t,t+6,sign*x,h,sign*u,v,c)
            else:
                for i in range(t,t+6,2):
                    road_strip(edge,i,i+.98,sign*5.35,.038,sign*5.7,.038,'ff532e')
            road_strip(edge,t,t+6,sign*5.18,.024,sign*5.26,.024,'ffae39' if exposed else '9beeff')
            if not exposed:road_strip(edge,t,t+1.8,sign*5.36,.035,sign*5.64,.035,'ff876d',1.8)
            if not split(t):
                road_strip(edge,t,t+2,sign*1.845,.018,sign*1.918,.018,'96c3ff',2)
    decks.append(floor.save('Causeway %04d'%s,'Orbital deck'))
    edge.save('Guidance %04d'%s,'Decals')

# A glacial chip with a brittle white bevel. The game reuses this mesh
# for all fragments, each with its own ballistic trajectory.
chip=Model()
chip.skin([color(c) for c in ('c6ffff','87caff','468ef3','e7ffff','448cff')]*3,
  [[(x*u,y*u,z + .08*x) for x,y in [(0,-.5),(.52,-.26),(.32,.27),(-.32,.38),(-.5,.04)]]
    for u,z in [(.67,-.55),(1,-.19),(.12,.61)]],smooth=False)
chip.save('Ice chip','Decals',(0,0,-4))

# Only physically separate decks are tested. Shells and decorative inlays
# contain or touch one another intentionally.
def tree(ob):
    return BVHTree.FromPolygons([v.co for v in ob.data.vertices],[p.vertices[:] for p in ob.data.polygons])
trees=[tree(d) for d in decks]
for i in range(len(trees)):
    for j in range(i+2,len(trees)):
        assert not trees[i].overlap(trees[j])
print('Orbit triangles',sum(sum(len(p.vertices)-2 for p in m.polygons) for m in bpy.data.meshes))
publish('orbit',path(467),27)
