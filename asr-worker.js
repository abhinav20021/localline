let transcriber;
self.onmessage=async({data})=>{
 try{
  if(!transcriber){
   const {pipeline,env}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
   env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
   transcriber=await pipeline("automatic-speech-recognition","Xenova/whisper-tiny",{device:"wasm",dtype:"q8",progress_callback:e=>{
    if(e.status==="progress" && Number.isFinite(e.progress))self.postMessage({progress:"Loading speech model · "+e.file+" · "+Math.round(e.progress)+"%"});
   }});
  }
  self.postMessage({progress:"Transcribing your recording on this device…"});
  const result=await transcriber(data.samples,{language:data.language,task:"transcribe",chunk_length_s:25,stride_length_s:4});
  self.postMessage({text:result.text.trim()});
 }catch{transcriber=null;self.postMessage({error:"Could not load or run the local speech model. Allow access to Hugging Face and jsDelivr, or dictate into the transcript with Windows voice typing."});}
};
