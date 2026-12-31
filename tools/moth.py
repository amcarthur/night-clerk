"""Blender 5 factory-startup background export. Run after packing the moth texture."""
import bpy
from pathlib import Path
from math import radians

root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
scene.frame_start=1
scene.frame_end=13

# A central thorax with flexible forewings, independent distal joints.
arm=bpy.data.armatures.new("Vesper")
obj=bpy.data.objects.new("Emperor",arm)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,x,z,parent=None):
    b=arm.edit_bones.new(name)
    b.head=(x,0,z)
    b.tail=(x,0,z+.4)
    if parent:
        b.parent=parent
    return b
root_bone=bone("Body",0,-.2)
for d,side in [(-1,"L"),(1,"R")]:
    b=bone("Wing."+side,d*.065,0,root_bone)
    bone("Tip."+side,d*.64,.08,b)
bpy.ops.object.mode_set(mode='OBJECT')
img=bpy.data.images.load(str(root/'art'/'wing.png'))
ratio=img.size[1]/img.size[0]
verts=[]
uv=[]
faces=[]
for j in range(9):
    for i,x in enumerate([-1,-.82,-.64,-.35,-.115,-.065,0,.065,.115,.35,.64,.82,1]):
        y=j/8
        verts.append((x,.09*abs(x)**2-.034*(1-x*x)*(1-abs(y-.5)*2),(2*y-1)*ratio))
        uv.append(((x+1)/2,y))
        n=len(verts)-1
        if i and j:
            faces.append((n-14,n-13,n,n-1))
mesh=bpy.data.meshes.new('Silk')
mesh.from_pydata(verts,[],faces)
mesh.update()
layer=mesh.uv_layers.new(name='UVMap')
for loop in mesh.loops:
    layer.data[loop.index].uv=uv[loop.vertex_index]
body=bpy.data.objects.new("Moth",mesh)
scene.collection.objects.link(body)
body.parent=obj
for b in arm.bones:
    body.vertex_groups.new(name=b.name)
for i,(x,_,_) in enumerate(verts):
    side='L' if x<0 else 'R'
    name='Body' if abs(x)<=.065 else ('Tip.' if abs(x)>.64 else 'Wing.')+side
    body.vertex_groups[name].add([i],1,'REPLACE')
body.modifiers.new('Flight','ARMATURE').object=obj
mat=bpy.data.materials.new('Ocelli')
mat.use_nodes=True
mat.surface_render_method='DITHERED'
tree=mat.node_tree
bsdf=tree.nodes.get('Principled BSDF')
tex=tree.nodes.new('ShaderNodeTexImage')
tex.image=img
tex.interpolation='Closest'
tree.links.new(tex.outputs[0],bsdf.inputs['Base Color'])
tree.links.new(tex.outputs[1],bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value=1
mesh.materials.append(mat)
for f,angle,lag,roll in [(1,-22,18,-3),(3,15,-24,0),(6,68,-12,4),(8,48,20,2),(11,-12,31,-2),(13,-22,18,-3)]:
    for p in obj.pose.bones:
        p.rotation_mode='XYZ'
        if p.name=='Body':
            p.rotation_euler.y=radians(roll)
        else:
            p.rotation_euler.y=radians((angle if p.name.startswith('Wing') else lag)*(1 if p.name.endswith('R') else -1))
        p.keyframe_insert('rotation_euler',frame=f)
obj.animation_data.action.name="flight"
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Emperor.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'emperor.glb'),export_format='GLB',export_animations=True,export_apply=False,export_force_sampling=True)
