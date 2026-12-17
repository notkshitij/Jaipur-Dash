import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const up=new T.Vector3(0,1,0)
// Transient joint coordinates are copied into the rig before the next frame.
const vectors=Array.from({length:52},()=>new T.Vector3())
let cursor=0
function V(x=0,y=0,z=0){return vectors[cursor++].set(x,y,z)}
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
const wrap=(x,n)=>((x%n)+n)%n
const stride=187
const stance=14
const pixels=220*1.1/2.08
const pitch=Math.atan2(1.61,7),cos=Math.cos(pitch),sin=Math.sin(pitch)

function segment(part,start,end){
  const axis=V().copy(end).sub(start)
  part.position.copy(start)
  part.scale.y=axis.length()
  part.quaternion.setFromUnitVectors(up,axis.normalize())
}

// Solve a two-link chain with a forward-facing knee and a slight outward bend.
function kneeFor(hip,ankle,side){
  const axis=V().copy(ankle).sub(hip)
  const half=axis.length()/2
  axis.normalize()
  const pole=V(side*.14,0,-1)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  return V().copy(hip).lerp(ankle,.5).addScaledVector(pole,Math.sqrt(Math.max(0,.405**2-half**2)))
}

const kitPromise=new T.TextureLoader().loadAsync('assets/kit.png').then(map=>{
  map.colorSpace=T.SRGBColorSpace
  return map
}).catch(()=>null)

