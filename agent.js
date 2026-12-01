// Capabilities are attached to offers. The same search and call loop works for every trade.
const trades=[["cake", "custom cake", "kg", ["cake", "baker", "birthday sponge", "కేక్", "केक"], ["Oven Lane", 750, "20:00", 3], ["Amma’s Home Bakes", 850, "17:30", 2], ["Crumb Studio", 0, "", 0]], ["tailor", "clothing alteration", "garment", ["blouse", "tailor", "alteration", "shorten", "hemming", "hem my", "too long", "too loose", "take in my", "zipper", "దర్జీ", "दर्जी"], ["Needle Street", 250, "19:00", 5], ["Sita Stitches", 350, "16:00", 3]], ["food", "packed meals", "box", ["lunch", "tiffin", "meals", "meal box", "caterer", "biryani", "భోజనం", "टिफिन"], ["Lunch Lane", 85, "14:00", 100], ["Lakshmi’s Kitchen", 95, "12:30", 60]], ["print", "document printing", "copy", ["print", "photocopy", "xerox", "copies", "flyer", "ప్రింట్", "प्रिंट"], ["Ink Junction", 5, "16:00", 500], ["Paper Street", 7, "11:00", 300]], ["flowers", "flower arrangements", "bouquet", ["bouquet", "florist", "flowers", "roses", "garland", "పూలు", "फूल"], ["Petal Bazaar", 450, "18:00", 20], ["Jasmine Courtyard", 520, "14:00", 10]], ["plumber", "plumbing visit", "visit", ["plumber", "plumbing", "leaking tap", "leaky tap", "tap is leaking", "faucet", "pipe leak", "dripping", "sink is blocked", "blocked drain", "water leaking", "ప్లంబర్", "प्लंबर"], ["Neighbourhood Plumbing", 350, "17:00", 1], ["Ravi Plumbing Works", 450, "12:00", 1]], ["repair", "mobile screen repair", "phone", ["phone screen", "cracked screen", "mobile repair", "screen repair", "phone repair", "screen replacement", "dropped my phone", "shattered display"], ["Pocket Fix", 1500, "18:00", 2], ["Mobile Corner", 1850, "15:00", 2]], ["grocery", "rice supply", "kg", ["rice", "basmati", "sona masoori"], ["Grain Circle", 72, "17:00", 70], ["Deccan Rice House", 80, "13:00", 150]], ["salon", "haircut appointment", "appointment", ["haircut", "hair cut", "hair trim"], ["Corner Styles", 250, "18:00", 4], ["Studio Neela", 350, "14:00", 3]], ["stationery", "notebook supply", "notebook", ["notebook", "exercise book"], ["Campus Paper Co", 45, "17:00", 80], ["School Corner", 50, "12:00", 200]], ["cycle", "bicycle tune-up", "cycle", ["bicycle", "cycle repair", "cycle tune"], ["Spoke Works", 350, "18:00", 4], ["Raju Cycles", 420, "15:00", 6]], ["laundry", "ironing service", "shirt", ["ironing", "iron my", "press my shirts"], ["Press Corner", 15, "18:00", 40], ["Fresh Fold", 20, "14:00", 60]]];
const centres={"Miyapur": [17.496, 78.356], "Kukatpally": [17.485, 78.413], "Chandanagar": [17.494, 78.326]};
const clockText=t=>{const [h,m]=t.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+(h<12?" am":" pm");};
const numberMap={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twenty:20,fifty:50};
function interpret(raw, hint="",lookup=true){
 const s=raw.toLowerCase().replace(/(\d),(?=\d{3})/g,"$1").replace(/one[- ]kilo(?:gram)?/g,"1 kg").replace(/\b(\w+) hundred(?: and (fifty|twenty|ten))?\b/g,(all,a,b)=>numberMap[a]?String(numberMap[a]*100+(numberMap[b]||0)):all).replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty)\b/g,w=>numberMap[w]);
 let hits=trades.map(t=>({t,words:t[3].filter(w=>s.includes(w))})).filter(h=>h.words.length);
 if(!hits.length && hint){
  const candidate=trades.find(t=>t[0]===hint);
  if(candidate)hits=[{t:candidate,words:[candidate[1]]}];
 }
 const plan={raw,queue:[],facts:[]};
 if(hits.length!==1){plan.question=hits.length?"I heard more than one job. Which should I find first?":"What item or service should the business provide? Describe the job in a few words.";return plan;}
 const {t,words}=hits[0];plan.trade=t[0];plan.service=t[1];
 const money=s.match(/(?:₹|rs\.?|inr|under|below|budget(?: of)?|up to)\s*(?:₹\s*)?(\d+(?:\.\d+)?)/)||s.match(/(\d+)\s*(?:rupees|budget|రూపాయ)/);
 plan.budget=money?Number(money[1]):null;
 const qty=s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|blouses?|garments?|vegetarian lunch|veg lunch|lunch|boxes|notebooks?|shirts?|appointments?|cycles?|bouquets?|copies|flyers?|meals?|phones?)/);
 plan.qty=qty?Number(qty[1]):1;
 const clock=s.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\b/)||s.match(/(?:evening|afternoon|morning)\s*(\d{1,2})(?::(\d{2}))?/);
 plan.time=clock&&+clock[1]>=1&&+clock[1]<=12&&+(clock[2]||0)<60?String(+clock[1]%12+(/pm|p\.m|evening|afternoon/.test(clock[0])?12:0)).padStart(2,"0")+":"+(clock[2]||"00"):null;
 plan.today=/\btoday\b|ee roju|ఈరోజు|आज/.test(s);plan.tomorrow=/tomorrow|repu|రేపు|कल/.test(s);
 plan.area=Object.keys(centres).find(area=>s.includes(area.toLowerCase()))||(/మియాపూర్|मियापुर/.test(s)?"Miyapur":null);
 plan.facts=[t[1],plan.qty+" "+t[2]+(qty?"":" (assumed)"),money?"Budget ₹"+plan.budget:"Budget open",plan.today?"Today":plan.tomorrow?"Tomorrow":"Day open",plan.time?"By "+clockText(plan.time):"Time open"];
 if(!plan.qty||plan.qty>10000){plan.question="How many do you need? Please restate the request with a positive quantity.";return plan;}
 const custom=raw.match(/["“‘]([^"”’]+)["”’]/);
 if(custom)plan.facts.push(custom[1]);
 for(const w of ["eggless","chocolate","vanilla","vegetarian","colour","color","double-sided"])if(s.includes(w))plan.facts.push(w);
 if(!plan.area){plan.question="Which neighbourhood should I search? The current merchant directory covers Miyapur, Kukatpally and Chandanagar.";return plan;}
 plan.home=/home[ -]?(?:baker|business|cook|chef|based)|home.?made|in.?house/.test(s);
 plan.handoff={service:plan.service,locality:plan.area,preferHome:plan.home,delivery:/deliver(?:y|ed)?/.test(s),requirements:plan.facts.slice(1)};
 if(lookup)plan.queue=discover(plan.handoff);
 return plan;
}
function discover({service,locality,preferHome,delivery,requirements=[]}){
 const origin=centres[locality],t=trades.find(t=>t[1]===service);
 if(!origin||!t)return [];
 const distance=m=>{
  const rad=Math.PI/180,dLat=(m.lat-origin[0])*rad,dLon=(m.lng-origin[1])*rad;
  const a=Math.sin(dLat/2)**2+Math.cos(origin[0]*rad)*Math.cos(m.lat*rad)*Math.sin(dLon/2)**2;
  return 12742*Math.asin(Math.sqrt(a));
 };
 const required=requirements.filter(f=>["eggless","chocolate","vanilla","vegetarian","color","colour","double-sided"].includes(f));
 return merchantDirectory.filter(m=>m.trade===t[0]&&(!delivery||m.delivery)&&required.every(f=>m.capabilities.includes(f)))
  .map(m=>({id:m.id,name:m.name,km:Math.round(distance(m)*10)/10,isHome:m.source==="opt_in_home_directory",source:m.source,rating:m.rating,reason:[m.neighbourhood,...required,m.delivery?"delivery available":"at shop"].join(" · "),quote:m.quote}))
  .filter(m=>m.km<=2.5).sort((a,b)=>(preferHome?Number(b.isHome)-Number(a.isHome):0)||a.km-b.km||b.rating-a.rating).slice(0,3);
}
function callResult(plan,index){
 const m=plan.queue[index];
 const [name,rate,time,capacity]=m.quote?[m.name,m.quote.rate,m.quote.ready,m.quote.capacity]:trades.find(t=>t[0]===plan.trade)[m.slot+4];const total=rate*plan.qty;
 const reasons=[];
 if(!capacity)return {name,ok:false,status:"Declined",answer:"We are fully booked tomorrow.",reasons:["No availability"]};
 if(plan.qty>capacity)reasons.push("Can supply up to "+capacity);
 if(plan.budget!==null&&total>plan.budget)reasons.push("Over budget by ₹"+(total-plan.budget));
 if(plan.today || (plan.time && time>plan.time))reasons.push("After your deadline");
 const unverified=/gluten.free|nut.free|sugar.free|vegan|allerg|strawberry|red velvet|butterscotch|midnight|waterproof/i.test(plan.raw);
 if(unverified)reasons.push("Special requirement needs merchant confirmation");
 if(plan.trade==="plumber"||plan.trade==="repair")reasons.push("Final repair price needs inspection");
const specs=plan.facts.filter(f=>["eggless","chocolate","vanilla","vegetarian"].includes(f));
 const inscription=plan.trade==="cake"?plan.raw.match(/["“‘]([^"”’]+)["”’]/)?.[1]:"";
 const detail=[...specs,inscription?"inscription “"+inscription+"”":""].filter(Boolean).join(", ");
 const answer="We can do "+Math.min(capacity,plan.qty)+" "+trades.find(t=>t[0]===plan.trade)[2]+(Math.min(capacity,plan.qty)>1&&plan.trade==="food"?"es":"")+" for ₹"+(rate*Math.min(capacity,plan.qty))+", tomorrow at "+clockText(time)+"."+(detail?" We can do "+detail+".":"")+(unverified?" I would need to check the special requirement.":"");
 return {name,total,time,ok:!reasons.length,status:reasons.length?"Counteroffer":"Fits your brief",reasons,answer};
}
async function agentRoute(path,b,db){
 if(path==="/api/agent/extract"){
  if(typeof b?.text!=="string"||!b.text.trim()||b.text.length>4000)return reply({error:"Enter up to 4,000 characters."},422);
  return reply(interpret(b.text.trim(),b.hint,false));
 }
 if(path==="/api/agent/search"){
  if(typeof b?.text!=="string"||b.text.length>4000)return reply({error:"Invalid transcript"},422);
  const plan=interpret(b.text,b.hint,false);
  if(!plan.handoff||JSON.stringify(plan.handoff)!==JSON.stringify(b.handoff))return reply({error:"Transcript changed. Extract the terms again."},409);
  plan.queue=discover(plan.handoff);
  const id=crypto.randomUUID();
  await db.prepare("INSERT INTO requests(id,brief) VALUES (?,?)").bind(id,JSON.stringify({plan,next:0})).run();
  return reply({...plan,id,queue:plan.queue.map(({quote,...listing})=>listing),directorySize:merchantDirectory.length});
 }
 if(path==="/api/agent/plan"){
  if(typeof b?.text!=="string"||!b.text.trim()||b.text.length>4000)return reply({error:"Use a request between 1 and 4,000 characters."},422);
  const plan=interpret(b.text.trim(),b.hint);
  if(plan.question)return reply(plan);
  const id=crypto.randomUUID();
  await db.prepare("INSERT INTO requests(id,brief) VALUES (?,?)").bind(id,JSON.stringify({plan,next:0})).run();
  return reply({...plan,id,queue:plan.queue.map(({quote,...listing})=>listing),directorySize:merchantDirectory.length});
 }
 const m=path.match(/^\/api\/agent\/([a-f0-9-]{36})\/(call|book)$/);
 if(!m)return reply({error:"Unknown route"},404);
 const row=await db.prepare("SELECT brief, booked_seller FROM requests WHERE id=?").bind(m[1]).first();
 if(!row)return reply({error:"Request expired"},404);
 const state=JSON.parse(row.brief);
 if(!state.plan)return reply({error:"Unsupported request"},422);
 const {plan,next}=state,i=b?.index;
 if(!Number.isInteger(i)||i<0||i>=plan.queue.length||i>next)return reply({error:"Complete the previous call first."},409);
 const result=callResult(plan,i);
 if(m[2]==="call"){
  if(row.booked_seller)return reply({error:"Already booked"},409);
  if(i===next)await db.prepare("UPDATE requests SET brief=? WHERE id=? AND brief=? AND booked_seller IS NULL").bind(JSON.stringify({plan,next:i+1}),m[1],row.brief).run();
  return reply(result);
 }
 if(i>=next||!result.ok)return reply({error:"Choose a matching, completed call."},409);
 await db.prepare("UPDATE requests SET booked_seller=? WHERE id=? AND booked_seller IS NULL").bind(result.name,m[1]).run();
 const saved=await db.prepare("SELECT booked_seller FROM requests WHERE id=?").bind(m[1]).first();
 if(saved.booked_seller!==result.name)return reply({error:"Another booking already exists."},409);
 return reply({reference:m[1].slice(0,8).toUpperCase(),...result});
}
