"""Orchard and roadside planting for harbour.py. All clusters are editable coloured mesh."""


def mix(a,b,t):
    t=max(0,min(1,t))
    return tuple(x*(1-t)+y*t for x,y in zip(a,b))

def branch(model,points,radii):
    """Tapered stems with a fluted bark profile and a slightly irregular centre line."""
    spine=[Vector(p) for p in points]
    rings=[]
    shades=[]
    right=Vector((1,0,0))
    for i,point in enumerate(spine):
        axis=(spine[min(i+1,len(spine)-1)]-spine[max(0,i-1)]).normalized()
        right=(right-right.dot(axis)*axis).normalized()
        up=axis.cross(right)
        ring=[]
        for j in range(9):
            a=j*TAU/9
            ring.append(point+(cos(a)*right+sin(a)*up)*radii[i]*(1+.086*sin(3*a+i*.2)))
            shades.append(mix(color('452b38'),color('a06c5c'),.38+.24*cos(a*4)+.23*sin(a)))
        rings.append(ring)
    model.skin(shades,rings)

def tuft_mesh():
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
    bm.verts.index_update()
    verts=[v.co.copy() for v in bm.verts]
    faces=[tuple(v.index for v in face.verts) for face in bm.faces]
    bm.free()
    return verts,faces

unit_ball,ball_faces=tuft_mesh()

def leaf_pair(model,p,axis,size,pigment,phase):
    side=axis.orthogonal().normalized()
    cross=axis.cross(side)
    a=cos(phase)*side+sin(phase)*cross
    b=axis.cross(a)
    model.piece([p-a*size,p-b*(.52*size),p+axis*(.42*size),p+b*(.52*size),p+a*size],
                [(0,1,2,3),(2,1,4,3)],[pigment,pigment,mix(pigment,color('fff3bd'),.08),pigment,pigment])

def blossom(model,p,axis,size,pigment,phase):
    # Petals cup towards the sun. A coloured centre keeps them readable at distance.
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    pts=[p-axis*(size*.22)]
    for j in range(20):
        a=phase+j*TAU/20
        r=(.42,.89,1,.89)[j%4]*size
        pts.append(p+(u*cos(a)+v*sin(a))*r)
    model.piece(pts,[(0,j+1,(j+1)%20+1) for j in range(20)],
                [mix(pigment,color('f04c6a'),.5)]+[pigment]*20,True)

def cluster(core,detail,p,r,palette,flowers,rand,density=32):
    """Lobes of the crown. Large colour masses survive when fine sprays are culled."""
    center=Vector(p)
    low,middle,top=map(color,palette)
    pts=[]
    tones=[]
    phase=rand.random()*TAU
    for unit in unit_ball:
        n=unit*(rand.uniform(.83,1.12)+.10*sin(unit.y*8+phase))
        pts.append(center+Vector((r*n.x,r*n.y*.93,r*n.z*.79)))
        t=unit.z*.42-unit.x*.14-unit.y*.06+rand.uniform(-.18,.18)
        tones.append(mix(middle,top,t*1.6) if t>0 else mix(middle,low,-t*1.9))
    core.piece(pts,ball_faces,tones,True)
    for i in range(density):
        # Spiral sampling avoids a dark pole or a visible seam on a branch tip.
        t=1-2*(i+.5)/density
        a=phase+i*2.39996+rand.uniform(-.14,.14)
        direction=Vector((cos(a)*sqrt(1-t*t),sin(a)*sqrt(1-t*t),t))
        origin=center+Vector((direction.x,.93*direction.y,.79*t))*r*rand.uniform(.95,1.09)
        axis=(direction+Vector((rand.uniform(-.6,.6),rand.uniform(-.55,.55),.28))).normalized()
        tone=mix(low,middle,.79+t*.6+rand.uniform(-.47,.39))
        tone=mix(tone,top,rand.uniform(.02,.63)+t*.37)
        size=r*rand.uniform(.1,.215)
        if flowers:
            blossom(detail,origin,axis,size,tone,a)
            if i%4==0:
                blossom(detail,origin+axis.orthogonal().normalized()*size*.86,axis,
                        size*.68,mix(tone,top,.5),a+.6)
        else:
            leaf_pair(detail,origin,axis,size,tone,a)
            leaf_pair(detail,origin+axis*size*.32,axis,size*.83,mix(tone,top,.31),a+1.7)

