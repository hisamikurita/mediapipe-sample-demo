"""Commercial waterfront, apartment rows and terraced offices in the bay."""
from math import atan2

streets=(32,67)

def shore(y,side):
    # Leave the canal open around the Ferris wheels and the Festival Bridge.
    width=16.8+2.5*cos(y/88)+9*max(0,sin((y-380)/152))
    return path(y)[0]+side*width

def promenade(side):
    for start in range(-160,3320,120):
        if entry<start<exit_gate:continue
        quay=Model()
        def strip(x,z,u,v,tint):
            values=[]
            for s in range(start,start+121,3):
                px=shore(s,side)
                values.extend([(px+side*x,s,z),(px+side*u,s,v)])
            quay.piece(values,[(j,j+1,j+3,j+2) for j in range(0,len(values)-2,2)],tint)
        strip(0,-15,0,-12.1,'506586')
        strip(-.08,-12.3,-.08,-12,'f3d6b8')
        strip(-.08,-12,3.8,-12,'e2c5ab')
        strip(3.8,-12,8,-12,'6bbe8e')
        strip(8,-12,180,-12,'91b599')
        for offset in streets:
            strip(offset,-11.94,offset+7,-11.94,'6b7a91')
            strip(offset,-11.92,offset+.25,-11.92,'fff1d8')
            strip(offset+6.75,-11.92,offset+7,-11.92,'fff1d8')
        for s in range(start,start+120,6):
            x=shore(s,side)
            quay.box('465779',(x,s,-11.63),(.15,.16,.88))
            quay.box('889cb6',(x,s,-13.44),(.53,.71,2.51))
            for offset in streets:
                quay.box('ffda91',(x+side*(offset+3.5),s,-11.89),(.15,2,.04),0,(0,0,direction(s)))
        strip(.04,-11.23,.04,-11.15,'faf2d7')
        quay.save('Quay '+str(start),'Paving')

for coast in [-1,1]:promenade(coast)

# Narrow rows of ornamental pear trees lead the eye along the water's edge.
def street_tree():
    pear=Model()
    rand=random.Random(784)
    branch(pear,[(0,0,-.14),(-.04,0,.4),(.09,0,1.32),(0,.11,2.4)],[.21,.14,.099,.05])
    for i in range(8):
        a=2.4*i
        tip=Vector((.78*cos(a),.72*sin(a),2.1+i*.16))
        branch(pear,[(.05,0,1.1+i*.11),tip*.76,tip],[.081,.063,.01])
        cluster(pear,None,tip,.87,('206756','56ab63','c6ea7a'),False,rand,0)
    cluster(pear,None,(0,0,3.44),.97,('25796c','71c070','c6ea7a'),False,rand,0)
    # Bake a small pool of contact shade into the lawn under each tree.
    rim=[(1.46*cos(i*TAU/16),1.46*sin(i*TAU/16),.025) for i in range(16)]
    pear.piece([(0,0,.025)]+rim,[(0,i+1,(i+1)%16+1) for i in range(16)],
               [color('235453')]+[color('6bbe8e')]*16)
    return pear

def footprint(width,depth,bevel):
    a,b=width/2,depth/2
    return [Vector((x,y,0)) for x,y in [(-a+bevel,-b),(a-bevel,-b),(a,-b+bevel),
        (a,b-bevel),(a-bevel,b),(-a+bevel,b),(-a,b-bevel),(-a,-b+bevel)]]

def storey(model,plan,base,top,tint):
    rows=[[v+Vector((0,0,z)) for v in plan] for z in (base,top)]
    model.skin(tint,rows,smooth=False)

def panel(model,start,end,base,top,bottom_color,top_color):
    # The bottom of a window picks up the shadow of the sill below it.
    a,b=Vector((0,0,base)),Vector((0,0,top))
    model.piece([start+a,end+a,end+b,start+b],[(0,1,2,3)],
                [bottom_color,bottom_color,top_color,top_color])

