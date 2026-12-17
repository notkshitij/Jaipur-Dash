// World-space station over the existing track. Depth is measured in the same
// inverse projection units as the bazaar. X = +/-1 marks the outside rails.
// Fictional arcade circuit. Only the current and approaching stretches can
// intersect the view. Their coordinates use the same road distance as the rails.
const stops=[
  ['Chandpole','hall'],
  ['Ajmeri Gate','gateway'],
  ['Sindhi Camp','bus'],
  ['Railway Station','clock'],
  ['Civil Lines','trees'],
  ['Ram Nagar','kites'],
  ['Shyam Nagar','tiles'],
  ['Sodala','flyover']
]
const spacing=44, pitch=3.05, bays=10, length=bays*pitch
export const stationNumber = progress => Math.floor(progress/spacing)
export function onPlatform(distance){
  return distance>=0 && distance%spacing<length
}
export function drawStation(view){
  const progress=view.scroll-view.stationDistance*view.travel
  const current=Math.floor(progress/spacing)
  for(let i=current+1;i>=Math.max(0,current);i--){
    const [name,kind]=stops[i%stops.length]
    drawStop(view,1/.446+i*spacing-progress,name,kind)
  }
}
export function arrival(g,W,H,progress,rect){
  if(progress<0)return
  const d=progress%spacing
  if(d>=12)return
  const index=stationNumber(progress)%stops.length
  const w=Math.min(W-30,248),h=55
  g.save()
  g.globalAlpha=Math.min(1,d/.25,(12-d)/1.3)
  g.translate(W/2,Math.min(81,H*.19))
  rect(-w/2,0,w,h,'#ffca83',16)
  rect(1-w/2,1,w-2,h-2,'#211935',15)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#ffd17e';g.font='bold 10px Arial'
  g.fillText('FICTIONAL ROUTE   ·   0'+(index+1)+' / 0'+stops.length,0,15)
  g.fillStyle='#fff5e5';g.font='bold 21px Arial'
  g.fillText(stops[index][0],0,36,w-10)
  g.restore()
}

