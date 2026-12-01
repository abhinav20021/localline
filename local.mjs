import "./build.mjs";
const {default:worker}=await import("./dist/server/index.js");
import {DatabaseSync} from "node:sqlite";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
const db=new DatabaseSync(process.env.DATABASE_PATH || "demo.sqlite");
if(!db.prepare("SELECT name FROM sqlite_master WHERE name='requests'").get())db.exec(readFileSync("drizzle/0000_requests.sql","utf8"));
function stmt(sql,args=[]){const q=db.prepare(sql);return {bind:(...a)=>stmt(sql,a),first:()=>q.get(...args),run:()=>q.run(...args)};}
const portFlag=process.argv.indexOf("--port");
const port=Number(portFlag>0 ? process.argv[portFlag+1] : process.env.PORT||8000);
createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const r=await worker.fetch(new Request("http://"+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),{DB:{prepare:stmt},SARVAM_API_KEY:process.env.SARVAM_API_KEY});
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(500);res.end("Backend error");}
}).listen(port,"0.0.0.0",()=>console.log("LocalLine on port "+port));