def roof_garden(model,x,y,z,length,rand):
    model.box('fff1d2',(x,y,z+.18),(length,.87,.36))
    for j in range(6):
        at=x+length*(j/6-.42)
        model.egg(rand.choice(['5d9a68','469065','8abc69']),(at,y,z+.45),(.62,.53,rand.uniform(.48,1.1)),n=7)

def services(model,z,kind,rand):
    # Mechanical penthouses rotate position and silhouette across the district.
    model.box('55718c',(0,0,z+.06),(8,7,.18))
    model.box('cbd6d7',(-1.4,1,z+.95),(4.3,4,1.94),.11,steps=2)
    model.box('f6f0de',(-1.4,1,z+1.96),(4.6,4.27,.16))
    for i in range(5):
        model.box('50657a',(-1.4,-1.025,z+.41+i*.25),(3.32,.08,.102))
    for j in range(2):
        x=2.48
        y=-.8+j*2.4
        model.box('d9e4e6',(x,y,z+.71),(1.8,2,1.42),.09,steps=1)
        model.tube('586c87',(x,y,z+1.38),(x,y,z+1.51),.69,n=14)
        model.tube('a9bec6',(x,y,z+1.49),(x,y,z+1.54),.3,n=8)
    if kind%3==0:
        model.tube('acc4d4',(-1.4,1,z+2),(-1.4,1,z+4.12),1.17,n=18)
        model.tube('ebede6',(-1.4,1,z+4.12),(-1.4,1,z+4.67),1.35,.22,n=18)
        for i in range(3):
            model.ring('7887a0',(-1.4,1,z+2.4+i*.66),1.16,.061,n=16,m=4)
    if kind%3==1:
        for j in range(2):
            x=-2+j*1.42
            h=5.5+j*2
            model.tube('566587',(x,1,z+1.98),(x,1,z+h),.111,.055,n=7)
            for k in [0,.8]:model.box('eef6f7',(x,1,z+h-.8-k),(1.56,.11,.096))
            model.egg('ff7462',(x,1,z+h),(.163,)*3,n=8)
    if kind%3==2:
        roof_garden(model,0,-2.8,z+.12,7.4,rand)
        for x in (-3.4,3.4):model.box('e9d6b8',(x,-2.8,z+1.44),(.16,.21,2.81))
        for i in range(5):model.box('f8dfbc',(0,-3.65+i*.42,z+2.81),(7.6,.18,.168))

