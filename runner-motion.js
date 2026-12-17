import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const up=new T.Vector3(0,1,0)
// Transient joint coordinates are copied into the rig before the next frame.
const vectors=Array.from({length:52},()=>new T.Vector3())
let cursor=0
function V(x=0,y=0,z=0){return vectors[cursor++].set(x,y,z)}
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
const wrap=(x,n)=>((x%n)+n)%n
const stride=164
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

export async function createRunner(){
  const {scene}=await new GLTFLoader().loadAsync('assets/models/runner-rig.glb')
  const parts=Object.fromEntries(scene.children.map(o=>[o.name,o]))
  const fabric=[]
  scene.traverse(mesh=>{
    if(mesh.isMesh && ['Lagoon','Hood','Rib knit'].includes(mesh.material.name))
      fabric.push([mesh.material,mesh.material.color.clone()])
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
  let equipped
  function dress(){
    const {runner,outfit}=window.runnerStyle
    if(equipped===runner+outfit)return
    equipped=runner+outfit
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
  renderer.setSize(270,360)
  function lamp(x,y,z,color,power){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  lamp(-2,1.4,.1,0xffab70,3.2)
  lamp(2,1,.6,0xffce98,1.55)
  lamp(0,2,3,0xe9f0ff,1.09)
  scene.add(new T.HemisphereLight(0xfff6ef,0xbac1e0,1.03))

  const chaiLamp=new T.PointLight(0xffaa56,0,10)
  scene.add(chaiLamp)

  // Compile the lit rig and upload its buffers while the start screen loads.
  renderer.render(scene,camera)

  // Render-only state. No interpolation of the lane centre or jump trajectory.
  let lastPhase=0,last=0,lane=1,bank=0,turn=0,turnStart=-Infinity,turnFrom=0
  let airborne=false,landing=-Infinity,origin=0
  return function animate(ctx,shadow,distance,seconds,currentLane,player,travel,trackSlope,lift,stallLight){
    dress()
    cursor=0
    if(distance<=0||distance<last){
      lane=1;bank=turn=turnFrom=origin=lastPhase=0
      turnStart=landing=-Infinity
      airborne=false
    }
    // Blend a steady cadence with distance so top speed lengthens the
    // stride instead of making the legs spin faster and faster.
    const clock=.45*distance+.55*365*seconds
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
    const hipY=.827-.048*Math.cos(2*angle-.22)*(1-tuck)-.109*absorb
    const pivot=V(-.035*Math.cos(angle-.18)*(1-tuck),hipY,0)
    const slide=player.isSliding
    const lower=slide?smooth((player.slideDuration-player.slideTimer)/.105)*smooth(player.slideTimer/.14):0
    // Turn the hips across the track so the extended leg reads in rear view.
    scene.rotation.y=.59*lower
    pivot.lerp(V(0,.175,-.09),lower)
    const torso=parts.torso
    torso.position.copy(pivot)
    torso.rotation.set(-.155-.12*absorb+.027*Math.cos(2*angle-.45),.23*Math.sin(angle-.12)*(1-tuck),-.205*bank+.045*Math.cos(angle)*(1-tuck),'ZXY')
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
      const drive=.22+.94*swing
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
}
