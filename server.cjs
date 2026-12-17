// Local shared board, Node 22.13+. Keep scores outside the static web root.
const {DatabaseSync}=require('node:sqlite')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {join,extname}=require('node:path')
const {valid}=require('./api/scores')
const db=new DatabaseSync(process.env.JD_DB||join(require('node:os').homedir(),'.jaipur-dash.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS scores(name TEXT PRIMARY KEY COLLATE NOCASE,score INTEGER)')
const top=db.prepare('SELECT name,score FROM scores ORDER BY score DESC,name LIMIT 10')
const put=db.prepare('INSERT INTO scores VALUES (?,?) ON CONFLICT(name) DO UPDATE SET score=max(score,excluded.score)')
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.wav':'audio/wav','.m4a':'audio/mp4','.glb':'model/gltf-binary'}
createServer(async(req,res)=>{
  const end=(status,data='')=>{res.statusCode=status;res.end(data)}
  try{
    const path=new URL(req.url,'http://localhost').pathname
    res.setHeader('Cache-Control','no-store')
    if(path==='/api/scores'){
      if(req.method==='POST'){
        if(!req.headers['content-type']?.startsWith('application/json'))return end(415)
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>512)return end(413)}
        const data=JSON.parse(raw)
        if(!valid(data))return end(400)
        put.run(data.name,data.score)
        return end(204)
      }
      if(req.method!=='GET')return end(405)
      res.setHeader('Content-Type','application/json')
      return end(200,JSON.stringify({scope:'Local server',scores:top.all()}))
    }
    const name=path==='/'?'index.html':path.slice(1)
    if(!/^(index\.html|style\.css|game(-audio)?\.js|club\.js|share-banner\.jpg|(?:assets|preview)\/[\w./-]+)$/.test(name)||name.includes('..'))return end(404)
    const file=await readFile(join(__dirname,name))
    res.setHeader('Content-Type',types[extname(name)]||'application/octet-stream')
    end(200,req.method==='HEAD'?'':file)
  }catch(e){end(e instanceof SyntaxError?400:404)}
}).listen(Number(process.env.PORT||8137),'127.0.0.1')
