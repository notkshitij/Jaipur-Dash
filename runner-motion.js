import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const up=new T.Vector3(0,1,0)
// Transient joint coordinates are copied into the rig before the next frame.
const vectors=Array.from({length:40},()=>new T.Vector3())
let cursor=0
function V(x=0,y=0,z=0){return vectors[cursor++].set(x,y,z)}
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
const wrap=(x,n)=>((x%n)+n)%n
const stride=208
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
  let last=0,lane=1,bank=0,turn=0,turnStart=-Infinity,turnFrom=0
  let airborne=false,landing=-Infinity,origin=0
  return function animate(ctx,shadow,distance,currentLane,player,travel,trackSlope,lift,stallLight){
    cursor=0
    if(distance<=0||distance<last){
      lane=1;bank=turn=turnFrom=origin=0
      turnStart=landing=-Infinity
      airborne=false
    }
    const travelled=Math.max(0,distance-last)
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
      origin=distance+stance
    }
    airborne=jumping
    const hit=distance-landing
    const absorb=jumping||player.isSliding?0:smooth(hit/16)*(1-smooth((hit-16)/42))
    // Unfold toward the same support leg that will meet the road. The
    // fully tucked apex hides the change of phase, regardless of takeoff.
    const phase=jumping&&player.jumpVelocity<0
      ?stride-stance-player.jumpHeight*.55
      :wrap(distance-origin,stride)
    const angle=phase*2*Math.PI/stride
    const tuck=smooth(player.jumpHeight/91)
    const hipY=.839-.044*Math.cos(2*angle-.36)*(1-tuck)-.109*absorb
    const pivot=V(.032*Math.cos(angle-.24)*(1-tuck),hipY,0)
    const torso=parts.torso
    torso.position.copy(pivot)
    torso.rotation.set(-.085-.12*absorb+.022*Math.cos(2*angle),.19*Math.sin(angle-.25)*(1-tuck),-.205*bank+.045*Math.cos(angle)*(1-tuck),'ZXY')
    parts.pelvis.position.copy(pivot)
    let planted=0
    const slide=player.isSliding
    for(const side of [-1,1]){
      const key=side<0?'L':'R'
      const d=wrap(phase+(side>0?stride/2:0)+stance,stride)-stance
      const swing=side*Math.sin(angle-.18)
      const hip=V().copy(pivot).add(V(side*.092,0,.024))
      // Follow one point of the scrolling road under the shoe. During flight
      // return it forward in an arc, easing out of and into the stance.
      const f=Math.max(0,(d-stance)/(stride-2*stance))
      // A capped 50 ms frame can advance 30.2 units, just beyond the
      // 28-unit stance. Count a contact crossed between sampled poses.
      const crossed=d+stance<travelled && travelled<stride/2
      if(!jumping&&!slide&&(f===0||crossed))planted=side
      const ground=f===0?d:stance+3*Math.sin(Math.PI*2*f)-2*stance*smooth(f)
      const ratio=1/(1-.446*travel*ground)
      const dy=900*.446*(ratio-1)
      const z=.026*ground
      const dx=(trackSlope*dy/pixels+side*.137*ratio)
      const swingLift=Math.sin(Math.PI*f)
      const heel=swingLift*(.31+.16*Math.sin(2*Math.PI*f))
      const ankle=V(dx,.107+(sin*z-dy/pixels)/cos+heel,z)
      const foot=parts['shoe'+key]
      ankle.lerp(side<0?V(-.167,.52,.011):V(.153,.389,.294),tuck)
      const knee=kneeFor(hip,ankle,side)
      knee.lerp(side<0?V(-.218,.755,-.334):V(.197,.508,-.095),tuck)
      segment(parts['thigh'+key],hip,knee)
      segment(parts['shin'+key],knee,ankle)
      foot.position.copy(ankle)
      foot.rotation.set(T.MathUtils.lerp(-heel*4.1,side<0?-1.18:-1.42,tuck),-side*.12,0)
      if(!jumping&&!slide&&heel<.13){
        ctx.save()
        ctx.translate(dx*pixels,dy)
        ctx.scale(1,.29)
        ctx.globalAlpha=1-smooth(heel/.13)
        shadow(0,0,18,'#100b22ef')
        ctx.restore()
      }
      const shoulder=V(side*.185,.456,-.097).applyQuaternion(torso.quaternion).add(pivot)
      const elbow=V(side*(.244+.021*swing),1.072+.092*swing*swing,-.045+.248*swing)
      const wrist=V(side*(.225+.052*swing),1.145-.177*swing,elbow.z-.221+.052*swing*swing)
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
      segment(parts['arm'+key],shoulder,elbow)
      segment(parts['forearm'+key],elbow,wrist)
    }
    chaiLamp.position.set(stallLight.x,1.95-lift/100,stallLight.z)
    chaiLamp.intensity=stallLight.power
    renderer.render(scene,camera)
    ctx.save()
    ctx.translate(0,-lift)
    if(slide)ctx.scale(1.15,.44)
    ctx.drawImage(renderer.domElement,-90.75,-216.7,181.5,242)
    ctx.restore()
    return planted
  }
}
