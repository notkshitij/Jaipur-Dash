// One static maintenance deck. Local Z is negative along the run, in road units.
// The parent transform converts road units to the existing GLB camera space.
import * as T from 'three'

export function buildDeck(route,metroMap) {
  const {start,nose,tail,end}=route
  const positions=[],colors=[]
  const vertex=([x,d,h],color)=>{
    positions.push(x,h,start-d)
    colors.push(color.r,color.g,color.b)
  }
  function quad(a,b,c,d,paint){
    const color=new T.Color(paint)
    for(const pt of [a,b,c,a,c,d])vertex(pt,color)
  }
  for(const [a,b,up,down] of [[start,nose,0,1],[nose,tail,1,1],[tail,end,1,0]]){
    const flat=up===down
    const h=d=>up+(down-up)*(d-a)/(b-a)
    const p=(x,d,lift=0)=>[x,d,h(d)+lift]
    const strip=(x,y,l,r,lift,color)=>quad(p(x,l,lift),p(y,l,lift),p(y,r,lift),p(x,r,lift),color)
    const w=flat?1.26:1.42
    strip(-w,w,a,b,0,flat?'#526476':'#304256')
    for(const side of [-1,1]){
      const x=side*w
      quad(p(x,a),p(x,b),[x,b,flat?.93:0],[x,a,flat?.93:0],'#222638')
      strip(x,x-side*.18,a,b,.002,flat?'#f5ebc4':'#ffbe32')
      if(!flat)for(let d=a+9;d<b-14;d+=28){
        const y=x-side*.18
        quad(p(x,d,.003),p(y,d-6,.003),p(y,d+5,.003),p(x,d+11,.003),'#221e30')
      }
    }
    for(let d=a+40;d<b;d+=40)strip(1.05,-1.05,d-2,d,.001,'#233145')
    if(!flat)for(let d=a+28;d<b-30;d+=68){
      for(const s of [-1,1])quad(p(0,d+26,.004),p(s*.85,d,.004),
        p(s*.85,d-12,.004),p(0,d+14,.004),up?'#baf8ea':'#ffdc56')
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const deck=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  if(metroMap){
    const panel=new T.PlaneGeometry(2.18,(tail-nose)/3)
    const uv=panel.attributes.uv
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(425+403*uv.getX(i))/1254,1-(1242-460*uv.getY(i))/1254)
    }
    const metal=new T.MeshBasicMaterial({map:metroMap,color:0xc4c2ca})
    for(let i=0;i<3;i++){
      const tile=new T.Mesh(panel,metal)
      tile.rotation.x=-Math.PI/2
      tile.position.set(0,1.003,start-nose-(i+.5)*(tail-nose)/3)
      deck.add(tile)
    }
  }
  return deck
}
