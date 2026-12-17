import {districts,landmark,streetLife} from './pink-city.js'
import {buildDeck} from './rooftop.js'
let deck
import {drawStation,arrival,onPlatform,stationNumber} from './station.js'
import {createRunner} from './runner-motion.js'
// Bundle with esbuild game-scene.js --bundle --minify --format=esm --outfile=assets/game.min.js (three 0.187.0).
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// Rasterize the enamel badges once for both track and HUD sizes.
const colors={Magnet:'#ff878e',Shield:'#71edff',Double:'#ffe486',Board:'#dbb1ff'}
function makeBadge(kind,size=192){
  const tile=document.createElement('canvas')
  tile.width=tile.height=size
  const b=tile.getContext('2d')
  b.translate(size/2,size/2);b.scale(size/64,size/64)
  const dark={Magnet:'#aa133b',Shield:'#0866bf',Double:'#cc5708',Board:'#6929c9'}[kind]
  const tint=colors[kind]
  function paint(top,bottom){
    const grad=b.createLinearGradient(0,-21,0,21)
    grad.addColorStop(0,top);grad.addColorStop(1,bottom)
    return grad
  }
  function shape(d,fill,edge,width=1){
    const p=new Path2D(d)
    if(fill){b.fillStyle=fill;b.fill(p)}
    if(edge){b.strokeStyle=edge;b.lineWidth=width;b.stroke(p)}
  }
  b.lineJoin=b.lineCap='round'
  const rim='M-5 -28 Q0 -30 5 -28 L23 -18 Q27 -15 27 -10 V10 Q27 15 23 18 L5 28 Q0 30 -5 28 L-23 18 Q-27 15 -27 10 V-10 Q-27 -15 -23 -18 Z'
  b.translate(0,1.4);shape(rim,dark,'#180e32',3)
  b.translate(0,-2.8);shape(rim,paint('#fffbea',tint))
  b.save();b.scale(.91,.91);shape(rim,paint('#45375b','#110d28'),dark,1.8);b.restore()
  if(kind==='Magnet'){
    b.rotate(.48)
    shape('M-15 -13 H-5 V3 A5 5 0 0 0 5 3 V-13 H15 V3 A15 15 0 0 1 -15 3Z',paint('#ffabb1','#ef1649'),'#ffb9ac',1.3)
    for(const x of [-15,5]){b.fillStyle='#fffbe9';b.fillRect(x,-15,10,7)}
    shape('M-12 2 Q-12 12 -3 14',null,'#ffe3cb',2)
  }else if(kind==='Shield'){
    shape('M0 -18 L16 -12 Q17 10 0 19 Q-17 10 -16 -12 Z',paint('#55efff','#1175d6'),'#d9ffff',2)
    shape('M0 -14 L12 -10 Q12 6 0 15Z','#1353ac')
    shape('M-7 -1 L-2 4 L8 -6',null,'white',3.5)
  }else if(kind==='Double'){
    b.rotate(-.14);b.font='italic 1000 28px Arial';b.textAlign='center'
    b.fillStyle=dark;b.fillText('2×',0,12,40)
    b.fillStyle=paint('#fffdea','#ffbd21');b.fillText('2×',0,9,40)
  }else{
    b.rotate(-.48)
    shape('M-20 -5 Q-17 -10 -12 -9 H12 Q17 -10 20 -5 L15 3 Q12 6 7 4 H-7 Q-12 6 -15 3Z',paint('#ffdaff','#983aff'),'#f6dbff',1.5)
    shape('M-13 -2 H-8 M8 -2 H13',null,'#432184',4)
    shape('M-13 9 H13 M-7 14 H7',null,'#65faff',2.5)
  }
  return tile
}
const badges=Object.fromEntries(Object.keys(colors).map(k=>[k,makeBadge(k)]))

