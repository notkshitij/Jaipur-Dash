const club = (() => {
  const $ = id => document.getElementById(id)
  const dialog = $('club'), panel = $('clubPanel')
  const key = 'jaipurDash.club.v1'
  let state = {wallet:0, owned:['Arav','Lagoon'], runner:'Arav', outfit:'Lagoon', scores:[]}
  try { Object.assign(state, JSON.parse(localStorage.getItem(key))) } catch {}
  window.runnerStyle=state
  const catalogue = {
    runner:[['Arav',0,'Classic curls'],['Meera',60,'Braided bun'],['Veer',95,'Bandhani turban']],
    outfit:[['Lagoon',0,'#149b94'],['Gulabi',25,'#ee477e'],['Marigold',45,'#ff9b1c'],['Indigo',70,'#7462ff']]
  }
  function save(){
    try { localStorage.setItem(key,JSON.stringify(state)) } catch { $('storageNote').hidden=false }
  }
  function today(){
    const date=localDay()
    if(state.date===date)return
    const d=Number(date.slice(-2))
    state.date=date
    state.tasks=[['coins',12+d%4*3,10,'Collect coins'],['clears',3+d%3,15,'Jump or slide past barriers'],
      d%2?['metres',650,20,'Run metres']:['dodge',2,20,'Get near misses']]
    state.progress={}
    save()
  }
  function earn(type,count=1){
    today()
    if(type==='coins')state.wallet+=count
    const task=state.tasks.find(t=>t[0]===type)
    if(task){
      const [id,goal,prize]=task, old=state.progress[id]||0
      state.progress[id]=Math.min(goal,old+count)
      if(old<goal&&state.progress[id]===goal){
        state.wallet+=prize
        save()
        announce('MISSION  +'+prize+' COINS')
      }
    }
    if(type!=='metres'||(task && state.progress.metres<task[1] && state.progress.metres%10===0))save()
  }
  function row(name,detail,action,fn){
    const el=document.createElement('div'), title=document.createElement('span'), note=document.createElement('small')
    title.textContent=name;note.textContent=detail;title.append(note);el.append(title)
    if(action){
      const control=document.createElement(fn?'button':'b')
      control.textContent=action
      if(fn)control.onclick=fn
      el.append(control)
    }
    panel.append(el)
    return el
  }
  let tab='Missions', version=0
  async function show(next){
    today()
    tab=next
    const id=++version
    $('balance').textContent=state.wallet+' coins'
    for(const btn of dialog.querySelectorAll('nav button'))btn.setAttribute('aria-pressed',btn.textContent===tab)
    panel.replaceChildren()
    if(tab==='Missions'){
      for(const [k,n,prize,label] of state.tasks){
        const p=state.progress[k]||0
        const el=row(label,p+' / '+n,p===n?'✓ Paid':'+'+prize+' coins')
        const bar=document.createElement('progress');bar.max=n;bar.value=p;el.firstChild.append(bar)
      }
      row('Resets at midnight','Rewards go straight to your wallet.')
    }else if(tab==='Locker'){
      for(const [type,items] of Object.entries(catalogue)){
        for(const [name,cost,detail] of items){
          const owned=state.owned.includes(name),on=state[type]===name
          const el=row(name,type==='outfit'?'Outfit':detail,on?'Equipped':owned?'Equip':cost+' coins',on?null:()=>{
            if(!owned){
              if(state.wallet<cost)return
              state.wallet-=cost;state.owned.push(name)
            }
            state[type]=name;save();show(tab)
          })
          if(!owned&&state.wallet<cost)el.lastChild.disabled=true
          if(type==='outfit')el.firstChild.style.borderLeft='6px solid '+detail
        }
      }
    }else{
      row('Loading scores…','')
      let data
      try {
        const res=await fetch('/api/scores',{cache:'no-store',signal:AbortSignal.timeout(4500)})
        if(!res.ok)throw Error()
        data=await res.json()
      } catch { data={scope:'This browser',scores:state.scores} }
      if(id!==version)return
      panel.replaceChildren()
      row(data.scope+' · Top 10',data.scope==='This browser'?'Shared server offline. Showing local runs.':'Best endless scores by player')
      if(!data.scores.length)row('No scores yet','Finish an endless run to set a score.')
      data.scores.forEach(({name,score},i)=>row((i+1)+'.  '+name,'',String(score)))
      if(data.scope!=='This browser'){
        const input=document.createElement('input')
        input.maxLength=16;input.placeholder='Public nickname';input.value=state.nick||''
        input.setAttribute('aria-label','Public nickname')
        panel.append(input)
        const el=row('Share your best','Only nickname and score are public.','Submit',async()=>{
          const name=input.value.trim(),score=state.scores[0]?.score
          if(!/^[a-zA-Z0-9_]{2,16}$/.test(name)||!score){
            el.querySelector('small').textContent=score?'Use 2–16 letters, numbers or _.':'Finish an endless run first.'
            return
          }
          try{
            const res=await fetch('/api/scores',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,score})})
            if(!res.ok)throw Error()
            state.nick=name;save();if(id===version)show(tab)
          }catch{el.querySelector('small').textContent='Could not submit. Try again.'}
        })
      }
    }
  }
  for(const btn of dialog.querySelectorAll('nav button'))btn.onclick=()=>show(btn.textContent)
  for(const btn of document.querySelectorAll('[data-club]'))btn.onclick=()=>{dialog.showModal();show(btn.dataset.club)}
  dialog.addEventListener('cancel',()=>document.activeElement?.blur())
  $('closeClub').onclick=()=>{dialog.close();document.activeElement?.blur()}
  function finish(score,record){
    if(!daily){
      state.scores.push({name:'You',score})
      state.scores.sort((a,b)=>b.score-a.score);state.scores.length=Math.min(10,state.scores.length)
    }
    save()
    $('confetti').replaceChildren()
    if(record){
      for(let i=0;i<64;i++){
        const flake=document.createElement('i')
        flake.style.cssText='left:'+Math.random()*100+'%;background:'+['#ffbf38','#fa6188','#57e8db','#fff'][i%4]+';animation-delay:'+Math.random()*.7+'s'
        $('confetti').append(flake)
      }
    }
  }
  return {state,earn,finish}
})()
