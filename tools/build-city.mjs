import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFileSync} from 'node:fs'
globalThis.FileReader=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const city=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9})
let pieces=[]
function add(geo,x,y,z,color){
  geo.translate(x,y,z)
  const rgb=new T.Color(color).toArray()
  const data=new Float32Array(geo.attributes.position.count*3)
  for(let i=0;i<data.length;i+=3)data.set(rgb,i)
  geo.setAttribute('color',new T.BufferAttribute(data,3))
  pieces.push(geo.index?geo.toNonIndexed():geo)
}
const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),x,y,z,c)
const cream=0xffdfab,red=0xa33d2a,pink=0xe88059,gold=0xffb339
function finish(name){
  const mesh=new T.Mesh(mergeGeometries(pieces),mat)
  mesh.name=name;city.add(mesh);pieces=[]
}
function niche(x,y,z,w,h,c){
  const a=new T.Shape()
  a.moveTo(-w/2,0);a.lineTo(w/2,0);a.lineTo(w/2,h*.66)
  a.quadraticCurveTo(w*.54,h*.88,0,h)
  a.quadraticCurveTo(-w*.54,h*.88,-w/2,h*.66)
  a.closePath()
  add(new T.ExtrudeGeometry(a,{depth:.045,bevelEnabled:false,curveSegments:4}),x,y,z,c)
}
for(let j=-7;j<=7;j++){
  const x=j*2.45,n=5-Math.floor((Math.abs(j)+1)/3),z=-.022*x*x
  box(x,n*1.38,z-1.6,2.5,n*2.76,3,pink)
  for(let k=0;k<n;k++){
    const y=k*2.76
    box(x,y+1.29,z,2.13,2.52,.94,k%2?0xd96d4e:0xe8825f)
    box(x,y+.16,z,2.52,.18,1.56,cream)
    box(x,y+2.49,z,2.46,.17,1.38,red)
    box(x,y+2.61,z,2.58,.08,1.55,cream)
    for(const side of [-1,1]){
      box(x+side*.94,y+1.31,z+.52,.105,2.26,.2,cream)
      box(x+side*.94,y+2.26,z+.54,.25,.15,.26,gold)
    }
    niche(x,y+.38,z+.48,1.56,1.98,cream)
    niche(x,y+.4,z+.54,1.34,1.82,red)
    for(let u=-1;u<=1;u++){
      niche(x+u*.4,y+.58,z+.6,.34,1.23-Math.abs(u)*.23,(j+k+u)%5?0x412235:0xffb641)
    }
    box(x,y+.5,z+.65,1.6,.1,.5,cream)
    for(let u=-3;u<=3;u++)box(x+u*.21,y+.69,z+.85,.068,.34,.06,pink)
    box(x,y+.86,z+.86,1.58,.065,.1,cream)
  }
  const top=n*2.76
  add(new T.SphereGeometry(1.12,20,9,0,Math.PI*2,0,Math.PI/2),x,top,z,0xdb7050)
  add(new T.CylinderGeometry(.024,.13,.76,8),x,top+1.39,z,gold)
  for(const s of [-1,1])box(x+s*1.08,top+.32,z,.14,.85,.14,cream)
}
finish('HawaMahal')
for(let i=0;i<4;i++){
  const fabric=[0x953027,0x16655d,0xe8aa48,0x803f5d][i]
  for(const x of [-.49,.49]){
    box(x,.5,.035,.035,1,.07,pink)
    box(x,.26,.078,.019,.52,.04,cream)
    box(x,.045,.074,.056,.09,.11,red)
  }
  box(0,.99,.045,1,.035,.16,cream)
  box(0,.54,.07,1,.035,.18,red)
  for(let u=0;u<12;u++){
    const c=u%2?fabric:cream
    add(new T.BoxGeometry(.084,.012,.215).rotateX(.28),-.458+u/12,.436,.1,c)
    box(-.458+u/12,.387,.201,.084,.046,.01,c)
  }
  box(0,.61,.085,.69,.024,.17,cream)
  for(let u=-5;u<=5;u++)box(u*.058,.673,.16,.014,.12,.014,red)
  box(0,.737,.16,.68,.02,.022,cream)
  finish('Bay'+i)
}
const bytes=await new GLTFExporter().parseAsync(city,{binary:true})
writeFileSync('assets/models/pink-city.glb',Buffer.from(bytes))
