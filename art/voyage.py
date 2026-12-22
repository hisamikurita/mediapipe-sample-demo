"""Blender travelling set for the two tunnels and the surf course."""
def include(name):
    source=HERE/(name+'.py')
    exec(compile(source.read_text(),str(source),'exec'),globals())
include('route')
include('surfboard')
coral='ff5434'
cream='fff4df'
cobalt='1556e8'
aqua='02e9ff'
rose='ff366f'
front=(pi/2,0,0)

# Linked parts can be instanced by the browser. The whole composition, down
# to the roll of each capsule, lives in the editable Blender file.
catalog={}
def place_part(name,build,pos,rot,size=1,material='Ceramic'):
    ob=catalog.get(name)
    if ob is None:
        m=Model(True)
        build(m)
        ob=m.save(name,material,pos)
        catalog[name]=ob
    else:
        ob=duplicate(ob,name,pos)
    ob.rotation_euler=rot
    ob.scale=(size,)*3

def mix(a,b,t):
    return tuple(x*(1-t)+y*t for x,y in zip(a,b))

def tube_point(s,r,a):
    return path(s,r*cos(a),3.15+r*sin(a))

def hoop(m,tint,r,t):
    m.ring(tint,(0,0,0),r,t,front,n=80,m=8)

def candy(m,c):
    m.tube(c,(0,0,-.85),(0,0,.85),.69,n=26)
    for sign in [-1,1]:
        m.egg(c,(0,0,sign*.85),(.69,)*3,n=24)
    m.tube(cream,(0,0,-.32),(0,0,.32),.703,n=26)
    m.ring('ffb46e',(0,0,.26),.7,.025,n=26,m=6)

def square(m,c):
    for k in range(4):
        a=k*pi/2
        m.box(c,(cos(a),0,sin(a)),(.28,.33,2.26),.138,(0,-a,0),steps=5)

def glass_cube(m):
    m.box('267bea',(0,0,0),(1.73,1.73,1.73),.12,steps=4)
    for i in range(3):
        for u in [-.82,.82]:
            for v in [-.82,.82]:
                a,b=[u,v],[u,v]
                a.insert(i,-.82)
                b.insert(i,.82)
                m.tube('cfffff',a,b,.038,n=6)

def tunnel(start,end,warm):
    tag='Peach' if warm else 'Azure'
    for s in range(start,end,60):
        skin=Model()
        rows=[]
        shades=[]
        for i in range(31):
            q=s+i*2
            row=[]
            for j in range(48):
                a=j*TAU/48
                row.append(tube_point(q,14.8+.26*cos(q*.46),a))
                value=.42+.21*cos(q*.46)+.18*sin(3*a-q*.108)+.18*sin(a)
                shades.append(mix(color('e98688' if warm else '090b53'),color('fffde7' if warm else '048dff'),value))
            rows.append(row)
        skin.skin(shades,rows,False)
        skin.save(tag+' shell '+str(s),'Portal')
        # Long helical tracks with gaps show speed without a strobe effect.
        brush=Model()
        for j in range(5):
            a0=j*TAU/5
            count=25 if j%2 else 31
            radius=12.3+.28*j
            c=[cobalt,coral,cream,coral,cobalt][j] if warm else [aqua,rose,'4071ff',aqua,'564ddd'][j]
            brush.stroke(c,[tube_point(s+2*i,radius+3*max(0,1-min(s+2*i-start,end-s-2*i)/32)**2,a0+(s+2*i)*.037) for i in range(count)],.47+.147*(j%3),9)
        brush.save(tag+' ribbons '+str(s),'Ceramic')
    for idx,s in enumerate(range(start,end+1,12)):
        margin=min(s-start,end-s)
        c=(cream if warm else aqua) if idx%4 else (coral if warm else rose)
        if margin>=12:
            place_part(tag+' orbit '+c,lambda m:hoop(m,c,11.6,.26),path(s,0,3.15),(0,0,direction(s)),
                       1+.085*sin(idx*1.37)+.21*max(0,1-margin/48),'Decals')
        for k in range(4):
            q=s+2.93*k
            if q>end:continue
            a=idx*.79+k*2.19
            pos=tube_point(q,rng.uniform(8.96,10.72),a)
            rot=(rng.uniform(-.64,.64),a*1.6,direction(s)+rng.uniform(-.76,.76))
            scale=rng.uniform(.72,1.54)
            c=rng.choice([cobalt,coral,cream] if warm else [cobalt,rose,'27cfff'])
            if warm and k==1:
                place_part('Lozenge '+c,lambda m:square(m,c),pos,rot,scale)
            elif warm and k==0:
                place_part('Orbit '+c,lambda m:hoop(m,c,1.03,.26),pos,rot,scale)
            elif not warm and k in (1,3):
                place_part('Ice',glass_cube,pos,rot,scale,'Prism')
            elif not warm and k==0:
                place_part('Candy '+c,lambda m:candy(m,c),pos,rot,scale)
            else:
                place_part('Pearl '+c,lambda m:m.egg(c,(0,0,0),(1,)*3,n=20),pos,rot,scale*.84)

tunnel(entry,sea_start,True)
tunnel(sea_end,exit_gate,False)
include('breakers')
publish('voyage',path(sea_start),24)
