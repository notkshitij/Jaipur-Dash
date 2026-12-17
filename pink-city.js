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

// Roadside traffic stays outside the three playable lanes.
export function streetLife({scroll,H,X,Y,K,local,rect,dot,path,g,night}){
  for(let i=0;i<3;i++){
    const speed=i===1?1:1.18
    const z=1+((i*8+24-(scroll*speed)%24)%24)
    const t=H/z,side=i===1?1:-1
    if(1.08*K*t>X)continue
    const scale=t/104*Math.min(1,K/1.05)
    local(X+side*(i===1?1.42:1.64)*K*t,Y+t,scale,()=>{
      g.globalAlpha=Math.min(1,(25-z)/5)
      g.beginPath();g.ellipse(0,-1,43,6,0,0,Math.PI*2)
      g.fillStyle='#22162c66';g.fill()
      if(i===1){
        for(let leg=0;leg<4;leg++){
          const x=leg*12-22
          rect(x,-43,5,44,'#95512e');rect(x-2,-4,9,5,'#482439')
        }
        path('M-29 -41 Q-38 -70 -19 -63 Q-8 -91 11 -65 Q24 -59 26 -90 L41 -89 Q32 -64 29 -48 Q13 -31 -29 -41Z','#c27a3b')
        rect(23,-99,27,15,'#cf8846',7);dot(35,-94,2,'#321934')
        rect(-21,-62,35,18,'#c92e51',3);rect(-20,-53,33,4,'#ffcc43')
        path('M26 -96L23 -107L31 -99 M34 -98L37 -106L39 -96','#93502f')
        path('M-27 -55Q-40 -48 -35 -35',null,'#773b27',3)
        for(let n=-18;n<14;n+=8)dot(n,-45,2,'#ffd164')
        return
      }
      const bus=i===2,w=bus?44:34,h=bus?102:68
      for(const x of [-w+9,w-9])rect(x-6,-19,12,20,'#251934',4)
      rect(-w,-h,2*w,h-10,bus?'#db4d35':'#157954',10)
      rect(-w,-h,2*w,h*.55,bus?'#fff2be':'#ffc528',10)
      rect(5-w,14-h,2*w-10,h*.36,'#203249',5)
      rect(-2,14-h,4,h*.36,'#694447')
      for(const x of [10-w,w-10])dot(x,-24,5,'#fff6b8')
      if(!bus)rect(-6,-21,12,23,'#251934',4)
      else rect(-24,-34,48,14,'#573044',2)
      rect(-9,-h+4,18,6,'#341f32',2)
      path('M-20 -'+(h-17)+'l-8 12h6l8 -12Z','#fff3d930')
      rect(-2,15-h,4,h*.35,'#483440')
      if(bus){
        rect(-36,-45,72,3,'#f9cb74')
        for(let k=0;k<3;k++)rect(-19,-31+4*k,38,1,'#b79078')
      }else{
        rect(-9,-28,18,6,'#ffc85b',2)
        rect(-7,-26,14,2,'#502e32')
      }
      if(night)for(const x of [10-w,w-10])dot(x,-24,10,'#ffcc6333')
    })
  }
}
