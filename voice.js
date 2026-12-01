"use strict";
let voiceSession=null,clip=null,clipURL="",worker=null,revision=0,transcribing=false,starting=false;
const voiceBusy=()=>!!voiceSession||transcribing||starting;
function controls(){
 const busy=voiceBusy();$("testClip").disabled=busy||!!plan;$("request").readOnly=busy||!!plan;$("send").disabled=busy||!!plan;$("file").disabled=busy||!!plan;$("lang").disabled=busy||!!plan;
 $("mic").disabled=starting||transcribing||!!plan;$("retry").disabled=busy||!!plan;
 $("mic").textContent=voiceSession?"■ Finish recording":"● Record request";$("mic").classList.toggle("listening",!!voiceSession);
}
function clearClip(){if(clipURL)URL.revokeObjectURL(clipURL);clipURL="";clip=null;$("playback").removeAttribute("src");$("playback").hidden=true;$("retry").hidden=true;}
function storeClip(blob){clearClip();clip=blob;clipURL=URL.createObjectURL(blob);$("playback").src=clipURL;$("playback").hidden=false;$("retry").hidden=false;}
function release(s){clearTimeout(s.limit);cancelAnimationFrame(s.frame);s.stream.getTracks().forEach(t=>t.stop());s.ctx?.close().catch(()=>{});$("meter").value=0;}
function resetVoice(){revision++;starting=false;transcribing=false;worker?.terminate();worker=null;if(voiceSession){const s=voiceSession;voiceSession=null;s.rec.onstop=null;if(s.rec.state!=="inactive")s.rec.stop();s.native?.abort();release(s);}clearClip();$("file").value="";$("audioMsg").textContent="";$("speechState").textContent="Microphone idle";controls();}
function audioError(e){
 if(e.name==="NotAllowedError"||e.name==="SecurityError")return "Microphone access was blocked. Open LocalLine in its own tab, allow Microphone in site settings, and record again. You can also load an audio clip.";
 if(e.name==="NotFoundError")return "No microphone detected. Connect a microphone or load an audio clip.";
 if(e.name==="NotReadableError")return "The microphone is busy or unavailable. Check your input device or load an audio clip.";
 return "Recording could not start. Check the microphone, or use Load audio.";
}
async function finishCapture(s){
 if(voiceSession!==s||s.finishing)return;s.finishing=true;clearTimeout(s.limit);
 try{s.native?.stop();}catch{}
 $("speechState").textContent="Finishing your recording…";
 if(s.rec.state!=="inactive")s.rec.stop();
}
async function record(){
 if(voiceSession){finishCapture(voiceSession);return;}
 if(voiceBusy()||plan)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){$("audioMsg").textContent="Microphone recording is unavailable here. Open this HTTPS site in its own tab, load an audio file, or type your request.";return;}
 const current=++revision;starting=true;controls();$("audioMsg").textContent="";$("speechState").textContent="Waiting for microphone permission…";
 let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true});if(current!==revision){stream.getTracks().forEach(t=>t.stop());return;}
  const s={stream,rec:new MediaRecorder(stream),prefix:$("request").value.trim(),words:"",chunks:[],began:performance.now()};
  voiceSession=s;starting=false;controls();clearClip();$("speechState").textContent="Recording · speak now";
  try{
   s.ctx=new AudioContext();s.ctx.resume().catch(()=>{});const source=s.ctx.createMediaStreamSource(stream),an=s.ctx.createAnalyser();an.fftSize=512;source.connect(an);const values=new Uint8Array(an.fftSize);
   function tick(){if(voiceSession!==s)return;an.getByteTimeDomainData(values);let power=0;for(const x of values)power+=((x-128)/128)**2;$("meter").value=Math.min(1,6*Math.sqrt(power/values.length));s.frame=requestAnimationFrame(tick);}tick();
  }catch{}
  s.rec.ondataavailable=e=>{if(e.data.size)s.chunks.push(e.data);};
  s.rec.onstop=async()=>{
   release(s);if(current!==revision)return;await wait(250);if(current!==revision)return;
   try{s.native?.abort();}catch{}voiceSession=null;
   if(s.chunks.length)storeClip(new Blob(s.chunks,{type:s.rec.mimeType||s.chunks[0].type}));
   $("speechState").textContent="Recording finished";controls();
   if(s.words.trim()&&!hasSarvam()){previewTerms();await submit();}
   else if(clip)await transcribeClip(s.prefix);
   else $("audioMsg").textContent="No audio was captured. Check the input device or load a short recording.";
  };
  s.rec.onerror=()=>{if(current===revision){$("audioMsg").textContent="The audio input was interrupted.";finishCapture(s);}};
  s.rec.start(300);s.limit=setTimeout(()=>finishCapture(s),hasSarvam()?28500:60000);
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(R){
   try{const n=new R();s.native=n;n.lang=$("lang").value;n.interimResults=true;n.continuous=true;
    n.onresult=e=>{if(current!==revision||s!==voiceSession)return;s.words=Array.from(e.results,v=>v[0].transcript).join(" ").trim();$("request").value=[s.prefix,s.words].filter(Boolean).join(" ");$("speechState").textContent="Recording · live captions";previewTerms();};
    n.onerror=()=>{if(current===revision&&s===voiceSession){s.words="";$("request").value=s.prefix;previewTerms();$("speechState").textContent="Recording · transcription will run when you finish";}};
    n.onend=()=>{if(s===voiceSession&&!s.finishing){s.words="";$("speechState").textContent="Recording · finish to transcribe the complete clip";}};
    n.start();
   }catch{$("speechState").textContent="Recording · transcription will run when you finish";}
  }else $("speechState").textContent="Recording · transcription will run when you finish";
 }catch(e){stream?.getTracks().forEach(t=>t.stop());if(current===revision){if(voiceSession)release(voiceSession);voiceSession=null;starting=false;controls();$("speechState").textContent="Microphone unavailable";$("audioMsg").textContent=audioError(e);}}
}
async function transcribeClip(prefix=""){
 if(!clip||transcribing||plan)return;
 const current=++revision;transcribing=true;controls();$("audioMsg").textContent="";$("speechState").textContent="Preparing audio…";
 let ctx,timer;
 try{
  ctx=new AudioContext();const buf=await ctx.decodeAudioData(await clip.arrayBuffer());
  if(hasSarvam()&&buf.duration>30)throw Error("Sarvam accepts clips up to 30 seconds. Please shorten this recording.");
  if(buf.duration>62)throw Error("Choose a clip up to one minute long.");
  const offline=new OfflineAudioContext(1,Math.max(1,Math.ceil(buf.duration*16000)),16000),src=offline.createBufferSource();src.buffer=buf;src.connect(offline.destination);src.start();const samples=(await offline.startRendering()).getChannelData(0);
  if(current!==revision)return;
  let transcript;
  if(hasSarvam()){
   $("speechState").textContent="Sarvam is transcribing your recording…";
   transcript=(await sarvamPost("transcribe",pcmWave(samples),"audio/wav")).text;
  }else{
  $("speechState").textContent="Loading on-device Whisper. The first run downloads the speech model…";
  worker??=new Worker("/asr-worker.js",{type:"module"});
  transcript=await new Promise((resolve,reject)=>{
   const fail=()=>{worker?.terminate();worker=null;reject(Error("The speech model could not be loaded. Check your connection or use Windows + H in the transcript field."));};
   const watchdog=()=>{clearTimeout(timer);timer=setTimeout(fail,90000);};watchdog();
   worker.onerror=fail;worker.onmessage=e=>{if(current!==revision)return;watchdog();if(e.data.progress)$("speechState").textContent=e.data.progress;else if(e.data.error)reject(Error(e.data.error));else resolve(e.data.text);};
   worker.postMessage({samples,language:$("lang").value==="te-IN"?"telugu":"english"},[samples.buffer]);
  });
  }
  if(current!==revision)return;if(!transcript)throw Error("No speech was transcribed. Replay the recording and check the input level.");
  $("request").value=[prefix,transcript].filter(Boolean).join(" ");$("speechState").textContent=(hasSarvam()?"Sarvam transcript ready":"Transcript ready");transcribing=false;controls();await submit();
 }catch(e){if(current===revision){$("speechState").textContent="Transcription interrupted";$("audioMsg").textContent=e.message||"This audio format could not be decoded. Try WAV or MP3.";}}
 finally{clearTimeout(timer);ctx?.close().catch(()=>{});if(current===revision){transcribing=false;controls();}}
}
$("mic").onclick=record;$("retry").onclick=()=>transcribeClip();
$("file").onchange=()=>{const f=$("file").files[0];if(!f)return;if(f.size>16*1024*1024){$("audioMsg").textContent="Choose a file smaller than 16 MB.";return;}storeClip(f);transcribeClip();};
window.addEventListener("pagehide",resetVoice);