export async function createRunner(officer=false){
  const {scene}=await new GLTFLoader().loadAsync('assets/models/runner-rig.glb')
  const parts=Object.fromEntries(scene.children.map(o=>[o.name,o]))
  // Tailor the existing rig in bind space. Keep joint endpoints unchanged.
  for(const part of scene.children)part.traverse(mesh=>{
    if(!mesh.isMesh)return
    const geo=mesh.geometry, pos=geo.attributes.position
    const name=mesh.material.name
    const head=part===parts.torso&&['Umber','Espresso'].includes(name)
    const cloth=['Lagoon','Hood','Midnight twill'].includes(name)
    if(!head&&!cloth)return
    const colors=[]
    for(let i=0;i<pos.count;i++){
      let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      if(head){
        pos.setXYZ(i,x*.84,.49+(y-.49)*.90,(z+.17)*.87-.17)
        continue
      }
      const body=part===parts.torso
      const angle=Math.atan2(x,z)
      const fold=Math.sin(y*(body?86:36)+2.4*Math.sin(angle*2+y*4)+angle)
      const weight=body?1-smooth((y-.12)/.32):Math.sin(Math.PI*smooth(y))
      const radius=(body?1:/arm/i.test(part.name)?.84:.94)+fold*weight*.036
      pos.setXYZ(i,x*radius,y,z*radius)
      const shade=.93+weight*fold*.14-(body&&name==='Lagoon'?.29*smooth((y-.32)/.12):0)
      colors.push(shade,shade,shade)
    }
    if(cloth){
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      mesh.material.vertexColors=true
      mesh.material.roughness=.92
      geo.computeVertexNormals()
    }
  })
  const fabric=[]
  scene.traverse(mesh=>{
    if(mesh.isMesh && ['Lagoon','Hood','Rib knit'].includes(mesh.material.name))
      fabric.push([mesh.material,mesh.material.color.clone()])
  })
  const kit=officer?null:await kitPromise
  const clothes=[]
  if(kit)for(const part of scene.children)part.traverse(mesh=>{
    if(!mesh.isMesh)return
    const name=mesh.material.name
    const hair=name==='Espresso',pants=name==='Midnight twill'
    const jacket=name==='Lagoon'||name==='Hood'
    if(!hair&&!pants&&!jacket)return
    const geo=mesh.geometry
    geo.computeBoundingBox()
    const box=geo.boundingBox,pos=geo.attributes.position
    const uv=[]
    const torso=part===parts.torso&&jacket
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i)
      const u=torso?.5+x/.48:(x-box.min.x)/(box.max.x-box.min.x)
      const v=torso?y/.59:(y-box.min.y)/(box.max.y-box.min.y)
      uv.push((pants||(!torso&&jacket)?.5:0)+.012+.476*T.MathUtils.clamp(u,0,1),
        (pants||torso?.5:0)+.012+.476*T.MathUtils.clamp(v,0,1))
    }
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const detailed=mesh.material.clone()
    detailed.map=kit
    detailed.color.setScalar(hair?.78:1.3)
    detailed.roughness=.78
    if(jacket)clothes.push([mesh,mesh.material,detailed])
    else mesh.material=detailed
  })
  const bun=new T.Group(),turban=new T.Group()
  function ball(group,x,y,z,w,h,d,color){
    const mesh=new T.Mesh(new T.SphereGeometry(1,18,12),new T.MeshStandardMaterial({color}))
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);group.add(mesh)
    return mesh
  }
  ball(bun,0,.89,-.041,.106,.11,.098,0x301927)
  ball(bun,0,.84,-.047,.1,.025,.095,0xffc244)
  for(let i=0;i<4;i++)ball(bun,.015*(i%2),.746-i*.062,-.012,.061-i*.006,.055,.05,0x31191c)
  for(let i=0;i<4;i++){
    const roll=ball(turban,0,.785+i*.042,-.17,.185-i*.006,.088,.185,i%2?0xfc8730:0xe62f46)
    roll.rotation.z=i%2?.26:-.23
  }
  ball(turban,.11,.84,-.015,.052,.068,.045,0xffd453)
  parts.torso.add(bun,turban)
  if(officer){
    ball(parts.torso,0,.834,-.175,.148,.085,.18,0xb38955)
    ball(parts.torso,0,.79,-.17,.148,.035,.18,0x292437)
    ball(parts.torso,0,.06,0,.215,.045,.17,0x392525)
    scene.traverse(o=>{
      if(!o.isMesh)return
      const color={'Lagoon':0xcfaa72,'Hood':0xc59e66,'Rib knit':0x60462d,'Midnight twill':0x957149,'Canvas':0x302827}[o.material.name]
      if(color)o.material.color.setHex(color)
    })
  }
  // A contoured running vest, piping and reflective tabs follow the rib cage.
  const vest=new T.Group()
  if(!officer){
    parts.torso.add(vest)
    ball(vest,0,.244,.139,.132,.173,.063,0x162033)
    ball(vest,0,.241,.169,.105,.14,.044,0x35475b)
    for(const side of [-1,1]){
      ball(vest,side*.113,.30,.128,.026,.184,.035,0x212333).rotation.z=-side*.21
      ball(vest,side*.066,.24,.208,.009,.064,.005,0xc7e0db).rotation.z=-side*.29
      ball(parts.torso,side*.116,.68,-.17,.022,.042,.026,0x9d5433)
    }
    ball(vest,0,.18,.211,.038,.012,.006,0xffa732)
  }
  for(const group of [bun,turban]){
    group.scale.setScalar(.85)
    group.position.set(0,.083,-.025)
  }
  let equipped
  function dress(){
    if(officer){bun.visible=turban.visible=false;return}
    const {runner,outfit}=window.runnerStyle
    if(equipped===runner+outfit)return
    equipped=runner+outfit
    const detailed=kit&&outfit==='Lagoon'
    vest.visible=!detailed
    for(const [mesh,plain,texture] of clothes)mesh.material=detailed?texture:plain
    bun.visible=runner==='Meera';turban.visible=runner==='Veer'
    const shade={Gulabi:0xe82868,Marigold:0xff931a,Indigo:0x5847ea}[outfit]
    for(const [material,base] of fabric){
      material.color.copy(base)
      if(shade)material.color.setHex(shade).multiplyScalar(material.name==='Rib knit'?.42:1)
    }
  }
  dress()
  const camera=new T.OrthographicCamera(-.78,.78,1.04,-1.04,.1,20)
  camera.position.set(0,2.45,7)
  camera.lookAt(0,.84,0)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  renderer.setSize(324,432)
  function lamp(x,y,z,color,power){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  lamp(-2,1.4,.1,0xffab70,4.2)
  lamp(2,1,.6,0xffce98,1.55)
  lamp(0,2,3,0xe9f0ff,.72)
  scene.add(new T.HemisphereLight(0xfff6ef,0xbac1e0,1.03))

  const chaiLamp=new T.PointLight(0xffaa56,0,10)
  scene.add(chaiLamp)

  // Compile the lit rig and upload its buffers while the start screen loads.
  renderer.render(scene,camera)

  // Render-only state. No interpolation of the lane centre or jump trajectory.
  let lastPhase=0,last=0,lane=1,bank=0,turn=0,turnStart=-Infinity,turnFrom=0
  let airborne=false,landing=-Infinity,origin=0
  function animate(ctx,shadow,distance,seconds,currentLane,player,travel,trackSlope,lift,stallLight){
    dress()
    cursor=0
    if(distance<=0||distance<last){
      lane=1;bank=turn=turnFrom=origin=lastPhase=0
      turnStart=landing=-Infinity
      airborne=false
    }
    // Blend a steady cadence with distance so top speed lengthens the
    // stride instead of making the legs spin faster and faster.
    const clock=.39*distance+.61*389*seconds
    const travelled=Math.max(0,clock-lastPhase)
    lastPhase=clock
    last=distance
    if(currentLane!==lane){
      turnFrom=bank
      turn=Math.sign(currentLane-lane)
      turnStart=distance
      lane=currentLane
    }
    const age=distance-turnStart
    bank=T.MathUtils.lerp(turnFrom,turn,smooth(age/20))*(1-smooth((age-21)/57))
    const jumping=player.jumpHeight>0
    if(airborne&&!jumping&&!player.isSliding){
      landing=distance
      origin=clock+stance
    }
    airborne=jumping
    const hit=distance-landing
    const absorb=jumping||player.isSliding?0:smooth(hit/16)*(1-smooth((hit-16)/42))
    // Unfold toward the same support leg that will meet the road. The
    // fully tucked apex hides the change of phase, regardless of takeoff.
    const phase=jumping&&player.jumpVelocity<0
      ?stride-stance-player.jumpHeight*.55
      :wrap(clock-origin,stride)
    const angle=phase*2*Math.PI/stride
    const tuck=smooth(player.jumpHeight/91)
    const hipY=.827-.026*Math.cos(2*angle-.22)*(1-tuck)-.109*absorb
    const pivot=V(-.016*Math.cos(angle-.18)*(1-tuck),hipY,0)
    const slide=player.isSliding
    const lower=slide?smooth((player.slideDuration-player.slideTimer)/.105)*smooth(player.slideTimer/.14):0
    // Turn the hips across the track so the extended leg reads in rear view.
    scene.rotation.y=.59*lower
    pivot.lerp(V(0,.175,-.09),lower)
    const torso=parts.torso
    torso.position.copy(pivot)
    torso.rotation.set(-.19-.12*absorb+.027*Math.cos(2*angle-.45),.17*Math.sin(angle-.12)*(1-tuck),-.14*bank+.018*Math.cos(angle)*(1-tuck),'ZXY')
    torso.rotation.x=T.MathUtils.lerp(torso.rotation.x,1.01,lower)
    torso.rotation.y*=1-lower
    torso.rotation.z=T.MathUtils.lerp(torso.rotation.z,.09,lower)
    parts.pelvis.position.copy(pivot)
    parts.pelvis.rotation.set(0,-.14*Math.sin(angle)*(1-tuck),.05*Math.cos(angle)*(1-tuck))
    let planted=0
    parts.pelvis.rotation.x=.62*lower
    for(const side of [-1,1]){
      const key=side<0?'L':'R'
      const d=wrap(phase+(side>0?stride/2:0)+stance,stride)-stance
      const swing=side*Math.sin(angle-.10)
      const hip=V().copy(pivot).add(V(side*.092,0,.024).applyQuaternion(parts.pelvis.quaternion))
      // Follow one point of the scrolling road under the shoe. During flight
      // return it forward in an arc, easing out of and into the stance.
      const f=Math.max(0,(d-stance)/(stride-2*stance))
      // Count a contact even if the frame missed the start of stance.
      const crossed=d+stance<travelled && travelled<stride/2
      if(!jumping&&!slide&&(f===0||crossed))planted=side
      const ground=f===0?d:stance+5*Math.sin(Math.PI*2*f)-2*stance*smooth(f)
      const ratio=1/(1-.446*travel*ground)
      const dy=900*.446*(ratio-1)
      const z=.026*ground
      const dx=(trackSlope*dy/pixels+side*.137*ratio)
      const swingLift=Math.sin(Math.PI*f)
      const heel=swingLift*(.35+.21*Math.sin(2*Math.PI*f))
      const ankle=V(dx,.107+(sin*z-dy/pixels)/cos+heel,z)
      const foot=parts['shoe'+key]
      ankle.lerp(side<0?V(-.167,.52,.011):V(.153,.389,.294),tuck)
      ankle.lerp(side<0?V(-.176,.115,-.85):V(.30,.11,-.58),lower)
      const knee=kneeFor(hip,ankle,side)
      knee.lerp(side<0?V(-.218,.755,-.334):V(.197,.508,-.095),tuck)
      knee.lerp(side<0?V(-.147,.268,-.465):V(.27,.425,-.32),lower)
      segment(parts['thigh'+key],hip,knee)
      segment(parts['shin'+key],knee,ankle)
      foot.position.copy(ankle)
      foot.rotation.set(T.MathUtils.lerp(-heel*3.3,side<0?-1.18:-1.42,tuck),-side*.12,0)
      foot.rotation.x=T.MathUtils.lerp(foot.rotation.x,.79,lower)
      if(!jumping&&!slide&&heel<.13){
        ctx.save()
        ctx.translate(dx*pixels,dy)
        ctx.scale(1,.29)
        ctx.globalAlpha=1-smooth(heel/.13)
        shadow(0,0,18,'#100b22ef')
        ctx.restore()
      }
      const shoulder=V(side*.185,.456,-.097).applyQuaternion(torso.quaternion).add(pivot)
      // Rotate fixed-length links. The hand trails the elbow on reversal.
      const drive=.22+.78*swing
      const bend=.38-.85*side*Math.sin(angle-.32)
      const elbow=V(side*(.25+.025*swing),1.315-.285*Math.cos(drive),-.097+.285*Math.sin(drive))
      const wrist=V(side*(.232+.065*swing),elbow.y+.263*Math.sin(bend),elbow.z-.263*Math.cos(bend))
      elbow.lerp(side<0?V(-.398,1.279,.13):V(.397,1.44,-.267),tuck)
      wrist.lerp(side<0?V(-.512,1.171,-.064):V(.39,1.667,-.34),tuck)
      for(const joint of [elbow,wrist]){
        joint.y-=.859
        joint.applyQuaternion(torso.quaternion).add(pivot)
      }
      // Draw the outside arm closer to the ribs on the two edge lanes.
      if(side===lane-1){
        elbow.x=side*Math.min(.293,side*elbow.x)
        wrist.x=side*Math.min(.3,side*wrist.x)
      }
      elbow.lerp(V(side*.36,.19,.38),lower)
      wrist.lerp(V(side*.43,.075,.61),lower)
      segment(parts['arm'+key],shoulder,elbow)
      segment(parts['forearm'+key],elbow,wrist)
    }
    chaiLamp.position.set(stallLight.x,1.95-lift/100,stallLight.z)
    chaiLamp.intensity=stallLight.power
    renderer.render(scene,camera)
    ctx.save()
    ctx.translate(0,-lift)

    ctx.drawImage(renderer.domElement,-90.75,-216.7,181.5,242)
    ctx.restore()
    return planted
  }

  if(!officer){
    for(const [mesh,plain] of clothes)mesh.material=plain
    const atlas=document.createElement('canvas')
    atlas.width=80*16;atlas.height=160*3
    const ctx=atlas.getContext('2d')
    vest.visible=false
    renderer.setSize(120,160)
    for(let row=0;row<3;row++){
      bun.visible=row===1;turban.visible=row===2
      for(const [mat] of fabric)mat.color.setHex([0x963e35,0x247a70,0xd89950][row])
      for(let frame=0;frame<16;frame++){
        cursor=0
        const a=frame*Math.PI/8
        const hip=V(.023*Math.sin(a),.849-.021*Math.cos(2*a),0)
        parts.torso.position.copy(hip)
        parts.torso.rotation.set(-.045,.11*Math.cos(a),-.025*Math.sin(a))
        parts.pelvis.position.copy(hip)
        parts.pelvis.rotation.y=-.09*Math.cos(a)
        for(const side of [-1,1]){
          const key=side<0?'L':'R',swing=side*Math.cos(a)
          const root=V(side*.092,0,0).add(hip)
          const ankle=V(side*.099,.10+.106*Math.max(0,side*Math.sin(a)),.275*swing)
          const knee=kneeFor(root,ankle,side)
          segment(parts['thigh'+key],root,knee)
          segment(parts['shin'+key],knee,ankle)
          parts['shoe'+key].position.copy(ankle)
          const shoulder=V(side*.185,.456,-.097).applyQuaternion(parts.torso.quaternion).add(hip)
          const elbow=V(side*.05,-.274,-.091*swing).add(shoulder)
          const wrist=V(0,-.247,-.072-.09*swing).add(elbow)
          segment(parts['arm'+key],shoulder,elbow)
          segment(parts['forearm'+key],elbow,wrist)
        }
        renderer.render(scene,camera)
        ctx.drawImage(renderer.domElement,20,0,80,160,frame*80,row*160,80,160)
      }
    }
    renderer.setSize(324,432)
    vest.visible=true
    equipped=null;dress()
    animate.walkers=atlas
  }
  return animate
}
