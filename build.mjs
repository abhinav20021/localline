import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const engine=read("engine.js").split('if(typeof module')[0];
const assets={"/voice-check.mp3":readFileSync("voice-check.mp3").toString("base64"),"/":read("index.html"),"/app.js":read("app.js"),"/voice.js":read("voice.js"),"/asr-worker.js":read("asr-worker.js"),"/style.css":read("style.css"),"/engine.js":engine.split("// Each tuple")[0]};
mkdirSync("dist/server",{recursive:true});
writeFileSync("dist/server/index.js",engine+"\nconst merchantDirectory="+read("backend/data/merchants.json")+";\n"+read("agent.js")+"\nconst assets="+JSON.stringify(assets)+";\n"+read("sarvam.js")+"\n"+read("worker.js"));