def make_tree(index):
    rand=random.Random(526+index)
    flowering=index!=1
    palettes=[
        ('a15b66','eca7ae','ffefe7'),('184334','3e7952','b8cc77'),('ac555d','ffb9b8','fff5e8'),
    ]
    low,mid,light=palettes[index]
    trunk=Model()
    crown=Model()
    spray=Model()
    lean=rand.uniform(-.28,.28)
    branch(trunk,[(0,0,-.33),(.04,0,.16),(-.1,.04,.66),(lean,-.05,1.53),
                  (lean+.13,.09,2.1),(.12,.15,3.27),(.34,.21,4.28)],
                 [.44,.32,.235,.195,.166,.09,.027])
    for i in range(5):
        a=i*TAU/5
        branch(trunk,[(cos(a)*.86,sin(a)*.86,-.055),(.44*cos(a),.44*sin(a),.15),(0,0,.49)],
               [.025,.112,.18])
    for i in range(11):
        a=i*2.39996+index*1.1
        h=1.42+i*.174
        reach=(1.93-.76*(i/10)**2)*rand.uniform(.84,1.13)
        if not flowering:reach*=.83
        base=Vector((lean if i<4 else .1,.05,h))
        stem=Vector((cos(a),sin(a),0))
        side=Vector((-sin(a),cos(a),0))
        joint=base+stem*(reach*.46)+Vector((0,0,.57))
        tip=stem*reach+Vector((0,0,h+rand.uniform(1.14,1.62)))
        branch(trunk,[base,joint-side*.16,joint+stem*.30+side*.08,tip],
               [.12-i*.005,.082,.052,.014])
        for j in [-1,0,1]:
            fork=tip+side*(j*rand.uniform(.48,.88))-stem*(abs(j)*.29)
            fork.z+=rand.uniform(-.32,.44)
            if j:
                branch(trunk,[joint+stem*.22,joint+side*(j*.47)+stem*.37+Vector((0,0,.29)),fork],
                       [.049,.029,.009])
            radius=rand.uniform(.61,.91)
            if not flowering:radius*=1.08
            cluster(crown,spray,fork,radius,(low,mid,light),flowering,rand,38 if flowering else 58)
    for i in range(4):
        cluster(crown,spray,(.53*cos(i*1.57),.53*sin(i*1.57),4.56+rand.random()*.36),
                .85,(mid,light if i==1 else mid,light),flowering,rand,38)
    return trunk,crown,spray

def garden():
    rand=random.Random(934)
    shrub=Model()
    herb=Model()
    for i in range(11):
        x=rand.uniform(-.46,.46)
        y=-2.05+i*.4
        r=rand.uniform(.34,.61)
        shades=[('184f4a','4f9c57','bbe566'),('176063','29a177','b1db61')][i%2]
        cluster(shrub,herb,(x,y,r*.44),r,shades,False,rand,18)
    for i in range(50):
        x=rand.uniform(-.68,.72)
        y=rand.uniform(-2.25,2.25)
        z=rand.uniform(.29,.68)
        p=Vector((x,y,z))
        herb.piece([(x-.014,y,.01),(x+.014,y,.01),p],[(0,1,2)],'52964e')
        leaf_pair(herb,p-Vector((0,0,.13)),Vector((.6,0,.8)),.124,color('7fc859'),i)
        axis=Vector((rand.uniform(-1,1),rand.uniform(-1,1),.72)).normalized()
        blossom(herb,p,axis,rand.uniform(.057,.096),color(rand.choice(['fff6d5','ffab3f','ff728b','feffdb'])),i)
    return shrub,herb

# Preserve the gap around the festival arch footings. The sight line over the
# inside kerb remains clear, even at the closest and widest points of each tree.
for k in range(3):
    trunk,crown,spray=make_tree(k)
    slots=[]
    for s in zones(29):
        for side in [-1,1]:
            station=s+side*5
            if (s//29+side)%3!=k or not free(station,9):continue
            if side*curvature(station)>.017:continue
            scale=rand.uniform(1.31,1.89)
            root=path(station,side*roadside(station,22.6),-.82)
            if any((Vector(root)-Vector(p)).length<9.3 for group in tent_sites for p,_,_ in group):continue
            slots.append((root,.3*station,(scale,)*3))
    place(trunk,'Bark',slots)
    place(crown,'Cherry' if k!=1 else 'Maple',slots,'Foliage')
    place(spray,'Petals' if k!=1 else 'Leaves',slots,'Spray')

shrubs,herbs=garden()
beds=[]
for s in zones(8):
    if not free(s,7):continue
    for side in (-1,1):
        if all(abs(s-q)>3.5 for q in bend_sites[side]+crossings):continue
        p=path(s,side*roadside(s,7.55),-.16)
        if any((Vector(p)-Vector(q)).length<5 for group in spectators for q,_,_ in group):continue
        beds.append(along(s,side,7.55+.39*cos(s),.87+.13*sin(s*side)))
place(shrubs,'Verge',beds,'Foliage')
place(herbs,'Wildflowers',beds,'Spray')
