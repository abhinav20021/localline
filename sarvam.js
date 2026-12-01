// Speech samples reach the provider only on the explicit transcription route.
async function sarvamRoute(req, env, path){
 if(path==="/api/speech/settings" && req.method==="GET")return reply({configured:Boolean(env.SARVAM_API_KEY)});
 if(req.method!=="POST")return reply({error:"Use POST."},405);
 const origin=req.headers.get("Origin");
 if(origin && origin!==new URL(req.url).origin)return reply({error:"Open the app in its own tab."},403);
 const key=req.headers.get("X-LocalLine-Speech-Key")||env.SARVAM_API_KEY;
 if(!key)return reply({error:"Add your Sarvam key in Voice settings."},428);
 const headers={"api-subscription-key":key};let target,body;
 if(path==="/api/speech/transcribe"){
  if(req.headers.get("Content-Type")!=="audio/wav")return reply({error:"Use 16 kHz mono PCM audio."},415);
  const maxBytes=44+30*16000*2;
  if(Number(req.headers.get("Content-Length"))>maxBytes)return reply({error:"Record up to 30 seconds."},413);
  const reader=req.body?.getReader();if(!reader)return reply({error:"No recording supplied."},400);
  const parts=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();return reply({error:"Record up to 30 seconds."},413);}parts.push(value);}
  const audio=new Blob(parts,{type:"audio/wav"});if(audio.size<=44)return reply({error:"The recording is empty."},422);
  target="speech-to-text";body=new FormData();body.set("file",audio,"request.wav");body.set("model","saaras:v4");body.set("mode","transcribe");
  body.set("language_code",req.headers.get("X-Speech-Language")==="te-IN"?"te-IN":"en-IN");
 }else if(path==="/api/speech/translate"){
  const data=await req.json().catch(()=>null);
  if(typeof data?.text!=="string"||!data.text.trim()||data.text.length>1000)return reply({error:"Use a shorter Telugu request."},422);
  headers["Content-Type"]="application/json";target="translate";body=JSON.stringify({input:data.text,source_language_code:"te-IN",target_language_code:"en-IN",model:"mayura:v1"});
 }else return reply({error:"Unknown speech route."},404);
 try{
  const upstream=await fetch("https://api.sarvam.ai/"+target,{method:"POST",headers,body,redirect:"error",signal:AbortSignal.timeout(45000)});
  if(!upstream.ok){
   const status=upstream.status;
   const message=({401:"Sarvam rejected the key. Update it in Voice settings.",403:"This key does not have access to the Sarvam service.",402:"Check the available Sarvam account credits.",429:"Sarvam is busy or the account reached its limit. Retry shortly.",400:"Sarvam could not process this request. Check the recording, model access and language."})[status];
   return reply({error:message||"Sarvam is unavailable. Retry the recording."},status>=500?502:status);
  }
  const data=await upstream.json();const text=target==="translate"?data.translated_text:data.transcript;
  if(typeof text!=="string"||!text.trim())return reply({error:"No speech was transcribed. Replay your clip and try again."},422);
  return reply({text:text.trim(),provider:"Sarvam AI"});
 }catch{return reply({error:"Could not reach Sarvam. Your recording is available to retry."},502);}
}
