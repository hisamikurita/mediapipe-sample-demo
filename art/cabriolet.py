"""Open cockpit for the player's Honey. All coordinates are in metres, +Y forward."""

# The last ring in the body loft becomes the lip of a real opening.
shell.f.pop()
shell.smooth.pop()
def section(row):
    return [profile(row,i*TAU/128) for i in range(128)]

shell.skin(YELLOW,[section(row) for row in [
    (1.045,.75,1.24,0),(1.058,.744,1.036,-.056),(1.063,.731,.925,-.078)
]],cap=False)
cabin=Model(rounded=True)
cabin.skin('38283c',[section(row) for row in [
    (1.063,.731,.925,-.078),(1.056,.709,.90,-.078),(.997,.697,.89,-.078),
    (.59,.635,.822,-.078),(.53,.576,.762,-.078)
]],cap=False)
cabin.box('302539',(0,-.08,.49),(1.25,1.54,.09))
for row,tint,r,part in [
    ((1.066,.746,.955,-.078),'e6ded7',.018,alloy),
    ((1.062,.715,.91,-.078),'281f32',.021,cabin)]:
    part.stroke(tint,section(row)+[profile(row,0)],r,n=6)

# Piped oxblood bucket seat, recessed dash, padded sides and a separate wheel.
cabin.box('8e343a',(0,-.14,.718),(.955,.816,.196),.084,steps=1)
cabin.box('81333c',(0,-.565,1.031),(.977,.211,.63),.101,(-.106,0,0),steps=2)
cabin.box('d7604b',(0,-.48,1.024),(.667,.152,.58),.073,(-.106,0,0),steps=1)
cabin.stroke('ffd992',[(x,-.687-.106*(z-1.128),z) for x,z in [
    (-.414,1.08),(-.414,1.229),(-.401,1.256),(-.366,1.273),(.366,1.273),
    (.401,1.256),(.414,1.229),(.414,1.08)]],.009,n=7)
alloy.ring('e7b15c',(0,-.687,1.128),.034,.009,(pi/2,0,0),n=14,m=5)
for side in (-1,1):
    cabin.box('bd4b3e',(side*.43,-.42,1.046),(.208,.32,.582),.1,(-.114,0,side*.18),steps=2)
    cabin.stroke('ffd990',[(side*.449,-.519,.85),(side*.449,-.57,1.23),
                            (side*.426,-.56,1.309),(side*.375,-.454,1.328)],.012,n=7)
    cabin.box('863a40',(side*.636,-.066,.978),(.12,1.21,.119),.05,steps=1)
    alloy.box('dcddea',(side*.636,-.08,1.034),(.068,.228,.021),.009,steps=1)
cabin.box('271e32',(0,.72,.949),(1.215,.377,.25),.109,steps=2)
cabin.tube('312942',(0,.631,.92),(0,.335,1.135),.076,n=10)
wheel_center=(0,.33,1.135)
grip=group('PatchyGrip',wheel_center)
grip.parent=body
rim=Model()
rim.ring('2c2032',wheel_center,.246,.031,(pi/2-.27,0,0),n=24,m=5)
for x,z in [(-.227,0),(.227,0),(0,-.226)]:
    rim.tube('c5c6d0',wheel_center,(x,.33+z*.27,1.135+z),.024,n=7)
rim.tube('ffd544',(0,.293,1.135),(0,.36,1.135),.085,n=14)
rim.save('Cockpit wheel','Upholstery',-Vector(wheel_center),grip)
# Grommets and belts rolled over the padded seat, seen from the chase camera.
for s in [-1,1]:
    cabin.box('261e29',(s*.236,-.69,1.18),(.218,.032,.083),.015,steps=2)
    cabin.box('b6251c',(s*.236,-.709,1.15),(.136,.021,.109),.009,steps=1)
    alloy.box('c4bab1',(s*.236,-.72,1.14),(.151,.014,.026),.006,steps=1)
    for k in [-1,1]:
        cabin.box('fcaa77',(s*.236+k*.051,-.721,1.174),(.006,.003,.046))
    # Swept wipers parked at the foot of the glass.
    alloy.stroke('61737f',[(s*.5,.869,1.06),(s*.391,.893,1.115),(s*.261,.89,1.12)],.011)
    gasket.stroke('1c2025',[(s*.07,.875,1.122),(s*.286,.863,1.122),(s*.532,.822,1.111)],.012)
cabin.save('Leather cockpit','Upholstery',parent=body)

# A bowed laminated screen with a cream top rail.
pane=Model()
def windscreen(t,h):
    return (t*(.813-.072*h),.895-.19*h-.123*t*t,1.029+h*(.407-.047*t*t))
top=[windscreen(i/24,1) for i in range(-24,25)]
bottom=[windscreen(i/24,0) for i in range(-24,25)]
pane.piece(bottom+top,[(i,i+49,i+50,i+1) for i in range(48)],'93d2ee',True)
pane.save('Windshield','Windscreen',parent=body)
trim.stroke(WHITE,top,.026)
gasket.stroke('2d2636',bottom,.031)
for side in (-1,1):
    shell.stroke(YELLOW,[windscreen(side,0),windscreen(side,1)],.056,n=12)
    alloy.stroke('dbdcea',[windscreen(side*.934,0),windscreen(side*.934,1)],.012,n=8)