function drawStop({g,W,H,X,Y,K,night,morning,poly,rect,glow},entry,name,kind){
  const exit=entry+length
  if(entry>26 || exit<.28)return
  const scale=z=>H/Math.max(.28,z)
  const point=(x,y,z)=>{
    const t=scale(z)
    return [X+K*x*t,Y+y*t]
  }
  const near=scale(entry),far=scale(exit)
  const roof=-.89, floor=.835, wall=1.98, lip=1.045
  const stone=night?'#b15a61':morning?'#e18b68':'#d48778'
  const lit=night?'#eb966f':morning?'#ffc581':'#f6b396'
  const shade=night?'#633348':'#945356'
  const cream=night?'#ffdfaa':'#fff0cb'
  const ceiling=night?'#20243e':'#3c485a'
  const teal=night?'#103244':'#194553'
  const honey='#ffc255'
  function horizontal(x1,x2,y,a,b,color){
    poly([point(x1,y,a),point(x2,y,a),point(x2,y,b),point(x1,y,b)],color)
  }
  function vertical(x,y1,y2,a,b,color){
    poly([point(x,y1,a),point(x,y2,a),point(x,y2,b),point(x,y1,b)],color)
  }
  function cross(x1,x2,y1,y2,z,color){
    const t=scale(z)
    rect(X+x1*K*t,Y+y1*t,(x2-x1)*K*t,(y2-y1)*t,color)
  }
  function sign(z){
    const t=scale(z),w=K*t*1.89,h=Math.min(t*.235,w*.22)
    const y=Y+roof*t
    if(y+h+t*.09<0||w<12)return
    if(!covered){
      cross(-1.31,1.31,roof-.043,roof,z,teal)
      for(const side of [-1,1])cross(side*1.22,side*1.28,roof,.835,z,teal)
    }
    for(const side of [-1,1])cross(side*.67-.012,side*.67+.012,roof,roof+.09,z,'#152035')
    g.save()
    g.translate(X,y+.075*t)
    rect(-w/2,0,w,h,cream,h*.09)
    rect(-w/2+h*.04,h*.04,w-h*.08,h*.92,teal,h*.065)
    g.fillStyle='#fff3cc'
    g.font='bold '+Math.min(h*.66,w*.131)+'px Arial'
    g.textAlign='center'
    g.textBaseline='middle'
    g.fillText(name.toUpperCase(),0,h*.535,w*.89)
    g.restore()
  }

  g.save()
  // Only the distant silhouette blends into the city haze. All foreground
  // pieces project continuously through the camera, including the last bay.
  g.globalAlpha=Math.min(1,(26-entry)/8)
  const covered=kind==='hall'
  if(covered)horizontal(-wall,wall,roof,entry,exit,ceiling)
  for(const side of [-1,1]){
    const panel=(y1,y2,col)=>vertical(side*wall,y1,y2,entry,exit,col)
    if(covered){
    panel(roof,.85,stone)
    panel(roof,-.48,shade)
    panel(-.52,-.49,lit)
    panel(.53,.835,shade)
    panel(.52,.55,cream)
    }
    horizontal(side*lip,side*wall,floor,entry,exit,night?'#8f7477':'#c2aaa0')
    vertical(side*lip,floor,1,entry,exit,'#483948')
    vertical(side*lip,floor,floor+.03,entry,exit,cream)
    horizontal(side*1.075,side*1.14,floor,entry,exit,honey)
    horizontal(side*1.18,side*1.195,floor,entry,exit,cream)
    if(!covered)continue
    horizontal(side*.89,side*.95,roof,entry,exit,'#111a2f')
    horizontal(side*.52,side*.54,roof,entry,exit,'#667080')
    vertical(side*1.64,roof,-.735,entry,exit,shade)
    vertical(side*1.64,-.76,-.734,entry,exit,lit)
  }
  // A light wash is the only station surface on the track. It preserves
  // the original lane lines, sleeper phase and vanishing point.
  const tint=g.createLinearGradient(0,Y+far,0,Y+near)
  const fade=Math.min(.48,35/(near-far))
  const wash=night?'#96dafa12':'#22284032'
  tint.addColorStop(0,'transparent')
  tint.addColorStop(fade,wash)
  tint.addColorStop(1-fade,wash)
  tint.addColorStop(1,'transparent')
  horizontal(-1,1,1,entry,exit,tint)

  // Outdoor stops reuse the platform lips. Front faces are always beyond
  // the outer rail, and anything spanning the track stays above the horizon.
  function gateway(z){
    const pink=night?'#cc5664':'#e77468'
    for(const side of [-1,1]){
      const block=(a,b,c,d,col)=>cross(side*a,side*b,c,d,z,col)
      block(1.12,2.28,-1.46,.84,pink)
      block(1.19,1.24,-1.22,.84,cream)
      block(1.35,2.08,-.53,.84,shade)
      block(1.41,2.02,-.46,.84,'#58283f')
      block(1.06,2.33,-1.51,-1.43,cream)
      block(1.09,2.32,-.76,-.68,cream)
      block(1.41,1.98,-1.84,-1.5,pink)
      poly([[1.31,-1.84],[1.4,-2],[1.69,-2.17],[2,-2],[2.1,-1.84]].map(([x,y])=>point(x*side,y,z)),lit)
    }
    for(const [delta,col] of [[.05,cream],[0,pink]]){
      poly([[-1.18,-1.43],[1.18,-1.43],[1.18,-.33+delta],[1,-.62+delta],
        [.69,-.83+delta],[0,-1.08+delta],[-.69,-.83+delta],[-1,-.62+delta],[-1.18,-.33+delta]]
        .map(([x,y])=>point(x,y,z)),col)
    }
    cross(-1.13,1.13,-1.47,-1.4,z,cream)
    for(let j=-5;j<=5;j++)cross(j*.19-.042,j*.19+.042,-1.32,-1.18,z,honey)
  }
  function bus(side,z,i){
    const face=(a,b,c,d,col)=>cross(side*a,side*b,c,d,z,col)
    const paint=i%4?'#168887':'#e28636'
    vertical(side*1.26,-.33,.72,z,z+4.4,paint)
    for(let k=0;k<5;k++)vertical(side*1.26,-.19,.19,z+.12+.84*k,z+.83+.84*k,'#182442')
    for(const x of [1.38,2.02])face(x,x+.19,.63,.835,'#17162d')
    face(1.26,2.32,-.33,.71,paint)
    face(1.26,2.32,-.37,-.31,cream)
    face(1.32,2.26,-.27,.27,'#17223b')
    face(1.36,2.22,-.23,-.12,'#392738')
    face(1.5,2.08,-.2,-.16,honey)
    face(1.77,1.81,-.12,.27,paint)
    face(1.26,2.32,.31,.41,cream)
    face(1.53,2.05,.48,.61,'#242036')
    for(const x of [1.33,2.09])face(x,x+.15,.48,.55,'#fffbbc')
    face(1.22,2.36,.64,.7,'#303149')
    horizontal(side*1.08,side*2.4,floor,z-.5,z-.41,cream)
  }
  function disc(x,y,r,z,color){
    const [cx,cy]=point(x,y,z)
    g.beginPath()
    g.arc(cx,cy,r*scale(z),0,Math.PI*2)
    g.fillStyle=color;g.fill()
  }
  function landmark(side,z){
    const panel=(a,b,c,d,col)=>cross(side*a,side*b,c,d,z,col)
    const shape=(pts,col)=>poly(pts.map(([x,y])=>point(x*side,y,z)),col)
    if(kind==='clock'){
      panel(1.44,2.04,-1.34,.835,shade)
      panel(1.49,1.99,-1.27,.835,stone)
      for(const x of [1.55,1.76])panel(x,x+.14,-.35,.6,teal)
      panel(1.24,2.24,-1.42,-1.32,cream)
      shape([[1.19,-1.42],[1.74,-1.8],[2.29,-1.42]],shade)
      panel(1.25,2.23,-.61,-.55,cream)
      disc(side*1.74,-.97,.327*K,z,teal)
      disc(side*1.74,-.97,.28*K,z,'#fff1bb')
      panel(1.72,1.76,-.97-.22*K,-.97,z,teal)
      shape([[1.72,-.97],[1.75,-1],[1.93,-.97+.12*K],[1.9,-.97+.16*K]],teal)
    }else if(kind==='trees'){
      panel(1.16,2.28,.57,.835,shade)
      panel(1.14,2.3,.55,.61,cream)
      panel(1.67,1.83,-.46,.55,'#603842')
      const leaves=night?['#174047','#256052','#428265']:['#31644a','#458451','#83af56']
      for(const [x,y,r,c] of [[1.85,-.54,.79,0],[1.7,-.87,.63,1],[1.52,-.54,.46,1],[1.67,-1.06,.38,2]]){
        shape(Array.from({length:9},(_,k)=>{
          const a=k*2*Math.PI/9
          return [x+r*Math.cos(a),y+r*.76*Math.sin(a)]
        }),leaves[c])
      }
    }else if(kind==='tiles'){
      vertical(side*1.43,-.84,.835,z,z+pitch,'#133961')
      for(const h of [-.84,.69])vertical(side*1.43,h,h+.08,z,z+pitch,'#61cbd0')
      panel(1.2,1.7,-.88,.835,'#21528b')
      panel(1.18,1.72,-.89,-.82,cream)
      for(const y of [-.52,0,.52]){
        shape([[1.45,y-.235],[1.68,y],[1.45,y+.235],[1.22,y]],'#7de0da')
        shape([[1.45,y-.155],[1.6,y],[1.45,y+.155],[1.3,y]],'#173567')
        disc(1.45*side,y,.057*K,z,honey)
      }
    }
  }
  function kites(z,i){
    for(const side of [-1,1])cross(side*1.32,side*1.37,-1.31,.835,z,shade)
    const line=x=>-1.28+.38*(1-(x/1.36)**2)
    for(let k=-3;k<=3;k++){
      const x=k*.38,y=line(x)
      const paint=['#fb657b','#ffd558','#39d2bb','#ff8b49'][(k+3+i)%4]
      poly([[x-.19,line(x-.19)],[x+.19,line(x+.19)],[x+.19,line(x+.19)+.014],[x-.19,line(x-.19)+.014]]
        .map(([a,b])=>point(a,b,z)),cream)
      poly([point(x,y,z),point(x+.16,y+.12,z),point(x,y+.31,z),point(x-.16,y+.12,z)],paint)
      poly([point(x,y,z),point(x,y+.31,z),point(x-.16,y+.12,z)],'#33144344')
      cross(x-.01,x+.01,y+.31,y+.385,z,cream)
    }
  }
  function flyover(z){
    const concrete=night?'#393451':'#75697a'
    for(const side of [-1,1]){
      cross(side*1.31,side*1.71,-.9,.835,z,concrete)
      cross(side*1.31,side*1.38,-.9,.835,z,'#91839a')
      cross(side*1.1,side*2.04,-.99,-.76,z,concrete)
      for(const x of [.85,2.38]){
        cross(side*x,side*(x+.045),-1.95,-1.32,z,teal)
        cross(side*(x-.27),side*(x+.05),-1.96,-1.9,z,honey)
      }
    }
    horizontal(-14,14,-1,z,z+2.4,'#1e223b')
    cross(-14,14,-1.35,-1,z,concrete)
    cross(-14,14,-1.35,-1.31,z,'#b5a4a0')
    cross(-14,14,-1.12,-1.06,z,'#171e38')
    for(let k=-6;k<=6;k++)cross(k*.52,k*.52+.24,-1.27,-1.21,z,honey)
  }
  for(let i=bays;i>=0;i--){
    const z=entry+i*pitch
    if(z<.01)continue
    const t=scale(z)
    if(!covered){
      if(kind==='gateway' && (i===1||i===4||i===8))gateway(z)
      if(kind==='bus' && i%2===1)for(const side of [-1,1])bus(side,z,i-1)
      if(kind==='kites' && i%2===1)kites(z,i)
      if(kind==='flyover' && (i===3||i===8))flyover(z)
      if((kind==='clock' && (i===3||i===8)) || (kind==='trees' && i%2===1) ||
          (kind==='tiles' && i<bays)){
        for(const side of [-1,1])landmark(side,z)
      }
      if(i===0 || i===5)sign(z)
      continue
    }
    if(i<bays){
      for(const side of [-1,1]){
        // Recessed tile panels, with a rose sandstone surround.
        const inset=(a,b,top,bottom,col)=>vertical(side*wall,top,bottom,z+a,z+b,col)
        inset(.35,2.77,-.39,.46,lit)
        inset(.42,2.7,-.355,.43,shade)
        inset(.51,2.64,-.305,.39,teal)
        inset(.51,2.64,.285,.312,honey)
        for(const offset of [1.18,1.93])inset(offset,offset+.034,-.305,.39,stone)
        for(const offset of [.7,1.45,2.2,2.95]){
          horizontal(side*1.19,side*wall,floor,z+offset,z+offset+.017,'#52354866')
        }
        horizontal(side*.6,side*.79,roof,z+.32,z+2.62,'#121d30')
        horizontal(side*.63,side*.76,roof,z+.38,z+2.55,'#fff6d3')
        const p=point(side*.695,roof,z+1.2)
        glow(...p,scale(z+1.2)*.28,'#ffe99b44')
      }
      horizontal(-wall,wall,-.824,z,z+.16,'#171c31')
    }
    cross(-wall,wall,roof,-.821,z,'#784451')
    cross(-wall,wall,-.834,-.818,z,lit)
    for(const side of [-1,1]){
      if(K*t*1.22>X+1)continue
      const column=(a,b,y1,y2,col)=>cross(side*a,side*b,y1,y2,z,col)
      horizontal(side*1.26,side*1.85,floor,z,z+.43,'#381e3966')
      vertical(side*1.34,-.74,.835,z,z+.215,shade)
      vertical(side*1.34,-.62,.67,z,z+.05,lit)
      column(1.34,1.56,-.75,.835,stone)
      column(1.365,1.395,-.65,.69,lit)
      column(1.525,1.56,-.65,.69,shade)
      column(1.284,1.62,.66,.835,teal)
      column(1.284,1.62,.66,.684,honey)
      column(1.27,1.635,-.76,-.65,lit)
      column(1.27,1.635,-.69,-.664,cream)
      // Stepped brackets sit above the platform, clear of the running lanes.
      poly([[1.16,-.82],[1.84,-.82],[1.65,-.75],[1.59,-.687],[1.32,-.687],[1.29,-.75]]
        .map(([x,y])=>point(side*x,y,z)),stone)
      column(1.16,1.84,-.821,-.797,cream)
    }
    if(i===0){
      for(const side of [-1,1]){
        cross(side*lip,side*wall,floor,1,z,shade)
        cross(side*lip,side*wall,floor,floor+.023,z,cream)
        cross(side*lip,side*wall,.975,1,z,'#432a40')
        cross(side*1.82,side*wall,roof,floor,z,stone)
        cross(side*1.82,side*1.854,roof,floor,z,lit)
      }
      cross(-wall,wall,-1.085,roof,z,stone)
      cross(-wall,wall,-1.085,-1.048,z,cream)
      cross(-wall,wall,-.945,roof,z,shade)
      cross(-wall,wall,-.925,-.906,z,honey)
    }
    if(i===0||i===5)sign(z)
  }
  g.restore()
}