def building(kind):
    rand=random.Random(400+kind)
    trim=Model()
    glass=Model()
    width=[11.6,10.5,11,10.4,11.8,10.6,11.6,10.8,10.4,11.1][kind]
    depth=10.2+kind%3*.38
    floors=[10,8,12,8,14,6,9,7,11,9][kind]
    body=['b8c4cc','ded5c1','7d99a6','b57559','889fac','d7b893','a2b4b1','ddd9cf','a4aeb6','e5d9c7'][kind]
    stripe=['41658a','c67a50','307d96','ae5660','425177','c69668','4e8c7b','cb6069','665f99','5f8aab'][kind]
    curtain=kind in (0,2,4,6,8)
    balconies=kind in (1,3,7,9)
    setback=kind in (0,3,4,6,9)
    bevel=1.58 if kind in (2,4,7) else .28
    # Raised paving and a recessed retail podium under the residential floors.
    storey(trim,footprint(width+2.22,depth+2.22,bevel),-.14,.21,'d9c3aa')
    storey(trim,footprint(width+.64,depth+.64,bevel),-.4,.66,'7a889c')
    storey(trim,footprint(width,depth,bevel),.64,3.5,'395274')
    storey(trim,footprint(width+1,depth+1,bevel),3.5,3.87,stripe)
    for j in range(4):
        x=(j-1.5)*(width-2*bevel)/4
        trim.box('6babc3' if curtain else 'ffc785',(x,-depth/2-.04,1.96),((width-2*bevel)/4-.2,.12,2.23))
    if not curtain:
        for j in range(13):
            trim.box(stripe if j%2 else 'ffedce',((j-6)*.7,-depth/2-.6,3.13),
                     (.7,1.43,.14),0,(.32,0,0))
    # Vertical pilasters enclose inset strips of glazing. The upper volume steps
    # back on tall buildings, leaving a terrace with a shallow shadow below it.
    split=floors-3 if setback else floors
    levels=[(0,split,width,depth)]
    if setback:levels.append((split,floors,width-2.02,depth-1.65))
    floor_height=2.94
    skytones=['67aada','77a295','7bbab7','6897ac','6092b3','65969e','7ba6a9','659aa5','8b9abc','77acb5']
    for first,last,w,d in levels:
        bottom=3.87+floor_height*first
        top=3.87+floor_height*last
        plan=footprint(w,d,bevel)
        storey(trim,plan,bottom,top,'365478' if curtain else body)
        for floor in range(first,last):
            base=3.87+floor*floor_height
            band=.13 if curtain else .32
            storey(trim,footprint(w+band,d+band,bevel),base,base+band,body)
            if floor==first or (curtain and floor%5==0):
                storey(trim,footprint(w+.44,d+.44,bevel),base+.15,base+.44,stripe)
        storey(trim,footprint(w+.48,d+.48,bevel),top,top+.38,'fff4e2')
        storey(trim,footprint(w-.07,d-.07,bevel),top+.38,top+.54,stripe)
        if last!=floors:roof_garden(trim,0,-d*.5+.5,top+.54,w-2.9,rand)
        for face,a in enumerate(plan):
            b=plan[(face+1)%len(plan)]
            delta=b-a
            span=delta.length
            u=delta.normalized()
            n=Vector((u.y,-u.x,0))
            angle=atan2(u.y,u.x)
            corner=face%2!=0
            if corner and bevel<1:continue
            def beam(mid,z,length,height,thickness,offset,tint):
                center=a+u*mid+n*offset
                trim.box(tint,(center.x,center.y,z),(length,thickness,height),0,(0,0,angle))
            bays=max(1,round(span/(1.45 if curtain else 2.93)))
            pitch=span/bays
            for j in range(bays+1):
                rib=.095 if curtain else .235
                if j in (0,bays):rib=.215
                beam(j*pitch,(top+bottom)/2,rib,top-bottom,.17,.057,body if j%3 else 'fbefe0')
            for floor in range(first,last):
                base=3.87+floor*floor_height
                balcony=balconies and not corner and (face in (0,4) or (kind==1 and floor%2))
                for j in range(bays):
                    edge=.064 if curtain else .236
                    left=a+u*(pitch*j+edge)+n*.016
                    right=a+u*(pitch*(j+1)-edge)+n*.016
                    tint=color(skytones[kind])
                    value=.15+.49*(floor/floors)+.083*cos(face+floor*.67+j*.3)+rand.uniform(-.042,.042)
                    shade=mix(color('172f58'),tint,value*.77)
                    reflection=mix(shade,color('d7faff'),rand.uniform(.16,.247))
                    if rand.random()<.021 and floor>1:
                        shade=color('e7a566')
                        reflection=color('fff5ce')
                    panel(glass,left,right,base+(.31 if curtain else .55),base+2.74,shade,reflection)
                    if not curtain:
                        beam((j+.5)*pitch,base+1.65,.068,2.3,.12,.089,'fff3da')
                        if not balcony:beam((j+.5)*pitch,base+.54,pitch-.24,.108,.35,.139,'fff1dc')
                if balcony:
                    beam(span/2,base+.32,span+.04,.24,1.02,.46,'f6eee4')
                    beam(span/2,base+1.35,span+.04,.094,.12,.92,WHITE)
                    panel(glass,a+n*.914,b+n*.914,base+.45,base+1.34,color('4c7c91'),color('b7e0dd'))
                    for x in [0,span/2,span]:beam(x,base+.88,.07,1,.084,.969,'fbf1e6')
                    if (floor+face)%3==0:
                        beam(1.36,base+.74,2.4,.34,.44,1.06,'628c53')
        if kind in (0,3,5,9) and first==0:
            x=-w*.5+.54
            trim.box(stripe,(x,-d*.5-.12,(bottom+top)/2),(.84,.54,top-bottom))
            for j in [-.22,.22]:trim.box('fce7ba',(x+j,-d*.5-.405,(bottom+top)/2),(.082,.042,top-bottom))
    services(trim,top+.54,kind,rand)
    if kind==4:
        for i in range(3):
            storey(trim,footprint(6-i,6-i,.77),top+2+i*.75,top+2.73+i*.75,'d7edf2' if i%2 else stripe)
        trim.tube('ff8475',(0,0,top+4),(0,0,top+11),.24,.056)
    if kind in (3,5):
        sign='HOTEL' if kind==3 else 'BAY'
        trim.box('393455',(0,-d/2,top+1.42),(7,.55,2.08),.15,steps=2)
        trim.box('e04b6f' if kind==3 else '128da6',(0,-d/2-.27,top+1.42),(6.74,.12,1.84))
        trim.text(WHITE,(0,-d/2-.35,top+1.42),sign,1.4)
    return trim,glass