const hudBadges=Object.fromEntries(Object.keys(colors).map(k=>[k,makeBadge(k,22)]))
const gravel=document.createElement('canvas')
gravel.width=gravel.height=256
const stone=gravel.getContext('2d')
for(let i=0;i<21000;i++){
  stone.fillStyle=i%2?'#fff2d43a':'#1a0f2280'
  stone.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*3,1.6)
}
const city=new Image(), bazaar=new Image(), streets=new Image()
city.src='assets/jaipur.png'
streets.src='assets/streets.png'
bazaar.src='assets/bazaar.png'
await Promise.allSettled([city.decode(),bazaar.decode(),streets.decode()])
const skyline=document.createElement('canvas')
let skyPreset
const c=document.querySelector('canvas'),g=c.getContext('2d')
const tau=Math.PI*2
function rect(x,y,w,h,f,r=0){g.fillStyle=f;if(!r){g.fillRect(x,y,w,h);return}g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function dot(x,y,r,f){g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
function path(d,f,s,w=1){const p=new Path2D(d);if(f){g.fillStyle=f;g.fill(p)}if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke(p)}}
// Send coordinates directly to Canvas instead of serializing every moving
// polygon to SVG and parsing it into a fresh Path2D.
function polygon(points){
  g.beginPath()
  g.moveTo(points[0][0],points[0][1])
  for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1])
  g.closePath()
}
function poly(points,f,s,w=1){
  polygon(points)
  if(f){g.fillStyle=f;g.fill()}
  if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke()}
}
function quad(x1,y1,x2,y2,x3,y3,x4,y4,color){
  g.beginPath()
  g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineTo(x3,y3);g.lineTo(x4,y4)
  g.closePath()
  g.fillStyle=color
  g.fill()
}
function grad(y,h,...colors){let l=g.createLinearGradient(0,y,0,h);colors.forEach((v,i)=>l.addColorStop(i/(colors.length-1),v));return l}
function glow(x,y,r,color){let l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,color.slice(0,7)+'00');dot(x,y,r,l)}
function local(x,y,s,fn){g.save();g.translate(x,y);g.scale(s,s);fn();g.restore()}
function dome(x,y,s,col){
local(x,y,s,()=>{
rect(-18,-23,36,25,col)
path('M-21 -23 Q-22 -35 -5 -43 L0 -51 L5 -43 Q22 -35 21 -23Z',col)
rect(-1,-59,2,15,col);dot(0,-53,2,col)
rect(-24,-25,48,3,'#ffba7999')
for(let i=-1;i<=1;i++)rect(i*11-3,-19,6,16,'#ffad68',3)
})}
const runnerImage=new Image()
runnerImage.src='preview/runner.png'
const previewDecoded=runnerImage.decode()
const poses=(folder,count,first)=>Promise.all(Array.from({length:count},async (_,i)=>{
  const image=new Image()
  image.src='assets/'+folder+'/'+(i+first)+'.png'
  await image.decode()
  return image
}))
// The ready scene uses only the PNG. Prepare the animated rig concurrently
// and gate the first run, not the first paint, on its completion.
let officer
createRunner(true).then(fn=>officer=fn).catch(console.warn)
let walkers, animateRunner, stride=[], jump=[]
window.runnerReady=createRunner().then(rig=>{animateRunner=rig;walkers=rig.walkers}).catch(async error=>{
  console.warn("Using sprite runner",error)
  const frames=await Promise.all([poses('stride',12,0),poses('jump',8,1)])
  stride=frames[0]
  jump=frames[1]
})
function runner(image,lift,slide){
  if(!lift){
  g.save()
  g.translate(-17,-1)
  g.scale(1,.29)
  glow(0,0,23,'#0a081cef')
  glow(0,0,11,'#080718fe')
  g.restore()
  }
  g.translate(0,-lift)
  // Enlarge about the foot anchor, after the unscaled jump translation.
  g.scale(1.1,1.1)
  if(slide){
    // A seated silhouette for browsers without the 3D rig.
    poly([[-19,-10],[-63,-44],[-57,-53],[5,-30],[24,-48],[37,-39],[21,-7]],'#313447')
    rect(-69,-56,19,11,'#f3e1cb',4)
    rect(24,-45,15,9,'#f3e1cb',4)
    poly([[-19,-7],[-30,-32],[8,-60],[39,-40],[24,-6]],'#197979')
    poly([[15,-44],[32,-46],[54,-6],[39,-3]],'#288b89')
    dot(15,-51,21,'#382429')
    return
  }
  const width=220*image.naturalWidth/image.naturalHeight
  g.drawImage(image,-width/2,-197,width,220)
}
const lighting={
  morning:{
    sky:['#edabb0','#ffc4a1','#ffe1b7','#ffebcc'],
    skyline:['#e9a58a','#b97370'],road:['#d99c81','#9c7771','#705a60','#514453'],
    concrete:['#e1ad90','#ab8079','#765d66'],facade:['#ffc591','#ff986b','#db6755'],
    wall:'#aa4c4c',walk:'#da916d',stone:'#ec835e',gate:'#ffad70',trim:'#fff0b9',
    sun:0xffcc87,direction:[-8,2,4],intensity:2.85,skyLight:0xffebdb,bounce:0xe9a785
  },
  day:{
    sky:['#8ac6ef','#acdafa','#d5ecf8','#f7f4e9'],
    skyline:['#c1b7b2','#997d81'],road:['#b4b3ae','#909298','#686e79','#485465'],
    concrete:['#cfccc5','#a9a8a7','#80818a'],facade:['#f3a58e','#e58b78','#c86c62'],
    wall:'#ae6060',walk:'#b99689',stone:'#d97764',gate:'#e88d71',trim:'#ffebd1',
    sun:0xfff8ed,direction:[-3,9,5],intensity:2.45,skyLight:0xe3f4ff,bounce:0xe8d8ce
  },
  night:{
    sky:['#120f38','#33205e','#85407b','#ff946a'],
    skyline:['#984575','#673065'],road:['#a45c73','#544266','#302d54','#211e40'],
    facade:['#ae5367','#8d4057','#632f49'],concrete:['#9e7880','#534760','#332d48'],wall:'#77364b',walk:'#815264',
    stone:'#a94460',gate:'#d56259',trim:'#ffbd73',
    sun:0xffdbac,direction:[-4,6,6],intensity:2.5,skyLight:0xffe8f0,bounce:0xff9588
  }
}
let lastPalette, lastKey, skyZone
function palette(start,t){
  if(t===0||t===1)return lighting[t? 'night':start]
  const key=start+t
  if(key===lastKey)return lastPalette
  lastKey=key
  const a=lighting[start],b=lighting.night
  const mix=(x,y)=>'#'+new T.Color(x).lerp(new T.Color(y),t).getHexString()
  lastPalette={...a}
  for(const k of Object.keys(a)){
    if(Array.isArray(a[k])&&k!=='direction')lastPalette[k]=a[k].map((x,i)=>mix(x,b[k][i]))
    else if(typeof a[k]==='string'||['sun','skyLight','bounce'].includes(k))lastPalette[k]=mix(a[k],b[k])
  }
  lastPalette.intensity=T.MathUtils.lerp(a.intensity,b.intensity,t)
  return lastPalette
}
const scene=new T.Scene()
const sun=new T.DirectionalLight()
const fill=new T.HemisphereLight()
let currentLight
// Static, opaque carriage parts share materials. Bake their original transforms
// once, keeping normals and the same bounds for every instance.
function batchCarriage(root){
  root.updateMatrixWorld(true)
  const groups=new Map()
  root.traverse(part=>{
    if(!part.isMesh)return
    if(!groups.has(part.material))groups.set(part.material,[])
    const geometry=part.geometry.clone().applyMatrix4(part.matrixWorld)
    // Only the wheels carry UVs. All train materials use solid colours.
    geometry.deleteAttribute('uv')
    groups.get(part.material).push(geometry)
  })
  const result=new T.Group()
  for(const [material,parts] of groups){
    const geometry=mergeGeometries(parts)
    if(!geometry)return root
    result.add(new T.Mesh(geometry,material))
  }
  return result
}
// Keep the original wheel assemblies and collision bounds. The six faces
// of each rounded panel have independent UVs, including the curved cab edges.
async function metro(model){
  const map=await new T.TextureLoader().loadAsync('assets/metro.png')
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  metroMap=map
  const steel=new T.MeshStandardMaterial({map,roughness:.48,emissiveMap:map,emissive:0x686068})
  const frame=new T.Group()
  for(const part of [...model.children]){
    if(/^(Bogie|Cylinder|Keel)/.test(part.name))frame.add(part)
  }
  const car=batchCarriage(frame)
  const cab=[5,778,409,468],roof=[425,782,403,460]
  function panel(w,h,d,y,z,r,faces){
    const geo=new RoundedBoxGeometry(w,h,d,4,r)
    const uv=geo.attributes.uv
    for(const group of geo.groups){
      const [x0,y0,width,height]=faces[group.materialIndex]
      for(let i=group.start;i<group.start+group.count;i++)
        uv.setXY(i,(x0+width*uv.getX(i))/1254,1-(y0+height*(1-uv.getY(i)))/1254)
    }
    geo.clearGroups()
    const mesh=new T.Mesh(geo,steel)
    mesh.position.set(0,y,z)
    car.add(mesh)
  }
  const side=[4,3,1246,381],reverse=[4,391,1246,374]
  panel(3.02,3.35,13.6,1.99,0,.23,[side,reverse,roof,roof,cab,cab])
  for(const z of [-3,3])panel(1.48,.19,3.35,3.745,z,.07,Array(6).fill(roof))
  return car
}
let metroMap, renderer, trainBounds, trains=[]
try{
  const {scene:model}=await new GLTFLoader().loadAsync('assets/models/jaipur-train.glb')
  renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  trainBounds=new T.Box3().setFromObject(model,true)
  const carriage=await metro(model).catch(()=>batchCarriage(model))
  // Two incoming, two departing and one ramp train can share a frame.
  // Clones share geometry and materials. Keep them for subsequent rows.
  // A steady pair of lights distinguishes approaching trains without flashing.
  const lamps=new T.Group()
  lamps.name='headlights'
  const lens=new T.CircleGeometry(.089,16)
  const bulb=new T.MeshBasicMaterial({color:0xfffee2})
  const halo=new T.MeshBasicMaterial({color:0xffcf74,transparent:true,opacity:.26,depthWrite:false,blending:T.AdditiveBlending})
  for(const side of [-1,1]){
    for(const mat of [bulb,halo]){
      const light=new T.Mesh(lens,mat)
      light.position.set(side*1.03,1.32,6.83)
      if(mat===halo)light.scale.setScalar(2.3)
      lamps.add(light)
    }
  }
  carriage.add(lamps)
  trains=[carriage]
  scene.add(...trains,sun,fill)
}catch(error){console.warn('Using original obstacle box',error)}
const camera=new T.PerspectiveCamera(50,1,.1,50000)
function draw({rooftop,roofLift,timeOfDay,ready,stationDistance,distancePixels,elapsedRunSeconds,coinCount,currentLane,lanePosition,player,coins,activeRow,getRowObstacleTopY,departingTrains,travel,spawnDepth,coinSize,score,rewards}){
const W=innerWidth,H=innerHeight,X=W/2,Y=H*.376,S=H/900
if(c.width!==W||c.height!==H||renderer && renderer.domElement.width!==W){
  c.width=W;c.height=H
  renderer?.setSize(W,H)
}
g.save()
const zone=0
const dusk=window.runnerStyle.theme==='Diwali'?1:timeOfDay==='night'?1:Math.round(T.MathUtils.smoothstep(elapsedRunSeconds,8,60)*120)/120
const light=palette(timeOfDay,dusk),night=dusk>.57,morning=!night
if(light!==currentLight){
  sun.color.set(light.sun)
  sun.position.set(...light.direction)
  sun.intensity=light.intensity
  fill.color.set(light.skyLight)
  fill.groundColor.set(light.bounce)
  fill.intensity=night?1.65:1.9
  currentLight=light
}
const depth=y=>H/(spawnDepth-y*travel)
const scroll=distancePixels*travel
let stallLight={x:0,z:0,power:0}
// Repeat in world space. Copies enter in the distance and leave past the camera.
function repeat(period,fn){
  const phase=scroll%period
  for(let copy=-2;copy<=1;copy++){
    const offset=phase+copy*period
    const at=d=>H/Math.max(.36,1/d-offset)
    fn(at,offset)
  }
}
// One cache slot, replaced on resize or preset change. Moving scenery
// is still projected every frame within the fixed repeat window.
if(skyZone!==zone || skyPreset!==light || skyline.width!==W || skyline.height!==Math.ceil(Y)){
g.save();g.resetTransform()
skyline.width=W
skyline.height=Math.ceil(Y)
skyPreset=light;skyZone=zone
let seed=101
const rand=()=> (seed=seed*16807%2147483647)/2147483647
rect(0,0,W,H,grad(0,Y,...light.sky))
// Consume the same random sequence for all skies so the skyline never moves.
for(let i=0;i<240;i++){
  const x=rand()*W,y=rand()*Y,r=rand()*1.2
  if(night)dot(x,y,r,'#ffe9ca99')
}
if(night){
  glow(X-38*S,Y*.43,96*S,'#ffbc8c66');dot(X-38*S,Y*.43,21*S,'#ffe8b7')
}else if(morning){
  const x=X-68*S,y=Y*.616
  glow(x,y,158*S,'#fff4aabf')
  glow(x,y,57*S,'#fffac9cf')
  dot(x,y,24*S,'#fff9dd')
}
for(let i=0;i<2;i++){
for(let x=0;x<W;x+=16){
let h=(40+22*Math.sin(x/80+i)+rand()*22-i*20)*S
rect(x,Y-h,17,h+1,light.skyline[i])
if(i)for(let k=0;k<3;k++)if(rand()<.5)rect(x+k*5,Y-h+6,2,3,night?'#ffc37c':'#6d485960')
}}
local(X,Y,Math.min(S,W/410),()=>landmark(zone,{rect,dot,path,local},night))
if(city.naturalWidth){
  const h=city.height/4,w=Math.max(W,Y*3.35)
  g.drawImage(city,0,4,city.width,h-8,X-w/2,0,w,Y+1)
  g.fillStyle='rgba(12,17,49,'+(zone<2?dusk*.5:.05)+')'
  g.fillRect(0,0,W,Y)
}
skyline.getContext('2d').drawImage(c,0,0)
g.restore()
}
{
  g.drawImage(skyline,0,0)
}
const K=Math.min(1.45,W/H*1.32), edge=t=>X+K*t
rect(0,Y,W,H-Y,grad(Y,H,...light.road))
g.save()
g.globalAlpha=.25
for(let i=24;i>0;i--){
  const z=i+1.45-scroll%1
  const t=H/z,b=H/(z+1)
  if(t<2||b>H-Y)continue
  const w=K*t/3
  for(let k=-3;k<3;k++)g.drawImage(gravel,X+k*w,Y+b,w+.4,t-b+.5)
}
g.restore()
function band(a,b,t,u,f){quad(X+a*K*t,Y+t,X+b*K*t,Y+t,X+b*K*u,Y+u,X+a*K*u,Y+u,f)}
// Soft shadows from the westward railing and poles. Project onto the
// ground before painting the rails, collectibles, and moving actors.
if(morning){
  const shade=g.createLinearGradient(0,0,W,0)
  shade.addColorStop(0,'#492e5166')
  shade.addColorStop(1,'#492e5100')
  band(-1,-.38,0,H,shade)
  g.save()
  g.clip(new Path2D('M'+X+' '+Y+'L'+edge(H)+' '+(Y+H)+'L'+(X-K*H)+' '+(Y+H)+'Z'))
  repeat(19,at=>{
    for(const d of [.055,.107,.212,.425]){
      const t=at(d)
      if(t<H*.029||t>H*.64)continue
      const far=H/(H/t-.36)
      const start=X-K*t,end=X+K*far*.81
      const len=Math.hypot(end-start,far-t)
      g.save()
      g.translate(start,Y+t)
      g.rotate(Math.atan2(far-t,end-start))
      const w=t*.046
      rect(0,-w,len,2*w,grad(-w,w,'#49345100','#49345159','#49345100'))
      g.restore()
    }
  })
  g.restore()
}
// Equal physical sleeper spacing projects to reciprocal depth.
// Batch disjoint strips by paint, keeping the distant fade per sleeper.
const phase=scroll%.28
function sleepers(first,last,ratio,paint){
  const strips=new Path2D()
  for(let n=first;n<=last;n++){
    const z=1.1+n*.28-phase,t=H/z
    if(t>H-Y)continue
    const u=t+(H/(z-.085)-t)*ratio
    for(let j=-1;j<=1;j++){
      const a=(j*2/3-.16)*K,b=(j*2/3+.16)*K
      strips.moveTo(X+a*t,Y+t);strips.lineTo(X+b*t,Y+t)
      strips.lineTo(X+b*u,Y+u);strips.lineTo(X+a*u,Y+u)
      strips.closePath()
    }
  }
  g.fillStyle=paint;g.fill(strips)
}
sleepers(0,84,1,'#15152f77')
// Skip the highlight once the entire sleeper projects below one pixel.
const litEnd=Math.min(84,Math.floor((Math.sqrt(.085*H)-1.1+phase)/.28))
sleepers(0,litEnd,.72,'#99849b38')
for(let n=85;n<=96;n++){
  g.globalAlpha=(96-n+phase/.28)/12
  sleepers(n,n,1,'#15152f77')
  if(n<=litEnd)sleepers(n,n,.72,'#99849b38')
}
g.globalAlpha=1
for(let j of [-1,1]){
g.save()
if(j<0){g.translate(W,0);g.scale(-1,1)}
for(let m of [0,2/3]){
  for(let a of m===0?[.16]:[-.16,.16]){
    band(m+a-.012,m+a+.012,0,H,'#191832aa')
    band(m+a,m+a+.008,0,H,'#d3afd350')
  }
}
band(.333-.009,.333+.009,0,H,'#23213f')
band(.333-.005,.333+.005,0,H,night?'#ffcf98':'#fff0bf')
band(.97,1.02,0,H,'#ffaf69');band(1,30,0,H,'#643952')
for(let n=1;n<70;n++){
  const z=1+n*.82-scroll%.82
  if(edge(.97*H/z)>W)continue
  band(.97,1.01,H/z,H/(z-.36),'#c55051')
}
// Heights are relative to the horizon, offsets measured from the outside rail bed.
function face(a,b,h,k,col,o=1.04){
  const x=edge(a*o),y=edge(b*o)
  quad(x,Y+a*h,y,Y+b*h,y,Y+b*k,x,Y+a*k,col)
}
const end=X/K+H
if(j<0){
  let prev
  repeat(19,at=>{
  for(let d of [.055,.107,.212,.425]){
    let t=at(d),x=edge(t*1.24),y=Y-t*.92,w=t*.034
    g.globalAlpha=Math.min(1,Math.max(0,(t/H-.026)/.016))
    if(prev) for(let dy of [0,.074]){
      g.beginPath()
      g.moveTo(prev.x,prev.y+dy*prev.t)
      g.quadraticCurveTo((x+prev.x)/2,(y+prev.y+t*.25)/2,x,y+dy*t)
      g.strokeStyle='#33213e';g.lineWidth=1.2*S;g.stroke()
    }
    prev={x,y,t}
    if(!g.globalAlpha||x-t*.105>W)continue
    rect(x-w/2,y-w,w,t*1.83,'#302340')
    rect(x-w/2,y-w,w*.22,t*1.83,'#ba796a')
    for(let dy of [0,.074]){
      rect(x-t*.105,y+t*dy,t*.21,w*.55,'#31233e')
      for(let s of [-1,1])rect(x+t*.078*s-w*.2,y+t*dy-w*.8,w*.4,w*.8,'#352644')
    }
    rect(x-w*.65,Y-t*.22,w*1.3,t*.09,'#dc8b4d')
    rect(x-w*.65,Y-t*.19,w*1.3,t*.025,'#39253d')
  }
  })
  g.globalAlpha=1
  face(0,end,.4,1,grad(Y,H,...light.concrete))
  face(0,end,.719,.725,'#392a4559')
  face(0,end,.725,.73,'#ffe2ba42')
  for(let n=45;n>=0;n--){
    g.globalAlpha=Math.min(1,(45-n+scroll%.91/.91)/6)
    let a=H/(1.18+n*.91-scroll%.91)
    if(edge(a*.955*1.04)>W)continue
    face(a*.991,a,.47,1,'#ffe2bb57')
    face(a,a*1.012,.41,1,'#362841b0')
    face(a,a*1.009,-.086,.42,'#f1af79')
    face(a*.98,a*1.018,-.08,.42,'#282339')
    face(a*.955,a*1.04,.36,.405,'#3b3349')
    if(a*.008>.38)for(let h of [.52,.9])dot(edge(1.09*a),Y+h*a,a*.008,'#352a43')
  }
  g.globalAlpha=1
  for(let h of [-.085,.135,.31]){
    face(0,end,h,h+.028,'#29253e')
    face(0,end,h,h+.006,'#f5ba89')
  }
  face(0,end,.4,.43,'#c99888')
  // A separated service road outside the left rail.
  band(1.02,2.65,0,H,night?'#403549':'#886b66')
  band(1.03,1.11,0,H,light.trim)
  band(2.48,2.65,0,H,zone===1?'#4e989f':light.walk)
  for(let n=1;n<32;n++){
    const z=1+n*1.25-scroll%1.25
    band(2.12,2.15,H/z,H/(z+.59),'#ffd994')
  }
  face(0,end,.43,.47,'#47384e')
}else{
  band(1.02,3,0,H,light.walk)
  const o=1.34
  if(!bazaar.naturalWidth)repeat(22,(at,offset)=>{
  // A small solid storefront in the track's coordinates. X is measured in
  // half-track widths, height in camera heights below the horizon. Interpolate
  // longitudinal distances BEFORE projecting, just like the moving sleepers.
  function chai(start,stop){
    const z0=1/start,z1=1/stop
    // Track the lamp even when the storefront passes out of the phone crop.
    const dz=(z0+z1)/2-offset-1/.446
    const fromEntry=scroll+dz-stationDistance*travel
    if(Math.abs(dz)<7 && !onPlatform(fromEntry)){
      stallLight={x:3.25-(currentLane-1)*1.7,z:-dz*1.15,
        power:(night?30:morning?12:5)*Math.exp(-.13*dz*dz)}
    }
    const scale=v=>at(1/(z0+(z1-z0)*v))
    const point=(x,v,h)=>{
      const t=scale(v)
      return [edge(x*t),Y+h*t]
    }
    const panel=(x,l,r,u,b,color)=>face(scale(l),scale(r),u,b,color,x)
    const endCap=(x1,x2,v,u,b,color)=>poly([
      point(x1,v,u),point(x2,v,u),point(x2,v,b),point(x1,v,b)
    ],color)
    function slab(x1,x2,l,r,h,color){
      poly([point(x1,l,h),point(x2,l,h),point(x2,r,h),point(x1,r,h)],color)
    }
    function block(x1,x2,l,r,u,b,front,side,top){
      panel(x1,l,r,u,b,front)
      endCap(x1,x2,r,u,b,side)
      if(u>0)slab(x1,x2,l,r,u,top)
    }
    // The nearest edge stays beyond the outside lane stripe (1.02).
    if(point(1.045,-.18,1)[0]>W||scale(0)<H*.022)return
    g.save()
    g.globalAlpha=Math.min(1,(scale(0)/H-.022)/.02)
    // When the entire stall is only a few pixels wide, retain the
    // awning and lit opening without drawing subpixel props and light rings.
    if(K*(scale(1)-scale(0))<6){
      panel(1.29,.045,.968,.05,.95,night?'#ffaf57':'#ad6752')
      panel(1.08,0,1,-.161,.047,'#73253c')
      panel(1.08,0,1,.024,.047,'#ffc477')
      g.restore()
      return
    }
    slab(1.029,1.36,-.17,1.11,1,'#341f38aa')
    block(1.055,1.343,-.16,1.09,.951,1,'#694250','#533146','#ad716a')
    panel(1.055,-.16,1.09,.951,.96,'#efaa81')
    // Clip the warm pool to the pavement and foreshorten it in depth.
    g.save()
    function clipQuad(points){
      polygon(points);g.clip()
    }
    clipQuad([point(1.055,-.16,.951),point(o,-.16,.951),
              point(o,1.09,.951),point(1.055,1.09,.951)])
    for(let i=18;i>0;i--){
      const ring=[]
      for(let j=0;j<32;j++){
        const angle=tau*j/32
        ring.push(point(1.24+.214*i/18*Math.cos(angle),.47+.56*i/18*Math.sin(angle),.951))
      }
      poly(ring,night?'#ffb54b13':'#ffcc7508')
    }
    g.restore()
    const spill=g.createLinearGradient(...point(1.055,0,.95),...point(1.055,1,.95))
    spill.addColorStop(0,'#ffad4500')
    spill.addColorStop(.48,night?'#ffca69ae':'#ffcd7659')
    spill.addColorStop(1,'#ffad4500')
    panel(1.055,0,1,.951,.98,spill)
    slab(1.295,o,.04,.98,.951,'#62263677')
    // Cut back into the wall. Clip the deeper shelves to the opening.
    g.save()
    panel(o,.045,.968,.035,.945,'#532334')
    clipQuad([point(o,.045,.035),point(o,.968,.035),
              point(o,.968,.945),point(o,.045,.945)])
    const back=1.435
    panel(back,.045,.968,.05,.95,night?grad(Y,Y+scale(.5)*.76,'#ffd781','#ffb446','#bb5026'):grad(Y,Y+scale(.5)*.76,'#8b5149','#dd9367','#b26550'))
    endCap(o,back,.045,.05,.94,'#ae4733')
    for(const h of [.31,.466]){
      for(let n=0;n<5;n++){
        const v=.09+n*.14
        panel(back,v,v+.085,h-.077,h,n%2?'#993c24':'#77412e')
        panel(back,v+.015,v+.038,h-.069,h-.012,night?'#ffb76588':'#ffbf6144')
        panel(back,v-.01,v+.095,h-.09,h-.077,'#4b2830')
      }
      block(1.418,back,.044,.95,h,h+.019,'#642835','#391c32','#ffb968')
    }
    panel(1.38,.04,.98,.665,.95,'#813730')
    panel(1.38,.04,.98,.665,.71,'#4a2032')
    block(1.351,back,.04,.98,.625,.664,'#cd6939','#783035','#ffcf79')
    panel(1.351,.04,.98,.625,.635,'#ffe8a1')
    local(...point(1.372,.35,.625),scale(.35)/198,()=>{
      path('M-11 0L-14 -16H4L2 0Z','#42233a')
      path('M-12 -15L-8 -15L-6 -2L-10 -2Z','#ffa657ac')
      rect(-15,-18,20,3,'#f2be78',1)
      path('M-5 -21 Q-11 -28 -5 -33 T-4 -45',null,'#fff7cbcd',2)
      for(let x of [7,14])rect(x,-7,5,7,'#fce9ac',1)
    })
    g.restore()
    // Roof projects across the sidewalk. The inward-facing fascia carries
    // the existing sign and the two pendant lamps hang beneath the canopy.
    slab(1.08,1.35,0,1,.047,'#502036')
    for(const v of [.31,.75]){
      const [x,y]=point(1.25,v,.153),t=scale(v)
      rect(x-.005*t,Y+.047*t,.01*t,.106*t,'#472335')
      if(night)glow(x,y,.105*t,'#ffaf3999')
      dot(x,y,.024*t,night?'#fffbd4':'#ecd5b7')
    }
    poly([point(1.17,.16,.951),point(1.11,.16,.951),
      point(1.055,.018,.951),point(1.055,-.12,.951)],'#351d3c72')
    slab(1.079,1.212,.033,.207,.951,'#37182d99')
    block(1.102,1.177,.057,.16,.046,.948,'#bc5852','#763046','#ffb071')
    endCap(1.102,1.177,.16,.11,.865,night?'#ff994d82':'#ffad5b45')
    panel(1.102,.144,.16,.11,.865,'#ffbf7f')
    block(1.086,1.194,.037,.182,.865,.951,'#894047','#53243a','#f29161')
    block(1.086,1.194,.037,.182,.045,.109,'#cc6554','#842e43','#ffbd78')
    block(1.08,1.35,0,1,-.161,.047,'#73253c','#471d36','#a04550')
    panel(1.08,0,1,-.161,-.144,'#e58b60')
    panel(1.08,0,1,.024,.047,'#ffc477')
    const width=K*1.08*(scale(1)-scale(0))
    local(...point(1.08,.6,-.058),1,()=>{
      g.transform(1,-.058/(K*1.08),0,1,0,0)
      g.fillStyle='#ffe6a1';g.textAlign='center';g.textBaseline='middle'
      g.font='bold '+Math.min(width*.317,scale(.5)*.131)+'px Arial'
      g.fillText('CHAI',0,0,width*.84)
    })
    g.restore()
  }
  function shop(start,stop,height,type,paint){
    const a=at(start),b=at(stop),d=b-a
    if(edge(a*o)>=W||a<H*.022)return
    g.save()
    g.globalAlpha=Math.min(1,(a/H-.022)/.02)
    const wall=(l,r,h,k,color)=>face(a+l*d,a+r*d,h,k,color,o)
    const px=v=>edge((a+d*v)*o)
    const py=(v,h)=>Y+(a+d*v)*h
    rect(px(1),Y-b*height,b*.55,b*(height+1),light.wall)
    wall(0,1,-height,1,grad(Y-height*b,Y+b,...(light.facade??[paint,'#ba595d','#863b50'])))
    // Fixed courses in depth so stone colour follows the facade during motion.
    if(px(1)-px(0)>9){
      const u=v=>(at(1/((1-v)/start+v/stop))-a)/d
      const tones=['#ffc5831b','#852d4314','#ffad8114','#7d223217','#ffe0ae19']
      for(let row=0;row<6;row++){
        const h=-height+row*height/6
        for(let i=0;i<4;i++){
          const v=(i-(row%2)*.5)/3
          if(v<1)wall(u(Math.max(0,v)),u(Math.min(1,v+1/3)),h,h+height/6,tones[(row*3+i*2)%5])
        }
      }
      wall(0,1,-height+.135,-height+.16,'#72223a36')
    }
    if(px(1)-px(0)<5){
      wall(.09,.95,.05,.86,type==='shutter'?'#604757':'#522339')
      wall(0,1,-height,-height+.03,night?'#ffbc8b':light.trim)
      g.restore()
      return
    }
    for(let h of [-height,-height+.083,.86]){
      wall(0,1,h,h+.023,night?'#ffbc8b':light.trim)
      wall(0,1,h+.023,h+.052,'#85394b')
    }
    wall(.05,.95,.016,.86,'#f89970')
    wall(.09,.95,.03,.86,'#522339')
    wall(.15,.95,.09,.86,'#2e1e35')
    wall(.09,.15,.09,.86,'#693145')
    if(type==='shutter'){
      wall(.16,.94,.095,.844,grad(Y,Y+b*.85,'#432c40','#966666','#533c50'))
      // Rolled metal lips with two shallow creases across adjacent slats.
      if(px(1)-px(0)>10)for(let i=0;i<18;i++){
        const h=.103+i*.041
        const fold=(lo,hi,color)=>{
          const points=[]
          for(const v of [0,.18,.32,.46,.57,.72,.87,1]){
            const bend=.021*Math.max(0,1-Math.abs(v-.32)*7)*Math.max(0,1-Math.abs(i-6)/2)
                      -.016*Math.max(0,1-Math.abs(v-.72)*6)*Math.max(0,1-Math.abs(i-13)/2)
            const t=1/((1-v)/a+v/b)
            const z=a*.84+b*.16+.78*(t-a),x=edge(z*o)
            points.push([x,Y+z*(h+bend+lo)])
            points.unshift([x,Y+z*(h+bend+hi)])
          }
          poly(points,color)
        }
        if(Math.abs(i-6)<=1||Math.abs(i-13)<=1){
          fold(0,.011,'#26192ecc')
          fold(.012,.021,'#ffdebf84')
        }else{
          wall(.16,.94,h,h+.011,'#26192ecc')
          wall(.16,.94,h+.012,h+.021,'#ffdebf84')
        }
      }
      wall(.16,.2,.095,.844,'#26172e70')
      wall(.48,.62,.75,.77,'#241d33')
    }else if(type==='door'){
      for(let l of [.22,.57]){
        wall(l,l+.29,.14,.85,'#71303b')
        for(let h of [.18,.49])wall(l+.05,l+.24,h,h+.24,'#492033')
      }
    }
    if(height>.66){
      for(let v of [.2,.6]){
        wall(v-.04,v+.27,-height+.18,-.29,'#ffa978')
        wall(v,v+.23,-height+.2,-.32,'#612339')
        wall(v+.03,v+.19,-height+.23,-.35,night?(type==='chai'?'#ffa447':'#3a2238'):'#554455')
        wall(v+.09,v+.115,-height+.2,-.32,'#592236')
        wall(v-.08,v+.31,-.32,-.29,'#ed8a65')
      }
    }
    wall(0,1,.89,.96,'#482b41')
    g.restore()
  }
  shop(.045,.082,.83,'door','#f08a75')
  shop(.084,.132,.51,'shutter','#e58168')
  shop(.158,.241,.91,'chai','#ef8871')
  chai(.158,.241)
  shop(.242,.318,.38,'shutter','#df7567')
  shop(.32,.45,.73,'door','#e28772')
  })
}
g.restore()
}
// Inverse project each section of the shop wall into its own depth.
const weather=window.runnerStyle.weather
const rainLevel=weather==='Rain'?1:weather==='Auto'&&rewards.event==='Monsoon'?Math.min(1,rewards.eventTime,7-rewards.eventTime):0
const mist=weather==='Haze'?1:weather==='Auto'?.5+.5*Math.sin(rewards.clock*.16):0
if(bazaar.naturalWidth){
  for(const side of [-1,1]){
    const distance=side<0?2.55:1.34
    const dx=distance*K
    const strip=W>1700?2:1
    for(let x=Math.ceil(dx*H/31);x<X+10;x+=strip){
      const t=x/dx
      const z=H/t
      // Each facade occupies a fixed stretch of street, independent of camera position.
      const world=scroll*.48+z
      const section=Math.floor(world/1.85)
      const district=Math.floor(world/(6800*travel))%4
      const block=Math.floor(section/5)
      const seed=(block*13+district*7+(side>0?3:0))
      const shop=(section*(seed%2?2:3)+seed)%5
      const sheet=streets.naturalWidth?streets:bazaar
      const row=seed%7===0?(district+1)%4:district
      const sy=sheet===streets?sheet.height*row/4+3:0
      const sh=sheet===streets?sheet.height/4-6:sheet.height
      const phase=(world/1.85)%1
      const span=Math.min(sheet.width/5,Math.max(1,sheet.width*z*strip/(9.25*x)))
      const sx=Math.max(0,Math.min(sheet.width-span,(shop+(side===1?1-phase:phase))*sheet.width/5-span/2))
      const left=side===1?X+x:X-x-strip
      g.globalAlpha=Math.min(1,(31-z)/7)
      g.drawImage(sheet,sx,sy,span,sh,left,Y-t*.92,strip+.05,t*1.92)
      if(rainLevel){
        g.globalAlpha*=.17*rainLevel
        g.save();g.translate(0,Y+t);g.scale(1,-1)
        g.drawImage(sheet,sx,sy+sh*.65,span,sh*.35,left,-t*.55,strip+.4,t*.55)
        g.restore()
      }
    }
    g.globalAlpha=1
    const xx=X+side*(X+10)
    poly([[X,Y],[xx,Y-(X+10)*.92/dx],[xx,Y+(X+10)/dx]],'rgba(18,19,47,'+(.11+.36*dusk)+')')
  }
}
// Walk cycles are baked from the same rig to avoid extra WebGL passes during play.
if(walkers)for(let i=6;i>=0;i--){
  const z=1+((i*4.2+29.4-(scroll*.48-elapsedRunSeconds*.22)%29.4)%29.4)
  const t=H/z,x=X+(1.13+.046*(i%3))*K*t
  if(x>W+t*.1||onPlatform(scroll+z-1/.446-stationDistance*travel))continue
  local(x,Y+t,t*(.49+.025*(i%3)),()=>{
    g.globalAlpha=Math.min(1,(30.4-z)/4)
    g.beginPath();g.ellipse(0,0,.18,.036,0,0,tau);g.fillStyle='#20162d69';g.fill()
    const frame=Math.floor(elapsedRunSeconds*(14+i%4)+i*7)%16
    g.drawImage(walkers,frame*80,(i%3)*160,80,160,-.29,-1.04,.58,1.16)
  })
}
streetLife({scroll,H,X,Y,K,local,dot,g,night,rainLevel})
drawStation({g,W,H,X,Y,K,scroll,travel,stationDistance,night,morning,poly,rect,glow})
// Atmospheric perspective and sunlight across the rails.
const haze=g.createLinearGradient(0,Y-H*.09,0,Y+H*.18)
haze.addColorStop(0,'#ffc38100')
haze.addColorStop(.34,night?'#9369c94d':'#ffe1b589')
haze.addColorStop(1,'#ffce9900')
rect(0,0,W,H,haze)
if(!night)glow(X-W*.19,Y*.55,H*.55,'#ffcd803b')
const {theme,target}=window.runnerStyle
const {clock,eventTime,event}=rewards
const paints=['#ff5577','#ffe869','#54eecc','#bb81ff']
if(theme==='Diwali'){
  for(let i=0;i<36;i++){
    const x=W*i/35,y=H*(.125+.06*Math.abs(Math.sin(i*Math.PI/7)))
    glow(x,y,14,'#ffaf52aa');dot(x,y,3,'#fff3ad')
  }
  for(let i=0;i<4;i++){
    const p=(clock*.56+i*.31+.2)%1
    for(let j=0;j<24;j++){
      const a=j*tau/24
      dot(W*(.14+i*.24)+Math.cos(a)*p*90*S,H*.23+Math.sin(a)*p*90*S+30*p*p,2*(1-p),paints[i])
    }
  }
}
if(theme==='Uttarayan'||(eventTime&&event==='Kite parade')){
  for(let i=0;i<12;i++)local(W*((i*.347+.012*clock)%1),H*(.19+.088*Math.sin(i*12.3+clock)),.55+S*.45,()=>{
    g.rotate(.35*Math.cos(i+clock))
    path('M0 13 Q14 26 0 42',null,'#fff6cb',1)
    path('M0 -16L14 0L0 16L-14 0Z',paints[i%4],'#fff4cb',1)
    path('M0 -16V16L-14 0Z','#36205355')
  })
}
if(theme==='Holi'){
  for(let i=0;i<16;i++)glow(i*W/15,Y*.8+Math.sin(i+clock)*30,H*.14,paints[i%4]+'aa')
}
if(theme==='Holi'||eventTime&&event==='Gold rush'){
  for(let i=0;i<95;i++)dot((i*131+W*10+Math.sin(clock+i)*22)%W,(i*73+clock*68)%H,2,eventTime&&event==='Gold rush'?'#ffdc68':paints[i%4])
}
if(mist||rainLevel){
  g.save()
  g.globalAlpha=.48*mist+.36*rainLevel
  glow(X,Y,H*.58,rainLevel?'#c6d8edcc':'#ffd4a7cc')
  g.restore()
}
if(rainLevel){
  g.save()
  g.globalAlpha=rainLevel
  rect(0,0,W,H,'#18335555')
  for(let i=0;i<56;i++){
    const t=H/(1+(i*.52+30-scroll%30)%30)
    const x=X+(i%2?1:-1)*K*t*.87
    glow(x,Y+t,t*.13,i%3?'#ffb85842':'#a6edff44')
    rect(x-t*.018,Y+t,t*.036,t*.21,'#ffe2a32a')
  }
  g.restore()
}
const focal=H*.88, lane=3.95, camH=lane*1.5/K
const laneX=(i,t)=>X+(i-1)*K*t*2/3
const playerDepth=H*.446
// Keep the same world camera for the GLB and the projected road.
camera.fov=2*Math.atan(H/(2*focal))*180/Math.PI
camera.setViewOffset(W,H,0,H/2-Y,W,H)
camera.position.set(0,camH,0)
let trainCount=0
for(const model of trains)model.visible=false
// Project the solids through the same near and far edges as the collision row.
// The crate reaches topZ. Only the crossbeam spans the lane above bottomZ.
function maintenance(item,x,w,t,back){
  const raised=item.type==='overhead'
  const unit=178*S*t/(playerDepth*56)
  const floor=Y+t
  const top=floor-unit*(raised?59:item.topZ)
  const base=floor-unit*item.bottomZ
  const steel='#273145', highlight='#d6dfe4'
  const far=(u,y)=>[laneX(item.lane,back)+(u-.5)*w*back/t,Y+(y-Y)*back/t]
  const near=u=>x+(u-.5)*w
  function shell(l,r,y,b){
    const edge=x<X?r:l
    poly([far(edge,y),far(edge,b),[near(edge),b],[near(edge),y]],'#202638')
    poly([far(l,y),far(r,y),[near(r),y],[near(l),y]],'#98a6b5')
    rect(near(l),y,(r-l)*w,b-y,steel)
  }
  if(raised){
    for(const u of [0,.925]){
      shell(u,u+.075,top,floor)
      rect(near(u+.012),base,w*.043,floor-base,'#bac5cf')
      rect(near(u+.012),base,w*.012,floor-base,'#fff6df')
      rect(near(u),floor-unit*5,w*.075,unit*5,steel)
      rect(near(u),floor-unit*5,w*.075,unit*1.5,'#ffb93e')
    }
  }
  shell(0,1,top,base)
  // Normalised front face, kept inside the silhouette at every depth.
  g.save()
  g.translate(near(0),top)
  g.scale(w/100,(base-top)/100)
  function stripes(y,h,fill,mark){
    g.save()
    rect(3,y,94,h,fill)
    g.clip()
    for(let i=-20;i<100;i+=22){
      poly([[i,y+h],[i+11,y+h],[i+22,y],[i+11,y]],mark)
    }
    g.restore()
  }
  rect(1,0,98,3,highlight)
  if(raised){
    rect(2,5,96,90,'#9d3031')
    stripes(10,78,'#e74835','#fff2cd')
    rect(2,92,96,5,'#ffce6c')
    rect(33,4,34,86,steel,4)
    for(const y of [17,46]){
      poly([[37,y],[50,y+14],[63,y],[63,y+14],[50,y+29],[37,y+14]],'#ffdf6b')
    }
    for(const u of [4,88])rect(u,3,8,10,'#fff3ab',2)
  }else{
    rect(3,4,94,92,grad(0,100,'#8796a1','#465360'))
    rect(9,30,82,55,steel,3)
    rect(12,33,76,49,'#536372',2)
    for(const u of [16,75]){
      rect(u,33,9,49,'#364252')
      rect(u,33,2,49,'#91a0a8')
    }
    stripes(7,20,'#ffd032','#1d2330')
    rect(1,27,98,3,'#141f30')
    for(const u of [5,83]){
      rect(u,24,12,12,steel,1)
      rect(u+2,25,8,7,highlight)
      rect(u-2,87,16,10,steel)
    }
    rect(31,39,38,33,'#273244',3)
    poly([[35,55],[50,43],[65,55],[65,62],[54,54],[54,68],[46,68],[46,54],[35,62]],'#ffda45')
    stripes(86,10,'#ffce32','#202435')
  }
  g.restore()
}
// Only the incoming row fades in. Draw all opaque carriages first.
let entryOpacity=1, entryStart=-1
function drawTrain(item,tail,heightScale=1,opacity=1){
  if(opacity<=0)return
  // Convert both ends to camera-space distances before projection. The
  // nose may cross the near plane while the rear is still on screen.
  const nose=focal*camH/H*(spawnDepth-(tail+item.height)*travel)
  const rear=focal*camH/H*(spawnDepth-tail*travel)
  const center=(item.lane-1)*lane
  if(rear<=camera.near)return
  const rearScale=focal/rear
  // Conservative rejection: even the farthest, highest or innermost point
  // must clear the bottom or side before returning the mesh to the pool.
  const roof=(trainBounds?.max.y??3.85)*heightScale
  // The centre rail points straight at the lens. Once the carriage clears
  // the runner, carry its roof below the frame before it reaches the lens.
  // Outer rails already lead out through the sides by perspective.
  const drop=center===0 ? roof*T.MathUtils.smoothstep(tail,player.y+player.height/2,710) : 0
  const halfWidth=trainBounds?Math.max(-trainBounds.min.x,trainBounds.max.x):1.5
  if(Y+(camH+drop-roof)*rearScale>H+1 || (Math.abs(center)-halfWidth)*rearScale>X+1)return
  if(nose>0){
    const t=focal*camH/nose
    if(Y+t<H*1.3)local(laneX(item.lane,t),Y+t,1,()=>{
      g.globalAlpha*=opacity;g.scale(1,.22);glow(0,-Math.min(12,t*.15),K*t*.46,'#100e25ff')
    })
  }
  if(renderer&&!renderer.getContext().isContextLost()){
    if(opacity<1){
      if(entryStart<0)entryStart=trainCount
      entryOpacity=opacity
    }
    if(trainCount===trains.length){
      const next=trains[0].clone()
      trains.push(next)
      scene.add(next)
    }
    const model=trains[trainCount++]
    model.visible=true
    model.getObjectByName("headlights").visible=!!item.oncoming
    model.scale.y=heightScale
    model.scale.z=(rear-nose)/(trainBounds.max.z-trainBounds.min.z)
    model.position.set(center,-drop,-nose-trainBounds.max.z*model.scale.z)
  }else{
    // Same bounds for the fallback, including a partially clipped nose.
    g.save()
    g.globalAlpha*=opacity
    const scale=focal/Math.max(camera.near,nose)
    const frontY=Y+(camH+drop-roof)*scale,backY=Y+(camH+drop-roof)*rearScale
    const left=center-halfWidth,right=center+halfWidth
    poly([[X+left*rearScale,backY],[X+right*rearScale,backY],
      [X+right*scale,frontY],[X+left*scale,frontY]],item.accentColor)
    rect(X+left*scale,frontY,2*halfWidth*scale,roof*scale,item.color)
    g.restore()
  }
}
function obstacle(item,shadowOnly=false){
  if(item.hit)return
  const top=getRowObstacleTopY(item)
  const entry=T.MathUtils.smoothstep(activeRow.y+activeRow.height+activeRow.lead,0,135)
  if(item.type==='tall')return shadowOnly?undefined:drawTrain(item,top,1,entry)
  const t=depth(top+item.height),back=depth(top),x=laneX(item.lane,t)
  const w=K*t*(item.type==="overhead"?.58:.51)
  g.save()
  g.globalAlpha=entry*Math.min(1,Math.max(0,(600-top)/40))
  if(shadowOnly)local(x,Y+t,1,()=>{g.scale(1,.22);glow(0,-12,K*t*.46,'#100e25ff')})
  else maintenance(item,x,w,t,back)
  g.restore()
}
let planted=0
function drawRunner(){
  local(laneX(lanePosition,playerDepth),H*.822-rooftop.level*roofLift*178*S/56,S,()=>{
    if(morning){
      g.save()
      g.rotate(.47)
      g.scale(1,.17)
      glow(88,0,120,'#361e4199')
      g.restore()
    }
    if(!night){
      g.save()
      g.transform(1,0,.53,-.36,0,0)
      g.globalAlpha=.27
      path('M-23 0L-30 -64L-19 -98L-32 -146L-14 -166Q0 -207 14 -166L32 -146L19 -98L30 -64L23 0L8 0L0 -76L-8 0Z','#321933')
      g.restore()
    }
    g.save();g.scale(1,.21);glow(0,-10,90,night?'#0e0924ff':'#1f1f37c9');g.restore()
    if(stallLight.power){
      g.save()
      g.globalAlpha=Math.min(.52,stallLight.power/(10+stallLight.x**2)*.32)
      g.rotate(Math.atan2(stallLight.z,stallLight.x)*.38)
      g.scale(1,.2)
      glow(-54,0,82,'#170e29ec')
      g.restore()
    }
    if(rewards.fever || rewards.Shield){
      g.save()
      g.strokeStyle=rewards.fever?'#ffba35':'#56efff'
      g.lineWidth=4
      g.shadowColor=g.strokeStyle;g.shadowBlur=12
      g.beginPath();g.ellipse(0,-90-player.jumpHeight*178/56,78,112,0,0,tau);g.stroke()
      g.restore()
    }
    if(rewards.Board){
      local(0,-player.jumpHeight*178/56,1,()=>{
        glow(0,7,62,'#83fff8cc')
        rect(-54,-7,108,17,'#281745',8)
        rect(-52,-6,104,8,'#68fff4',4)
        rect(-38,6,76,4,'#b784ff',2)
      })
    }
    if(animateRunner){
      planted=animateRunner(g,glow,distancePixels,elapsedRunSeconds,currentLane,player,travel,(lanePosition-1)*K*2/3,player.jumpHeight*178/56,stallLight)
      return
    }
    // Drive the pose from the existing trajectory, reversing it for landing.
    const pose=Math.min(jump.length-1,Math.floor(player.jumpHeight/11))
    const image=player.jumpHeight>0?jump[pose]:
      !ready&&distancePixels?stride[Math.floor(distancePixels/14)%stride.length]:runnerImage
    if(distancePixels&&!player.jumpHeight&&!player.isSliding){
      const frame=Math.floor(distancePixels/14)%12
      planted=frame===0?-1:frame===6?1:0
    }
    runner(image,player.jumpHeight*178/56,player.isSliding)
  })
}
function drawCoin(x,y,r){
  dot(x,y,r,'#dd791b');dot(x,y-r*.1,r*.93,'#ffdc57');dot(x,y,r*.68,'#ffad18')
  poly([[x,y-r*.6],[x+r*.4,y],[x,y+r*.6],[x-r*.4,y]],'#fff4a0')
}
for(const coin of coins){
  const t=depth(coin.y+coinSize/2),r=20*S*t/playerDepth
  const pull=rewards.Magnet?T.MathUtils.smoothstep(coin.y,180,500):0
  drawCoin(laneX(T.MathUtils.lerp(coin.lane,lanePosition,pull),t),Y+t-r*2,r)
}
const route=rooftop
const unitZ=focal*camH/H*travel
const groundZ=distance=>1/.446+(distance-distancePixels)*travel
const deckHeight=roofLift*178*S/56*camH/playerDepth
if(!deck){
  deck=buildDeck(route,metroMap)
  scene.add(deck)
}
deck.visible=groundZ(route.end)>0
if(deck.visible){
  deck.position.set((route.lane-1)*lane,0,-groundZ(route.start)*focal*camH/H)
  deck.scale.set(1,deckHeight,unitZ)
  const tail=player.y+player.height/2+distancePixels-route.tail
  drawTrain({lane:route.lane,height:route.tail-route.nose,color:'#aa5260',accentColor:'#523d50'},
    tail,deckHeight/3.94)
}
const behind=activeRow.active && activeRow.obstacles.some(o=>
  o.type==='overhead' && o.lane===Math.round(lanePosition) &&
  (player.isSliding || activeRow.y>player.y+player.height))
if(activeRow.active)for(const item of activeRow.obstacles)obstacle(item,true)
if(behind)drawRunner()
for(const pass of departingTrains)drawTrain(pass.item,pass.tail)
if(activeRow.active)for(const item of activeRow.obstacles)obstacle(item)
if(renderer && !renderer.getContext().isContextLost() && (trainCount || deck.visible)){
  const solidCount=entryStart<0?trainCount:entryStart
  if(solidCount || deck.visible){
    for(let i=solidCount;i<trainCount;i++)trains[i].visible=false
    renderer.render(scene,camera)
    g.drawImage(renderer.domElement,0,0)
  }
  if(entryStart>=0){
    const showDeck=deck.visible
    deck.visible=false
    for(let i=0;i<trainCount;i++)trains[i].visible=i>=entryStart
    renderer.render(scene,camera)
    deck.visible=showDeck
    g.save()
    g.globalAlpha=entryOpacity
    g.drawImage(renderer.domElement,0,0)
    g.restore()
  }
}else if(deck.visible){
  // Project the same quads for the game's canvas fallback.
  const {position,color}=deck.geometry.attributes
  const tint=new T.Color()
  for(let i=0;i<position.count;i+=6){
    const points=[0,1,2,5].map(k=>{
      const z=Math.max(.1,groundZ(route.start-position.getZ(i+k)))
      const t=H/z
      return [laneX(route.lane,t)+position.getX(i+k)*t/camH,
        Y+t*(1-position.getY(i+k)*deckHeight/camH)]
    })
    poly(points,tint.fromBufferAttribute(color,i).getStyle())
  }
}
if(deck.visible){
  for(let i=route.trail.length-1;i>=route.collected;i--){
    const z=groundZ(route.trail[i])
    if(z<=0)continue
    const t=H/z,r=20*S*t/playerDepth
    drawCoin(laneX(route.lane,t),Y+t*(1-deckHeight/camH)-2*r,r)
  }
}
if(rewards.pickup){
  const {lane:track,y,kind}=rewards.pickup
  const t=depth(y),x=laneX(track,t)
  const r=12+36*S*t/playerDepth
  const bob=Math.sin(elapsedRunSeconds*3.6)
  local(x,Y+t-r*(1.65+bob*.09),1,()=>{
    g.globalAlpha=T.MathUtils.smoothstep(y+activeRow.lead,120,230)*(1-T.MathUtils.smoothstep(y,540,600))
    glow(0,0,1.8*r,colors[kind]+'88')
    g.imageSmoothingQuality="high"
    g.rotate(.055*bob)
    g.drawImage(badges[kind],-r,-r,2*r,2*r)
  })
}
if(!behind)drawRunner()
if(!ready&&officer&&(rewards.chase||clock<3)){
  const left=rewards.chase||3-clock
  const x=laneX(rewards.copLane,playerDepth)+Math.min(93*S,W*.14)*(1-2*Math.min(1,Math.max(0,rewards.copLane-1)))
  local(x,H*(1.045+.26*(1-Math.min(1,left/1.7))),S*1.14,()=>{
    officer(g,glow,distancePixels+57,elapsedRunSeconds,1,{jumpHeight:0,isSliding:false},travel,0,0,{x:0,z:0,power:0})
    rect(-28,-138,56,17,'#272737',3)
    text('POLICE',0,-129,12,'white')
  })
}
function text(str,x,y,size,f){g.fillStyle=f;g.font='900 '+size+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(str,x,y)}
if(rainLevel){
  g.save()
  g.globalAlpha=rainLevel
  for(let layer=1;layer<=3;layer++){
    g.strokeStyle='rgba(213,233,255,'+(.08*layer)+')'
    g.lineWidth=.48*layer
    g.beginPath()
    for(let i=0;i<125;i++){
      const y=(i*97+clock*H*(.65+layer*.39))%(H+60)-30
      const x=(i*167+layer*91+W-y*.14)%W
      g.moveTo(x,y);g.lineTo(x-layer*1.6,y+layer*10)
    }
    g.stroke()
  }
  for(let i=0;i<45;i++){
    const p=(clock*2+i*.37)%1
    g.globalAlpha=(1-p)*rainLevel*.6
    g.beginPath();g.ellipse((i*137)%W,H*(.58+(i*.173)% .42),9*p,2*p,0,0,tau);g.stroke()
  }
  g.restore()
}
const shade=g.createRadialGradient(X,H*.51,H*.23,X,H*.51,Math.hypot(X,H*.55))
shade.addColorStop(0,'#130e2000');shade.addColorStop(1,'#130e2059')
rect(-8,-8,W+16,H+16,shade)
g.restore()
const pad=W<600?18:36
for(let j=0;j<2;j++)local(j?W-pad-86:pad,26,1,()=>{
rect(0,0,j?86:112,40,'#fac58688',20)
rect(1,1,j?84:110,38,'#201838',20)
if(j){
dot(22,20,12,'#e88a24');dot(22,19,11,'#ffdf52');dot(22,19,8,'#ffae23')
poly([[22,12],[27,19],[22,26],[17,19]],'#fff28b')
text(String(coinCount),57,21,coinCount<100?20:15,'white')
}else{
text('SCORE',36,21,12,'#ffd584');text(String(score),85,21,score<100?20:score<1000?16:12,'white')
}})
if(!ready){
  const f=rewards.fever
  if(f){
    const wash=g.createLinearGradient(0,0,W,0)
    for(const at of [0,.13,.87,1])wash.addColorStop(at,at===0||at===1?'#ff922969':'#ff922900')
    rect(0,0,W,H,wash)
  }
  local(pad,71,1,()=>{
    rect(0,0,112,26,'#201838ed',10)
    text(f?'FEVER   '+Math.ceil(f)+'s':'FEVER   '+coinCount%50+' / 50',56,10,11,'#ffdc76')
    rect(10,19,92,3,'#514261',1)
    rect(10,19,92*(f?f/10:coinCount%50/50),3,'#ffb635',1)
    if(rewards.combo>1){
      rect(0,30,112,23,'#201838ed',10)
      text('COMBO  ×'+rewards.combo,56,42,12,'#92fff0')
    }
  })
  let row=0
  for(const kind of Object.keys(colors)){
    if(!rewards[kind])continue
    const y=71+28*row++
    rect(W-pad-108,y,108,24,'#201838ed',10)
    g.drawImage(hudBadges[kind],W-pad-106,y+1,22,22)
    const label=kind==='Double'?'2× SCORE':kind.toUpperCase()
    text(label+(kind==='Shield'?'': '  '+Math.ceil(rewards[kind])+'s'),W-pad-43,y+12,10,colors[kind])
  }
  if(rewards.flash){
    local(X,Math.min(158,H*.31)+10*T.MathUtils.smoothstep(rewards.flash,1.04,1.25),Math.min(1,W/500),()=>{
      g.globalAlpha=T.MathUtils.smoothstep(rewards.flash,0,.26)*(1-T.MathUtils.smoothstep(rewards.flash,1.09,1.25))
      rect(-99,-17,198,34,'#211731ed',17)
      text(rewards.notice,0,0,16,'#ffe179')
    })
  }
}
if(!ready){
  const w=Math.min(152,W*.4)
  rect(X-w/2,H-36,w,25,'#201838dc',13)
  text(districts[zone].toUpperCase(),X,H-23,11,'#ffdb92')
}
if(target){
  rect(pad,ready?125:127,112,24,'#251934ed',12)
  text((score>target?'WON ':'BEAT ')+target,pad+56,ready?137:139,12,'#ffdf83')
}
if(!ready){
  const status=rewards.grace?'SAFE':rewards.chase?'POLICE':eventTime?event:''
  if(status){
    rect(12,H-63,124,24,'#261933ed',12)
    text(status.toUpperCase()+' '+Math.ceil(rewards.grace||rewards.chase||eventTime)+'s',74,H-51,11,'#ffdc88')
  }
}
if(!ready)arrival(g,W,H,scroll-stationDistance*travel,rect)
// Align the painted button with its safe-area-aware HTML touch target.
if(ready)local(X,document.getElementById('startButton').offsetTop,S,()=>{
g.shadowColor='#100c27';g.shadowBlur=20
rect(-124,-29,248,63,'#bd4a31',32);g.shadowBlur=0
rect(-124,-31,248,60,grad(-31,29,'#fff38b','#ffb32d'),30)
rect(-110,-28,220,2,'#fffbc4',1)
text('Tap to Run',-10,1,25,'#381933')
path('M75 -7 L82 0 75 7 M85 -7 L92 0 85 7',null,'#6a3027',3)
})

return planted
}
window.stationNumber=stationNumber
window.drawJaipur=draw
await previewDecoded
const script=document.createElement('script')
script.src='game.js?v=motion17'
document.body.append(script)
