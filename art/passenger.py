"""The passenger leans out on the left, clear of the rider and the heart cord."""
buddy=group('Passenger',(0,-.578,1.034))
buddy.parent=body
face=group('PassengerHead',(-.267,0,.607))
face.parent=buddy
biscuit='f7ae54'
honey='bd6237'
cream='fff2d3'
# A padded grab bar spans both paws, with an alloy stay down to the saddle.
chrome.stroke(steel,[(-.235,-.325,.908),(-.235,-.293,1.148),(-.209,-.293,1.187),
                    (.126,-.293,1.187),(.162,-.293,1.148),(.162,-.325,.908)],.022,12)
trim.tube(dark,(-.39,-.293,1.189),(.238,-.293,1.189),.029,n=18)
jacket=Model()
jacket.egg(biscuit,(-.075,0,.208),(.205,.172,.27),(0,-.28,0),n=32)
for s in (-1,1):
    seated_leg(jacket,biscuit,s,rear_sole-buddy.location.z,.104,.81)
    jacket.egg(biscuit,(-.082+s*.194,.126,.221),(.079,.192,.082),(-.36,0,-s*.38))
    jacket.egg(cream,(-.082+s*.257,.285,.155),(.082,.076,.071))
jacket.egg('eb3e45',(-.136,0,.334),(.26,.226,.094),(0,-.27,0),n=26)
jacket.stroke('eb3e45',[(-.26,-.125,.35),(-.392,-.251,.285),(-.47,-.412,.27),(-.572,-.505,.319)],.06,14)
jacket.save('Passenger on pillion','Plush',parent=buddy)
fur=Model()
eyes=Model()
fur.egg(biscuit,(0,0,0),(.367,.306,.32),n=40)
for s in [-1,1]:
    fur.egg(biscuit,(s*.265,.012,.228),(.127,.09,.127),n=26)
    fur.egg(honey,(s*.265,.067,.23),(.086,.052,.086),n=22)
    eyes.egg('2b1826',(s*.128,.282,.009),(.027,.023,.036))
    eyes.egg(WHITE,(s*.128-.006,.304,.022),(.006,.006,.006),n=8)
    fur.egg('ff8574',(s*.2,.253,-.061),(.047,.016,.025),(0,0,-s*.42))
fur.egg(cream,(0,.282,-.076),(.141,.075,.094),n=26)
eyes.egg('45202d',(0,.355,-.048),(.04,.02,.025))
eyes.stroke('643437',[(0,.357,-.057),(0,.357,-.093),(.032,.354,-.096)],.006)
fur.save('Biscuit bear','Plush',parent=face)
eyes.save('Biscuit expression','Onyx',parent=face)
