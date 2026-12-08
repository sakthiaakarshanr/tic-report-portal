// Set the Apps Script Web App URL in the Admin panel after deployment.
const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED = new Set(["pdf", "docx", "zip"]);
const CHUNK_SIZE = 3 * 1024 * 1024; // small requests; avoids one huge base64 POST
const $ = (id) => document.getElementById(id);
const form = $("uploadForm"), fileInput = $("fileInput"), dropzone = $("dropzone");
const statusBox = $("status"), adminStatus = $("adminStatus");
let selectedFile = null;

function scriptUrl(){ return localStorage.getItem("ticAppsScriptUrl") || ""; }
function setStatus(el, message, type="info"){el.hidden=false;el.className=`status ${type}`;el.textContent=message;}
function hideStatus(el){el.hidden=true;}
function safeName(s){return s.trim().replace(/[\\/:*?"<>|#%{}~]/g,"_").replace(/\s+/g," ").slice(0,100);}
function validate(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  if(!ALLOWED.has(ext)) throw new Error("Only PDF, DOCX and ZIP files are accepted.");
  if(file.size>MAX_BYTES) throw new Error("The selected file is larger than 50 MB.");
  if(file.size===0) throw new Error("The selected file is empty.");
}
function showFile(file){
  selectedFile=file; $("fileLabel").textContent=file.name;
  $("fileMeta").hidden=false;$("fileMeta").textContent=`${(file.size/1024/1024).toFixed(2)} MB · ${file.type||"file"}`;
}
fileInput.addEventListener("change",()=>{if(fileInput.files[0]){try{validate(fileInput.files[0]);showFile(fileInput.files[0]);hideStatus(statusBox)}catch(e){fileInput.value="";selectedFile=null;setStatus(statusBox,e.message,"error")}}});
["dragenter","dragover"].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.add("drag")}));
["dragleave","drop"].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.remove("drag")}));
dropzone.addEventListener("drop",e=>{const f=e.dataTransfer.files[0];if(!f)return;try{validate(f);showFile(f);hideStatus(statusBox)}catch(err){setStatus(statusBox,err.message,"error")}});
$("adminToggle").addEventListener("click",()=>{$("adminPanel").hidden=!$("adminPanel").hidden;if(!$("adminPanel").hidden)$("adminPanel").scrollIntoView({behavior:"smooth",block:"center"})});
$("scriptUrl").value=scriptUrl();
$("saveUrl").addEventListener("click",()=>{const u=$("scriptUrl").value.trim();if(!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(?:\?.*)?$/.test(u)){setStatus(adminStatus,"Paste the deployed Apps Script URL ending in /exec.","error");return}localStorage.setItem("ticAppsScriptUrl",u);setStatus(adminStatus,"Connection URL saved in this browser.","ok")});
$("testDrive").addEventListener("click",async()=>{const u=scriptUrl();if(!u){setStatus(adminStatus,"Save the Apps Script URL first.","error");return}setStatus(adminStatus,"Checking Drive folder…");try{const r=await fetch(`${u}?action=setup&ts=${Date.now()}`,{redirect:"follow"});const data=await r.json();if(!data.ok)throw new Error(data.error||"Drive setup failed");setStatus(adminStatus,`Connected. Folder ready: ${data.folderName}`,"ok")}catch(e){setStatus(adminStatus,`Could not reach Apps Script: ${e.message}. Check deployment access and URL.`,"error")}});
function toBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
async function postJson(url,payload){
  // Apps Script redirects POSTs; text/plain avoids CORS preflight. Server responds via
  // the browser's normal fetch redirect handling on most deployments.
  const response=await fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload),redirect:"follow"});
  const data=await response.json();if(!data.ok)throw new Error(data.error||"Upload request failed");return data;
}
form.addEventListener("submit",async e=>{
  e.preventDefault();hideStatus(statusBox);
  const name=$("studentName").value.trim(),reg=$("regNo").value.trim(),file=selectedFile||fileInput.files[0],url=scriptUrl();
  if(!name||!reg){setStatus(statusBox,"Enter your name and registration number.","error");return}
  if(!file){setStatus(statusBox,"Choose your report file first.","error");return}
  if(!url){setStatus(statusBox,"Mam must configure the Google Drive connection before submissions are enabled.","error");return}
  try{validate(file)}catch(err){setStatus(statusBox,err.message,"error");return}
  const btn=$("submitBtn");btn.disabled=true;btn.textContent="Preparing secure upload…";
  try{
    const extension=file.name.split(".").pop().toLowerCase();
    const filename=`${safeName(name)}_${safeName(reg)}_Report.${extension}`;
    const start=await postJson(url,{action:"start",studentName:name,regNo:reg,filename,fileSize:file.size,mimeType:file.type||"application/octet-stream"});
    const sessionId=start.sessionId,total=Math.ceil(file.size/CHUNK_SIZE);
    for(let i=0;i<total;i++){
      btn.textContent=`Uploading ${Math.round((i/total)*100)}%…`;
      const chunk=file.slice(i*CHUNK_SIZE,Math.min(file.size,(i+1)*CHUNK_SIZE));
      const base64=await toBase64(chunk);
      await postJson(url,{action:"chunk",sessionId,index:i,chunkBase64:base64});
    }
    btn.textContent="Finalising in Google Drive…";
    const done=await postJson(url,{action:"finish",sessionId});
    setStatus(statusBox,`Report submitted successfully! Saved as ${done.filename}.`,"ok");
    form.reset();selectedFile=null;$("fileLabel").textContent="Choose a file or drag it here";$("fileMeta").hidden=true;
  }catch(err){setStatus(statusBox,`Upload failed: ${err.message}. Please retry or contact mam.`,"error")}
  finally{btn.disabled=false;btn.innerHTML='Submit report <span>↗</span>'}
});