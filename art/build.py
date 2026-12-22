"""Model the Tokyo Shift scenes in Blender, then publish web copies alongside them.

Run using Blender 5 in background mode. All distances are in metres.
The vehicle points along +Y. glTF's Y-up conversion maps forward to -Z.
"""
from pathlib import Path
from math import sin, cos, pi, atan, sqrt, copysign
from functools import lru_cache
import random
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "public" / "models"
TAU = 2*pi
INK = '302345'
TYRE = '191c26'
WHITE = 'fff9e8'
PINK = 'ff6887'
YELLOW = 'ffbd19'
TEAL = '32d8c4'
BLUE = '258ce5'
GLASS = '303568'
BLUSH = 'ff9c87'
COCOA = '743b41'
rng = random.Random(27)


@lru_cache(None)
def color(hexcode):
    def linear(n):
        x = int(n,16)/255
        return x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4
    return tuple(linear(hexcode[i:i+2]) for i in (0,2,4)) + (1,)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.view_settings.view_transform = 'Standard'


def group(name, pos=(0,0,0)):
    ob = bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(ob)
    ob.location = pos
    ob.empty_display_size = .25
    return ob


def duplicate(source,name,pos,angle=0,scale=(1,1,1)):
    ob = source.copy()
    ob.name=name
    bpy.context.collection.objects.link(ob)
    ob.location=pos
    ob.rotation_euler.z=angle
    ob.scale=scale
    return ob


