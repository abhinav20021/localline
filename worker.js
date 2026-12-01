const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
function valid(b){
 return b && ["cake","tailor","lunch"].includes(b.category)
  && Number.isSafeInteger(b.budget) && b.budget>0 && Number.isSafeInteger(b.qty*(b.category==="cake"?2:1)) && b.qty>0
  && ["0","1"].includes(b.day) && typeof b.time==="string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)
  && typeof b.area==="string" && b.area.trim().length>0 && b.area.length<=120
  && typeof b.writing==="string" && b.writing.length<=300 && ["Chocolate","Vanilla","Other","Any"].includes(b.flavor)
  && typeof b.veg==="boolean" && typeof b.diet==="boolean";
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path.startsWith("/api/speech/"))return sarvamRoute(req,env,path);
 if(req.method==="GET" && path==="/voice-check.mp3")return new Response(Uint8Array.from(atob(assets[path]),c=>c.charCodeAt(0)),{headers:{"Content-Type":"audio/mpeg"}});
 if(req.method==="GET" && Object.hasOwn(assets,path))return new Response(assets[path],{headers:{"Content-Type":(path==="/"?"text/html":path.endsWith(".css")?"text/css":"application/javascript")+"; charset=utf-8"}});
 if(req.method==="GET" && path==="/api/health"){
  await env.DB.prepare("SELECT id FROM requests LIMIT 1").first();
  return reply({service:"LocalLine",backend:"online",database:"ready",merchant_calls:"simulated"});
 }
 if(req.method!=="POST")return reply({error:"Unknown route"},404);
 let b;try{b=await req.json();}catch{return reply({error:"Expected JSON"},400);}
 if(path.startsWith("/api/agent/"))return agentRoute(path,b,env.DB);
 if(path==="/api/parse" && typeof b?.text==="string" && b.text.length<=4000)return reply(parseRequest(b.text));
 if(path==="/api/requests"){
  if(!valid(b))return reply({error:"Check the quantity, budget, locality and deadline."},422);
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO requests (id,brief) VALUES (?,?)").bind(id,JSON.stringify(b)).run();
  return reply({id,offers:getOffers(b)},201);
 }
 const match=path.match(/^\/api\/requests\/([a-f0-9-]{36})\/booking$/);
 if(match){
  const id=match[1],record=await env.DB.prepare("SELECT brief FROM requests WHERE id=?").bind(id).first();
  if(!record)return reply({error:"Request not found"},404);
  const offer=getOffers(JSON.parse(record.brief)).find(o=>o.ok && o.name===b?.seller);
  if(!offer)return reply({error:"This seller does not meet the request."},422);
  await env.DB.prepare("UPDATE requests SET booked_seller=? WHERE id=? AND booked_seller IS NULL").bind(offer.name,id).run();
  const saved=await env.DB.prepare("SELECT booked_seller FROM requests WHERE id=?").bind(id).first();
  if(saved.booked_seller!==offer.name)return reply({error:"Another seller has already been booked."},409);
  return reply({reference:id.slice(0,8).toUpperCase(),seller:offer.name,total:offer.total,time:offer.time});
 }
 return reply({error:"Unknown request"},404);
}};
