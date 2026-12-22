"""Inspect the saved modelling scenes in an isolated instance of Blender."""
from pathlib import Path
import bpy
import bmesh
import sys
from mathutils.bvhtree import BVHTree
from mathutils import Vector, Quaternion
from collections import Counter

here=Path(__file__).resolve().parent
print("Blender",bpy.app.version_string,"export",bpy.ops.export_scene.gltf.poll())
print("GLB settings",[prop.identifier for prop in bpy.ops.export_scene.gltf.get_rna_type().properties if 'draco' in prop.identifier])
selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for scene_name in selected or ('racer','buggy','bike','tandem','harbour','voyage','crew','orbit'):
    bpy.ops.wm.open_mainfile(filepath=str(here/(scene_name+'.blend')),load_ui=False)
    parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
    meshes={o.data for o in parts}
    print(scene_name, len(parts), 'objects',len(meshes),'meshes',sum(len(m.loop_triangles) for m in meshes),'triangles')
    print("materials",sorted({m.materials[0].name for m in meshes}))
    if scene_name in ('bike','racer'):
        palm=bpy.context.scene.objects['DriverPawR'].data
        assert palm==bpy.context.scene.objects['DriverPawL'].data
        bm=bmesh.new()
        bm.from_mesh(palm)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
        assert len(bm.verts)-len(bm.edges)+len(bm.faces)==2
        bm.free()
        assert list(palm.shape_keys.key_blocks.keys())==['Grip','Uncurl','Release']
        print('Closed palm shell',scene_name,len(palm.vertices))
    boxes={}
    for o in parts:
        points=[o.matrix_world@Vector(p) for p in o.bound_box]
        boxes[o]=[(min(c),max(c)) for c in zip(*points)]
    trees={}
    def tree(o):
        if o not in trees:
            trees[o]=BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])
        return trees[o]
    # A stationary overlap audit misses contact at full steering lock.
    # Sample the same steering axis as VehicleModel, in Blender coordinates.
    if scene_name in ('bike','tandem'):
        objects=bpy.context.scene.objects
        fork=objects['Fork']
        guard=objects['Front mudguard']
        fixed=[objects[n] for n in ('Frame','Coachwork','Polished metal','Air cooled twin','RiderPawL','RiderPawR')]
        mode=fork.rotation_mode
        fork.rotation_mode='QUATERNION'
        for i in range(-5,6):
            fork.rotation_quaternion=Quaternion(Vector((0,-.254,.703)),i*.23/5)
            bpy.context.view_layer.update()
            trees.pop(guard,None)
            for part in fixed:
                if tree(guard).overlap(tree(part)):
                    raise ValueError(f'{scene_name} front mudguard touches {part.name} at steering {i/5}')
        fork.rotation_quaternion.identity()
        fork.rotation_mode=mode
        bpy.context.view_layer.update()
        trees.clear()
        print('Mudguard clear',scene_name)
    pairs=Counter()
    # Sweep along the track. Once an object leaves the active interval there
    # is no need to retain a BVH for every linked copy of a detailed tree.
    parts.sort(key=lambda obj:boxes[obj][1][0])
    linked={}
    def label(part):
        name=part.name.split('.')[0]
        return name if scene_name!='harbour' else name.split(' ')[0]
    for i,a in enumerate(parts):
        for j in range(i+1,len(parts)):
            b=parts[j]
            if boxes[b][1][0]>boxes[a][1][1]:break
            # Sky is camera-relative at runtime, so its local coordinates
            # cannot be compared to the physical course.
            if any(o.parent and o.parent.name in ('Sky','Celestial') for o in (a,b)):continue
            if any(x2<y1 or y2<x1 for (x1,x2),(y1,y2) in zip(boxes[a],boxes[b])):continue
            if a.matrix_world==b.matrix_world:
                key=(a.data,b.data)
                if key not in linked:linked[key]=bool(tree(a).overlap(tree(b)))
                hit=linked[key]
            else:
                hit=bool(tree(a).overlap(tree(b)))
            if hit:
                pairs[tuple(sorted((label(a),label(b))))]+=1
        trees.pop(a,None)
    print('Intersections',sum(pairs.values()),pairs.most_common())
    if scene_name not in ('harbour','voyage'):
        for o in parts:print('part',o.name,len(o.data.loop_triangles),[round(z,3) for z in o.dimensions])
