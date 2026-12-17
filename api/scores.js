// For Vercel, configure a Redis-compatible REST endpoint in server-only env.
function valid(data) {
  return data && typeof data.name==='string' && /^[a-zA-Z0-9_]{2,16}$/.test(data.name)
    && Number.isSafeInteger(data.score) && data.score>0 && data.score<=10000000
}
async function scores(req,res){
  res.setHeader('Cache-Control','no-store')
  const url=process.env.UPSTASH_REDIS_REST_URL,token=process.env.UPSTASH_REDIS_REST_TOKEN
  if(!url||!token)return res.status(503).end()
  const key='jaipurDash:best'
  async function command(args){
    const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)})
    const data=await r.json()
    if(!r.ok||data.error)throw Error('Leaderboard unavailable')
    return data.result
  }
  try {
    if(req.method==='POST'){
      if(!valid(req.body))return res.status(400).end()
      await command(['ZADD',key,'GT',req.body.score,req.body.name])
      await command(['ZREMRANGEBYRANK',key,0,-1001])
      return res.status(204).end()
    }
    if(req.method!=='GET')return res.status(405).end()
    const rows=await command(['ZREVRANGE',key,0,9,'WITHSCORES'])
    const scores=[]
    for(let i=0;i<rows.length;i+=2)scores.push({name:rows[i],score:Number(rows[i+1])})
    res.json({scope:'Global',scores})
  }catch{res.status(503).end()}
}
module.exports=scores
module.exports.valid=valid
