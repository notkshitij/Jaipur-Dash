export const districts=['Hawa Mahal','Jal Mahal','Patrika Gate','Amer Fort']

// Draw the distant landmark above the track vanishing point.
export function landmark(zone,{rect,dot,path,local},night){
  const pink=night?'#af4a52':'#df755b', gold='#ffcb73', ivory='#ffe8b7'
  const shade=night?'#412241':'#9b4144', windowColor=night?'#ffbd52':'#542e47'
  function arch(x,y,s){
    local(x,y,s,()=>path('M-6 0V-9 Q-7 -13 0 -17 Q7 -13 6 -9V0Z',windowColor,ivory,1.3))
  }
  function tower(x,y,s){
    local(x,y,s,()=>{
      rect(-14,-24,28,25,pink)
      arch(0,0,1.1)
      path('M-15 -25 Q-15 -35 0 -41 Q15 -35 15 -25Z',gold,shade,1)
      rect(-17,-26,34,3,ivory);rect(-1,-47,2,7,gold);dot(0,-47,2,gold)
    })
  }
  if(zone===0){
    for(let i=-6;i<=6;i++){
      const h=3+Math.floor((6-Math.abs(i))/2)
      local(i*21,0,1,()=>{
        rect(-11,-h*22,22,h*22,pink)
        for(let j=0;j<h;j++){
          arch(0,-j*22-3,.86)
          rect(-11,-j*22-2,22,2,ivory)
          rect(-10,-j*22-20,2,18,gold)
        }
        tower(0,-h*22,.61)
      })
    }
  }else if(zone===1){
    rect(-280,-38,560,39,night?'#315077':'#59a7b4')
    rect(-119,-86,238,52,'#d68b48')
    for(let i=-9;i<=9;i++){
      arch(i*12,-39,.74);arch(i*12,-61,.71)
      rect(i*12-3,-34,6,16+(i%4)*3,'#ffc07880')
    }
    rect(-124,-89,248,5,ivory)
    for(const x of [-107,-56,0,56,107])tower(x,-89,x===0?1.32:.79)
    for(let i=0;i<36;i++)rect((i*73)%354-180,-31+(i*13)%30,20,1,'#ffe8c67a')
  }else if(zone===2){
    for(let i=-2;i<=2;i++){
      const h=i===0?119:92
      local(i*48,0,1,()=>{
        rect(-24,-h,48,h,'#eb8d82');rect(-23,-h,4,h,ivory)
        rect(-24,-h,48,6,gold);rect(-22,-h+9,44,9,'#287a85')
        for(let k=-2;k<=2;k++)dot(k*8,-h+13,2.5,ivory)
        arch(0,-1,i===0?3.2:2.85)
        tower(0,-h,.91)
        for(const side of [-1,1])for(let k=0;k<6;k++)dot(side*20,-9-k*10,2,gold)
      })
    }
  }else{
    path('M-420 0L-240 -95L-187 -70L-77 -125L91 -89L240 -135L420 0Z',night?'#463355':'#ab7460')
    for(let i=-5;i<=5;i++){
      const h=118-Math.abs(i)*12
      rect(i*32-16,-h,33,h,'#d18a4d')
      rect(i*32-16,-h,5,h,'#b96640')
      for(let k=-1;k<=1;k++){rect(i*32+k*10-3,-h-6,6,7,gold);arch(i*32+k*9,-h+22,.5)}
      if(i%3===0)tower(i*32,-h,1)
    }
    rect(-30,-80,60,80,pink);arch(0,0,3.6)
  }
}

// Each crop extends to the tire or hoof contact line in the atlas.
const traffic=new Image()
traffic.src='assets/traffic.png'
const crops=[
  [48,40,595,666,68,[[-19,-30],[10,-30]]],
  [680,10,670,697,74,[]],
  [1400,24,772,675,93,[[-40,-30],[8,-30]]]
]
export function streetLife({scroll,H,X,Y,K,local,dot,g,night,rainLevel}){
  if(!traffic.naturalWidth)return
  for(const i of [0,2,1]){
    const z=1+((i*8+24-scroll*(i===1?.48:1.12)%24)%24)
    const t=H/z
    if(1.02*K*t>X)continue
    const [sx,sy,sw,sh,h,lights]=crops[i],w=h*sw/sh
    const scale=t/104*Math.min(1,K/1.05)
    const x=X+(i===1?1.17:-1.62)*K*t
    local(x,Y+t,scale,()=>{
      const alpha=Math.min(1,(25-z)/5)
      g.globalAlpha=alpha
      const shadow=g.createRadialGradient(0,0,0,0,0,w*.65)
      shadow.addColorStop(0,'#160f19dd');shadow.addColorStop(1,'#20132400')
      g.save();g.scale(1,.19);g.fillStyle=shadow
      g.fillRect(-w,-w,2*w,2*w);g.restore()
      if(rainLevel){
        g.save();g.scale(1,-.52);g.globalAlpha*=rainLevel*.18
        g.drawImage(traffic,sx,sy,sw,sh,-w/2,-h,w,h);g.restore()
      }
      g.globalAlpha*=night?.77:.96
      g.drawImage(traffic,sx,sy,sw,sh,-w/2,-h,w,h)
      if(night||rainLevel)for(const [u,v] of lights){
        dot(u,v,3,'#fff4ce')
        const halo=g.createRadialGradient(u,v,1,u,v,13)
        halo.addColorStop(0,'#ffdf92b0');halo.addColorStop(1,'#ffdb8000')
        dot(u,v,13,halo)
      }
    })
  }
}