$("testClip").onclick=async()=>{
 if(voiceBusy()||plan)return;
 const current=++revision;starting=true;controls();
 try{const r=await fetch("/voice-check.mp3");if(!r.ok)throw Error();const blob=await r.blob();if(current!==revision)return;storeClip(blob);starting=false;await transcribeClip();}
 catch{if(current===revision)$("audioMsg").textContent="The sample could not be loaded.";}
 finally{if(current===revision){starting=false;controls();}}
};

let tabKey="",serverSpeech=false;
const hasSarvam=()=>Boolean(tabKey||serverSpeech);
function speechSettings(){
 $("speechProvider").textContent=hasSarvam()?"Sarvam AI · final transcript":"Browser / on-device transcription";
 $("keyState").textContent=tabKey?"Tab key set. It clears when you reload.":serverSpeech?"Server key configured.":"Add a key to use Sarvam for completed recordings.";
 $("clearKey").hidden=!tabKey;
}
$("useKey").onclick=()=>{
 const k=$("speechKey").value.trim();if(!k){$("keyState").textContent="Enter your Sarvam API key.";return;}
 tabKey=k;$("speechKey").value="";speechSettings();
};
$("clearKey").onclick=()=>{tabKey="";speechSettings();};
fetch("/api/speech/settings").then(r=>r.json()).then(data=>{serverSpeech=!!data.configured;speechSettings();}).catch(speechSettings);
async function sarvamPost(route,body,type){
 const headers={"Content-Type":type,"X-Speech-Language":$("lang").value};
 if(tabKey)headers["X-LocalLine-Speech-Key"]=tabKey;
 const response=await fetch("/api/speech/"+route,{method:"POST",headers,body,cache:"no-store"});
 const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||"The speech service could not complete the request.");
 return result;
}
function pcmWave(samples){
 const buffer=new ArrayBuffer(44+samples.length*2),v=new DataView(buffer);
 const label=(offset,text)=>{for(let i=0;i<text.length;i++)v.setUint8(offset+i,text.charCodeAt(i));};
 label(0,"RIFF");v.setUint32(4,buffer.byteLength-8,true);label(8,"WAVE");label(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);label(36,"data");v.setUint32(40,samples.length*2,true);
 samples.forEach((x,i)=>{const n=Math.max(-1,Math.min(1,x));v.setInt16(44+2*i,Math.round(n*(n<0?32768:32767)),true);});return buffer;
}
