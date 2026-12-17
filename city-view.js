import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export async function cityView(renderer,atlas){
  const {scene:model}=await new GLTFLoader().loadAsync('assets/models/pink-city.glb')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.05,200)
  const palace=model.getObjectByName('HawaMahal')
  const sun=new T.DirectionalLight(0xffddae,2.3)
  sun.position.set(-8,7,4)
  const ambient=new T.HemisphereLight(0xffe2db,0xad8d99,1.7)
  scene.add(sun,ambient,palace)
  scene.fog=new T.Fog(0xffc79f,9,49)
  const map=new T.Texture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  map.needsUpdate=true
  const wall=new T.MeshStandardMaterial({map})
  const fronts=Array.from({length:20},(_,i)=>{
    const geometry=new T.PlaneGeometry(1,1)
    const uv=geometry.attributes.uv
    for(let j=0;j<4;j++)uv.setXY(j,(i%5+uv.getX(j))/5,1-(Math.floor(i/5)+.99-.98*uv.getY(j))/4)
    return new T.Mesh(geometry,wall)
  })
  const bays=[]
  for(const side of [-1,1])for(let i=0;i<14;i++){
    const bay=new T.Group()
    const facade=fronts[0].clone()
    facade.position.y=.5
    const frame=model.getObjectByName('Bay0').clone()
    bay.add(frame,facade)
    bay.rotation.y=-side*Math.PI/2
    scene.add(bay)
    bays.push({side,i,bay,facade,frame})
  }
  return (ctx,W,H,Y,K,scroll,lane,dusk,rain)=>{
    camera.fov=2*Math.atan(.5/.88)*180/Math.PI
    camera.setViewOffset(W,H,0,H/2-Y,W,H)
    camera.position.set(0,1,0)
    const depth=40+5*Math.exp(-scroll/80)
    const scale=Math.min(.985,W/H*.85)
    palace.scale.setScalar(scale)
    palace.position.set((1-lane)*.45,-.26,-depth)
    sun.intensity=2.35-1.45*dusk
    ambient.intensity=1.8-.65*dusk
    scene.fog.color.set(0xffc8a2).lerp(new T.Color(0x604367),dusk)
    scene.fog.far=94
    const size=2.05,base=Math.floor(scroll/size)
    for(const {side,i,bay,frame,facade} of bays){
      const index=base+i,z=(index+.5)*size-scroll
      const slot=index+(side<0?7:0)
      const row=[0,1,0,2,3,1,2,0][Math.floor(slot/3)%8]
      const shop=slot*3%5
      frame.geometry=model.getObjectByName('Bay'+slot%4).geometry
      facade.geometry=fronts[row*5+shop].geometry
      const height=1.63+.14*(Math.floor(slot/2)%4)
      bay.scale.set(.88*size,height,.9)
      bay.position.set(side*K*(side<0?2.55:1.43),0,-.88*z)
    }
    renderer.render(scene,camera)
    ctx.drawImage(renderer.domElement,0,0)
    if(rain){
      // Mirror each strip around the projected foot of the building.
      ctx.save()
      ctx.globalAlpha=.21*rain
      for(const side of [-1,1]){
        const slope=K*(side<0?2.55:1.43)
        for(let x=12;x<W/2;x+=4){
          const t=x/slope,y=Y+t
          if(y>=H)break
          const u=W/2+side*x
          ctx.setTransform(1,0,0,-1,0,2*y)
          ctx.drawImage(renderer.domElement,u,y-t*.55,4,t*.55,u,y-t*.55,4,t*.55)
        }
      }
      ctx.restore()
    }
  }
}
