"use strict";
const examples = {
  cake: "Miyapur lo repu evening 6 lopu 1 kg eggless chocolate cake kavali. ₹900 budget. Write ‘Happy Birthday Amma’.",
  tailor: "Alter one blouse in Miyapur by tomorrow 5 pm, under ₹400.",
  lunch: "Deliver 50 vegetarian lunch boxes in Miyapur tomorrow by 1 pm. Total budget ₹5000."
};
// Each tuple is one fictional merchant's standing quote for tomorrow.
const sellers = {
  cake: [
    {name:"Oven Lane",rate:750,time:"20:00",source:"Storefront",flavours:["Chocolate","Vanilla"],eggless:true,writing:true,cap:3},
    {name:"Amma’s Home Bakes",rate:850,time:"17:30",source:"Home business",flavours:["Chocolate","Vanilla"],eggless:true,writing:true,cap:2},
    {name:"Crumb Studio",decline:"Our baking slots are full."}
  ],
  tailor: [
    {name:"Needle Street",rate:250,time:"19:00",source:"Storefront",cap:5},
    {name:"Sita Stitches",rate:350,time:"16:00",source:"Home business",cap:3},
    {name:"Hem House",decline:"Our alteration slots are full."}
  ],
  lunch: [
    {name:"Lunch Lane",rate:85,time:"14:00",source:"Storefront",veg:true,cap:100},
    {name:"Lakshmi’s Kitchen",rate:95,time:"12:30",source:"Home business",veg:true,cap:60},
    {name:"Tiffin Corner",decline:"Our kitchen is fully booked."}
  ]
};
function parseRequest(raw){
  const s=raw.toLowerCase().replace(/one[- ]kilo(?:gram)?/g,"1 kg").replace(/\bone\b/g,"1").replace(/\btwo\b/g,"2").replace(/\bfifty\b/g,"50");
  const category=/cake|కేక్/.test(s)?"cake":/blouse|tailor|alteration|బ్లౌజ్/.test(s)?"tailor":/lunch|tiffin|లంచ్/.test(s)?"lunch":"";
  const money=s.match(/(?:₹|rs\.?|inr|under|budget(?: of)?)\s*([\d,]+)/i)||s.match(/([\d,]+)\s*(?:rupees|రూపాయ)/);
  const clock=s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/)||s.match(/(evening|morning|afternoon)\s+(\d{1,2})(?::(\d{2}))?/);
  let time="";
  if(clock){
    const named=isNaN(Number(clock[1])), h=Number(named?clock[2]:clock[1]), m=Number((named?clock[3]:clock[2])||0);
    if(h>=1&&h<=12&&m<60)time=String(h%12+(/pm|evening|afternoon/.test(clock[0])?12:0)).padStart(2,"0")+":"+String(m).padStart(2,"0");
  }
  const quantity=s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|blouses?|(?:vegetarian |veg )?lunch|boxes)/);
  return {category,area:/miyapur|మియాపూర్/.test(s)?"Miyapur":"",budget:money?money[1].replaceAll(",",""):"",day:/today|ee roju|ఈరోజు/.test(s)?"0":"1",time,qty:quantity?.[1]||"",diet:/eggless|egg.free/.test(s),flavor:/chocolate/.test(s)?"Chocolate":/vanilla/.test(s)?"Vanilla":"Any",writing:raw.match(/["“‘']([^"”’']+)["”’']/)?.[1]||"",veg:/\bveg(etarian)?\b/.test(s)};
}
function getOffers(b){
  if(b.area.trim().toLowerCase()!=="miyapur")return [];
  return (sellers[b.category]||[]).map(s=>{
    const reasons=[];
    if(s.decline)return {...s,ok:false,reasons:[s.decline]};
    const total=Math.round(s.rate*b.qty);
    if(total>b.budget)reasons.push("Over budget");
    if(Number(b.day)===0||s.time>b.time)reasons.push("After deadline");
    if(b.qty>s.cap)reasons.push("Quantity exceeds capacity");
    if(b.category==="cake"){
      if(b.flavor!=="Any"&&!s.flavours.includes(b.flavor))reasons.push("Flavour unavailable");
      if(b.diet&&!s.eggless)reasons.push("Eggless unavailable");
      if(b.writing&&!s.writing)reasons.push("Inscription unavailable");
    }
    if(b.category==="lunch"&&b.veg&&!s.veg)reasons.push("Vegetarian unavailable");
    return {...s,total,ok:reasons.length===0,reasons};
  });
}
if(typeof module!=="undefined")module.exports={examples,parseRequest,getOffers};
