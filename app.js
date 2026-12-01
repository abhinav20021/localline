"use strict";
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const sayNotice=s=>$("notice").textContent=s;
const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
let plan=null,generation=0,index=0,busy=false,mic=null,prior="",available=[],booking=false;
async function post(url,data){
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
 if(!r.ok){const body=await r.json().catch(()=>({}));throw Error(body.error||"The server could not finish that step. Try again.");}return r.json();
}
function disconnect(){generation++;if(mic){mic.onend=null;mic.abort();mic=null;}window.speechSynthesis?.cancel();$("speechState").textContent="";$("mic").classList.remove("listening");$("mic").textContent="● Start speaking";}
function fresh(text=""){
 resetVoice();disconnect();prior="";plan=null;busy=false;booking=false;available=[];index=0;
 for(const id of ["plan","calls","receipt","reset","next","voiceBook"])$(id).hidden=true;
 $("log").replaceChildren();$("intake").hidden=false;$("prompt").textContent="Your request";$("request").value=text;$("send").disabled=false;$("stop").hidden=false;$("start").disabled=false;sayNotice("");$("request").focus();resetView();previewTerms();
}
function recognise(command=false){
 if(mic){mic.stop();return;}
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R){sayNotice("Speech capture is unavailable in this browser. Dictate with device dictation into the text box, or type your request.");return;}
 const r=new R();mic=r;r.lang=command?"en-IN":$("lang").value;r.interimResults=true;r.continuous=!command;
 const prefix=$("request").value.trim(),token=generation;let spoken="",failed=false;
 r.onresult=e=>{if(token!==generation)return;spoken=Array.from(e.results,x=>x[0].transcript).join(" ").trim();
 if(!command)$("request").value=[prefix,spoken].filter(Boolean).join(" ");};
 r.onerror=e=>{failed=true;if(token===generation)sayNotice("Speech input: "+e.error+". Type or use device dictation to continue.");};
 r.onend=()=>{if(token!==generation)return;mic=null;$("mic").classList.remove("listening");$("mic").textContent="● Start speaking";$("speechState").textContent="";
 if(!failed&&spoken){if(command)voiceChoice(spoken);else submit();}};
 try{r.start();sayNotice("");$("speechState").textContent="Listening live…";if(!command){$("mic").classList.add("listening");$("mic").textContent="■ Finish speaking";}}catch{mic=null;sayNotice("Microphone unavailable. You can type the request.");}
}
async function inferTrade(text){
 // Use an already available on-device model to interpret indirect phrasing.
 const model=window.LanguageModel;
 if(!model)return "";
 const signal=AbortSignal.timeout(3500);let session;
 try{
  if(await model.availability()!=="available")return "";
  session=await model.create({signal});
  const choices=["cake","tailor","food","print","flowers","plumber","repair","unknown"];
  const r=await session.prompt("Which local trade can fulfill this request? cake = custom cakes, tailor = clothing alterations, food = packed meals, print = printing, flowers = florist, plumber = plumbing, repair = mobile screen repair. Return unknown if none applies. Request: "+JSON.stringify(text),{signal,responseConstraint:{type:"string",enum:choices}});
  const label=JSON.parse(r);return choices.includes(label)?label:"";
 }catch{return "";}finally{session?.destroy();}
}
let extractionSeq=0, timer=null;
function facts(p){
 $("facts").replaceChildren();
 for(const f of [...(p.area?[p.area]:[]),...(p.facts||[])]){
  const badge=make("span",f);badge.className="pill";$("facts").append(badge);
 }
 $("ask").textContent=p.question||"";
}
function step(id){for(const k of ["stageAsk","stageFind","stageOffer"]){if(k===id)$(k).setAttribute("aria-current","step");else $(k).removeAttribute("aria-current");}}
function resetView(){
 step("stageAsk");
 $("request").readOnly=false;$("mic").disabled=false;$("file").disabled=false;$("lang").disabled=false;$("send").disabled=false;
 $("query").hidden=true;$("searchState").textContent="Waiting for the request details.";$("prompt").textContent="Live transcript";facts({});
}
function previewTerms(){
 const seq=++extractionSeq;clearTimeout(timer);const raw=$("request").value.trim();
 if(!raw){facts({});return;}
 timer=setTimeout(async()=>{try{const p=await post("/api/agent/extract",{text:raw});if(seq===extractionSeq&&!plan)facts(p);}catch{if(seq===extractionSeq)$("ask").textContent="Term extraction unavailable. Use Search with transcript to retry.";}},300);
}
async function submit(){
 if(voiceBusy()||plan)return;
 const raw=$("request").value.trim();if(!raw)return sayNotice("Record a request or enter a transcript first.");
 const token=generation;++extractionSeq;clearTimeout(timer);$("send").disabled=true;$("searchState").textContent="Extracting the final search brief…";sayNotice("");
 try{
  const needsTranslation=hasSarvam()&&/[\u0c00-\u0c7f]/.test(raw);
  const searchText=needsTranslation?(await sarvamPost("translate",JSON.stringify({text:raw}),"application/json")).text:raw;
  const hint=await inferTrade(searchText);const p=await post("/api/agent/extract",{text:searchText,hint});
  if(token!==generation||raw!==$("request").value.trim())return;facts(p);
  if(p.question){$("searchState").textContent="Waiting for clarification.";sayNotice(p.question+" Add the detail to your transcript and search again.");return;}
  $("query").hidden=false;$("query").textContent=p.handoff.service+" in "+p.handoff.locality+" · "+(p.handoff.preferHome?"Home businesses first":"Nearby sellers first");
  $("searchState").textContent="Searching the local merchant directory…";
  const result=await post("/api/agent/search",{text:searchText,hint,handoff:p.handoff});
  if(token!==generation||raw!==$("request").value.trim())return;
  step("stageFind");plan={...result,original:raw};$("plan").hidden=false;$("reset").hidden=false;$("request").readOnly=true;
  for(const id of ["mic","file","lang","retry"])$(id).disabled=true;
  $("searchState").textContent=result.queue.length+" shortlisted from "+result.directorySize+" demo listings · 2.5 km search radius.";
  $("queue").replaceChildren();for(const m of result.queue){const line=make("div","");line.className="seller";const avatar=make("span",m.name.split(" ").slice(0,2).map(w=>w[0]).join(""));avatar.className="merchantIcon";const info=make("div","");info.append(make("strong",m.name),make("br",""),make("small",(m.isHome?"Opt-in home directory":"Places search · mock listing")+" · ★ "+m.rating));line.append(avatar,info,make("small",m.km+" km"));info.append(make("br",""),make("small",m.reason));line.title=m.reason;$("queue").append(line);}
 }catch(e){if(token===generation){sayNotice(e.message);$("searchState").textContent="Search interrupted. You can retry.";}}finally{if(token===generation)$("send").disabled=!!plan;}
}
$("request").oninput=()=>{generation++;$("query").hidden=true;$("send").disabled=false;$("searchState").textContent="Waiting for the final transcript.";previewTerms();};
function speakTurn(text){
 if(!$("audio").checked||!window.speechSynthesis)return wait(480);
 return new Promise(resolve=>{const u=new SpeechSynthesisUtterance(text);u.lang="en-IN";const timer=setTimeout(()=>{speechSynthesis.cancel();resolve();},18000);u.onend=u.onerror=()=>{clearTimeout(timer);resolve();};speechSynthesis.speak(u);});
}
function line(a,label,text){const p=make("p","");p.append(make("strong",label+" "),document.createTextNode(text));a.append(p);}
async function run(){
 if(busy||!plan)return;step("stageOffer");busy=true;$("next").hidden=true;$("voiceBook").hidden=true;$("start").disabled=true;$("calls").hidden=false;$("stop").hidden=false;$("reset").hidden=false;sayNotice("");
 const token=generation;
 try{
  while(index<plan.queue.length&&generation===token){
   const i=index,m=plan.queue[i];$("status").textContent="Calling "+m.name+" · "+(i+1)+" of "+plan.queue.length;
   const a=make("article","");a.className="active";a.append(make("h3",m.name),make("small",m.reason));$("log").append(a);a.scrollIntoView({block:"nearest",behavior:"smooth"});
   const question="Can you help with this request? "+plan.raw;line(a,"Agent",question);await speakTurn(question);if(token!==generation)return;
   const o=await post("/api/agent/"+plan.id+"/call",{index:i});if(token!==generation)return;
   line(a,"Merchant",o.answer);await speakTurn(o.answer);if(token!==generation)return;
   const verdict=make("div","");verdict.className="verdict "+(o.ok?"match":"miss");verdict.append(make("strong",o.status),make("span",o.reasons.join(" · ")));a.append(verdict);
   if(o.time){const offer=make("div","");offer.className="offer";offer.append(make("strong","₹"+o.total),make("span","Tomorrow · "+o.time));a.append(offer);}a.classList.remove("active");index++;
   if(o.ok){available.push({i,o});const b=make("button","Book for ₹"+o.total);b.className="primary";b.onclick=()=>book(i);a.append(b);
    $("status").textContent="Found a match. Book it or keep comparing.";$("voiceBook").hidden=false;break;}
  }
  if(!available.length&&index===plan.queue.length)$("status").textContent="All calls finished. No confirmed match for this brief.";
 }catch(e){if(token===generation){sayNotice(e.message);$("status").textContent="Call interrupted. Retry this merchant.";}}finally{if(token===generation){busy=false;$("stop").hidden=true;$("next").hidden=index>=plan.queue.length;}}
}
async function book(i){
 if(booking)return;booking=true;disconnect();busy=false;$("stop").hidden=true;
 try{const r=await post("/api/agent/"+plan.id+"/book",{index:i});$("receipt").hidden=false;$("confirmation").textContent=r.name+" · ₹"+r.total+" · Tomorrow "+r.time+" · Reference "+r.reference;
 $("calls").hidden=true;$("plan").hidden=true;$("reset").hidden=false;}catch(e){sayNotice(e.message);}finally{booking=false;}
}
function voiceChoice(s){const text=s.toLowerCase().replaceAll(",","");const matches=available.filter(x=>text.includes(x.o.name.toLowerCase())||text.match(/\d+/g)?.includes(String(x.o.total)));
 if(/\b(book|confirm|select)\b/.test(text)&&matches.length===1)book(matches[0].i);else if(/^(book|confirm)( it| this| that)?[.!]?$/i.test(text.trim())&&available.length===1)book(available[0].i);else sayNotice("Say “Book” and the offer price, or use its booking button.");}
$("reset").onclick=()=>fresh();$("change").onclick=()=>fresh(plan.original||plan.raw);$("send").onclick=submit;$("voiceBook").onclick=()=>recognise(true);
$("start").onclick=$("next").onclick=run;
$("stop").onclick=()=>{disconnect();busy=false;$("status").textContent="Stopped. Resume when you’re ready.";$("stop").hidden=true;$("next").hidden=index>=plan.queue.length;$("voiceBook").hidden=!available.length;};
