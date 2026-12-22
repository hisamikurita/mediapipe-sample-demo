from math import tanh, exp
import json

course=json.loads((HERE/'course.json').read_text())
forks=course['forks']
widths=course['road']
lane=widths['lane']

# Lateral metres from the centre seam (not the horizontal fork offset).
# Match roadEdgeAt() in track.ts. The join never changes the driving line.
def road_edge(s):
    for fork in forks:
        t=min(1,(s-fork['start']+widths['approach'])/(widths['approach']+widths['flare']),
                (fork['end']-s+widths['merge'])/(widths['merge']+widths['flare']))
        if t>0:
            return widths['halfWidth']+(widths['branchWidth']-widths['halfWidth'])*t*t*(3-2*t)
    return widths['halfWidth']

# The existing cross-section was drawn with the outer wall at 5.7 m.
# Grow its driving surface while keeping trim, kerbs and scenery life-size.
def roadside(s,x):
    return x+(road_edge(s)-5.7)*(1 if x>0 else -1 if x<0 else 0)

def section_x(s,x):
    if abs(x)>=5:return roadside(s,x)
    return x*(road_edge(s)-.7)/5

def split(s):
    for fork in forks:
        if fork['start']<s<fork['end']:return fork

def deck(s,side):
    fork=split(s)
    if not fork or not side:return 0,0
    t=pi*(s-fork['start'])/(fork['end']-fork['start'])
    ease=sin(t)**2
    shift=fork['spread']*ease*(side+fork['skew']*cos(t))
    lift=fork['rise'] if side==fork['high'] else -fork['dip']
    return shift,lift*ease

# sin^4 gives each sweep zero slope and zero curvature at both seams.
def sweep(s,order=0,axis="offset"):
    for turn in course['curves']:
        if turn['start']<s<turn['end']:
            w=pi/(turn['end']-turn['start'])
            t=(s-turn['start'])*w
            d=turn[axis]
            if order==2:return 2*d*w*w*(cos(2*t)-cos(4*t))
            if order==1:return d*w*sin(2*t)*(1-cos(2*t))
            return d*sin(t)**4
    return 0

def curvature(s):
    return sweep(s,2)-35/116**2*sin(s/116)+13/66**2*sin(s/66)+8/31**2*cos(s/31)

trip=course['voyage']
entry,sea_start,sea_end,exit_gate=[trip[k] for k in ('entry','sea','shore','exit')]

def swell(s):
    if not sea_start<s<sea_end:return 0
    u=min(1,(s-sea_start)/52,(sea_end-s)/52)
    return (u*u*(3-2*u))*(1.47*sin(s/16)+.32*sin(s/7.7))

def path(s,x=0,h=0,side=0):
    center=sweep(s)+35*sin(s/116)-13*sin(s/66)+8*(1-cos(s/31))
    yaw=direction(s)
    bank=-.09*tanh(100*curvature(s))*(1-exp(-s*s/1600))
    dx,dz=deck(s,side or (1 if x>0 else -1 if x<0 else 0))
    x+=dx
    h+=dz+swell(s)+sweep(s,axis='crest')
    return (center+x*cos(yaw),s+x*sin(yaw),4.3*sin(s/96)-2.3*sin(s/45)+4.8*(1-cos(s/54))+bank*x+h)

def direction(s):
    return -atan(sweep(s,1)+35/116*cos(s/116)-13/66*cos(s/66)+8/31*sin(s/31))

def ribbon(model,s,e,x,y,u,v,tint,step=1,side=0,section=False):
    count=max(1,round((e-s)/step))
    side=side or (1 if x+u>0 else -1)
    rows=[]
    for i in range(count+1):
        q=s+(e-s)*i/count
        a,b=(section_x(q,x),section_x(q,u)) if section else (x,u)
        rows.extend([path(q,a,y,side),path(q,b,v,side)])
    model.piece(rows,[(j,j+1,j+3,j+2) for j in range(0,2*count,2)],tint,True)

def road_strip(model,s,e,x,y,u,v,tint,step=1):
    ribbon(model,s,e,x,y,u,v,tint,step,section=True)

def quad(model,tint,*coords):
    model.piece([path(*p) for p in coords],[(0,1,2,3)],tint)