def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=next(node for node in nodes if node.type=='BSDF_PRINCIPLED')
    attr=nodes.new("ShaderNodeVertexColor")
    attr.layer_name='Palette'
    attr.location=(-400,100)
    mat.node_tree.links.new(attr.outputs[0],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value={'Paint':.28,'Glass':.11,'Alloy':.22,'Candy':.42,'Lens':.2,
        'CurtainWall':.16,'Bay':.22,'Plush':.81,'Velvet':.68,'Onyx':.28,'Balloon lacquer':.31,
        'Upholstery':.68,'Windscreen':.08}.get(name,.77)
    if name=='Windscreen':
        shader.inputs['Alpha'].default_value=.32
        mat.diffuse_color=(.32,.73,.91,.32)
    shader.inputs['Metallic'].default_value={'Paint':.16,'Glass':.44,'Alloy':.84,'CurtainWall':.42}.get(name,0)
    if name in ('Paint','Glass','Lens'):
        shader.inputs['Coat Weight'].default_value=.93
        shader.inputs['Coat Roughness'].default_value=.13
    return mat


class Model:
    """A single editable mesh, with a painted palette, per moving or repeated part."""
    def __init__(self,rounded=False):
        self.rounded=rounded
        self.v=[]
        self.f=[]
        self.shades=[]
        self.smooth=[]

    def piece(self,verts,faces,tint,soft=False):
        base=len(self.v)
        self.v.extend(verts)
        self.f.extend(tuple(base+i for i in face) for face in faces)
        self.shades.extend([color(tint)]*len(verts) if isinstance(tint,str) else tint)
        self.smooth.extend([soft]*len(faces))

    def solid(self,bm,tint,pos,rot=(0,0,0),soft=False):
        mat=rot if isinstance(rot,Matrix) else Euler(rot).to_matrix()
        bm.verts.index_update()
        self.piece([tuple(mat@v.co+Vector(pos)) for v in bm.verts],
                   [[v.index for v in f.verts] for f in bm.faces],tint,soft)
        bm.free()

    def box(self,tint,pos,size,r=0,rot=(0,0,0),steps=3):
        if premium: steps+=2
        bm=bmesh.new()
        bmesh.ops.create_cube(bm,size=1)
        bmesh.ops.scale(bm,vec=size,verts=bm.verts[:])
        if r:
            if self.rounded:bm.normal_update()
            bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(r,min(size)*.49),segments=steps,
                            profile=.5 if self.rounded else 0,affect='EDGES')
        self.solid(bm,tint,pos,rot)

    def egg(self,tint,pos,scale,rot=(0,0,0),n=16):
        if premium and n>=16: n=round(n*1.5)
        bm=bmesh.new()
        bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=max(5,n//2),radius=1)
        bmesh.ops.scale(bm,vec=scale,verts=bm.verts[:])
        self.solid(bm,tint,pos,rot,True)

    def tube(self,tint,a,b,r,r2=None,n=12):
        if premium: n*=2
        delta=Vector(b)-Vector(a)
        bm=bmesh.new()
        bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=delta.length)
        self.solid(bm,tint,(Vector(a)+Vector(b))*.5,delta.to_track_quat('Z','Y').to_matrix())

    def ring(self,tint,pos,r,thick,rot=(0,0,0),a=0,b=TAU,n=32,m=8):
        if premium: n,m=n*2,m+4
        mat=Euler(rot).to_matrix()
        rows=[]
        for i in range(n+1):
            u=a+(b-a)*i/n
            row=[]
            for j in range(m):
                rad=r+thick*cos(TAU*j/m)
                row.append(mat@Vector((rad*cos(u),rad*sin(u),thick*sin(TAU*j/m)))+Vector(pos))
            rows.append(row)
        self.skin(tint,rows,False,True,True)

    def stroke(self,tint,points,radius,n=8):
        # Parallel transport gives a round, continuous reveal around panel corners.
        rows=[]
        points=[Vector(p) for p in points]
        axis=Vector((0,1,0))
        for i,p in enumerate(points):
            tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            if abs(axis.dot(tangent))>.99: axis=tangent.orthogonal()
            axis=(axis-axis.dot(tangent)*tangent).normalized()
            cross=tangent.cross(axis)
            rows.append([p+radius*(axis*cos(TAU*j/n)+cross*sin(TAU*j/n)) for j in range(n)])
        self.skin(tint,rows)

    def skin(self,tint,rows,cap=True,smooth=True,inside=False):
        count=len(rows[0])
        faces=[]
        for i in range(len(rows)-1):
            for j in range(count):
                a=i*count+j
                b=i*count+(j+1)%count
                faces.append([a,b,b+count,a+count])
        end=(len(rows)-1)*count
        if cap:
            faces.extend([list(reversed(range(count))),list(range(end,end+count))])
        if inside: faces=[f[::-1] for f in faces]
        self.piece([tuple(v) for row in rows for v in row],faces,tint,smooth)
        if cap:self.smooth[-2:]=[False,False]

    def badge(self,tint,pos,points,depth,bevel=0,rot=(pi/2,0,0)):
        bm=bmesh.new()
        face=bm.faces.new([bm.verts.new((x,y,-depth/2)) for x,y in points])
        geom=bmesh.ops.extrude_face_region(bm,geom=[face])['geom']
        bmesh.ops.translate(bm,verts=[v for v in geom if isinstance(v,bmesh.types.BMVert)],vec=(0,0,depth))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        if bevel:
            if self.rounded:bm.normal_update()
            bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=3,profile=.5 if self.rounded else 0,
                            affect='EDGES',clamp_overlap=True)
        self.solid(bm,tint,pos,rot)

    def star(self,tint,pos,r,depth,rot=(pi/2,0,0)):
        points=[(sin(i*pi/5)*r*(.54 if i%2 else 1),cos(i*pi/5)*r*(.54 if i%2 else 1)) for i in range(10)]
        self.badge(tint,pos,points,depth,min(.12*r,depth*.41),rot)

    def text(self,tint,pos,words,size,rot=(pi/2,0,0),*,weight=.016,spacing=1):
        font=bpy.data.curves.new('Type','FONT')
        font.body=words
        font.size=size
        font.align_x='CENTER'
        font.align_y='CENTER'
        font.offset=weight*size
        font.space_character=spacing
        font.extrude=min(.01,size*.026)
        font.resolution_u=4
        ob=bpy.data.objects.new('Type',font)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.update()
        temp=ob.to_mesh()
        bm=bmesh.new()
        bm.from_mesh(temp)
        self.solid(bm,tint,pos,rot)
        ob.to_mesh_clear()
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.curves.remove(font)

    def save(self,name,mat='Candy',pos=(0,0,0),parent=None):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        swatch=mesh.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='POINT')
        swatch.data.foreach_set('color',[c for col in self.shades for c in col])
        mesh.update()
        ob=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(ob)
        ob.parent=parent
        ob.location=pos
        mesh.materials.append(material(mat))
        return ob


def publish(name,viewpoint,zoom):
    if name=='racer' and not premium: name='traffic'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='VERTEX'
            space.shading.show_cavity=True
            space.overlay.show_overlays=False
            space.clip_end=5000
            space.region_3d.view_distance=zoom
            space.region_3d.view_location=viewpoint
            space.region_3d.view_rotation=Vector((.55,1,-.35)).to_track_quat('-Z','Y')
    bpy.context.view_layer.update()
    if name!='traffic':
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(name+'.blend')),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',
        export_yup=True,export_texcoords=False,export_normals=True,export_animations=False,
        export_vertex_color='MATERIAL',export_cameras=False,export_lights=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=18, export_draco_normal_quantization=12)
    print('EXPORTED',name,len(bpy.context.scene.objects),'objects')


if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for output in ('traffic','racer','buggy','bike','tandem','harbour','voyage','crew','orbit'):
        premium=output=='racer'
        name='garage' if output in ('buggy','bike','tandem') else 'racer' if output=='traffic' else output
        if selected and output not in selected:continue
        reset()
        script=HERE/(name+'.py')
        exec(compile(script.read_text(),str(script),'exec'))