sites=[[] for i in range(10)]
occupied=[(p[0],p[1],10*scale[0]) for p,_,scale in tower_sites]
occupied.extend((p[0],p[1],19*scale[0]) for p,_,scale in wheel_sites)
for k,x,y,h in [(3,-46,34,1.13),(5,-38,53,.93),(6,-58,14,.96)]:
    sites[k].append(((x,y,-12),.22,(1.2,1.2,h)))
    occupied.append((x,y,8.4))
lots=random.Random(85)
for row in range(3):
    for side in [-1,1]:
        for y in range(-44,3320,18+row*4):
            if side<0 and 5<y<170 and row<2:continue
            if y%860>510 and row<2:continue
            if row==0 and lots.random()<.21:continue
            factor=1+.17*row
            py=y+lots.uniform(-1.6,1.6)
            half=7.18*factor
            # Keep both ends of the podium on the lot around tight bends.
            edge=[side*shore(py+dy,side) for dy in [-half,0,half]]
            front=max(edge)+(7.6 if row==0 else streets[row-1]+7.2)+half
            back=min(edge)+streets[row]-.2-half if row<2 else front+8
            if front>back:continue
            px=side*(front+lots.uniform(0,min(back-front,2.6)))
            if any(abs(px-a)<half+r and abs(py-b)<half+r for a,b,r in occupied):continue
            occupied.append((px,py,half))
            kind=lots.choice([[1,3,5,7,9,0],[0,2,3,6,8,9],[0,2,4,6,8]][row])
            angle=lots.choice([0,0,pi/2])
            height=lots.uniform(.68,.94)+row*.24
            sites[kind].append(((px,py,-12),angle,(factor,factor,height)))
for k,locations in enumerate(sites):
    building_shell,panes=building(k)
    place(building_shell,'Block '+str(k),locations,'Masonry')
    place(panes,'Glazing '+str(k),locations,'CurtainWall')

def promenade_clear(s,c,d):
    return all(abs(shore(s,c)+c*d-a)>r+1.9 or abs(s-b)>r+1.9 for a,b,r in occupied)

place(street_tree(),'Quayside', [((shore(s,c)+c*5.8,s,-12),s,(1,1,1+.2*sin(s*.74)))
       for c in [-1,1] for s in range(-90,3280,9) if promenade_clear(s,c,5.8)],'Masonry')
bench=Model()
for i in range(4):
    bench.box('ce7f42',(i*.19,0,.53),(.16,2.6,.09))
for y in [-1,1]:
    bench.box('475571',(.28,y,.26),(.45,.15,.5))
    bench.box('475571',(.57,y,.71),(.08,.09,.72))
for z in [.79,1.02]:bench.box('ed9d5b',(.52,0,z),(.12,2.61,.18))
place(bench,'Bench', [((shore(s,c)+c*2.73,s,-12),direction(s)+(pi if c<0 else 0),(1,)*3)
      for c in [-1,1] for s in range(-86,3280,27) if promenade_clear(s,c,2.73)],'Masonry')
