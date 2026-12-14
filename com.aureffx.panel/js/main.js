(function(){
 var cs=new CSInterface();
 var API_BASE="https://aureffx.com"; // Live API. Purchased access is authorized exclusively by the server.
 var PRODUCT_ID="aureffx-effects";
 // Preserve stable commercial local preferences and sessions across updates.
 var AFX_DEV_STORAGE_PREFIX=""; // Existing keys remain unchanged for a seamless upgrade.
 function afxDevStorageGet(key){return window.localStorage.getItem(AFX_DEV_STORAGE_PREFIX+String(key));}
 function afxDevStorageSet(key,value){return window.localStorage.setItem(AFX_DEV_STORAGE_PREFIX+String(key),value);}
 function afxDevStorageRemove(key){return window.localStorage.removeItem(AFX_DEV_STORAGE_PREFIX+String(key));}
 var PANEL_VERSION="2.0.11"; // Buyer-scoped disk preview cache + responsive, nonblocking Purchased view
 // Mailbox proof is for Free sessions; paid subscriptions use their verified license identity.
 var AFX_PURCHASED_EMAIL_PROOF_ENABLED=true; // Backend controls availability; this UI cannot grant purchases
 var REFRESH_KEY="aureffx-"+PRODUCT_ID+"-refresh-token";
 var EMAIL_KEY="aureffx-"+PRODUCT_ID+"-license-email";
 var PLAN_KEY="aureffx-"+PRODUCT_ID+"-last-plan";
 var BILLING_KEY="aureffx-"+PRODUCT_ID+"-billing-state";
 // Included Free refresh credential follows the same email and device.
 // Never replace the active paid credential during a Basic/Pro session.
 var INCLUDED_FREE_REFRESH_KEY="aureffx-"+PRODUCT_ID+"-included-free-refresh";
 var INCLUDED_FREE_EMAIL_KEY="aureffx-"+PRODUCT_ID+"-included-free-email";
 var effects=[];
 var afxFavoritesFirst=false, afxUndoReady=false, afxUndoCount=0;
 function afxSetUndoReady(ready){afxUndoReady=!!ready;var el=document.getElementById("undoApply");if(el){el.disabled=!afxUndoReady;el.setAttribute("aria-disabled",afxUndoReady?"false":"true");}}
 function afxSyncV8Header(){var el=document.getElementById("afxCategoryTitle");if(!el)return;var fav=document.getElementById("favorites");var active=fav&&fav.classList.contains("active");var names={distortions:"Distortions",cc:"CC",transitions:"Transitions",shakes:"Shakes",crt:"CRT",purchases:"Purchased",custom:"My Effects"};el.textContent=active?"All favorites":current==="distortions"&&distortionTier==="pro"?"Distortion Pro":names[current]||"Effects";var pro=document.getElementById("afxProCategory");if(pro)pro.classList.toggle("active",current==="distortions"&&distortionTier==="pro"&&!active);var side=document.getElementById("categories");if(side){var cats=side.querySelectorAll(".cat");for(var k=0;k<cats.length;k++)if(cats[k].getAttribute("data-cat")==="distortions")cats[k].classList.toggle("active",current==="distortions"&&distortionTier!=="pro"&&!active);}}
 var current="distortions", lastCategory="distortions", distortionTier="basic", favorites=loadFavs(), query="", view=loadView(), autoplay=loadAutoplay();
 var activePreviewVideos=[];
 var applyBusy=false, applyPerformanceDepth=0, applyProgressValue=0, applyOverlayCloseTimer=null;
 var PAID_APPLY_WINDOW_MS=10*60*1000, paidApplyValidatedUntil=0, activeApplyStartedAt=0, applyAuthElapsed=0, applyAeElapsed=0;
 var templatePrefetchQueue=[], templatePrefetchBusy=false, templatePrefetchSeen={};
 var previewSyncEpoch=new Date().getTime();
 var sessionPreviewAssets={},previewLoadWaiters={},preparedPreviewGroups={},preparingPreviewGroup="";
 // Every private request captures this epoch. A previous account/session must not repopulate another account.
 var exclusiveAuthEpoch=0;
 // Reject older catalog responses after newer purchases/revocations are read.
 var afxCatalogRequestRevision=0;
 // Keep buyer-scoped preview MEDIA on disk, never purchase ENTITLEMENTS or templates.
 // A fresh server catalog must confirm purchased=true before disk previews are read.
 // Revocation, logout, device/account switch and failed revalidation wipe private media.
 var PURCHASED_CATALOG_REFRESH_MS=45000;
 var purchasedCatalogValidatedAt=0,purchasedCatalogLastRequestAt=0;
 var afxSessionRevision=0;
 var accessToken="", accessExpiresAt=0, refreshToken=loadText(REFRESH_KEY)||loadText("aureffx-refresh-token"), licenseEmail=loadText(EMAIL_KEY)||loadText("aureffx-license-email");
 var deviceId=loadText("aureffx-device-id")||"";
 var includedFreeRefreshToken=loadText(INCLUDED_FREE_REFRESH_KEY)||"";
 var includedFreeEmail=loadText(INCLUDED_FREE_EMAIL_KEY)||"";
 var cachedPlan=loadText(PLAN_KEY);
 var accessPlan=(cachedPlan==="basic"||cachedPlan==="pro")?cachedPlan:"free", proActive=accessPlan==="pro", catalogVersion="local", billingInfo=loadStoredBilling(), refreshInFlight=false, refreshWaiters=[], refreshRetryTimer=null, rotationRetryTimer=null, refreshRotationRetryCount=0, durableRefreshFallback="";
 var grid=document.getElementById("grid"), empty=document.getElementById("empty"), status=document.getElementById("status"), count=document.getElementById("count");
 var root=systemPathToFs(cs.getSystemPath(CSInterface.SystemPath.EXTENSION));
 var userData=systemPathToFs(cs.getSystemPath(CSInterface.SystemPath.USER_DATA));
 var nodeOK=false, fs=null, pathMod=null, https=null, http=null, urlMod=null, crypto=null, childProcess=null;
 try{fs=require("fs");pathMod=require("path");https=require("https");http=require("http");urlMod=require("url");crypto=require("crypto");childProcess=require("child_process");nodeOK=true;}catch(nodeErr){}

  // Best-effort machine binding on Windows. Never send or persist
  // the raw MachineGuid. Non-Windows / unavailable registry keep legacy flow.
  function afxNativeDeviceHash(){
    if(!nodeOK||!crypto||!childProcess||typeof process==="undefined"||process.platform!=="win32")return "";
    try{
      var output=childProcess.execFileSync("reg.exe",[
        "query","HKLM\\SOFTWARE\\Microsoft\\Cryptography","/v","MachineGuid","/reg:64"
      ],{encoding:"utf8",windowsHide:true,timeout:2500,maxBuffer:16384});
      var match=/(?:^|\r?\n)\s*MachineGuid\s+REG_SZ\s+([^\r\n]+)/i.exec(String(output));
      if(!match)return "";
      var guid=String(match[1]).replace(/^\s+|\s+$/g,"").toLowerCase();
      if(!/^[a-f0-9-]{16,128}$/.test(guid))return "";
      return crypto.createHash("sha256").update("aureffx-effects:native-device:v1:"+guid,"utf8").digest("hex");
    }catch(e){return "";}
  }
  var afxNativePaidDeviceHash=afxNativeDeviceHash();
  function afxPaidActivationRequest(key){
    var data={productId:PRODUCT_ID,licenseKey:key,deviceId:deviceId};
    if(afxNativePaidDeviceHash)data.nativeDeviceHash=afxNativePaidDeviceHash;
    return data;
  }

 var sessionDir=nodeOK?pathMod.join(userData,"Aureffx","session"):"";
 var sessionStatePath=nodeOK?pathMod.join(sessionDir,PRODUCT_ID+".json"):"";
 restoreDurableSession();
 var customDir=nodeOK?pathMod.join(userData,"Aureffx","custom-effects"):"";
 var customIndexPath=nodeOK?pathMod.join(customDir,"index.json"):"";
 var customIndexUnreadable=false;
 // Selected Layers snapshots contain only the capture composition and its
 // required project dependencies before background synchronization. The save
 // dialog clearly describes the automatic transfer; no manual enable toggle.
 var customEffects=loadCustomEffects();
 // Folder metadata is separate from the legacy index.json array. Neither moving
 // nor starring a preset copies, renames, or deletes its underlying preset.
 var customFolderUnreadable=false,customFolders=loadCustomFolders(),customFolderView="all",customRenameTargetId="",customContextFolderId="";
 var customFolderHistory=["all"],customFolderHistoryPosition=0;
 var customSidebarExpanded=false,customSidebarPreviousCategory=null;
 var customDraftMode="", customDraftFiles=[], customDraftPreviewFile="", customStackNeedsName=false;
 // Chromium file-input selections are File objects, not reliable Windows paths.
 var customDraftBrowserFiles=[],customFfxBusy=false,customFfxPickerEpoch=0;
 var RELEASE_CACHE_KEY="aureffx-"+PRODUCT_ID+"-release-policy";
 var releasePolicy=loadReleasePolicy(), updateRequired=false, updateDownloadUrl="https://aureffx.com/effects";


 // A locally remembered plan or email is NOT an entitlement.
 // Only /api/panel/activate or /api/panel/refresh may grant this session.
 var sessionServerVerified=false;
 // REV68: keep the workspace visible after a server-verified session while
 // network revalidation or Apply authorization is being retried. This flag is
 // only visual: hasValidatedPanelSession() still gates every protected action.
 // A fresh panel process with no verified token still starts at the login.
 var workspacePreviouslyValidated=false;
 function hasValidatedPanelSession(){
   return sessionServerVerified && (accessPlan==="free"||accessPlan==="basic"||accessPlan==="pro")
     && !!accessToken && accessExpiresAt>Date.now()+3000;
 }
 function syncLicenseGate(){
   var allowed=hasValidatedPanelSession(),html=document.documentElement;
   var stayInWorkspace=allowed||workspacePreviouslyValidated;
   html.classList.toggle("afx-license-locked",!stayInWorkspace);
   html.classList.toggle("afx-license-granted",stayInWorkspace);
   var modal=document.getElementById("licenseModal");
   if(modal){
     if(!stayInWorkspace){modal.classList.add("open");modal.setAttribute("aria-modal","true");}
     else if(modal.classList.contains("open")){modal.classList.remove("open");}
   }
 }
 function requirePanelLicense(){
   if(hasValidatedPanelSession())return true;
   syncLicenseGate();
   setStatus("Activate a valid AFX Effects license to unlock the panel.","err");
   return false;
 }
 function paidActive(){return accessPlan==="basic"||accessPlan==="pro";}
 function paidApplyWindowValid(){
   if(!hasValidatedPanelSession())return false;
   var now=new Date().getTime();
   return paidActive()&&!!accessToken&&now<paidApplyValidatedUntil&&now<accessExpiresAt-3000;
 }
 function markPaidApplyWindow(){
   var now=new Date().getTime(),tokenSafeUntil=Math.max(now,accessExpiresAt-3000);
   paidApplyValidatedUntil=Math.min(now+PAID_APPLY_WINDOW_MS,tokenSafeUntil);
 }
 function invalidatePaidApplyWindow(){paidApplyValidatedUntil=0;}
 function basicActive(){return accessPlan==="basic";}
 function canUseMyEffects(){return hasValidatedPanelSession()&&paidActive();}
 function canUseEffect(e){
   if(!hasValidatedPanelSession())return false;
    if(e&&e.exclusive)return e.remote===true&&e.purchased===true&&!!accessToken&&new Date().getTime()<accessExpiresAt-3000;
    if(!e||e.accessLevel!=="pro")return true;
   if(accessPlan==="pro")return true;
   if(accessPlan==="basic"&&e.basicIncluded===true)return true;
   return false;
 }
 function syncCustomAccess(){
   var show=canUseMyEffects()&&current==="custom";
   var add=document.getElementById("customAdd");
   if(add)add.style.display=show?"inline-flex":"none";
 }

 // REV50: portable My Effects registry. Assets remain user-owned inside
 // USER_DATA/Aureffx/custom-effects, never inside the replaceable CEP extension.
 // Old index.json files may contain an absolute path from a previous PC.
 function portableCustomBasename(value){
   var raw=String(value||"").replace(/\\/g,"/");
   return raw.slice(raw.lastIndexOf("/")+1);
 }
 function portableCustomMatch(item,key){
   if(!item||!item.id)return "";
   var id=String(item.id);
   if(!/^custom-[a-zA-Z0-9_-]{6,96}$/.test(id))return "";
   var name=portableCustomBasename(item[key]);
   // Require a filename created by THIS My Effects record. Never resolve
   // '..', a path to another preset, or arbitrary files outside our folder.
   if(!name||name.indexOf(id+"-")!==0||name.indexOf("..")>=0)return "";
   var allowed=key==="path"?(item.type==="ffx"?/\.ffx$/i:/\.aurefx$/i):/\.(png|jpe?g|webp|gif|mp4|mov|webm)$/i;
   if(!allowed.test(name))return "";
   return pathMod.join(customDir,name);
 }
 function repairCustomRecordPath(item,key){
   var existing=String(item[key]||"");
   if(!existing)return false;
   var destination=portableCustomMatch(item,key);
   if(!destination||!fs.existsSync(destination))return false;
   // Prefer the current USER_DATA folder even if the previous PC's location
   // happens to exist. Never follow an untrusted index path to copy a file.
   if(existing===destination)return false;
   item[key]=destination;
   return true;
 }
 function persistCustomIndex(items,keepBackup){
   if(customIndexUnreadable||!nodeOK||!customIndexPath)return false;
   var temporary="";
   try{
     mkdirp(customDir);
     if(keepBackup&&fs.existsSync(customIndexPath)){
       var backup=pathMod.join(customDir,"index.before-path-repair-"+Date.now()+".json");
       fs.copyFileSync(customIndexPath,backup);
     }
     temporary=customIndexPath+".writing-"+Date.now()+"-"+Math.random().toString(36).slice(2);
     fs.writeFileSync(temporary,JSON.stringify(items,null,2),"utf8");
     fs.renameSync(temporary,customIndexPath);
     return true;
   }catch(e){
     try{if(temporary&&fs.existsSync(temporary))fs.unlinkSync(temporary);}catch(cleanError){}
     // Preserve the previous index if atomic replacement failed.
     return false;
   }
 }
 function loadCustomEffects(){
   if(!nodeOK||!customIndexPath)return [];
   try{
     mkdirp(customDir);
     if(!fs.existsSync(customIndexPath))return [];
     var parsed=JSON.parse(fs.readFileSync(customIndexPath,"utf8")||"[]");
     if(!Array.isArray(parsed))throw new Error("My Effects index must be an array");
     var fixed=false;
     for(var i=0;i<parsed.length;i++){
       if(!parsed[i]||typeof parsed[i]!=="object")continue;
       if(repairCustomRecordPath(parsed[i],"path"))fixed=true;
       if(repairCustomRecordPath(parsed[i],"previewPath"))fixed=true;
     }
     if(fixed)persistCustomIndex(parsed,true);
     return parsed;
   }catch(e){
     // Never replace a corrupt but potentially recoverable user registry with
     // an empty array on the next save.
     customIndexUnreadable=true;
     return [];
   }
 }
 function saveCustomEffects(){
   if(!nodeOK||!customIndexPath||customIndexUnreadable)return false;
   return persistCustomIndex(customEffects,false);
 }
 function loadCustomFolders(){
   if(!nodeOK||!customDir)return [];
   try{
     var file=pathMod.join(customDir,"folders.json");
     if(!fs.existsSync(file))return [];
     var parsed=JSON.parse(fs.readFileSync(file,"utf8"));
     if(!Array.isArray(parsed))throw new Error("Invalid My Effects folder index");
     var seen={},out=[];
     for(var i=0;i<parsed.length;i++){
       var entry=parsed[i];
       if(!entry||!/^folder-[a-zA-Z0-9_-]{8,100}$/.test(String(entry.id||""))||typeof entry.name!=="string"||!entry.name.trim()||seen[entry.id])throw new Error("Invalid My Effects folder entry");
       seen[entry.id]=true;out.push({id:entry.id,name:entry.name.slice(0,64)});
     }
     return out;
   }catch(e){
     // Never overwrite an unreadable folder registry: it may be recoverable.
     customFolderUnreadable=true;return [];
   }
 }
 function saveCustomFolders(items){
   if(!nodeOK||!customDir||customFolderUnreadable)return false;
   var temp="",dest=pathMod.join(customDir,"folders.json");
   try{
     mkdirp(customDir);
     temp=dest+".writing-"+Date.now()+"-"+Math.random().toString(36).slice(2);
     fs.writeFileSync(temp,JSON.stringify(items,null,2),"utf8");
     fs.renameSync(temp,dest);return true;
   }catch(e){
     try{if(temp&&fs.existsSync(temp))fs.unlinkSync(temp);}catch(ignore){}
     return false;
   }
 }
 function customFolderById(id){
   for(var i=0;i<customFolders.length;i++)if(customFolders[i].id===id)return customFolders[i];
   return null;
 }
 function customLocale(en,pt){
   try{return (document.getElementById("afxV10Language").value==="pt")?pt:en;}catch(e){return en;}
 }
 function customMoveEffect(id,folderId){
   var target=null,i;
   if(folderId&&!customFolderById(folderId))return false;
   for(i=0;i<customEffects.length;i++)if(customEffects[i].id===id){target=customEffects[i];break;}
   if(!target)return false;
   var old=target.folderId||null;
   if(old===(folderId||null))return true;
   target.folderId=folderId||null;
   if(!saveCustomEffects()){
     target.folderId=old;
     setStatus(customLocale("Could not save the folder change.","Não foi possível salvar a mudança de pasta."),"err");
     return false;
   }
   render();return true;
 }
 function customToggleFavorite(id){
   for(var i=0;i<customEffects.length;i++)if(customEffects[i].id===id){
     var old=customEffects[i].favorite===true;
     customEffects[i].favorite=!old;
     if(!saveCustomEffects()){
       customEffects[i].favorite=old;
       setStatus(customLocale("Could not save this favorite.","Não foi possível salvar este favorito."),"err");
       return;
     }
     render();return;
   }
 }
 function customFolderNavigate(destination){
   if(destination!=="all"&&destination!=="favorites"&&!customFolderById(destination))return false;
   if(destination===customFolderView)return false;
   customFolderHistory=customFolderHistory.slice(0,customFolderHistoryPosition+1);
   customFolderHistory.push(destination);
   customFolderHistoryPosition=customFolderHistory.length-1;
   customFolderView=destination;
   render();
   return true;
 }
 function customFolderStep(direction){
   if(current!=="custom"||!libraryIsOpen()||!canUseMyEffects())return false;
   var position=customFolderHistoryPosition+direction;
   if(position<0||position>=customFolderHistory.length)return false;
   customFolderHistoryPosition=position;
   customFolderView=customFolderHistory[position];
   render();return true;
 }
 function customFolderSyncHistoryButtons(visible){
   var back=document.getElementById("customFolderBack"),forward=document.getElementById("customFolderForward");
   if(!back||!forward)return;
   back.disabled=!visible||customFolderHistoryPosition===0;
   forward.disabled=!visible||customFolderHistoryPosition>=customFolderHistory.length-1;
   back.title=customLocale("Back to previous folder","Voltar à pasta anterior");
   forward.title=customLocale("Forward to next folder","Avançar para a próxima pasta");
   back.setAttribute("aria-label",back.title);forward.setAttribute("aria-label",forward.title);
 }
 function customFolderNavigationAllowed(){
   if(current!=="custom"||!libraryIsOpen()||!canUseMyEffects())return false;
   for(var i=0,names=["customFolderModal","customModal","deleteEffectModal","licenseModal","afx65UpgradeModal"];i<names.length;i++){
     var modal=document.getElementById(names[i]);
     if(modal&&modal.classList&&modal.classList.contains("open"))return false;
   }
   return true;
 }
 function customFolderSideMouse(ev){
   if(!ev||(ev.button!==3&&ev.button!==4)||!customFolderNavigationAllowed())return;
   // Browser Back/Forward mouse buttons use DOM buttons 3 and 4.
   // CEP/OS can intercept some devices before delivery to the page.
   ev.preventDefault();
   if(ev.type==="mouseup")customFolderStep(ev.button===3?-1:1);
 }
 function customSidebarOpenFolder(destination){
   if(!libraryIsOpen())return;
   if(current!=="custom"){
     var entry=document.querySelector('.cat[data-cat="custom"]');
     if(!entry||typeof entry.onclick!=="function")return;
     entry.onclick();
     if(current!=="custom")return; // license checks and update gate remain authoritative.
   }
   customFolderNavigate(destination);
 }
 // All drag/drop is handled by our in-panel mouse gesture; NEVER expose
 // a browser DataTransfer payload (otherwise Alt+Tab can drag outside CEP).
 function customSidebarDropZone(button,destination){
   if(destination==="favorites")return;
   button.setAttribute("data-afx-folder-drop",destination);
 }
 function renderCustomSidebar(){
   var wrap=document.getElementById("afxCustomSidebarTree"),list=document.getElementById("afxCustomSidebarFolders");
   var toggle=document.getElementById("afxCustomSidebarToggle");
   if(!wrap||!list||!toggle)return;
   var rootEntry=document.querySelector('.cat[data-cat="custom"]');
   if(rootEntry)rootEntry.setAttribute("data-afx-folder-drop","all");
   if(customSidebarPreviousCategory!=="custom"&&current==="custom")customSidebarExpanded=true;
   customSidebarPreviousCategory=current;
   toggle.setAttribute("aria-expanded",customSidebarExpanded?"true":"false");
   toggle.title=customLocale(customSidebarExpanded?"Collapse folders":"Expand folders",customSidebarExpanded?"Recolher pastas":"Expandir pastas");
   toggle.setAttribute("aria-label",toggle.title);
   // Keep the panel in the layout so max-height/opacity can animate smoothly.
   // The tree remains inaccessible while collapsed and stays sidebar-only.
   list.hidden=false;
   list.classList.toggle("is-open",customSidebarExpanded);
   list.setAttribute("aria-hidden",customSidebarExpanded?"false":"true");
   if(!customSidebarExpanded){
     var staleButtons=list.querySelectorAll("button");
     for(var closedIndex=0;closedIndex<staleButtons.length;closedIndex++)staleButtons[closedIndex].tabIndex=-1;
     return;
   }
   var oldScroll=list.scrollTop||0;
   list.innerHTML="";
   var options=[{id:"favorites",name:customLocale("Favorites","Favoritos")}].concat(customFolders);
   for(var i=0;i<options.length;i++)(function(folder){
     var button=document.createElement("button");button.type="button";
     button.className="afx-custom-sidebar-item"+(current==="custom"&&customFolderView===folder.id?" active":"");
     button.setAttribute("aria-pressed",current==="custom"&&customFolderView===folder.id?"true":"false");
     button.setAttribute("aria-label",folder.name);
     var symbol=document.createElement("span");symbol.className="afx-custom-sidebar-symbol";
     symbol.setAttribute("aria-hidden","true");
     // SVG icons have stable alignment in CEP/Windows at all panel sizes.
     // Folder names remain textContent below; never interpolate a user name into markup.
     symbol.innerHTML=folder.id==="favorites"
       ?'<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="m12 3.4 2.65 5.35 5.9.86-4.27 4.16 1.01 5.89L12 16.88l-5.29 2.78 1.01-5.89-4.27-4.16 5.9-.86Z"/></svg>'
       :'<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M3.5 7V5.5a2 2 0 0 1 2-2h4.2l2.1 2.3H18a2.5 2.5 0 0 1 2.5 2.5v9.2a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5V7Z"/><path d="M3.6 9h16.8"/></svg>';
     var name=document.createElement("span");name.className="afx-custom-sidebar-name";name.textContent=folder.name;
     button.appendChild(symbol);button.appendChild(name);
     button.onclick=function(){customCloseFolderContext();customSidebarOpenFolder(folder.id);};
     if(folder.id!=="favorites"){
       button.setAttribute("data-afx-folder-rename",folder.id);
       button.oncontextmenu=function(ev){ev.preventDefault();ev.stopPropagation();customOpenFolderContext(folder.id,ev.clientX,ev.clientY);return false;};
     }
     customSidebarDropZone(button,folder.id);
     list.appendChild(button);
   })(options[i]);
   list.scrollTop=oldScroll;
 }

function renderCustomFolders(){
  var btn=document.getElementById("customNewFolder");
  renderCustomSidebar();
  if(!btn)return;
  var visible=current==="custom"&&libraryIsOpen()&&canUseMyEffects();
  var outer=document.getElementById("customFolderToolbar");
  if(outer)outer.style.display=visible?"flex":"none";
  btn.style.display=visible?"inline-flex":"none";
  var globalFav=document.getElementById("favorites");
  if(globalFav){globalFav.removeAttribute("title");globalFav.setAttribute("aria-label",visible?customLocale("My Effects favorites","Favoritos de Meus efeitos"):customLocale("Favorites","Favoritos"));}
  if(!visible){customFolderSyncHistoryButtons(false);return;}
  if(customFolderView!=="all"&&customFolderView!=="favorites"&&!customFolderById(customFolderView)){
    customFolderView="all";customFolderHistory=["all"];customFolderHistoryPosition=0;
  }
  customFolderSyncHistoryButtons(true);
}
 function customCloseFolderContext(){
   customContextFolderId="";
   var menu=document.getElementById("afxFolderContext");
   if(menu){menu.classList.remove("open");menu.style.display="none";menu.setAttribute("aria-hidden","true");}
 }
 function customOpenFolderContext(folderId,x,y){
   // Folder navigation is shared across ALL Library categories.
   if(!canUseMyEffects()||!libraryIsOpen()||!customSidebarExpanded||!customFolderById(folderId))return;
   customCloseFolderContext();customContextFolderId=folderId;
   var menu=document.getElementById("afxFolderContext"),action=document.getElementById("afxFolderRename");
   if(!menu||!action)return;
   action.textContent=customLocale("Rename folder","Renomear pasta");
   menu.style.display="block";menu.classList.add("open");menu.setAttribute("aria-hidden","false");
   var rect=menu.getBoundingClientRect(),width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
   menu.style.left=Math.max(6,Math.min(x,width-rect.width-6))+"px";
   menu.style.top=Math.max(6,Math.min(y,height-rect.height-6))+"px";
   action.focus();
 }
 function customOpenFolderModal(renameId){
   if(!canUseMyEffects())return;
   if(customFolderUnreadable){setStatus(customLocale("Folder data could not be read; nothing was overwritten.","Os dados das pastas não puderam ser lidos; nada foi sobrescrito."),"err");return;}
   var folder=renameId?customFolderById(renameId):null;
   if(renameId&&!folder)return;
   customCloseFolderContext();
   customRenameTargetId=folder?folder.id:"";
   var modal=document.getElementById("customFolderModal"),name=document.getElementById("customFolderName");
   var title=document.getElementById("customFolderTitle"),create=document.getElementById("customFolderCreate");
   var nameLabel=document.querySelector('label[for="customFolderName"]'),cancel=document.getElementById("customFolderCancel");
   if(nameLabel)nameLabel.textContent=customLocale("Folder name","Nome da pasta");
   if(cancel)cancel.textContent=customLocale("Cancel","Cancelar");
   if(title)title.textContent=customRenameTargetId?customLocale("Rename folder","Renomear pasta"):customLocale("New folder","Nova pasta");
   if(create)create.textContent=customRenameTargetId?customLocale("Save name","Salvar nome"):customLocale("Create folder","Criar pasta");
   if(name){name.value=folder?folder.name:"";name.placeholder=customLocale("Folder name","Nome da pasta");}
   if(modal){modal.classList.add("open");modal.setAttribute("aria-hidden","false");}
   if(name){name.focus();if(folder)name.select();}
 }
 function customCloseFolderModal(){
   var modal=document.getElementById("customFolderModal");
   if(modal){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");}
   customRenameTargetId="";
 }
 function customCreateFolder(){
   if(!canUseMyEffects()||customFolderUnreadable)return;
   var field=document.getElementById("customFolderName"),name=String(field&&field.value||"").replace(/^\s+|\s+$/g,"").slice(0,64);
   if(!name){setStatus(customLocale("Enter a folder name.","Digite um nome para a pasta."),"err");return;}
   var renameId=customRenameTargetId,existing=renameId?customFolderById(renameId):null;
   if(renameId&&!existing)return;
   for(var i=0;i<customFolders.length;i++)if(customFolders[i].id!==renameId&&customFolders[i].name.toLowerCase()===name.toLowerCase()){
     setStatus(customLocale("A folder with this name already exists.","Já existe uma pasta com esse nome."),"err");return;
   }
   if(existing&&existing.name===name){customCloseFolderModal();return;}
   var items=customFolders.slice(),entry=null;
   if(existing){
     for(var j=0;j<items.length;j++)if(items[j].id===renameId){items[j]={id:existing.id,name:name};break;}
   }else{
     entry={id:"folder-"+customId().replace(/^custom-/,""),name:name};items.push(entry);
   }
   // Folder identity does not change on rename: no card, favorite, history or path is touched.
   if(!saveCustomFolders(items)){setStatus(customLocale("Could not save this folder.","Não foi possível salvar esta pasta."),"err");return;}
   customFolders=items;customCloseFolderModal();
   if(existing){renderCustomFolders();render();customSyncFolderPicker();}
   else customFolderNavigate(entry.id);
 }
 // REV6: custom My Effects folder picker. Existing <select> remains the single
 // authoritative value for Save effect; the visual menu never writes folder data.
 var customFolderPopupOpen=false;
 function customFolderPickerUi(){
   var select=document.getElementById("customSaveFolder"),current=document.getElementById("customFolderCurrent"),trigger=document.getElementById("customFolderTrigger");
   if(!select)return;
   var folder=customFolderById(select.value),label=folder?folder.name:customLocale("No folder","Sem pasta");
   if(current){current.textContent=label;current.title=label;}
   if(trigger){trigger.setAttribute("aria-label",customLocale("Save in folder","Salvar na pasta")+": "+label);trigger.setAttribute("aria-expanded",customFolderPopupOpen?"true":"false");}
   var popup=document.getElementById("customFolderPopup");
   if(popup)popup.setAttribute("aria-label",customLocale("Save in folder","Salvar na pasta"));
 }
 function customFolderPickerRender(){
   var popup=document.getElementById("customFolderPopup"),select=document.getElementById("customSaveFolder");
   if(!popup||!select)return;
   while(popup.firstChild)popup.removeChild(popup.firstChild);
   function add(value,name){
     var selected=select.value===value;
     var button=document.createElement("button");button.type="button";button.className="afx-save-folder-option"+(selected?" selected":"");
     button.setAttribute("role","option");button.setAttribute("aria-selected",selected?"true":"false");
     button.setAttribute("data-folder-id",value);button.setAttribute("tabindex","-1");
     var symbol=document.createElement("span");symbol.className="afx-save-folder-option-icon";symbol.setAttribute("aria-hidden","true");
     symbol.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 18.5V6.4c0-1.1.9-1.9 2-1.9h4.2l2.2 2.4h6.6c1.2 0 2 .9 2 2v9.6c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2Z"/></svg>';
     var caption=document.createElement("span");caption.className="afx-save-folder-option-name";caption.textContent=name;
     var check=document.createElement("span");check.className="afx-save-folder-check";check.setAttribute("aria-hidden","true");check.textContent=selected?"✓":"";
     button.appendChild(symbol);button.appendChild(caption);button.appendChild(check);
     button.addEventListener("click",function(ev){
       ev.stopPropagation();select.value=value;customFolderPickerUi();customCloseFolderPicker(true);
       // Save effect still reads only customSaveFolder.value, no alternate state.
     });
     popup.appendChild(button);
   }
   add("",customLocale("No folder","Sem pasta"));
   for(var i=0;i<customFolders.length;i++)add(customFolders[i].id,customFolders[i].name);
 }
 function customFolderPopupPosition(){
   if(!customFolderPopupOpen)return;
   var popup=document.getElementById("customFolderPopup"),trigger=document.getElementById("customFolderTrigger");
   if(!popup||!trigger)return;
   var rect=trigger.getBoundingClientRect(),vw=window.innerWidth||document.documentElement.clientWidth,vh=window.innerHeight||document.documentElement.clientHeight;
   var width=Math.max(130,Math.min(rect.width,vw-20));
   var x=Math.max(10,Math.min(rect.left,vw-width-10));
   var full=Math.min(260,Math.max(44,popup.children.length*39+12));
   var below=vh-rect.bottom-12,above=rect.top-12,up=below<Math.min(full,155)&&above>below;
   var room=Math.max(56,Math.min(260,(up?above:below)-6));
   var height=Math.min(full,room);
   var top=up?Math.max(8,rect.top-height-5):Math.min(vh-height-8,rect.bottom+5);
   popup.setAttribute("data-side",up?"top":"bottom");
   popup.style.left=x+"px";popup.style.top=top+"px";popup.style.width=width+"px";popup.style.maxHeight=height+"px";
 }
 function customCloseFolderPicker(restoreFocus){
   var popup=document.getElementById("customFolderPopup"),trigger=document.getElementById("customFolderTrigger");
   customFolderPopupOpen=false;
   if(popup){popup.classList.remove("open");popup.setAttribute("aria-hidden","true");}
   if(trigger){trigger.setAttribute("aria-expanded","false");if(restoreFocus)trigger.focus();}
 }
 function customOpenFolderPicker(){
   var popup=document.getElementById("customFolderPopup"),trigger=document.getElementById("customFolderTrigger");
   if(!popup||!trigger||!document.getElementById("customModal").classList.contains("open"))return;
   customFolderPickerRender();customFolderPopupOpen=true;
   customFolderPopupPosition();popup.classList.add("open");popup.setAttribute("aria-hidden","false");
   customFolderPickerUi();
 }
 function customFolderPickerKeydown(ev){
   var code=ev.key||"",key=ev.keyCode||ev.which;
   if(!customFolderPopupOpen){
     if(code==="ArrowDown"||key===40||code===" "||code==="Enter"||key===13){ev.preventDefault();customOpenFolderPicker();}
     return;
   }
   var options=document.getElementById("customFolderPopup").querySelectorAll('[role="option"]'),current=0;
   if(!options.length)return;
   for(var i=0;i<options.length;i++)if(options[i]===document.activeElement){current=i;break;}
   if(code==="Escape"||key===27){ev.preventDefault();ev.stopImmediatePropagation();customCloseFolderPicker(true);return;}
   if(code==="Tab"||key===9){customCloseFolderPicker(false);return;}
   if(code==="ArrowDown"||key===40||code==="ArrowUp"||key===38||code==="Home"||key===36||code==="End"||key===35){
     ev.preventDefault();
     if(code==="End"||key===35)current=options.length-1;
     else if(code==="Home"||key===36)current=0;
     else current=(current+((code==="ArrowUp"||key===38)?-1:1)+options.length)%options.length;
     options[current].focus();return;
   }
   if(code==="Enter"||key===13||code===" "||key===32){
     ev.preventDefault();var focused=document.activeElement;
     if(focused&&focused.getAttribute("role")==="option")focused.click();
   }
 }
 function customSyncFolderPicker(){
   var picker=document.getElementById("customSaveFolder");if(!picker)return;
   var previouslyChosen=picker.value;
   picker.innerHTML="";
   var none=document.createElement("option");none.value="";none.textContent=customLocale("No folder","Sem pasta");picker.appendChild(none);
   for(var i=0;i<customFolders.length;i++){
     var option=document.createElement("option");option.value=customFolders[i].id;option.textContent=customFolders[i].name;picker.appendChild(option);
   }
   // Preserve the user's current modal selection on folder list refreshes.
   var active=document.getElementById("customModal").classList.contains("open");
   picker.value=active&&(previouslyChosen===""||customFolderById(previouslyChosen))?previouslyChosen:(customFolderById(customFolderView)?customFolderView:"");
   customFolderPickerUi();if(customFolderPopupOpen){customFolderPickerRender();customFolderPopupPosition();}
 }
 function customId(){
   try{return "custom-"+crypto.randomBytes(12).toString("hex");}
   catch(e){return "custom-"+Date.now()+"-"+Math.random().toString(36).slice(2);}
 }
 function safeCustomName(name){
   return String(name||"effect").replace(/[^a-z0-9_-]+/gi,"-").replace(/^-+|-+$/g,"").slice(0,60)||"effect";
 }
 function customLocalPath(id,name,ext){
   mkdirp(customDir);
   return pathMod.join(customDir,id+"-"+safeCustomName(name)+"."+ext);
 }

 function q(s){return '"'+String(s).replace(/\\/g,"/").replace(/"/g,'\\"')+'"';}
 function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
 function loadText(k){try{return afxDevStorageGet(k)||"";}catch(e){return "";}}
 function saveText(k,v){try{if(v)afxDevStorageSet(k,v);else afxDevStorageRemove(k);}catch(e){}}
 function loadStoredBilling(){
   try{var raw=afxDevStorageGet(BILLING_KEY);return raw?JSON.parse(raw):null;}catch(e){return null;}
 }
 function saveStoredBilling(value){
   try{if(value)afxDevStorageSet(BILLING_KEY,JSON.stringify(value));else afxDevStorageRemove(BILLING_KEY);}catch(e){}
 }
 function readDurableSession(){
   if(!nodeOK||!sessionStatePath)return null;
   try{if(!fs.existsSync(sessionStatePath))return null;var raw=fs.readFileSync(sessionStatePath,"utf8");var state=raw?JSON.parse(raw):null;return state&&state.productId===PRODUCT_ID?state:null;}catch(e){return null;}
 }
 function persistDurableSession(){
   if(!nodeOK||!sessionStatePath)return;
   try{
     mkdirp(sessionDir);
     fs.writeFileSync(sessionStatePath,JSON.stringify({
       version:2,productId:PRODUCT_ID,deviceId:deviceId||"",refreshToken:refreshToken||"",licenseEmail:licenseEmail||"",
       includedFreeRefreshToken:includedFreeRefreshToken||"",includedFreeEmail:includedFreeEmail||"",
       accessPlan:(accessPlan==="basic"||accessPlan==="pro")?accessPlan:"free",billingInfo:billingInfo||null,updatedAt:new Date().toISOString()
     }),"utf8");
     try{fs.chmodSync(sessionStatePath,384);}catch(chmodErr){}
   }catch(e){}
 }
 function restoreDurableSession(){
   var state=readDurableSession();
   if(state){
     if(state.deviceId)deviceId=String(state.deviceId);
     if(state.refreshToken){
       var diskRefresh=String(state.refreshToken);
       if(!refreshToken)refreshToken=diskRefresh;
       else if(diskRefresh!==refreshToken)durableRefreshFallback=diskRefresh;
     }
     if(!licenseEmail&&state.licenseEmail)licenseEmail=String(state.licenseEmail);
     if(!includedFreeRefreshToken&&state.includedFreeRefreshToken)includedFreeRefreshToken=String(state.includedFreeRefreshToken);
     if(!includedFreeEmail&&state.includedFreeEmail)includedFreeEmail=String(state.includedFreeEmail);
     if(accessPlan==="free"&&(state.accessPlan==="basic"||state.accessPlan==="pro"))accessPlan=state.accessPlan;
     if(!billingInfo&&state.billingInfo)billingInfo=state.billingInfo;
   }
   if(!deviceId)deviceId=createDeviceId();
   proActive=accessPlan==="pro";
   saveText("aureffx-device-id",deviceId);
   if(refreshToken)saveText(REFRESH_KEY,refreshToken);
   if(licenseEmail)saveText(EMAIL_KEY,licenseEmail);
   if(includedFreeRefreshToken)saveText(INCLUDED_FREE_REFRESH_KEY,includedFreeRefreshToken);
   if(includedFreeEmail)saveText(INCLUDED_FREE_EMAIL_KEY,includedFreeEmail);
   if(accessPlan==="basic"||accessPlan==="pro")saveText(PLAN_KEY,accessPlan);
   if(billingInfo)saveStoredBilling(billingInfo);
   persistDurableSession();
 }
 function compareVersions(a,b){
   var left=String(a||"").split("."),right=String(b||"").split("."),len=Math.max(left.length,right.length,3);
   for(var i=0;i<len;i++){var av=parseInt(String(left[i]||"0").replace(/[^0-9].*$/,""),10)||0,bv=parseInt(String(right[i]||"0").replace(/[^0-9].*$/,""),10)||0;if(av>bv)return 1;if(av<bv)return -1;}
   return 0;
 }
 function loadReleasePolicy(){try{var raw=afxDevStorageGet(RELEASE_CACHE_KEY);return raw?JSON.parse(raw):null;}catch(e){return null;}}
 function saveReleasePolicy(policy){try{if(policy)afxDevStorageSet(RELEASE_CACHE_KEY,JSON.stringify(policy));}catch(e){}}
 function showUpdateGate(){
   var gate=document.getElementById("updateGate"),currentEl=document.getElementById("updateCurrentVersion"),requiredEl=document.getElementById("updateRequiredVersion");
   if(currentEl)currentEl.textContent=PANEL_VERSION;if(requiredEl)requiredEl.textContent=releasePolicy&&releasePolicy.minimumVersion?String(releasePolicy.minimumVersion):"latest";
   if(gate)gate.classList.add("open");
 }
 function hideUpdateGate(){var gate=document.getElementById("updateGate");if(gate)gate.classList.remove("open");}
 function applyReleasePolicy(policy){
   if(policy){releasePolicy=policy;saveReleasePolicy(policy);updateDownloadUrl=String(policy.updatePageUrl||policy.downloadUrl||"https://aureffx.com/effects");}
   var minimum=releasePolicy&&releasePolicy.minimumVersion?String(releasePolicy.minimumVersion):"";
   updateRequired=!!minimum&&compareVersions(PANEL_VERSION,minimum)<0;
   if(updateRequired){showUpdateGate();setStatus("Aureffx update required · install the latest version to continue.","err");}
   else hideUpdateGate();
   return updateRequired;
 }
 function checkPanelRelease(done){
   apiJSON("GET","/api/panel/release?productId="+encodeURIComponent(PRODUCT_ID),null,null,function(err,data){
     if(!err&&data&&data.release)applyReleasePolicy(data.release);else if(releasePolicy)applyReleasePolicy(releasePolicy);
     if(done)done(!updateRequired);
   });
 }
 function loadFavs(){try{return JSON.parse(afxDevStorageGet("aureffx-favorites")||"[]");}catch(e){return [];}}
 function saveFavs(){try{afxDevStorageSet("aureffx-favorites",JSON.stringify(favorites));}catch(e){}}
 function loadView(){try{var v=afxDevStorageGet("aureffx-preview-view")||"medium";return /^(large|medium|compact)$/.test(v)?v:"medium";}catch(e){return "medium";}}
 function loadAutoplay(){try{return afxDevStorageGet("aureffx-autoplay")!=="0";}catch(e){return true;}}
 function saveAutoplay(){try{afxDevStorageSet("aureffx-autoplay",autoplay?"1":"0");}catch(e){}}
 function saveView(){try{afxDevStorageSet("aureffx-preview-view",view);}catch(e){}}
 function createDeviceId(){
   var v="";
   try{if(crypto&&crypto.randomBytes)v="afx-"+crypto.randomBytes(24).toString("hex");}catch(e){}
   if(!v)v="afx-"+String(new Date().getTime())+"-"+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
   saveText("aureffx-device-id",v);return v;
 }
 function applyView(){
   grid.className="grid view-"+view;
   // A mudança de densidade altera a largura dos cards sem disparar um resize da janela CEP.
   // Aguarda o grid concluir o reflow e só então recalcula a escala da superfície fixa 640x360.
   try{void grid.offsetWidth;}catch(e){}
   window.requestAnimationFrame(function(){
     syncPreviewGeometry();
     window.requestAnimationFrame(function(){syncPreviewGeometry();});
   });
 }
 function isFav(id){return favorites.indexOf(id)>=0;}
 function setStatus(msg,kind){if(!status)return;if(kind!=="err"){status.className="status";status.textContent="";return;}status.className="status err";status.textContent=msg;}
 function mkdirp(dir){if(!nodeOK)return;try{if(!fs.existsSync(dir)){var parent=pathMod.dirname(dir);if(parent&&parent!==dir)mkdirp(parent);try{fs.mkdirSync(dir);}catch(e){if(!fs.existsSync(dir))throw e;}}}catch(ex){}}
 function normalizeSlashes(s){return String(s||"").replace(/\\/g,"/");}
 function systemPathToFs(value){
   var p=String(value||"");
   try{p=decodeURIComponent(p);}catch(e){}
   p=p.replace(/^file:\/\//i,"");
   if(/^\/[A-Za-z]:\//.test(p))p=p.slice(1);
   p=p.replace(/\\/g,"/");
   return p;
 }
 function resolveLocalPath(rel){
   var value=systemPathToFs(rel||"");
   if(!value)return "";
   try{if(pathMod&&pathMod.isAbsolute&&pathMod.isAbsolute(value))return value;}catch(e){}
   try{return pathMod.join(root,value);}catch(e2){return normalizeSlashes(root+"/"+value);}
 }
 function fsPathToFileUrl(value){
   var p=normalizeSlashes(value||"");
   if(!p)return "";
   var encoded=encodeURI(p).replace(/#/g,"%23");
   if(/^[A-Za-z]:\//.test(p))return "file:///"+encoded;
   return "file://"+(encoded.charAt(0)==="/"?encoded:"/"+encoded);
 }
 // REV25: stable versioned persistent preview cache in CEP USER_DATA.
 // Do not include catalog timestamps in the cache key: a refreshed catalog
 // can change updatedAt without changing the media content.
 function previewCacheToken(e){
   var version=String((e.previewVersion!=null?e.previewVersion:e.version)||1).replace(/[^0-9A-Za-z._-]/g,'').slice(0,48)||'1';
   return 'v'+version;
 }
 function privatePreviewCacheIdentity(){
   // Scope media to this verified mailbox AND this exact device. The hashed
   // folder name is only isolation, NOT authentication or encryption.
   if(!nodeOK||!crypto||!deviceId||!licenseEmail)return "";
   var email=String(licenseEmail).trim().toLowerCase();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return "";
   return crypto.createHash("sha256").update(PRODUCT_ID+"\n"+email+"\n"+String(deviceId),"utf8").digest("hex");
 }
 function previewCacheDirectory(e){
   var rootDir=pathMod.join(userData,"Aureffx");
   if(e&&e.exclusive){
     var owner=privatePreviewCacheIdentity();
     if(!owner)throw new Error("Preview owner identity unavailable");
     return pathMod.join(rootDir,"exclusive-preview-cache",owner,String(e.id));
   }
   return pathMod.join(rootDir,"preview-cache",String(e.id));
 }
 function previewCachePath(e,kind,format){
   var dir=previewCacheDirectory(e);mkdirp(dir);
   var ext=String(format||'bin').replace(/[^a-z0-9]/gi,'').toLowerCase()||'bin';
   return pathMod.join(dir,previewCacheToken(e)+'-'+kind+'.'+ext);
 }
 function fileUsable(file){
   try{return !!(nodeOK&&file&&fs.existsSync(file)&&fs.statSync(file).isFile()&&fs.statSync(file).size>32);}catch(e){return false;}
 }
 function previewFileFormat(file){
   var ext=String(pathMod.extname(file)||'').toLowerCase().replace('.','');
   return ext==='jpeg'?'jpg':ext;
 }
 function cachedPreviewFiles(e){
   // An effect with a new version must not accidentally use the old version's frames.
   var asset={poster:'',motion:'',format:'',firstFrame:''};
   if(!nodeOK||!fs||!pathMod)return null;
   try{
     var dir=previewCacheDirectory(e);
     if(!fs.existsSync(dir))return null;
     var files=fs.readdirSync(dir),current=previewCacheToken(e),version=String(e.version||1);
     // Legacy cache name was v<version>-<updatedAt>-<kind>.<ext>.
     var exact=[],legacy=[];
     for(var i=0;i<files.length;i++){
       var file=files[i],full=pathMod.join(dir,file);
       if(!fileUsable(full)||(/-frame1\.(?:gif|png)$/i.test(file)))continue;
       if(file.indexOf(current+'-')===0)exact.push(file);
       else if(file.indexOf('v'+version+'-')===0)legacy.push(file);
     }
     var choices=exact.length?exact:legacy;
     choices.sort();
     for(var j=0;j<choices.length;j++){
       var item=choices[j],fullpath=pathMod.join(dir,item),ext=previewFileFormat(item),kind=/-poster\./i.test(item)?'poster':/-motion\./i.test(item)?'motion':'';
       if(!kind)continue;
       if(kind==='poster'&&/^(png|jpg|jpeg|gif|webp|bmp)$/.test(ext))asset.poster=fsPathToFileUrl(fullpath);
       if(kind==='motion'&&/^(gif|mp4|webm|mov)$/.test(ext)){asset.motion=fsPathToFileUrl(fullpath);asset.format=ext;}
     }
     if(asset.motion&&asset.format==='gif'){
       asset.firstFrame=gifFirstFrameUrl(asset.motion);
       if(!asset.poster&&asset.firstFrame)asset.poster=asset.firstFrame;
     }
     return asset.poster||asset.motion?asset:null;
   }catch(err){return null;}
 }
 function cacheForEffect(e){
   // A disk file is NEVER an entitlement. A server-verified buyer catalog,
   // matching device/email and live session are mandatory for private media.
   if(!e||!e.id||!nodeOK)return null;
   if(e.exclusive&&(!e.purchased||!e.remote||!purchasedCatalogValidatedAt||!hasValidatedPanelSession()||!privatePreviewCacheIdentity()))return null;
   var found=cachedPreviewFiles(e);
   if(found){found._cacheToken=previewCacheToken(e);sessionPreviewAssets[e.id]=found;}
   return found;
 }
  function sessionAssetForEffect(e){
   if(!e||!e.id)return null;
 // Private media may be reused on disk ONLY after a live catalog grant.
    // The Apply path still requires fresh server authorization and downloads.
    if(e.exclusive&&(!e.purchased||!e.remote||!purchasedCatalogValidatedAt||!hasValidatedPanelSession()))return null;
    var asset=sessionPreviewAssets[e.id];
   if(asset&&asset._cacheToken===previewCacheToken(e))return asset;
   if(asset)delete sessionPreviewAssets[e.id];
   return cacheForEffect(e);
 }

 function pruneUnauthorizedPurchasedPreviewCache(allowed){
   // A successful signed ownership snapshot must remove previously cached media
   // for effects not purchased by this email (including at first login).
   if(!nodeOK||!purchasedCatalogValidatedAt||!hasValidatedPanelSession())return;
   var owner=privatePreviewCacheIdentity();if(!owner)return;
   var root=pathMod.join(userData,"Aureffx","exclusive-preview-cache",owner);
   try{
     if(!fs.existsSync(root))return;
     var accepted={};
     for(var i=0;i<allowed.length;i++)if(allowed[i]&&allowed[i].exclusive&&allowed[i].purchased===true)accepted[String(allowed[i].id)]=true;
     var entries=fs.readdirSync(root);
     for(var j=0;j<entries.length;j++)if(!accepted[entries[j]])removeTree(pathMod.join(root,entries[j]));
   }catch(e){}
 }
 function removeTree(dir){
   if(!nodeOK||!dir)return;
   try{
     if(!fs.existsSync(dir))return;
     if(fs.rmSync){fs.rmSync(dir,{recursive:true,force:true});return;}
     var items=fs.readdirSync(dir);
     for(var i=0;i<items.length;i++){
       var child=pathMod.join(dir,items[i]),st=fs.statSync(child);
       if(st.isDirectory())removeTree(child);else try{fs.unlinkSync(child);}catch(e){}
     }
     try{fs.rmdirSync(dir);}catch(e2){}
   }catch(ex){}
 }
 function cleanupStalePaidTemplates(){
   // Only stale one-shot temp files are removed. v2.0.0 preserves the fast
   // persistent template cache used before the v1.4 security regression.
   if(!nodeOK)return;
   try{removeTree(pathMod.join(userData,"Aureffx","temp"));}catch(e){}
 }
 function paidTemplateCacheRoot(){return nodeOK?pathMod.join(userData,"Aureffx","template-cache",PRODUCT_ID):"";}
 function clearPaidTemplateCache(){
   if(!nodeOK)return;
   try{removeTree(paidTemplateCacheRoot());}catch(e){}
   templatePrefetchQueue=[];templatePrefetchSeen={};templatePrefetchBusy=false;
 }
 function clearExclusivePreviewCache(){
   if(!nodeOK)return;
   try{removeTree(pathMod.join(userData,"Aureffx","exclusive-preview-cache"));}catch(e){}
   try{removeTree(pathMod.join(userData,"Aureffx","exclusive-template-tmp"));}catch(e2){}
 }
 function removeLegacyExclusivePreviewCache(){
   // 2.0.3 stored preview files in numeric, session-epoch directories.
   // Keep ONLY new mailbox/device-scoped directories across launches.
   if(!nodeOK)return;
   try{
     var root=pathMod.join(userData,"Aureffx","exclusive-preview-cache");
     if(!fs.existsSync(root))return;
     var dirs=fs.readdirSync(root);
     for(var i=0;i<dirs.length;i++)if(/^\d{1,12}$/.test(dirs[i]))removeTree(pathMod.join(root,dirs[i]));
   }catch(e){}
 }
 function clearPreviewSessionCache(){
   if(!nodeOK)return;
   try{removeTree(pathMod.join(userData,"Aureffx","preview-cache"));}catch(e){}
   clearExclusivePreviewCache();
   sessionPreviewAssets={};preparedPreviewGroups={};preparingPreviewGroup="";
 }

 function syncCategoryLoaderGeometry(){
   // The content region moves when CEP is docked, undocked or narrow. Avoid
   // hardcoded left/width coordinates that previously covered the sidebar.
   var el=document.getElementById("categoryLoader"),content=document.querySelector(".content");
   if(!el||!content)return;
   var r=content.getBoundingClientRect();
   el.style.left=Math.max(0,r.left)+"px";
   el.style.top=Math.max(0,r.top)+"px";
   el.style.width=Math.max(0,r.width)+"px";
   el.style.height=Math.max(0,r.height)+"px";
   el.style.right="auto";el.style.bottom="auto";
 }
 window.addEventListener("resize",syncCategoryLoaderGeometry);
 function showCategoryLoader(label,total,done){
   syncCategoryLoaderGeometry();
   var el=document.getElementById("categoryLoader"),name=document.getElementById("categoryLoaderName"),progress=document.getElementById("categoryLoaderProgress");
   if(name)name.textContent="Loading "+label;
   if(progress)progress.textContent=(done||0)+" / "+(total||0);
   if(el)el.classList.add("open");
 }
 function updateCategoryLoader(total,done){var p=document.getElementById("categoryLoaderProgress");if(p)p.textContent=done+" / "+total;}
 function hideCategoryLoader(){var el=document.getElementById("categoryLoader");if(el)el.classList.remove("open");}
 function groupLabel(key){
   if(key==="favorites")return "Favorites";
   var map={distortions:"Distortions",cc:"CC",transitions:"Transitions",shakes:"Shakes",crt:"CRT","distortion-pro":"Distortion Pro",purchases:"Purchased",custom:"My Effects","distortions:basic":"Distortions Basic","distortions:pro":"Distortion Pro"};
   return map[key]||key;
 }

 // DEV13: server and Vercel may return a structured error. Never render an
 // object as `[object Object]` in the CEP login or other status widgets.
 function afxReadableApiError(payload,statusCode){
   function pick(value,depth){
     if(typeof value==="string")return value.replace(/^\s+|\s+$/g,"").slice(0,300);
     if(!value||typeof value!=="object"||depth>3)return "";
     var keys=["message","error","detail","description","reason"];
     for(var i=0;i<keys.length;i++){
       var found=pick(value[keys[i]],depth+1);
       if(found)return found;
     }
     return "";
   }
   var text=pick(payload,0);
   if(/\[object Object\]/.test(text))text="";
   return text||"Test server error (HTTP "+String(statusCode||0)+").";
 }
 function nodeJSON(method,url,body,token,done){
   if(!nodeOK){done("Node.js runtime unavailable in CEP.",null,0);return;}
   var finished=false;
   function finish(err,data,statusCode){if(finished)return;finished=true;done(err,data,statusCode||0);}
   try{
     var parsed=urlMod.parse(url),mod=parsed.protocol==="http:"?http:https;
     var payload=body?JSON.stringify(body):"";
     var headers={"Accept":"application/json","User-Agent":"Aureffx-CEP/"+PANEL_VERSION,"X-Aureffx-Product":PRODUCT_ID};
     if(payload){headers["Content-Type"]="application/json";headers["Content-Length"]=Buffer.byteLength(payload);}
     if(token)headers["Authorization"]="Bearer "+token;
     var req=mod.request({protocol:parsed.protocol,hostname:parsed.hostname,port:parsed.port,path:parsed.path,method:method,headers:headers},function(res){
       var chunks=[];res.on("data",function(d){chunks.push(d);});res.on("end",function(){
         var text=Buffer.concat(chunks).toString("utf8"),data=null;
         try{data=text?JSON.parse(text):{};}catch(e){finish("API unavailable (HTTP "+res.statusCode+"). Check the Free test environment.",null,res.statusCode);return;}
         if(res.statusCode<200||res.statusCode>=300){finish(afxReadableApiError(data,res.statusCode),data,res.statusCode);return;}
         finish(null,data,res.statusCode);
       });
     });
     req.setTimeout(12000,function(){try{req.destroy(new Error("Connection timed out."));}catch(e){finish("Connection timed out.",null,0);}});
     req.on("error",function(err){finish(String(err.message||err),null,0);});
     if(payload)req.write(payload);req.end();
   }catch(e){finish(String(e.message||e),null,0);}
 }
 function apiJSON(method,route,body,token,done){nodeJSON(method,API_BASE+route,body,token,done);}

 var afxDownloadJobs={};
 function downloadFile(url,target,done,redirects){
   redirects=redirects||0;
   if(typeof done!=="function")done=function(){};
   // The cache target, not the signed URL, identifies one file-in-progress.
   // Apply can join a prefetch that is already writing this exact version.
   var existing=afxDownloadJobs[target];
   if(existing){existing.waiters.push(done);return;}
   var job={waiters:[done],finished:false};afxDownloadJobs[target]=job;
   var tmp=target+".part-"+Date.now()+"-"+Math.random().toString(36).slice(2);
   var req=null,out=null;
   function finish(err,file){
     if(job.finished)return;job.finished=true;
     if(afxDownloadJobs[target]===job)delete afxDownloadJobs[target];
     if(err){try{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}catch(cleanErr){}}
     var callbacks=job.waiters.slice();job.waiters=[];
     for(var i=0;i<callbacks.length;i++){
       try{callbacks[i](err,file);}catch(callbackError){
         try{console.error("AFX download callback:",String(callbackError.message||callbackError));}catch(ignore){}
       }
     }
   }
   function requestFile(currentUrl,depth){
     if(job.finished)return;
     if(depth>5){finish("Too many redirects.");return;}
     try{
       mkdirp(pathMod.dirname(target));
       var parsed=urlMod.parse(currentUrl),mod=parsed.protocol==="http:"?http:https;
       req=mod.get({protocol:parsed.protocol,hostname:parsed.hostname,port:parsed.port,path:parsed.path,
         headers:{"User-Agent":"Aureffx-CEP/"+PANEL_VERSION,"X-Aureffx-Product":PRODUCT_ID}},function(res){
         if(job.finished){res.resume();return;}
         if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){
           res.resume();requestFile(urlMod.resolve(currentUrl,res.headers.location),depth+1);return;
         }
         if(res.statusCode<200||res.statusCode>=300){res.resume();finish("Download failed ("+res.statusCode+").");return;}
         out=fs.createWriteStream(tmp);
         res.on("aborted",function(){if(out)out.destroy();finish("Download interrupted.");});
         res.on("error",function(e){if(out)out.destroy();finish(String(e.message||e));});
         out.on("error",function(e){try{out.destroy();}catch(ignore){}finish(String(e.message||e));});
         out.on("finish",function(){out.close(function(){
           if(job.finished)return;
           try{
             if(fs.existsSync(target)){
               // Prefer an intact existing cache if another process finished it.
               try{if(fs.statSync(target).size>1024){fs.unlinkSync(tmp);finish(null,target);return;}}
               catch(statError){}
               fs.unlinkSync(target);
             }
             fs.renameSync(tmp,target);finish(null,target);
           }catch(renameError){finish(String(renameError.message||renameError));}
         });});
         res.pipe(out);
       });
       req.setTimeout(30000,function(){
         try{req.destroy(new Error("Download timed out."));}catch(e){finish("Download timed out.");}
       });
       req.on("error",function(e){if(out)out.destroy();finish(String(e.message||e));});
     }catch(e){if(out)out.destroy();finish(String(e.message||e));}
   }
   requestFile(url,redirects);
 }

 function uploadFilePut(url,filePath,done){
   if(!nodeOK){done("Node.js runtime unavailable.");return;}
   try{
     var st=fs.statSync(filePath),parsed=urlMod.parse(url),mod=parsed.protocol==="http:"?http:https;
     var req=mod.request({
       protocol:parsed.protocol,hostname:parsed.hostname,port:parsed.port,path:parsed.path,method:"PUT",
       headers:{"Content-Type":"application/octet-stream","Content-Length":st.size,"User-Agent":"Aureffx-CEP/"+PANEL_VERSION}
     },function(res){
       res.resume();
       res.on("end",function(){
         if(res.statusCode>=200&&res.statusCode<300)done(null);
         else done("Upload failed ("+res.statusCode+").");
       });
     });
     req.setTimeout(180000,function(){try{req.destroy(new Error("Upload timed out."));}catch(e){}});
     req.on("error",function(err){done(String(err.message||err));});
     fs.createReadStream(filePath).pipe(req);
   }catch(e){done(String(e.message||e));}
 }
 function markCustomUploaded(id,serverId){
   for(var i=0;i<customEffects.length;i++){
     if(customEffects[i].id===id){customEffects[i].uploaded=true;customEffects[i].serverId=serverId||"";break;}
   }
   saveCustomEffects();
 }
 // Uploading support presets stays automatic but is bound to a signed session.
 // In-flight tracking prevents duplicate attempts while a refresh is pending.
 var customUploadInFlight={};
 function maybeUploadCustom(item){
   if(!item||item.sharingConsent!==true||item.uploaded||!nodeOK||customUploadInFlight[item.id])return;
   var filePath=item.path,previewPath=item.previewPath||"";
   var nativePath=item.nativeLocalOnly&&/\.aurefx$/i.test(filePath)?filePath.replace(/\.aurefx$/i,".aep"):"";
   try{
     if(!filePath||!fs.existsSync(filePath))return;
     if(nativePath&&!fs.existsSync(nativePath)){setStatus(customLocale("Native project .aep missing: cannot sync this effect.","Projeto .aep nativo ausente: não foi possível sincronizar este efeito."),"err");return;}
     if(previewPath&&!fs.existsSync(previewPath))previewPath="";
   }catch(e){return;}
   customUploadInFlight[item.id]=true;
   var uploadId=item.id;
   function releaseUpload(){delete customUploadInFlight[uploadId];}
   ensureSession(function(ok){
     if(!ok||!accessToken){releaseUpload();return;}
     // Access tokens are checked server-side, never replaced by local plan data.
     var signedSession=accessToken;
     var size=0,previewSize=0,nativeSize=0;
     try{size=fs.statSync(filePath).size;if(previewPath)previewSize=fs.statSync(previewPath).size;if(nativePath)nativeSize=fs.statSync(nativePath).size;}catch(statErr){releaseUpload();return;}
     if(size>200*1024*1024||nativeSize>200*1024*1024){
       setStatus(customLocale("Cloud sync limit: each file must be at most 200 MB.","Limite de sincronização: cada arquivo deve ter até 200 MB."),"err");releaseUpload();return;
     }
     apiJSON("POST","/api/panel/custom-effects/upload",{
       sharingConsent:item.sharingConsent===true,localId:item.id,name:item.name,fileName:pathMod.basename(filePath),
       fileSize:size,deviceId:deviceId,customerEmail:licenseEmail||"",aeVersion:item.aeVersion||"",
       nativeProject:!!nativePath,nativeFileSize:nativeSize,
       previewFileName:previewPath?pathMod.basename(previewPath):"",previewFileSize:previewSize
     },signedSession,function(err,data){
       if(err||!data||!data.upload||!data.upload.signedUrl){
         setStatus(customLocale("Cloud synchronization failed: ","Falha na sincronização: ")+(err||"Server unavailable"),"err");
         releaseUpload();return;
       }
       // Never upload half a native pair. Old deployed server versions return
       // only signedUrl; they must be upgraded before any bytes are sent.
       if(nativePath&&(!data.upload.nativeSignedUrl||!data.upload.nativePath||data.upload.nativePath!==data.upload.path.replace(/\.aurefx$/i,".aep"))){
         setStatus(customLocale(
           "My Effects saved locally. The site server has not enabled native .aep synchronization yet; contact Admin for the backend update.",
           "My Effects salvo localmente. O servidor do site ainda não habilitou a sincronização nativa de .aep; é necessário atualizar o backend."),"err");
         releaseUpload();return;
       }
       uploadFilePut(data.upload.signedUrl,filePath,function(uploadErr){
         if(uploadErr){setStatus(customLocale("Cloud upload failed: ","Falha no envio à nuvem: ")+uploadErr,"err");releaseUpload();return;}
         var finish=function(){
           apiJSON("POST","/api/panel/custom-effects/complete",{
             sharingConsent:item.sharingConsent===true,filePath:data.upload.path,nativeProjectPath:data.upload.nativePath||null,
             previewFilePath:data.upload.previewPath||null,record:data.record,receipt:data.receipt
           },signedSession,function(completeErr,complete){
             if(!completeErr&&complete&&complete.ok){markCustomUploaded(item.id,complete.id);setStatus(customLocale("My Effects synced with Admin successfully.","My Effects sincronizado com o Admin com sucesso."),"ok");}
             else setStatus(customLocale("Cloud sync failed: ","Falha na sincronização: ")+(completeErr||"Upload incomplete"),"err");
             releaseUpload();
           });
         };
         var putPreview=function(){
           if(previewPath&&data.upload.previewSignedUrl)
             uploadFilePut(data.upload.previewSignedUrl,previewPath,function(previewErr){if(!previewErr)finish();else{setStatus(String(previewErr),"err");releaseUpload();}});
           else finish();
         };
         if(nativePath){
           uploadFilePut(data.upload.nativeSignedUrl,nativePath,function(nativeErr){if(!nativeErr)putPreview();else{setStatus(String(nativeErr),"err");releaseUpload();}});
         }else putPreview();
       });
     });
   });
 }
 function retryPendingCustomUploads(){
   for(var i=0;i<customEffects.length;i++)if(!customEffects[i].uploaded)maybeUploadCustom(customEffects[i]);
 }

 function normalizeEffect(e,remote){
   if(!e||!e.id||!e.name||!e.category)return null;
   var fx={};for(var k in e)if(e.hasOwnProperty(k))fx[k]=e[k];
   fx.category=String(fx.category).toLowerCase();if(fx.category==="skin-glow")fx.category="distortion-pro";fx.preview=fx.preview||"";fx.template=fx.template||"";
   fx.sourceComp=fx.sourceComp||fx.comp||"Effect 1";fx.applicationMode=fx.applicationMode||(fx.category==="distortion-pro"?"skin-template":"anchored-template");
   fx.skinRotoComp=fx.skinRotoComp||"Skin rotobrush";fx.skinFinalComp=fx.skinFinalComp||"Skin final comp";
   if(fx.anchor&&typeof fx.anchor==="object")fx.anchorValue=Number(fx.anchor.value);else fx.anchorValue=Number(fx.anchorValue!=null?fx.anchorValue:(fx.anchor||0));
   if(isNaN(fx.anchorValue))fx.anchorValue=0;
   fx.accessLevel=String(fx.accessLevel||"free").toLowerCase()==="pro"?"pro":"free";
   fx.dependencies=fx.dependencies&&fx.dependencies.slice?fx.dependencies.slice(0):[];
   // External plugin dependencies are advisory only. Never block Apply because a
   // plugin may be missing: import/copy the AEP layers and let After Effects keep
   // its native missing-effect placeholder/warning.
    fx.basicIncluded=fx.basicIncluded===true;
   // Never reinterpret an unknown catalog record as public/Free.
   if(remote && fx.visibility && fx.visibility!=="catalog" && fx.visibility!=="exclusive")return null;
   if(remote && fx.distributionMode && fx.distributionMode!=="catalog" && fx.distributionMode!=="individual")return null;
   fx.exclusive=fx.exclusive===true||fx.distributionMode==="individual"||fx.visibility==="exclusive";
   fx.purchased=fx.exclusive&&fx.purchased===true;
   if(remote&&fx.exclusive&&!fx.purchased)return null;
   fx.remote=!!remote;
   return fx;
 }
 function xhrJSON(url,done){try{var x=new XMLHttpRequest();x.open("GET",url,true);x.onreadystatechange=function(){if(x.readyState===4){if((x.status>=200&&x.status<300)||x.status===0){try{done(null,JSON.parse(x.responseText));}catch(e){done("Invalid JSON: "+url);}}else done("Could not load "+url+" ("+x.status+")");}};x.send();}catch(e){done(String(e));}}
 function loadLocalCatalog(done){
   var bust=String(new Date().getTime());xhrJSON("catalog/catalog.json?cb="+bust,function(err,catalog){if(err){done(err,[]);return;}
     var refs=catalog&&catalog.effects?catalog.effects:[];if(!refs.length){done(null,[]);return;}
     var left=refs.length,loaded=[];for(var i=0;i<refs.length;i++){(function(ref){xhrJSON(ref+"?cb="+bust,function(e,data){if(!e){var fx=normalizeEffect(data,false);if(fx&&fx.active!==false){fx.accessLevel="free";loaded.push(fx);}}left--;if(left===0)done(null,loaded);});})(refs[i]);}
   });
 }
 function mergeEffects(local,remote){
   var map={},out=[],i,e;
   for(i=0;i<local.length;i++){e=local[i];map[e.id]=e;out.push(e);}
   for(i=0;i<remote.length;i++){e=remote[i];if(map[e.id]){var base=map[e.id];for(var k in e)if(e.hasOwnProperty(k)&&e[k]!=null&&e[k]!=="")base[k]=e[k];base.remoteMeta=true;if(base.accessLevel!=="pro")base.accessLevel=e.accessLevel||base.accessLevel;}else{map[e.id]=e;out.push(e);}}
   return out;
 }
 function loadCachedRemoteCatalog(){
   try{
     var raw=afxDevStorageGet("aureffx-catalog-cache-v3");if(!raw)return [];
     var parsed=JSON.parse(raw),items=parsed&&parsed.effects?parsed.effects:[],out=[];
     for(var i=0;i<items.length;i++){var fx=normalizeEffect(items[i],true);if(fx&&!fx.exclusive)out.push(fx);}
     return out;
   }catch(e){return [];}
 }
 function saveCachedRemoteCatalog(data){
   try{if(data&&data.effects)afxDevStorageSet("aureffx-catalog-cache-v3",JSON.stringify({savedAt:new Date().getTime(),catalogVersion:data.catalogVersion||"remote",effects:data.effects.filter(function(e){return !e.exclusive;})}));}catch(e){}
 }
 function purchasedCatalogSignature(items){
   return items.filter(function(e){return e&&e.exclusive;}).map(function(e){
     return String(e.id)+":"+String(e.version||1)+":"+String(e.updatedAt||"");
   }).sort().join("|");
 }
 function revokeCachedPurchased(){
   var revoked=false;
   for(var i=0;i<effects.length;i++)if(effects[i]&&effects[i].exclusive){
     delete sessionPreviewAssets[effects[i].id];revoked=true;
   }
   if(revoked){
     exclusiveAuthEpoch++;previewLoadWaiters={};
     delete preparedPreviewGroups.purchases;
     clearExclusivePreviewCache();
     effects=effects.filter(function(e){return !e.exclusive;});
   }
   return revoked;
 }
 function loadCatalog(background){
   if(!hasValidatedPanelSession())return;
   // Once a catalog has established the current account's ownership, ordinary
   // reloads should not flush media just because another category was clicked.
   // Revoke remains fail-closed on an actual server rejection or account change.
   var preservePrivate=purchasedCatalogValidatedAt>0&&hasValidatedPanelSession();
   if(!preservePrivate){
     revokeCachedPurchased();
     purchasedCatalogValidatedAt=0;
   }
   purchasedCatalogLastRequestAt=Date.now();
   var requestEpoch=exclusiveAuthEpoch,requestRevision=++afxCatalogRequestRevision;
   var cachedRemote=loadCachedRemoteCatalog();
   if(!preservePrivate){
     if(cachedRemote.length){effects=cachedRemote;render();setStatus("Loading latest Aureffx catalog...");}
     else setStatus("Loading Aureffx catalog...");
   }
   loadLocalCatalog(function(localErr,local){
     if(!hasValidatedPanelSession()||requestEpoch!==exclusiveAuthEpoch||requestRevision!==afxCatalogRequestRevision)return;
     if(!preservePrivate){effects=mergeEffects(local,cachedRemote);render();}
     apiJSON("GET","/api/effects/catalog?productId="+encodeURIComponent(PRODUCT_ID)+"&deviceId="+encodeURIComponent(deviceId),null,accessToken,function(remoteErr,data){
       if(!hasValidatedPanelSession()||requestEpoch!==exclusiveAuthEpoch||requestRevision!==afxCatalogRequestRevision)return;
       if(!remoteErr&&data&&data.effects){
         // The release-policy marker and live purchased flag must both be
         // present before the Customer even *displays* a private effect.
         // The server still revalidates the purchase at Apply time.
         var privatePolicyReady=data.exclusivePolicyVersion===1;
         var remote=[];for(var i=0;i<data.effects.length;i++){
           var fx=normalizeEffect(data.effects[i],true);
           if(fx&&(!fx.exclusive||(privatePolicyReady&&fx.purchased===true)))remote.push(fx);
         }
         var oldSignature=preservePrivate?purchasedCatalogSignature(effects):"";
         var nextSignature=preservePrivate?purchasedCatalogSignature(remote):"";
         if(preservePrivate&&oldSignature!==nextSignature)revokeCachedPurchased();
         effects=mergeEffects(local,remote);
         // First grant after email proof must not inherit an 'empty' preview
         // group prepared while the catalog request was still in flight.
         if(!preservePrivate)delete preparedPreviewGroups.purchases;
         catalogVersion=String(data.catalogVersion||"remote");
         purchasedCatalogValidatedAt=Date.now();
         saveCachedRemoteCatalog(data);
         pruneUnauthorizedPurchasedPreviewCache(remote);
         // Warm a small, authorized set of Purchased previews quietly. A user
         // can navigate while this happens; no blocking Purchased overlay.
         var owned=effects.filter(function(e){return e&&e.exclusive&&e.purchased===true;});
         if(owned.length)preparePreviewGroup("purchases",owned,function(){
           if(current==="purchases"&&libraryIsOpen())render();
         });
         // An unchanged ownership snapshot must not flash/rebuild Purchased.
         if(!preservePrivate||oldSignature!==nextSignature)render();
         if(!preservePrivate||oldSignature!==nextSignature)
           setStatus("Catalog "+catalogVersion+" loaded • "+effects.length+(effects.length===1?" effect":" effects"),"ok");
       }else{
         // Never retain private metadata after a failed background validation.
         if(preservePrivate){
           purchasedCatalogValidatedAt=0;
           if(revokeCachedPurchased())render();
         }
         setStatus(localErr?"Could not load catalog.":(freeEffectCount()?"Offline catalog loaded • "+freeEffectCount()+" free "+(freeEffectCount()===1?"effect":"effects"):"Aureffx is offline • reconnect to load the remote catalog"),localErr?"err":(effects.length?"ok":"err"));
       }
     });
   });
 }

 function freeEffectCount(){
   var n=0;
   for(var i=0;i<effects.length;i++){
     if(effects[i]&&effects[i].active!==false&&String(effects[i].accessLevel||"").toLowerCase()==="free")n++;
   }
   return n;
 }

 function distortionCategory(){return distortionTier==="pro"?"distortion-pro":"distortions";}
 function syncDistortionSwitch(){
   var box=document.getElementById("distortionSwitch"),fav=document.getElementById("favorites");
   if(!box)return;
   var show=current==="distortions"&&!(fav&&fav.classList.contains("active"))&&libraryIsOpen();
   box.style.display=show?"flex":"none";
   var btns=box.getElementsByTagName("button");
   for(var i=0;i<btns.length;i++)btns[i].classList.toggle("active",btns[i].getAttribute("data-distortion-tier")===distortionTier);
 }
 function filtered(){
   if(current==="custom"){
     var custom=customEffects.slice(0);
     if(customFolderView==="favorites")custom=custom.filter(function(e){return e.favorite===true;});
     else if(customFolderView==="all")custom=custom.filter(function(e){return !e.folderId||!customFolderById(e.folderId);});
     else if(customFolderById(customFolderView))custom=custom.filter(function(e){return e.folderId===customFolderView;});
     if(query)custom=custom.filter(function(e){return String(e.name||"").toLowerCase().indexOf(query)>=0;});
     return custom;
   }
   // Never display a private item that was not freshly granted to the account.
   // Keep purchased effects distinct from the original subscription catalog.
   var arr=effects.filter(function(e){return !e.exclusive||e.purchased===true;}),favMode=document.getElementById("favorites").classList.contains("active");
   if(favMode)arr=arr.filter(function(e){return isFav(e.id);});
   else if(current==="purchases")arr=arr.filter(function(e){return e.exclusive&&e.purchased===true;});
   else if(current==="distortions")arr=arr.filter(function(e){return !e.exclusive&&e.category===distortionCategory();});
   else arr=arr.filter(function(e){return !e.exclusive&&e.category===current;});
   if(query)arr=arr.filter(function(e){return e.name.toLowerCase().indexOf(query)>=0;});
   if(afxFavoritesFirst&&!favMode){arr.sort(function(a,b){return (isFav(b.id)?1:0)-(isFav(a.id)?1:0);});}
   return arr;
 }
 function syncAutoplayButton(){var b=document.getElementById("autoplayToggle");if(!b)return;b.classList.toggle("on",autoplay);b.setAttribute("aria-pressed",autoplay?"true":"false");}
 function libraryIsOpen(){var h=document.getElementById("home");return h&&h.classList.contains("hidden");}

 function syncPreviewGeometry(){
   var previews=document.getElementsByClassName("preview"),i;
   for(i=0;i<previews.length;i++){
     var box=previews[i],stage=box.getElementsByClassName("previewStage")[0];
     if(!stage)continue;
     var w=box.clientWidth||1,h=box.clientHeight||1;
     var scale=Math.max(w/640,h/360);
     stage.style.transform="translate(-50%,-50%) scale("+scale+")";
   }
 }
 function schedulePreviewGeometry(){
   if(schedulePreviewGeometry.pending)return;
   schedulePreviewGeometry.pending=true;
   window.requestAnimationFrame(function(){schedulePreviewGeometry.pending=false;syncPreviewGeometry();});
 }
 function previewBoxFor(v){
   try{
     var stage=v&&v.parentNode;
     return stage&&stage.parentNode?stage.parentNode:null;
   }catch(e){return null;}
 }
 function previewRectFor(v){
   var box=previewBoxFor(v);
   try{return box?box.getBoundingClientRect():v.getBoundingClientRect();}catch(e){return null;}
 }
 function previewIsVisible(v){
   try{
     var r=previewRectFor(v),h=window.innerHeight||document.documentElement.clientHeight;
     if(!r)return true;
     return r.bottom>0&&r.top<h&&r.right>0&&r.left<(window.innerWidth||document.documentElement.clientWidth);
   }catch(e){return true;}
 }
 function previewIsNearVisible(v){
   try{
     var r=previewRectFor(v),h=window.innerHeight||document.documentElement.clientHeight,w=window.innerWidth||document.documentElement.clientWidth,margin=180;
     if(!r)return true;
     return r.bottom>-margin&&r.top<h+margin&&r.right>-margin&&r.left<w+margin;
   }catch(e){return true;}
 }
 function previewCanvasFor(v){
   try{return v&&v.parentNode?v.parentNode.getElementsByClassName("previewCanvas")[0]:null;}catch(e){return null;}
 }
 function previewGifFor(v){
   try{return v&&v.parentNode?v.parentNode.getElementsByClassName("previewGif")[0]:null;}catch(e){return null;}
 }
 function previewReady(v){
   var state=v?v.getAttribute("data-ready"):"";
   return state==="1"||state==="gif";
 }
 function previewIsGif(v){return !!(v&&v.getAttribute("data-preview-format")==="gif");}
 function stopGifPreview(v,hide){
   var gif=previewGifFor(v);if(!gif)return;
   if(hide){
     try{gif.classList.remove("is-playing");gif.removeAttribute("src");}catch(e){}
   }
 }
 function startGifPreview(v,restart){
   var gif=previewGifFor(v),src=v&&v._afxGifSrc?v._afxGifSrc:"";
   if(!gif||!src)return;
   var canvas=previewCanvasFor(v);if(canvas)canvas.classList.remove("is-playing");
   try{
     if(restart||!gif.getAttribute("src")){
       gif.classList.remove("is-playing");
       gif.removeAttribute("src");
       // Force the cached GIF decoder back to its first frame on hover/re-entry.
       void gif.offsetWidth;
       gif.src=src;
     }
     gif.classList.add("is-playing");
     clearPreviewFallback(v);
   }catch(e){}
 }
 function stopCanvasLoop(v,hide){
   if(!v)return;
   try{if(v._afxCanvasRaf){window.cancelAnimationFrame(v._afxCanvasRaf);v._afxCanvasRaf=0;}}catch(e){}
   if(hide){var canvas=previewCanvasFor(v);if(canvas)canvas.classList.remove("is-playing");}
 }
 function startCanvasLoop(v){
   if(!v||v._afxCanvasRaf)return;
   var canvas=previewCanvasFor(v),ctx=null,painted=false,lastPaint=0;
   if(!canvas)return;
   try{ctx=canvas.getContext("2d",{alpha:false});}catch(e){}
   if(!ctx)return;
   function tick(ts){
     v._afxCanvasRaf=0;
     if(v.paused||v.ended)return;
     try{
       // Render close to 60 FPS while keeping the canvas small. The previous
       // 960x540 @ ~30 FPS path moved more pixels per second and visibly
       // capped otherwise-smooth 60 FPS source previews.
       if((!lastPaint||ts-lastPaint>=16)&&v.readyState>=2&&v.videoWidth>0&&v.videoHeight>0){
         lastPaint=ts;
         ctx.drawImage(v,0,0,canvas.width||640,canvas.height||360);
         if(!painted){painted=true;canvas.classList.add("is-playing");clearPreviewFallback(v);}
       }
     }catch(e){}
     v._afxCanvasRaf=window.requestAnimationFrame(tick);
   }
   v._afxCanvasRaf=window.requestAnimationFrame(tick);
 }
 function paintPausedVideoFrame(v){
   if(!v||previewIsGif(v)||autoplay)return;
   var canvas=previewCanvasFor(v),ctx=null;
   if(!canvas||v.readyState<2||!v.videoWidth||!v.videoHeight)return;
   try{
     ctx=canvas.getContext("2d");if(!ctx)return;
     ctx.drawImage(v,0,0,canvas.width||640,canvas.height||360);
     var poster=v._afxPoster;
     // Keep a valid server poster on top when it exists. Otherwise the frozen
     // video frame is visible, even for locked Basic/Pro effects.
     if(!poster||!poster.getAttribute("src")||!poster.complete||!poster.naturalWidth)
       {canvas.classList.add("is-playing");clearPreviewFallback(v);}
   }catch(e){}
 }
 function setPreviewMidFrame(v){
  if(!v)return;
  if(v.getAttribute('data-preview-format')==='poster')return;
  if(previewIsGif(v)){
    stopGifPreview(v,true);
    // Static poster (first GIF frame) is assigned while caching the preview.
    if(!previewReady(v))ensurePreviewLoaded(v,function(err){if(!err)setPreviewMidFrame(v);});
    return;
  }
  if(!previewReady(v)){ensurePreviewLoaded(v,function(err){if(!err)setPreviewMidFrame(v);});return;}
  try{
    stopCanvasLoop(v,true);
    v.muted=true;
    try{v.pause();}catch(e){}
    // Favor a first-frame fallback for clips without a server poster; retain
    // the already established midpoint behavior when a poster is present.
    var poster=v._afxPoster;
    var hasPoster=!!(poster&&poster.getAttribute("src")&&poster.complete&&poster.naturalWidth);
    var applyFrame=function(){
      var duration=Number(v.duration)||0;
      if(!isFinite(duration)||duration<=0)return;
      var target=hasPoster?Math.max(0,Math.min(duration*.5,Math.max(0,duration-.05))):0;
      var done=function(){try{v.pause();}catch(e){}paintPausedVideoFrame(v);};
      var onSeeked=function(){try{v.removeEventListener("seeked",onSeeked);}catch(e){}done();};
      try{v.addEventListener("seeked",onSeeked);}catch(e){}
      try{v.currentTime=target;}catch(e){done();}
      setTimeout(function(){try{v.removeEventListener("seeked",onSeeked);}catch(e){}done();},260);
    };
    if(v.readyState>=1)applyFrame();
    else v.addEventListener("loadedmetadata",applyFrame,{once:true});
  }catch(e){}
 }
function setAllPreviewMidFrames(){
  var list=document.getElementsByClassName("previewMotion");
  for(var i=0;i<list.length;i++)setPreviewMidFrame(list[i]);
  customRefreshVideoPreviews();
}

function pausePreview(v,reset){
   if(!v)return;
   if(previewIsGif(v)){
     stopGifPreview(v,true);
     v._afxClockSynced=false;
     return;
   }
   stopCanvasLoop(v,true);
   try{v.pause();if(reset)v.currentTime=0;}catch(ex){}
   // A paused preview must rejoin the shared clock when it becomes visible again.
   v._afxClockSynced=false;
 }
 function resetPreviewSyncClock(){
   previewSyncEpoch=new Date().getTime();
 }
 function previewSyncTarget(v){
   try{
     var duration=Number(v&&v.duration);
     if(!isFinite(duration)||duration<=0)return null;
     var elapsed=Math.max(0,(new Date().getTime()-previewSyncEpoch)/1000);
     return elapsed%duration;
   }catch(e){return null;}
 }
 function syncPreviewToClock(v){
   if(!v||!previewReady(v)||previewIsGif(v))return false;
   try{
     var target=previewSyncTarget(v),duration=Number(v.duration)||0;
     if(target==null||!isFinite(duration)||duration<=0)return false;
     // CEP/Chromium becomes sluggish when many videos are repeatedly seeked.
     // Seek only when a preview is about to start (or re-enter the viewport),
     // then let the decoder play freely. Identical preview durations stay in phase
     // without a polling timer or continuous currentTime corrections.
     v.currentTime=Math.min(target,Math.max(0,duration-0.001));
     v._afxClockSynced=true;
     return true;
   }catch(e){return false;}
 }
 function playPreview(v,restartFromZero){
   if(!v)return;
   restartFromZero=!!restartFromZero;
   if(!previewReady(v)){
     ensurePreviewLoaded(v,function(err){
       if(err)return;
       // Hover playback must not start later if the pointer already left while
       // the preview was still downloading/preparing.
       if(restartFromZero&&!v._afxHovering)return;
       playPreview(v,restartFromZero);
     });
     return;
   }
   if(previewIsGif(v)){
     startGifPreview(v,restartFromZero);
     return;
   }
   try{
     v.muted=true;v.loop=true;
     if(restartFromZero){
       // CEP can apply currentTime asynchronously. For hover playback, pause
       // first and wait for the seek to frame zero before calling play().
       // This guarantees every mouse enter starts from the beginning.
       stopCanvasLoop(v,true);
       try{v.pause();}catch(pauseErr){}
       v._afxClockSynced=true;
       var beginFromZero=function(){
         if(!v._afxHovering||autoplay)return;
         try{
           var p=v.play();
           if(p&&p.catch)p.catch(function(){});
         }catch(playErr){}
       };
       try{
         if(Math.abs(Number(v.currentTime)||0)>0.001){
           var onSeeked=function(){
             try{v.removeEventListener("seeked",onSeeked);}catch(removeErr){}
             beginFromZero();
           };
           v.addEventListener("seeked",onSeeked);
           v.currentTime=0;
           // Some CEP builds do not emit seeked when seeking to the first frame.
           setTimeout(function(){
             try{v.removeEventListener("seeked",onSeeked);}catch(removeErr){}
             if((Number(v.currentTime)||0)<=0.05)beginFromZero();
           },120);
         }else{
           v.currentTime=0;
           beginFromZero();
         }
       }catch(seekErr){beginFromZero();}
       return;
     }else if(!v._afxClockSynced){
       syncPreviewToClock(v);
     }
     if(!v.paused){startCanvasLoop(v);return;}
     var p=v.play();
     if(p&&p.catch)p.catch(function(){});
   }catch(ex){}
 }
 function refreshPreviewPlayback(preferred){
   customRefreshVideoPreviews();
   var list=document.getElementsByClassName("previewMotion"),visible=[],i,center=(window.innerHeight||document.documentElement.clientHeight)/2;
   if(applyBusy||document.visibilityState==="hidden"||!libraryIsOpen()){
     for(i=0;i<list.length;i++)pausePreview(list[i],false);
     activePreviewVideos=[];
     return;
   }
   if(!autoplay){
     for(i=0;i<list.length;i++)setPreviewMidFrame(list[i]);
     activePreviewVideos=[];
     return;
   }
   for(i=0;i<list.length;i++){
     var v=list[i];
     if(previewIsNearVisible(v)&&!previewReady(v))ensurePreviewLoaded(v,function(){});
     if(previewReady(v)&&previewIsVisible(v)){
       var r=previewRectFor(v);
       if(!r)continue;
       visible.push({v:v,d:Math.abs(((r.top+r.bottom)/2)-center),p:(preferred===v?0:1)});
     }
   }
   visible.sort(function(a,b){if(a.p!==b.p)return a.p-b.p;return a.d-b.d;});
   var selected=[];
   for(i=0;i<visible.length;i++)selected.push(visible[i].v);
   for(i=0;i<list.length;i++){
     var should=selected.indexOf(list[i])>=0;
     if(should)playPreview(list[i]);else pausePreview(list[i],false);
   }
   activePreviewVideos=selected;
 }
 function cacheRemotePreviewAsset(e,kind,format,url,done){
   if(!url){done('');return;}
   if(!nodeOK){done(url);return;}
   try{
     var target=previewCachePath(e,kind,format);
     if(fileUsable(target)){done(fsPathToFileUrl(target));return;}
     // Invalid zero-byte or interrupted downloads are not cache hits.
     downloadFile(url,target,function(err,file){
       if(err||!fileUsable(file)){done('');return;}
       done(fsPathToFileUrl(file));
     });
   }catch(ex){done('');}
 }
 // Poster / preview CDN urls remain public media, not paid template Apply access.
 function previewPublicMediaUrl(value){
   if(typeof value!=='string'||!value.trim())return '';
   value=value.trim();
   if(/^https:\/\//i.test(value))return value;
   if(value.charAt(0)==='/'&&value.charAt(1)!=='/')return API_BASE+value;
   return '';
 }
 function inferPreviewFormat(url,fallback){
   var match=String(url||'').match(/\.(gif|mp4|webm|mov|png|jpg|jpeg|webp)(?:[?#]|$)/i);
   return match?match[1].toLowerCase():String(fallback||'mp4').toLowerCase();
 }
 function previewCatalogPosterUrl(e){
   if(!e)return '';
   var keys=['posterUrl','previewPosterUrl','thumbnailUrl','previewImageUrl','previewImage','coverUrl','poster','thumbnail','preview'];
   for(var i=0;i<keys.length;i++){
     var val=e[keys[i]],url=previewPublicMediaUrl(val);
     if(!url)continue;
     if(i<8||/\.(png|jpe?g|webp|gif)(?:[?#]|$)/i.test(url))return url;
   }
   return '';
 }
 function previewCatalogMotionUrl(e){
   if(!e)return '';
   var keys=['animatedUrl','motionUrl','previewGifUrl','previewVideoUrl','videoUrl','previewUrl','preview'];
   for(var i=0;i<keys.length;i++){
     var url=previewPublicMediaUrl(e[keys[i]]);
     if(url&&/\.(gif|mp4|webm|mov)(?:[?#]|$)/i.test(url))return url;
   }
   return '';
 }
 function fetchRemotePreviewAssets(e,done){
   if(e&&e.exclusive&&!hasValidatedPanelSession()){done("Private preview requires current authorization.",null);return;}
    var requestEpoch=exclusiveAuthEpoch;
    var requestCacheDirectory="";
    try{if(e.exclusive)requestCacheDirectory=previewCacheDirectory(e);}catch(ex){done("Verified preview owner unavailable.",null);return;}
    // Disk-first is critical: avoid asking the API for signed media URLs again
   // on every AE launch when this exact effect/version is already cached.
    // For private media, sessionAssetForEffect requires a fresh owner grant;
    // only then is an on-disk cached preview safe to reuse.
    var disk=sessionAssetForEffect(e);
   if(disk){done(null,disk);return;}
   if(previewLoadWaiters[e.id]){previewLoadWaiters[e.id].push(done);return;}
   var waiters=[done];previewLoadWaiters[e.id]=waiters;
   function complete(err,asset){
     // Stale responses are never allowed to update the new account's cache or callbacks.
     // Only delete the waiter entry that belongs to this request, not a newer request.
     if(previewLoadWaiters[e.id]===waiters)delete previewLoadWaiters[e.id];
     if(e.exclusive&&(requestEpoch!==exclusiveAuthEpoch||!hasValidatedPanelSession())){
       asset=null;err="Private preview session changed.";
        if(nodeOK&&requestCacheDirectory)removeTree(requestCacheDirectory);
     }
     if(asset&&(asset.motion||asset.poster)){
       asset._cacheToken=previewCacheToken(e);
       sessionPreviewAssets[e.id]=asset;
     }
     for(var wi=0;wi<waiters.length;wi++){try{waiters[wi](err,asset);}catch(cbErr){}}
   }
   apiJSON('GET','/api/panel/effects/'+encodeURIComponent(e.id)+'/preview?productId='+encodeURIComponent(PRODUCT_ID)+'&deviceId='+encodeURIComponent(deviceId)+'&previewMode=gif-test',null,e.exclusive?accessToken:null,function(err,data){
      if(e.exclusive&&(requestEpoch!==exclusiveAuthEpoch||!hasValidatedPanelSession())){
        complete("Private preview session changed.",null);return;
      }
      // Fail closed on failed private authorization: no public/catalog fallback.
     if(e.exclusive&&(err||!data||!((data.animatedUrl||data.motionUrl||data.previewUrl)||(data.posterUrl||data.thumbnailUrl)))){
       complete(err||"Private preview authorization required.",null);return;
     }
     data=data||{};
     var motionUrl=previewPublicMediaUrl(data.animatedUrl||data.motionUrl)||(e.exclusive?"":previewCatalogMotionUrl(e));
     var posterUrl=previewPublicMediaUrl(data.posterUrl||data.thumbnailUrl)||(e.exclusive?"":previewCatalogPosterUrl(e));
     var animatedFormat=inferPreviewFormat(motionUrl,data.animatedFormat||'mp4');
     var posterFormat=inferPreviewFormat(posterUrl,data.posterFormat||'webp');
     var asset={poster:'',motion:'',format:animatedFormat};
     var remaining=(posterUrl?1:0)+(motionUrl?1:0);
     if(!remaining){complete(err||'Preview indisponível no servidor para este efeito.',null);return;}
     function finish(){
       remaining--;if(remaining)return;
       if(asset.motion&&asset.format==='gif'){
         asset.firstFrame=gifFirstFrameUrl(asset.motion);
         if(!asset.poster&&asset.firstFrame)asset.poster=asset.firstFrame;
       }
       if(asset.motion||asset.poster)complete(null,asset);
       else complete(err||'Arquivo de preview indisponível no servidor.',null);
     }
     if(posterUrl)cacheRemotePreviewAsset(e,'poster',posterFormat,posterUrl,function(file){asset.poster=file||'';finish();});
     if(motionUrl)cacheRemotePreviewAsset(e,'motion',animatedFormat,motionUrl,function(file){asset.motion=file||'';finish();});
   });
 }
 // REV23: decode a self-contained, STATIC first-frame GIF from the public preview
 // cache. Playback and paid access are separate: a free account may always see
 // the thumbnail, while Apply permissions remain untouched.
 function gifFirstFrameUrl(fileUrl){
   if(!nodeOK||!fileUrl||!fs||!pathMod)return "";
   try{
     var source=String(fileUrl),local="";
     if(urlMod&&typeof urlMod.fileURLToPath==="function")local=urlMod.fileURLToPath(source);
     else if(source.indexOf("file:///")===0)local=decodeURIComponent(source.slice(8)).replace(/\//g,pathMod.sep);
     else return "";
     if(!local||!fs.existsSync(local))return "";
     var output=local.replace(/\.gif$/i,"")+"-frame1.gif";
     if(fs.existsSync(output)&&fs.statSync(output).size>14)return fsPathToFileUrl(output);
     var data=fs.readFileSync(local);
     if(data.length<20||data.toString("ascii",0,3)!=="GIF")return "";
     var pos=13,packed=data[10],hasGlobal=!!(packed&128);
     if(hasGlobal)pos+=3*(1<<((packed&7)+1));
     function passBlocks(){
       while(pos<data.length){var len=data[pos++];if(len===0)return true;if(pos+len>data.length)return false;pos+=len;}
       return false;
     }
     var found=false;
     while(pos<data.length){
       var separator=data[pos++];
       if(separator===0x21){ // extension (including graphic control block)
         if(pos>=data.length)break;
         pos++;if(!passBlocks())break;
       }else if(separator===0x2c){ // first image descriptor + local palette + LZW data
         if(pos+9>data.length)break;
         var flags=data[pos+8];pos+=9;
         if(flags&128)pos+=3*(1<<((flags&7)+1));
         if(pos>=data.length)break;
         pos++;if(!passBlocks())break;
         found=true;break;
       }else if(separator===0x3b)break;
       else break;
     }
     if(!found)return "";
     var one=Buffer.concat([data.slice(0,pos),Buffer.from([0x3b])]);
     fs.writeFileSync(output,one);
     return fsPathToFileUrl(output);
   }catch(err){return "";}
 }
 function assignStaticGifPoster(asset,img){
   if(!asset||!img||asset.format!=='gif'||!asset.motion)return;
   var first=asset.firstFrame||gifFirstFrameUrl(asset.motion);
   if(!first)return;
   asset.firstFrame=first;
   if(asset.poster)return; // retain a real catalog poster when one exists
   img.onload=function(){img.classList.add('is-ready');};
   img.onerror=function(){img.classList.remove('is-ready');};
   img.src=first;
 }
 function previewFallback(v,msg){
   if(!v||!v.parentNode)return;
   var box=previewBoxFor(v);
   if(!box)return;
   var label=box.querySelector('.afx-preview-fallback');
   if(!label){label=document.createElement('div');label.className='afx-preview-fallback';box.appendChild(label);}
   label.textContent=msg||'Preview indisponível';
   label.style.display='flex';
 }
 function clearPreviewFallback(v){
   var box=previewBoxFor(v);if(!box)return;
   var label=box.querySelector('.afx-preview-fallback');if(label)label.style.display='none';
 }
 function ensurePreviewLoaded(v,done){
   done=done||function(){};
   if(!v){done("Preview unavailable");return;}
   if(previewReady(v)){done(null);return;}
   var e=v._afxEffect,img=v._afxPoster;
   if(!e||!e.remote){previewFallback(v,'Preview indisponível');done("Preview unavailable");return;}
   if(assignPreviewAssets(e,img,v)){if(img&&img.complete&&img.naturalWidth)clearPreviewFallback(v);done(null);return;}
   if(v.getAttribute("data-loading")==="1"){
     fetchRemotePreviewAssets(e,function(err){
       if(!err&&assignPreviewAssets(e,img,v)&&img&&img.complete&&img.naturalWidth)clearPreviewFallback(v);
       else previewFallback(v,'Preview indisponível');
       done(err||null);
     });
     return;
   }
   v.setAttribute("data-loading","1");
   fetchRemotePreviewAssets(e,function(err){
     v.removeAttribute("data-loading");
     if(!err&&assignPreviewAssets(e,img,v)){
       if(img&&img.complete&&img.naturalWidth)clearPreviewFallback(v);
       done(null);
       if(autoplay)setTimeout(function(){refreshPreviewPlayback(v);},30);
       else setTimeout(function(){setPreviewMidFrame(v);},40);
     }else{
       previewFallback(v,'Preview indisponível');
       done(err||"Preview unavailable");
     }
   });
 }
 function initialPreviewBatchSize(){
   try{
     var content=document.querySelector(".content"),w=content?content.clientWidth:460,h=content?content.clientHeight:520;
     var cols=view==="large"?2:(view==="compact"?4:3),gap=10,pad=22;
     var cardW=Math.max(90,(w-pad-gap*(cols-1))/cols);
     var cardH=cardW*9/16+56;
     var rows=Math.max(1,Math.ceil(h/cardH)+1);
     return Math.max(cols,Math.min(20,rows*cols));
   }catch(e){return view==="large"?8:(view==="compact"?16:12);}
 }
 function preparePreviewGroup(key,arr,done){
   var cacheKey=key;
   if(preparedPreviewGroups[cacheKey]){done();return;}
   var remote=[],limit=initialPreviewBatchSize();
   for(var i=0;i<arr.length&&remote.length<limit;i++)if(arr[i].remote)remote.push(arr[i]);
   if(!remote.length){preparedPreviewGroups[cacheKey]=true;done();return;}
   // Fast offline reopen: visible cards resolve from disk without a loader.
   var missing=[];
   for(var ci=0;ci<remote.length;ci++)if(!sessionAssetForEffect(remote[ci]))missing.push(remote[ci]);
   if(!missing.length){preparedPreviewGroups[cacheKey]=true;done();return;}
   remote=missing;
   // Purchased cards must stay visible; only the individual preview placeholders
   // wait for media. Categories with public assets keep their old loader.
   var passive=key==="purchases";
   preparingPreviewGroup=cacheKey;
   if(!passive)showCategoryLoader(groupLabel(key),remote.length,0);
   var next=0,finished=0,active=0,maxConcurrent=3,failed=0;
   function pump(){
     while(active<maxConcurrent&&next<remote.length){(function(e){
       active++;next++;
       fetchRemotePreviewAssets(e,function(err){
          active--;finished++;if(err)failed++;
          if(!passive)updateCategoryLoader(remote.length,finished);
          if(finished>=remote.length){
            if(!failed)preparedPreviewGroups[cacheKey]=true;
            preparingPreviewGroup="";
            if(passive){done();}else setTimeout(function(){hideCategoryLoader();done();},120);
         }else pump();
       });
     })(remote[next]);}
   }
   pump();
 }
 function assignPreviewAssets(e,img,v){
   var asset=sessionAssetForEffect(e);
   if(!asset)return false;
   try{if(asset.poster){
     img.classList.remove('is-ready');
     img.onload=function(){img.classList.add('is-ready');clearPreviewFallback(v);};
     img.onerror=function(){img.classList.remove('is-ready');img.onerror=null;if(asset.firstFrame&&img.src!==asset.firstFrame)img.src=asset.firstFrame;else previewFallback(v,'Preview indisponível');};
     img.src=asset.poster;
   }}catch(ex){}
   // Still image / GIF-only public poster is valid even for a locked effect.
   if(!asset.motion&&asset.poster){
     v.setAttribute('data-ready','poster');
     v.setAttribute('data-preview-format','poster');
     return true;
   }
   try{
     if(asset.motion){
       var format=String(asset.format||"").toLowerCase();
       if(format==="gif")assignStaticGifPoster(asset,img);
       v._afxClockSynced=false;
       if(format==="gif"){
         stopCanvasLoop(v,true);
         try{v.pause();v.removeAttribute("src");v.load();}catch(videoErr){}
         v._afxGifSrc=asset.motion;
         v.setAttribute("data-preview-format","gif");
         v.setAttribute("data-ready","gif");
         return true;
       }
       stopGifPreview(v,true);
       v._afxGifSrc="";
       v.setAttribute("data-preview-format",format||"video");
       v.src=asset.motion;v.setAttribute("data-ready","1");v.load();return true;
     }
   }catch(ex2){}
   return false;
 }
 function loadRemotePreview(e,img,v){
   if(assignPreviewAssets(e,img,v)){if(autoplay)setTimeout(function(){refreshPreviewPlayback(v);},50);return;}
   // Fallback for a preview requested outside the prepared group (for example a newly favorited effect).
   fetchRemotePreviewAssets(e,function(err){if(err)return;if(assignPreviewAssets(e,img,v)&&autoplay)setTimeout(function(){refreshPreviewPlayback(v);},50);});
 }
 // My Effects videos are local files, not catalog previewMotion players.
 // The autoplay preference must control them too, including midpoint freeze and hover.
 function customPreviewVisible(v){
   try{
     var rect=v.getBoundingClientRect();
     return rect.bottom>0&&rect.top<(window.innerHeight||document.documentElement.clientHeight)&&rect.right>0&&rect.left<(window.innerWidth||document.documentElement.clientWidth);
   }catch(e){return true;}
 }
 function customFreezeVideoPreview(v){
   if(!v)return;
   try{v.pause();}catch(e){}
   if(v._afxCustomFrozen)return;
   v._afxCustomFrozen=true;
   if(v.readyState<1)return; // onloadedmetadata will call this again.
   var duration=Number(v.duration);
   if(!isFinite(duration)||duration<=0)return; // Unknown-length files show first frame.
   var frame=Math.max(0,Math.min(duration*.5,duration-.05));
   try{if(Math.abs((Number(v.currentTime)||0)-frame)>.035)v.currentTime=frame;}catch(e){}
 }
 function customPlayVideoPreview(v,restart){
   if(!v||!v.parentNode)return;
   v._afxCustomFrozen=false;
   try{
     v.muted=true;v.loop=true;
     if(restart){try{v.pause();v.currentTime=0;}catch(seekErr){}}
     if(!v.paused&&!restart)return;
     var promise=v.play();
     if(promise&&promise.catch)promise.catch(function(){
       // Some legacy CEP codecs cannot play; never force autoplay back on.
       if(!autoplay&&!v._afxCustomHovering)customFreezeVideoPreview(v);
     });
   }catch(e){}
 }
 function customRefreshVideoPreviews(){
   var nodes=document.querySelectorAll('video.customPreviewMedia');
   var canPlay=!applyBusy&&applyPerformanceDepth===0&&current==='custom'&&libraryIsOpen()&&document.visibilityState!=='hidden';
   for(var i=0;i<nodes.length;i++){
     var v=nodes[i],visible=customPreviewVisible(v);
     if(canPlay&&visible&&(autoplay||v._afxCustomHovering))customPlayVideoPreview(v,false);
     else if(!autoplay&&visible)customFreezeVideoPreview(v);
     else try{v.pause();v._afxCustomFrozen=false;}catch(e){}
   }
 }
 function customReleaseVideoPreviews(dropSource){
   var nodes=document.querySelectorAll('video.customPreviewMedia');
   for(var i=0;i<nodes.length;i++){
     var v=nodes[i];v._afxCustomHovering=false;
     try{v.pause();}catch(e){}
     if(dropSource){
       v.onloadedmetadata=null;v.onloadeddata=null;v.onplaying=null;v.onerror=null;
       try{v.removeAttribute('src');v.load();}catch(e){}
     }
   }
 }
 function customBindVideoPreview(v,c){
   if(!v)return;
   v.muted=true;v.loop=true;v.preload='metadata';
   v._afxCustomHovering=false;v._afxCustomFrozen=false;
   v.onloadedmetadata=function(){
     if(!v.parentNode)return;
     // Even with autoplay disabled, seek the locally-added video to its midpoint.
     v._afxCustomFrozen=false;customRefreshVideoPreviews();
   };
   v.onloadeddata=function(){
     if(!autoplay&&!v._afxCustomHovering){try{v.pause();}catch(e){}}
   };
   v.onplaying=function(){
     if(!autoplay&&!v._afxCustomHovering)customFreezeVideoPreview(v);
   };
   v.onerror=function(){try{v.pause();}catch(e){};v._afxCustomFrozen=true;};
   c.onmouseenter=function(){
     v._afxCustomHovering=true;
     if(!autoplay)customPlayVideoPreview(v,true);
     else customRefreshVideoPreviews();
   };
   c.onmouseleave=function(){
     v._afxCustomHovering=false;
     if(!autoplay){v._afxCustomFrozen=false;customFreezeVideoPreview(v);}
     else customRefreshVideoPreviews();
   };
 }
 function releasePreviewVideoDecoders(){
   var videos=document.getElementsByClassName("previewMotion");
   // Copy the live collection first because removing src/load can mutate media state.
   var list=[],i;for(i=0;i<videos.length;i++)list.push(videos[i]);
   for(i=0;i<list.length;i++){
     var v=list[i];
     stopCanvasLoop(v,true);
     stopGifPreview(v,true);
     try{v.pause();}catch(e){}
     try{v.removeAttribute("src");v.removeAttribute("data-ready");v.removeAttribute("data-preview-format");v._afxGifSrc="";v.load();}catch(e2){}
   }
   activePreviewVideos=[];
 }


 function showApplyProgress(effectName,percent,stage){
   var overlay=document.getElementById("applyOverlay"),title=document.getElementById("applyProgressTitle"),stageEl=document.getElementById("applyProgressStage");
   if(applyOverlayCloseTimer){clearTimeout(applyOverlayCloseTimer);applyOverlayCloseTimer=null;}
   if(title)title.textContent=effectName?"Applying "+effectName:"Applying effect";
   if(stageEl)stageEl.textContent=stage||"Preparing Aureffx...";
   if(overlay){overlay.classList.add("open");overlay.setAttribute("aria-hidden","false");}
   setApplyProgress(percent,stage);
 }
 function setApplyProgress(percent,stage){
   var bar=document.getElementById("applyProgressBar"),pct=document.getElementById("applyProgressPercent"),stageEl=document.getElementById("applyProgressStage");
   var next=Math.max(applyProgressValue,Math.min(100,Math.round(Number(percent)||0)));applyProgressValue=next;
   if(bar)bar.style.width=next+"%";if(pct)pct.textContent=next+"%";if(stageEl&&stage)stageEl.textContent=stage;
 }
 function hideApplyProgress(success){
   if(success)setApplyProgress(100,"Completed");
   if(applyOverlayCloseTimer)clearTimeout(applyOverlayCloseTimer);
   applyOverlayCloseTimer=setTimeout(function(){
     var overlay=document.getElementById("applyOverlay");if(overlay){overlay.classList.remove("open");overlay.setAttribute("aria-hidden","true");}
     applyProgressValue=0;var bar=document.getElementById("applyProgressBar"),pct=document.getElementById("applyProgressPercent");if(bar)bar.style.width="0%";if(pct)pct.textContent="0%";
     applyOverlayCloseTimer=null;
   },success?360:120);
 }

 function beginApplyPerformanceMode(){
   applyPerformanceDepth++;
   if(applyPerformanceDepth>1)return;
   // Performance mode: free Chromium media decoders and stop painting the effect
   // grid while AE is importing/copying the template. This tests whether CEP
   // preview pressure contributes to freezes/crashes without changing effect logic.
   try{
     if(grid){grid._afxFastPrevVisibility=grid.style.visibility||"";grid._afxFastPrevPointerEvents=grid.style.pointerEvents||"";grid.style.visibility="hidden";grid.style.pointerEvents="none";}
   }catch(gridErr){}
   releasePreviewVideoDecoders();
   customReleaseVideoPreviews(false);
   activePreviewVideos=[];
 }
 function endApplyPerformanceMode(){
   if(applyPerformanceDepth>0)applyPerformanceDepth--;
   if(applyPerformanceDepth>0)return;
   try{
     if(grid){grid.style.visibility=grid._afxFastPrevVisibility||"";grid.style.pointerEvents=grid._afxFastPrevPointerEvents||"";}
   }catch(gridErr){}
   resetPreviewSyncClock();
   // Give AE one second to render the newly applied effect before restarting GIF/video previews.
   if(document.visibilityState!=="hidden"&&libraryIsOpen()){
     setTimeout(function(){if(!applyBusy)refreshPreviewPlayback();},1000);
   }
 }

 // A floating preview follows the cursor with eased transforms inside the
 // extension document. It is never an OS/browser drag, and cannot leave CEP.
 var customDragState=null,customDragIgnoreClickUntil=0;
 // The folder drop target's confirmation animates by rAF, not CSS transitions:
 // CEP / Windows reduced-motion preferences must not hide this affordance.
 var customDropFeedbackStates=[];
 function customDropFeedbackSet(node,active){
   if(!node||!node.classList||!node.classList.contains("afx-custom-sidebar-item"))return;
   var state=null;
   for(var i=0;i<customDropFeedbackStates.length;i++)if(customDropFeedbackStates[i].node===node){state=customDropFeedbackStates[i];break;}
   if(!state){if(!active)return;state={node:node,level:0,target:0,frame:0};customDropFeedbackStates.push(state);}
   state.target=active?1:0;
   if(active)node.classList.add("afx-drop-feedback");
   if(!state.frame)state.frame=requestAnimationFrame(function(){customDropFeedbackTick(state);});
 }
 function customDropFeedbackTick(state){
   state.frame=0;
   var node=state.node;
   // The sidebar can re-render during a drop. Never animate detached elements.
   if(!node||!node.parentNode){customDropFeedbackRelease(state);return;}
   state.level+=(state.target-state.level)*.26;
   if(Math.abs(state.target-state.level)<.012)state.level=state.target;
   var v=state.level;
   // Inline important values deliberately override .afx-no-motion and
   // prefers-reduced-motion CSS only for this explicit drag confirmation.
   node.style.setProperty("transform","scale("+(1+.055*v).toFixed(4)+")","important");
   node.style.setProperty("background","rgba(var(--afx-rgb),"+(.035+.22*v).toFixed(3)+")","important");
   node.style.setProperty("border-color","rgba(var(--afx-rgb),"+(.19+.78*v).toFixed(3)+")","important");
   node.style.setProperty("box-shadow","0 0 0 "+(2.2*v).toFixed(2)+"px rgba(var(--afx-rgb),"+(.28*v).toFixed(3)+"), 0 0 "+(22*v).toFixed(1)+"px rgba(var(--afx-rgb),"+(.30*v).toFixed(3)+")","important");
   node.style.setProperty("--afx-drop-ready",v.toFixed(3));
   if(v===0&&!state.target){customDropFeedbackRelease(state);return;}
   if(v!==state.target)state.frame=requestAnimationFrame(function(){customDropFeedbackTick(state);});
 }
 function customDropFeedbackRelease(state){
   if(state.frame){cancelAnimationFrame(state.frame);state.frame=0;}
   var node=state.node;
   if(node){
     node.classList.remove("afx-drop-feedback");
     for(var i=0,keys=["transform","background","border-color","box-shadow","--afx-drop-ready"];i<keys.length;i++)node.style.removeProperty(keys[i]);
   }
   var idx=customDropFeedbackStates.indexOf(state);
   if(idx>=0)customDropFeedbackStates.splice(idx,1);
 }
 function customDragCancel(){
   var drag=customDragState;
   if(!drag)return;
   customDragState=null;
   if(drag.frame)cancelAnimationFrame(drag.frame);
   if(drag.ghost&&drag.ghost.parentNode)drag.ghost.parentNode.removeChild(drag.ghost);
   if(drag.card)drag.card.classList.remove("afx-custom-drag-origin");
   if(drag.target){drag.target.classList.remove("drop-target");customDropFeedbackSet(drag.target,false);}
   document.documentElement.classList.remove("afx-custom-dragging");
 }
 function customDragTick(){
   var drag=customDragState;if(!drag||!drag.started)return;
   drag.x+=(drag.destX-drag.x)*0.38;
   drag.y+=(drag.destY-drag.y)*0.38;
   if(Math.abs(drag.x-drag.destX)<0.15)drag.x=drag.destX;
   if(Math.abs(drag.y-drag.destY)<0.15)drag.y=drag.destY;
   // Shrink the SAME preview only while the cursor is over a valid folder.
   // Fixed left/top positioning stays independent of Windows reduced motion;
   // transform handles scale ONLY and is never used for drag position.
   drag.scale+=(drag.targetScale-drag.scale)*.24;
   if(Math.abs(drag.scale-drag.targetScale)<.003)drag.scale=drag.targetScale;
   drag.ghost.style.setProperty("transform","scale("+drag.scale.toFixed(4)+")","important");
   // Scale around the exact point that the user grabbed, preventing jumps.
   drag.ghost.style.setProperty("transform-origin",drag.grabX+"px "+drag.grabY+"px","important");
   // Always position the preview by fixed viewport coordinates. A CSS
   // transform is overridden by the CEP/Windows reduced-motion rules and
   // previously left a duplicate card at the upper-left corner.
   drag.ghost.style.setProperty("left",drag.x+"px","important");
   drag.ghost.style.setProperty("top",drag.y+"px","important");
   // Avoid idle animation frames when the cursor is stationary.
   if(drag.x!==drag.destX||drag.y!==drag.destY||drag.scale!==drag.targetScale)drag.frame=requestAnimationFrame(customDragTick);
   else drag.frame=0;
 }
 function customDragStart(ev,e,card){
   if(!ev||ev.button!==0||!customFolderNavigationAllowed())return;
   if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
   if(ev.target&&ev.target.closest&&ev.target.closest("button,input,select,textarea,a,[contenteditable]"))return;
   customDragCancel();
   var rect=card.getBoundingClientRect();
   customDragState={id:e.id,card:card,startX:ev.clientX,startY:ev.clientY,
     grabX:ev.clientX-rect.left,grabY:ev.clientY-rect.top,
     width:rect.width,height:rect.height,x:rect.left,y:rect.top,
     destX:rect.left,destY:rect.top,target:null,started:false,frame:0,ghost:null,
     scale:1,targetScale:1};
   ev.preventDefault(); // No text selection or native image drag.
 }
 function customDragBegin(drag){
   var ghost=drag.card.cloneNode(true);
   ghost.removeAttribute("id");ghost.removeAttribute("draggable");
   ghost.className="card custom-card afx-custom-drag-ghost";
   ghost.setAttribute("aria-hidden","true");
   ghost.style.width=drag.width+"px";ghost.style.height=drag.height+"px";
   // Set its initial position BEFORE inserting it into the document, so there
   // is never a single paint of the clone at the top-left of the panel.
   ghost.style.setProperty("position","fixed","important");
   ghost.style.setProperty("left",drag.x+"px","important");
   ghost.style.setProperty("top",drag.y+"px","important");
   ghost.style.setProperty("transform","none","important");
   ghost.style.setProperty("z-index","2147483000","important");
   // Cloned media must not start playback or downloads during drag.
   var media=ghost.querySelectorAll("video,img");
   for(var i=0;i<media.length;i++){
     if(media[i].tagName==="VIDEO"){media[i].pause();media[i].removeAttribute("src");media[i].load();}
   }
   document.body.appendChild(ghost);
   drag.ghost=ghost;drag.started=true;drag.card.classList.add("afx-custom-drag-origin");
   document.documentElement.classList.add("afx-custom-dragging");
 }
 function customDragMove(ev){
   var drag=customDragState;if(!drag)return;
   if(!customFolderNavigationAllowed()||ev.buttons===0||ev.altKey||ev.metaKey||ev.ctrlKey){customDragCancel();return;}
   // A gesture that leaves the extension's viewport is cancelled immediately.
   if(ev.clientX<0||ev.clientY<0||ev.clientX>=document.documentElement.clientWidth||ev.clientY>=document.documentElement.clientHeight){customDragCancel();return;}
   var dx=ev.clientX-drag.startX,dy=ev.clientY-drag.startY;
   if(!drag.started){if(dx*dx+dy*dy<49)return;customDragBegin(drag);}
   ev.preventDefault();
   var width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
   drag.destX=Math.max(0,Math.min(width-drag.width,ev.clientX-drag.grabX));
   drag.destY=Math.max(0,Math.min(height-drag.height,ev.clientY-drag.grabY));
   if(!drag.frame)drag.frame=requestAnimationFrame(customDragTick);
   var node=document.elementFromPoint(ev.clientX,ev.clientY);
   var target=node&&node.closest?node.closest("[data-afx-folder-drop]"):null;
   if(target&&target.getAttribute("data-afx-folder-drop")==="favorites")target=null;
   // Never indicate a possible drop into the folder the effect already occupies.
   if(target){
     var destination=target.getAttribute("data-afx-folder-drop"),effectFolder=null;
     for(var ci=0;ci<customEffects.length;ci++)if(customEffects[ci].id===drag.id){effectFolder=customEffects[ci].folderId||null;break;}
     if((destination==="all"&&!effectFolder)||destination===effectFolder)target=null;
   }
   if(target!==drag.target){
     if(drag.target){drag.target.classList.remove("drop-target");customDropFeedbackSet(drag.target,false);}
     if(target){target.classList.add("drop-target");customDropFeedbackSet(target,true);}
     drag.target=target;
     drag.targetScale=target?.88:1;
     if(!drag.frame)drag.frame=requestAnimationFrame(customDragTick);
   }
 }
 function customDragEnd(ev){
   var drag=customDragState;if(!drag)return;
   if(drag.started){
     customDragIgnoreClickUntil=Date.now()+250;
     var target=drag.target;
     var destination=target?target.getAttribute("data-afx-folder-drop"):null;
     var safe=ev&&ev.clientX>=0&&ev.clientY>=0&&ev.clientX<document.documentElement.clientWidth&&ev.clientY<document.documentElement.clientHeight;
     customDragCancel();
     if(safe&&destination!==null&&(destination==="all"||customFolderById(destination))){
       customMoveEffect(drag.id,destination==="all"?null:destination);
     }
   }else customDragCancel();
 }
 function customBlockNativeDrag(ev){
   if(current!=="custom"||!libraryIsOpen())return;
   var target=ev.target;
   if(target&&target.closest&&(target.closest(".afx-main")||target.closest(".afx-custom-sidebar-tree"))){ev.preventDefault();}
 }

function customBlockBrowserMenu(ev){
  // Capture-phase events never reach button.oncontextmenu when stopImmediatePropagation
  // is called. Route the user's folder command HERE before blocking native CEP menus.
  var folderButton=ev&&ev.target&&ev.target.closest?ev.target.closest('[data-afx-folder-rename]'):null;
  if(folderButton&&libraryIsOpen()&&customSidebarExpanded&&canUseMyEffects()){
    var folderId=folderButton.getAttribute('data-afx-folder-rename');
    if(customFolderById(folderId)){
      ev.preventDefault();ev.stopImmediatePropagation();
      customOpenFolderContext(folderId,ev.clientX,ev.clientY);return false;
    }
  }
  if(ev&&ev.preventDefault)ev.preventDefault();
  if(ev&&ev.stopImmediatePropagation)ev.stopImmediatePropagation();
  return false;
}
 function render(){
   afxSyncV8Header();
   customReleaseVideoPreviews(true);
   releasePreviewVideoDecoders();
   resetPreviewSyncClock();
   syncDistortionSwitch();
   renderCustomFolders();
   if(!libraryIsOpen()){grid.innerHTML="";empty.style.display="none";count.textContent="";syncProfile();return;}
   var arr=filtered();grid.innerHTML="";count.textContent=(current==="custom"&&customFolderView==="all"?customEffects.length:arr.length)+((current==="custom"&&customFolderView==="all"?customEffects.length:arr.length)===1?" effect":" effects");empty.style.display=arr.length?"none":"block";
   document.getElementById("customAdd").style.display=current==="custom"?"inline-flex":"none";
   if(current==="custom"){
     if(!canUseMyEffects()){
       grid.innerHTML="";count.textContent="";empty.style.display="block";empty.textContent="My Effects is available with Aureffx Basic or Pro.";
       syncAutoplayButton();syncProfile();syncCustomAccess();schedulePreviewGeometry();return;
     }
     empty.textContent=customFolderView==="favorites"
       ?customLocale("No favorite effects yet.","Ainda não há efeitos favoritos.")
       :customFolderView.indexOf("folder-")===0
       ?customLocale("This folder is empty. Add an effect or drag one here.","Esta pasta está vazia. Adicione um efeito ou arraste um aqui.")
       :customLocale("No effects outside folders. Add one with + or open a folder on the left.","Nenhum efeito fora das pastas. Adicione com + ou abra uma pasta à esquerda.");
     for(var ci=0;ci<arr.length;ci++){(function(e){
       var c=document.createElement("div");c.className="card custom-card";
       var previewHtml='<div class="preview customPreview'+(e.previewPath?' hasMedia':'')+'">';
       if(e.previewPath){var previewUrl=fsPathToFileUrl(e.previewPath);if(e.previewType==="video")previewHtml+='<video class="customPreviewMedia" src="'+esc(previewUrl)+'" muted loop playsinline preload="metadata"></video>';else previewHtml+='<img class="customPreviewMedia" src="'+esc(previewUrl)+'" alt="">';}
       previewHtml+='<div class="customGlyph">'+(e.type==="ffx"?"FX":"LY")+'</div><span class="customBadge">CUSTOM</span>'
         +'<button class="heart customHeart '+(e.favorite===true?'on':'')+'" type="button" aria-pressed="'+(e.favorite===true?'true':'false')+'" title="'+esc(customLocale("Toggle favorite","Alternar favorito"))+'" aria-label="'+esc(customLocale("Toggle favorite","Alternar favorito"))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.9 2.77 5.61 6.2.9-4.49 4.37 1.06 6.18L12 17.04l-5.54 2.92 1.06-6.18-4.49-4.37 6.2-.9L12 2.9Z"/></svg></button></div>';
       c.innerHTML=previewHtml+'<div class="meta"><span class="name">'+esc(e.name)+'</span><button class="applyBtn" type="button">APPLY</button><button class="customDelete" type="button" title="Delete local effect">×</button></div>';
       c.getElementsByClassName("customHeart")[0].onclick=function(ev){ev.stopPropagation();customToggleFavorite(e.id);};
       c.onmousedown=function(ev){customDragStart(ev,e,c);};
       c.getElementsByClassName("applyBtn")[0].onclick=function(ev){ev.stopPropagation();applyCustom(e);};
       c.getElementsByClassName("customDelete")[0].onclick=function(ev){ev.stopPropagation();removeCustom(e);};
       c.ondblclick=function(ev){if(Date.now()<customDragIgnoreClickUntil)return;if(ev.target.closest&&ev.target.closest(".customDelete,.applyBtn,.customHeart"))return;applyCustom(e);};
       grid.appendChild(c);
       customBindVideoPreview(c.querySelector('video.customPreviewMedia'),c);
     })(arr[ci]);}
     syncAutoplayButton();syncProfile();syncCustomAccess();schedulePreviewGeometry();customRefreshVideoPreviews();return;
   }else{
     empty.textContent=current==="purchases"?"No purchased effects are available for this account yet.":"No effects here yet.";
   }
   for(var i=0;i<arr.length;i++){(function(e){
     var locked=!canUseEffect(e);
     var c=document.createElement("div");c.className="card"+(locked?" locked":"")+(e.accessLevel==="pro"?" pro-card":"");
     var badge=e.exclusive?"":(e.accessLevel==="pro"?(e.basicIncluded?"BASIC":"PRO"):"FREE");
     c.innerHTML='<div class="preview"><div class="previewStage"><img class="previewPoster" width="640" height="360" alt=""><canvas class="previewCanvas" width="640" height="360"></canvas><img class="previewGif" width="640" height="360" alt=""><video class="previewMotion" width="640" height="360" muted loop playsinline preload="none"></video></div>'+(badge?'<span class="proBadge">'+badge+'</span>':'')+(locked?'<span class="lockBadge" aria-label="Locked effect"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="#ffcd66" stroke-width="2.6" stroke-linecap="round"/><rect x="5.5" y="10" width="13" height="10.5" rx="2" fill="#f4b735"/><rect x="7.5" y="12" width="9" height="6.3" rx="1" fill="#ffd568" opacity=".48"/></svg></span>':'')+'<button class="heart '+(isFav(e.id)?'on':'')+'" title="Favorite" type="button" aria-label="Toggle favorite" aria-pressed="'+(isFav(e.id)?'true':'false')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.9 2.77 5.61 6.2.9-4.49 4.37 1.06 6.18L12 17.04l-5.54 2.92 1.06-6.18-4.49-4.37 6.2-.9L12 2.9Z"/></svg></button></div><div class="meta"><span class="name">'+esc(e.name)+'</span><button class="applyBtn" type="button">'+(locked?(e.exclusive?'PURCHASE':badge==='BASIC'?'BASIC':'PRO'):'APPLY')+'</button></div>';
     function runApply(){if(locked){
       if(e.exclusive){setStatus("This effect requires a verified purchase for the current account. Refresh Purchased after authorization.","err");return;}
       if(basicActive())setStatus("This effect requires Aureffx Pro.","err");
       else if(billingIsExpired()&&billingInfo&&billingInfo.renewalUrl)setStatus("Aureffx Effects Pro expired · renew the same key to use "+e.name+".","err");
       else setStatus("Aureffx Basic or Pro is required for this effect.","err");
       promptPaidActivation(e);return;
     }apply(e);}
     c.ondblclick=function(ev){if(String(ev.target.className).indexOf("heart")>=0||String(ev.target.className).indexOf("applyBtn")>=0)return;runApply();};
     var applyButton=c.getElementsByClassName("applyBtn")[0];if(applyButton)applyButton.onclick=function(ev){ev.stopPropagation();runApply();};
     var h=c.getElementsByClassName("heart")[0];h.onclick=function(ev){ev.stopPropagation();var p=favorites.indexOf(e.id);if(p>=0)favorites.splice(p,1);else favorites.push(e.id);saveFavs();render();};
     grid.appendChild(c);
     var img=c.getElementsByClassName("previewPoster")[0],v=c.getElementsByClassName("previewMotion")[0];
     if(v){v._afxEffect=e;v._afxPoster=img;}
     if(e.remote){
       var warm=sessionAssetForEffect(e);
       if(warm)assignPreviewAssets(e,img,v);
     }
     if(!img.getAttribute('src'))previewFallback(v,'Carregando preview…');
     if(v){
       v.muted=true;v.loop=true;v.preload="metadata";
       v.onloadedmetadata=function(){if(autoplay&&previewIsVisible(v)&&!v._afxClockSynced)syncPreviewToClock(v);else if(!autoplay)setPreviewMidFrame(v);};
       v.oncanplay=function(){if(autoplay&&previewIsVisible(v)&&v.paused)playPreview(v);else if(!autoplay)setPreviewMidFrame(v);};
       v.onplaying=function(){startCanvasLoop(v);};
       // During buffering we intentionally keep the last canvas frame visible.
       v.onwaiting=function(){};
       v.onstalled=v.onwaiting;
       v.onerror=function(){stopCanvasLoop(v,false);v.removeAttribute("data-ready");previewFallback(v,'Preview indisponível');try{v.removeAttribute("src");v.load();}catch(e){}};
       v.onpause=function(){stopCanvasLoop(v,false);};
       c.onmouseenter=function(){v._afxHovering=true;/* Avoid background AEP prefetch so Apply keeps AE resources available */if(autoplay)refreshPreviewPlayback(v);else playPreview(v,true);};
       c.onmouseleave=function(){v._afxHovering=false;if(autoplay)refreshPreviewPlayback();else setPreviewMidFrame(v);};
     }
   })(arr[i]);}
   syncAutoplayButton();syncProfile();syncCustomAccess();schedulePreviewGeometry();setTimeout(function(){refreshPreviewPlayback();},100);
 }


 function formatBillingDate(value){try{return value?new Date(value).toLocaleDateString("pt-BR"):"";}catch(e){return "";}}
 function billingRemainingDays(){
   if(!billingInfo)return null;
   if(billingInfo.daysRemaining!=null){var n=Number(billingInfo.daysRemaining);return isFinite(n)?Math.max(0,Math.ceil(n)):null;}
   if(billingInfo.periodEnd){var end=new Date(billingInfo.periodEnd).getTime();if(isFinite(end))return Math.max(0,Math.ceil((end-new Date().getTime())/86400000));}
   return null;
 }
 function billingPeriodLabel(){
   var days=billingRemainingDays();
   if(days==null)return "";
   if(billingIsGrace())return days+" grace "+(days===1?"day":"days")+" left";
   if(billingInfo&&billingInfo.paymentMode==="card_auto")return days+" "+(days===1?"day":"days")+" until renewal";
   return days+" "+(days===1?"day":"days")+" remaining";
 }
 function billingFromLicenseExpiry(value){
   if(!value)return null;
   var end=new Date(value).getTime();if(!isFinite(end))return null;
   var ms=end-new Date().getTime(),days=Math.max(0,Math.ceil(ms/86400000));
   return {state:ms<=0?"expired":(ms<=3*86400000?"expiring":"normal"),daysRemaining:days,periodEnd:value,graceEnd:null,renewalUrl:null,paymentMode:"manual",subscriptionStatus:"license",cancelAtPeriodEnd:false,licenseOnly:true};
 }
 function billingIsExpired(){return !!(billingInfo&&billingInfo.state==="expired");}
 function billingIsGrace(){return !!(billingInfo&&billingInfo.state==="grace");}
 function trustedRenewalUrl(value){
   try{
     if(!value)return "";
     var u=urlMod.parse(String(value));
     var host=String(u.hostname||"").toLowerCase();
     if(u.protocol!=="https:"||(host!=="aureffx.com"&&host!=="www.aureffx.com"))return "";
     if(String(u.pathname||"").indexOf("/effects/renew")!==0)return "";
     return String(value);
   }catch(e){return "";}
 }
 function openExternal(value){
   var target=String(value||"").trim();
   if(!target)return false;
   try{
     if(window.__adobe_cep__&&window.__adobe_cep__.openURLInDefaultBrowser){
       var direct=window.__adobe_cep__.openURLInDefaultBrowser(target);
       if(direct!==false)return true;
     }
   }catch(e){}
   try{
     if(cs.openURLInDefaultBrowser){
       var viaCs=cs.openURLInDefaultBrowser(target);
       if(viaCs!==false)return true;
     }
   }catch(e2){}
   try{
     if(nodeOK&&childProcess){
       if(process.platform==="win32")childProcess.execFile("cmd.exe",["/d","/s","/c","start","",target],{windowsHide:true});
       else if(process.platform==="darwin")childProcess.execFile("open",[target]);
       else childProcess.execFile("xdg-open",[target]);
       return true;
     }
   }catch(e3){}
   try{var w=window.open(target,"_blank");return !!w;}catch(e4){}
   return false;
 }
 function syncBillingBanner(){
   var banner=document.getElementById("billingBanner"),title=document.getElementById("billingTitle"),sub=document.getElementById("billingSub"),btn=document.getElementById("billingRenew");
   if(!banner||!title||!sub||!btn)return;
   banner.className="billingBanner";btn.style.display="none";
   if(!billingInfo||billingInfo.state==="normal")return;
   var days=Math.max(0,Number(billingInfo.daysRemaining||0)),isCard=billingInfo.paymentMode==="card_auto",renewUrl=trustedRenewalUrl(billingInfo.renewalUrl);
   btn.textContent="Renew Pro";
   if(billingInfo.state==="expiring"){
     if(isCard){
       title.textContent=days<=1?"Aureffx Pro ends tomorrow":"Aureffx Pro ends in "+days+" days";
       sub.textContent=billingInfo.cancelAtPeriodEnd?"Your card subscription is set to end after the paid period.":"Your card subscription needs attention.";
     }else{
       title.textContent=days<=1?"Aureffx Pro expires tomorrow":"Aureffx Pro expires in "+days+" days";
       sub.textContent="Renew to keep the same key.";
     }
   }else if(billingInfo.state==="grace"){
     banner.className="billingBanner grace";
     if(isCard){
       title.textContent=days<=1?"Last grace day for card renewal":"Card renewal pending · "+days+" days of grace left";
       sub.textContent="Pro stays active during grace while automatic payment is retried.";
     }else{
       title.textContent=days>=3?"Renewal due · 3-day grace started":(days<=1?"Last grace day · renew now":"Pro grace period · "+days+" days left");
       sub.textContent="Renew to keep the same key and Pro access.";
     }
   }else if(billingInfo.state==="expired"){
     banner.className="billingBanner expired";
     title.textContent="Aureffx Pro expired";     sub.textContent=isCard?"Automatic card renewal was not completed.":"Renew to reactivate the same key.";
   }else return;
   if(!isCard&&renewUrl){billingInfo.renewalUrl=renewUrl;btn.style.display="block";}
   banner.className+=(banner.className.indexOf("show")<0?" show":"");
 }
 function openRenewal(){
   var u=billingInfo?trustedRenewalUrl(billingInfo.renewalUrl):"";
   if(!u){setStatus("A secure renewal link is not available yet.","err");return;}
   if(!openExternal(u))setStatus("Could not open the renewal page.","err");
 }
 function syncLicenseModal(){
   var kicker=document.getElementById("licenseKicker"),title=document.getElementById("licenseTitle"),copy=document.getElementById("licenseCopy"),fields=document.getElementById("licenseActivationFields"),renew=document.getElementById("licenseRenewBtn"),state=document.getElementById("licenseState"),msg=document.getElementById("licenseMessage");
   if(!title||!copy||!fields||!renew||!state)return;
   fields.style.display="block";renew.className="licenseActivate licenseRenew";state.className="licenseState";state.innerHTML="";
   var expired=billingIsExpired(),reconnectNeeded=paidActive()&&!refreshToken;
   if(!hasValidatedPanelSession()){
     if(kicker)kicker.textContent="ACCESS";
     title.textContent="AFX Effects";
     copy.textContent="Enter your license key to activate this device.";
     fields.style.display="block";
     renew.className="licenseActivate licenseRenew";
   }else if(paidActive()&&expired){
     if(kicker)kicker.textContent=accessPlan==="basic"?"Aureffx Effects Basic":"Aureffx Effects Pro";
     title.textContent=accessPlan==="basic"?"Renew Effects Basic":"Renew Effects Pro";
     copy.textContent="Your library stays visible, but every paid Apply is validated online. Renew the same subscription/key to apply paid effects again.";
     fields.style.display="none";state.className="licenseState show";
     state.innerHTML="<strong>Library visibility is preserved.</strong><br>Paid effects remain blocked until the server confirms active access.";
     var expiredRenew=billingInfo?trustedRenewalUrl(billingInfo.renewalUrl):"";
     if(expiredRenew){renew.className="licenseActivate licenseRenew show";renew.textContent=accessPlan==="basic"?"Renew Basic":"Renew Pro";}
   }else if(paidActive()){
     if(kicker)kicker.textContent=accessPlan==="basic"?"Aureffx Effects Basic":"Aureffx Effects Pro";
     if(reconnectNeeded){
       title.textContent=accessPlan==="basic"?"Reconnect Effects Basic":"Reconnect Effects Pro";
       copy.textContent="This installation remembers your paid plan, but its online session needs to be restored. Enter the same key; the device identity is preserved so this does not create a second device on the same PC.";
       fields.style.display="block";state.className="licenseState show";
       state.innerHTML="<strong>Same device recovery</strong> · your library stays visible while Apply remains protected by online validation.";
     }else if(accessPlan==="basic"){
       title.textContent="Effects Basic is active";
       copy.textContent="This device is activated for Aureffx Effects Basic. Paid Apply is revalidated online before protected effects are used.";
       fields.style.display="none";state.className="licenseState show";
       var basicLabel=billingPeriodLabel();
       state.innerHTML="<strong>Account</strong> · "+esc(licenseEmail||"Basic license")+(basicLabel?"<br><strong>Time remaining</strong> · "+esc(basicLabel):"<br><strong>Access</strong> · Basic active");
     }else{
       title.textContent=billingIsGrace()?"Effects Pro · Grace period":"Effects Pro is active";
       copy.textContent=billingIsGrace()?"Your Pro access is still active during the grace period. Renew to avoid interruption.":"This device is activated for Aureffx Effects Pro. Paid Apply is revalidated online before protected effects are used.";
       fields.style.display="none";state.className="licenseState show";
       var period=billingInfo&&billingInfo.periodEnd?formatBillingDate(billingInfo.periodEnd):"",remainingLabel=billingPeriodLabel();
       state.innerHTML="<strong>Account</strong> · "+esc(licenseEmail||"Pro subscription")+(remainingLabel?"<br><strong>Time remaining</strong> · "+esc(remainingLabel):"<br><strong>Access</strong> · No expiry date set")+(period?"<br><strong>Paid through</strong> · "+esc(period):"");
       if(billingInfo&&billingInfo.paymentMode==="pix_manual"&&trustedRenewalUrl(billingInfo.renewalUrl)){renew.className="licenseActivate licenseRenew show";renew.textContent="Renew Pro";}
     }
   }else{
     if(kicker)kicker.textContent="Aureffx Effects";
     title.textContent="Activate Aureffx";
     copy.textContent="Paste your Aureffx Basic or Pro activation key. Basic unlocks My Effects and selected Pro effects; Pro unlocks the complete library.";
   }
   if(msg&&msg.className.indexOf("err")<0)msg.textContent="";
 }
 // Keep two distinct server-issued credentials. Never interpret a cached
 // plan label, customer email or possession of the shared Free key as a session.
 function afxStoreIncludedFreeSession(data){
   if(!data||data.productId!==PRODUCT_ID)return;
   var email=String(data.customerEmail||"").trim().toLowerCase();
   if(!email)return;
   if(includedFreeEmail&&includedFreeEmail!==email){
     includedFreeRefreshToken="";includedFreeEmail="";
     saveText(INCLUDED_FREE_REFRESH_KEY,"");saveText(INCLUDED_FREE_EMAIL_KEY,"");
   }
   var candidate=data.plan==="free"?data:(data.includedFree&&data.includedFree.status==="active"?data.includedFree.session:null);
   if(!candidate||candidate.productId!==PRODUCT_ID||candidate.plan!=="free"||
      String(candidate.customerEmail||"").trim().toLowerCase()!==email||
      typeof candidate.refreshToken!=="string"||candidate.refreshToken.length<30)return;
   includedFreeRefreshToken=candidate.refreshToken;
   includedFreeEmail=email;
   saveText(INCLUDED_FREE_REFRESH_KEY,includedFreeRefreshToken);
   saveText(INCLUDED_FREE_EMAIL_KEY,includedFreeEmail);
 }
 // Only an authenticated Free refresh response can restore Free after paid expiry.
 // This never performs a shared-key claim or bypasses the Free device limit.
 function afxTryExpiredPaidToFree(done){
   var email=String(licenseEmail||"").trim().toLowerCase();
   if(!includedFreeRefreshToken||!email||includedFreeEmail!==email){done(false);return;}
   // A response from the old account must never restore access after logout,
   // another activation, token rotation, or a change of device.
   var expectedEpoch=exclusiveAuthEpoch,expectedPaidRefresh=refreshToken;
   var expectedDeviceId=deviceId,expectedFreeRefresh=includedFreeRefreshToken;
   apiJSON("POST","/api/panel/free/refresh",{
     productId:PRODUCT_ID,deviceId:expectedDeviceId,refreshToken:expectedFreeRefresh
   },null,function(err,data,code){
     if(expectedEpoch!==exclusiveAuthEpoch||expectedPaidRefresh!==refreshToken||
        expectedDeviceId!==deviceId||expectedFreeRefresh!==includedFreeRefreshToken||
        email!==String(licenseEmail||"").trim().toLowerCase()){
       done(false);return;
     }
     if(err){
       if(code===401||code===403){
         includedFreeRefreshToken="";includedFreeEmail="";
         saveText(INCLUDED_FREE_REFRESH_KEY,"");saveText(INCLUDED_FREE_EMAIL_KEY,"");
         persistDurableSession();
       }
       done(false);return;
     }
     if(!data||data.ok!==true||data.plan!=="free"||data.productId!==PRODUCT_ID||
        String(data.customerEmail||"").trim().toLowerCase()!==email||!setSession(data)){
       done(false);return;
     }
     clearPaidTemplateCache();
     setStatus("Basic/Pro expired · independent Free access restored.","ok");
     loadCatalog();done(true);
   });
 }
  function setSession(data){
     if((licenseEmail&&data&&data.customerEmail&&String(licenseEmail).toLowerCase()!==String(data.customerEmail).toLowerCase())||
        (sessionServerVerified&&data&&data.plan&&data.plan!==accessPlan)){
       exclusiveAuthEpoch++;previewLoadWaiters={};
       purchasedCatalogValidatedAt=0;purchasedCatalogLastRequestAt=0;
       effects=effects.filter(function(e){return !e.exclusive;});sessionPreviewAssets={};
      clearExclusivePreviewCache();
    }
    if(refreshRetryTimer){clearTimeout(refreshRetryTimer);refreshRetryTimer=null;}
   var ttl=Number(data&&data.expiresIn);
   if(!data||data.ok!==true||typeof data.token!=="string"||data.token.length<30||
      data.productId!==PRODUCT_ID||(data.plan!=="free"&&data.plan!=="basic"&&data.plan!=="pro")||
      !isFinite(ttl)||ttl<=3||ttl>86400){
     sessionServerVerified=false;syncLicenseGate();return false;
   }
   // Drop private paid templates when switching from paid to Free through
   // any login route, not only through the expired-subscription fallback.
   if(paidActive()&&data.plan==="free")clearPaidTemplateCache();
   afxStoreIncludedFreeSession(data);
   afxSessionRevision++;
   accessToken=String(data.token);accessExpiresAt=Date.now()+ttl*1000;
   accessPlan=data.plan;proActive=accessPlan==="pro";
   sessionServerVerified=true;
   workspacePreviouslyValidated=true;
   billingInfo=data.billing||billingFromLicenseExpiry(data.licenseExpiresAt)||null;
   syncLicenseGate();syncBillingBanner();
   saveText(PLAN_KEY,accessPlan);saveStoredBilling(billingInfo);
   if(data.refreshToken){refreshToken=String(data.refreshToken);durableRefreshFallback="";saveText(REFRESH_KEY,refreshToken);saveText("aureffx-refresh-token","");}
   if(data.customerEmail){licenseEmail=String(data.customerEmail);saveText(EMAIL_KEY,licenseEmail);saveText("aureffx-license-email","");}
   persistDurableSession();if(paidActive())markPaidApplyWindow();syncProfile();syncLicenseModal();render();retryPendingCustomUploads();return true;
 }
  function clearSession(clearRefresh,clearEntitlement){
   afxSessionRevision++;
     exclusiveAuthEpoch++;previewLoadWaiters={};
     purchasedCatalogValidatedAt=0;purchasedCatalogLastRequestAt=0;
     effects=effects.filter(function(e){return !e.exclusive;});sessionPreviewAssets={};
    clearExclusivePreviewCache();
    sessionServerVerified=false;
   accessToken="";accessExpiresAt=0;invalidatePaidApplyWindow();
   if(clearEntitlement){accessPlan="free";proActive=false;billingInfo=null;saveText(PLAN_KEY,"");saveStoredBilling(null);}
   else proActive=accessPlan==="pro";
   if(clearRefresh){refreshToken="";licenseEmail="";saveText(REFRESH_KEY,"");saveText(EMAIL_KEY,"");saveText("aureffx-refresh-token","");saveText("aureffx-license-email","");
     includedFreeRefreshToken="";includedFreeEmail="";saveText(INCLUDED_FREE_REFRESH_KEY,"");saveText(INCLUDED_FREE_EMAIL_KEY,"");}
   persistDurableSession();syncLicenseGate();syncBillingBanner();syncProfile();syncLicenseModal();render();
 }
 function completeRefresh(ok){
   refreshInFlight=false;
   var waiters=refreshWaiters.slice(0);refreshWaiters=[];
   for(var i=0;i<waiters.length;i++)try{waiters[i](ok);}catch(e){}
 }
 function ensureSession(done,forceRevalidate){
   done=done||function(){};
   if(!forceRevalidate&&hasValidatedPanelSession()&&new Date().getTime()<accessExpiresAt-15000){done(true);return;}
   if(!refreshToken){sessionServerVerified=false;accessToken="";accessExpiresAt=0;syncLicenseGate();syncProfile();syncLicenseModal();render();done(false);return;}
   if(refreshInFlight){refreshWaiters.push(done);return;}
   refreshInFlight=true;refreshWaiters=[done];
   var sentRefreshToken=refreshToken;
   var sentSessionRevision=afxSessionRevision,sentDeviceId=deviceId;
   var refreshPayload={productId:PRODUCT_ID,deviceId:deviceId,refreshToken:sentRefreshToken};
   if(accessPlan!=="free"&&afxNativePaidDeviceHash)refreshPayload.nativeDeviceHash=afxNativePaidDeviceHash;
   apiJSON("POST",accessPlan==="free"?"/api/panel/free/refresh":"/api/panel/refresh",refreshPayload,null,function(err,data,statusCode){
     if(sentSessionRevision!==afxSessionRevision||refreshToken!==sentRefreshToken||deviceId!==sentDeviceId){
       completeRefresh(false);return;
     }
     if(err){
       if(statusCode===409&&data&&data.code==="SESSION_ROTATED"){
         var storedRefresh=loadText(REFRESH_KEY)||loadText("aureffx-refresh-token");
         if(storedRefresh&&storedRefresh!==sentRefreshToken){
           refreshToken=storedRefresh;refreshRotationRetryCount=0;
           var retryWaiters=refreshWaiters.slice(0);
           refreshInFlight=false;refreshWaiters=[];
           for(var rw=0;rw<retryWaiters.length;rw++)ensureSession(retryWaiters[rw],true);
           return;
         }
         if(refreshRotationRetryCount<5){
           refreshRotationRetryCount++;
           var rotatedWaiters=refreshWaiters.slice(0),rotationDelay=Math.min(1200,200*refreshRotationRetryCount);
           refreshInFlight=false;refreshWaiters=[];
           if(rotationRetryTimer)clearTimeout(rotationRetryTimer);
           rotationRetryTimer=setTimeout(function(){
             rotationRetryTimer=null;
             var latestRefresh=loadText(REFRESH_KEY)||loadText("aureffx-refresh-token");
             if(latestRefresh&&latestRefresh!==sentRefreshToken)refreshToken=latestRefresh;
             for(var rr=0;rr<rotatedWaiters.length;rr++)ensureSession(rotatedWaiters[rr],true);
           },rotationDelay);
           return;
         }
       }
       if(data&&data.billing&&data.billing.state==="expired"){
         billingInfo=data.billing;accessToken="";accessExpiresAt=0;
         if(data.plan==="basic"||data.plan==="pro"){accessPlan=data.plan;proActive=accessPlan==="pro";saveText(PLAN_KEY,accessPlan);}
         saveStoredBilling(billingInfo);persistDurableSession();
         afxTryExpiredPaidToFree(function(restored){
           if(!restored){syncBillingBanner();syncProfile();syncLicenseModal();render();}
           completeRefresh(restored);
         });
         return;
       }
       var authCode=data&&data.code?String(data.code):"";
       if(authCode==="INVALID_SESSION"&&durableRefreshFallback&&durableRefreshFallback!==sentRefreshToken){
         var fallbackWaiters=refreshWaiters.slice(0);
         refreshToken=durableRefreshFallback;durableRefreshFallback="";saveText(REFRESH_KEY,refreshToken);
         refreshInFlight=false;refreshWaiters=[];
         for(var fw=0;fw<fallbackWaiters.length;fw++)ensureSession(fallbackWaiters[fw],true);
         return;
       }
       var definitiveAuthFailure=authCode==="INVALID_SESSION"||authCode==="LICENSE_INVALID"||authCode==="PLAN_MISMATCH"||authCode==="LICENSE_INACTIVE"||authCode==="DEVICE_UNAUTHORIZED";
       if((statusCode===401||statusCode===403)&&definitiveAuthFailure){
         clearPaidTemplateCache();clearSession(true,true);refreshRotationRetryCount=0;setStatus("Aureffx paid session is no longer authorized.","err");completeRefresh(false);return;
       }
       if(data&&data.billing)billingInfo=data.billing;
       // Temporary network/backend failures must never make a valid Pro/Basic
       // session visually fall back to Free or erase the refresh token. Keep the
       // last verified entitlement while reconnecting; protected downloads still
       // require a valid access token from the server.
       syncLicenseGate();syncBillingBanner();syncProfile();syncLicenseModal();render();
       setStatus(paidActive()?"Temporary connection issue · keeping your Aureffx license while reconnecting...":"Connection unavailable · Aureffx will retry automatically.","err");
       if(!refreshRetryTimer){refreshRetryTimer=setTimeout(function(){refreshRetryTimer=null;if(refreshToken)ensureSession(function(){},true);},3000);}
       completeRefresh(false);return;
     }
     refreshRotationRetryCount=0;
     completeRefresh(setSession(data));
   });
 }
 function isSharedFreeKeyCandidate(key){return /^AUR-FRE-/i.test(String(key||"").trim());}
 function syncFreeActivationEmail(){
   var field=document.getElementById("licenseFreeEmailInput"),hint=document.getElementById("licenseFreeEmailHint"),input=document.getElementById("licenseKeyInput");
   if(!field||!input)return;
   var free=isSharedFreeKeyCandidate(input.value);
   field.style.display=free?"block":"none";
   if(hint)hint.style.display=free?"block":"none";
   if(free&&hint){
     var lang=document.getElementById("afxV10Language"),pt=lang&&lang.value==="pt";
     hint.textContent=pt?"E-MAIL PARA O FREE":"FREE EMAIL";
   }
 }

 // DEV14: transfer is offered only after the server explicitly reports
 // FREE_DEVICE_TRANSFER_REQUIRED. The shared Free key is never persisted.
 function afxFreeTransferPanel(visible){
   var box=document.getElementById("afxFreeTransferPanel");
   if(box)box.style.display=visible?"block":"none";
   if(!visible){
     var code=document.getElementById("afxFreeTransferCode");
     var answer=document.getElementById("afxFreeTransferMessage");
     if(code){code.value="";code.style.display="none";code.removeAttribute("data-expected-email");}
     var verify=document.getElementById("afxFreeTransferVerify");
     if(verify)verify.style.display="none";
     if(answer)answer.textContent="";
   }
 }
 function afxFreeTransferAction(action){
   var secret=document.getElementById("licenseKeyInput"),mail=document.getElementById("licenseFreeEmailInput"),
     codeField=document.getElementById("afxFreeTransferCode"),send=document.getElementById("afxFreeTransferSend"),
     confirm=document.getElementById("afxFreeTransferVerify"),message=document.getElementById("afxFreeTransferMessage");
   if(!secret||!mail||!message||!send||!confirm||!codeField)return;
   var key=String(secret.value||"").trim(),email=String(mail.value||"").trim().toLowerCase(),
     code=String(codeField.value||"").replace(/[^0-9]/g,"").slice(0,8);
   if(!isSharedFreeKeyCandidate(key)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
     message.textContent="Enter your Free key and registered email first.";return;
   }
   if(action==="verify"&&code.length!==8){message.textContent="Enter the 8-digit email code.";return;}
   if(action==="verify"&&String(codeField.getAttribute("data-expected-email")||"")!==email){
     message.textContent="Email changed. Request a new verification code for this address.";return;
   }
   send.disabled=true;confirm.disabled=true;
   message.textContent=action==="request"?"Checking the registered mailbox...":"Checking code...";
   var rev=afxSessionRevision,dev=deviceId;
   apiJSON("POST","/api/panel/free/transfer",{
     productId:PRODUCT_ID,action:action,licenseKey:key,email:email,deviceId:dev,
     ...(action==="verify"?{code:code}:{})
   },null,function(err,data){
     send.disabled=false;confirm.disabled=false;
     if(rev!==afxSessionRevision||dev!==deviceId||
        email!==String(mail.value||"").trim().toLowerCase()||
        key!==String(secret.value||"").trim())return;
     if(err){message.textContent=String(err);return;}
     if(action==="request"){
       codeField.setAttribute("data-expected-email",email);
       codeField.style.display="block";confirm.style.display="block";
       message.textContent="If this email is registered, check your inbox for the 8-digit code (valid 10 minutes). Do not share it.";
       return;
     }
     if(!setSession(data)){
       message.textContent="The server did not return a valid Free session.";return;
     }
     afxFreeTransferPanel(false);secret.value="";codeField.value="";
     loadCatalog();setStatus("Free email verified. This device is now authorized.","ok");
     setTimeout(closeLicenseModal,650);
   });
 }
 function activateLicense(){
   var input=document.getElementById("licenseKeyInput"),btn=document.getElementById("activateLicenseBtn"),msg=document.getElementById("licenseMessage");
   afxFreeTransferPanel(false);
   var key=(input.value||"").replace(/^\s+|\s+$/g,"");
   if(isSharedFreeKeyCandidate(key)){
     syncFreeActivationEmail();
     var freeEmailInput=document.getElementById("licenseFreeEmailInput");
     var email=String(freeEmailInput&&freeEmailInput.value||"").trim().toLowerCase();
     var lang=document.getElementById("afxV10Language"),locale=lang&&lang.value==="pt"?"pt":"en";
     if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)){
       msg.textContent=locale==="pt"?"Informe seu e-mail para cadastrar a chave Free.":"Enter your email to register this Free key.";
       msg.className="licenseMsg err";if(freeEmailInput)freeEmailInput.focus();return;
     }
     btn.disabled=true;msg.textContent=locale==="pt"?"Ativando o Free...":"Activating Free...";msg.className="licenseMsg";
     // A Free key never enters the paid activation endpoint or local credential store.
     var freeClaimRevision=afxSessionRevision,freeClaimDevice=deviceId;
     apiJSON("POST","/api/panel/free/claim",{productId:PRODUCT_ID,licenseKey:key,email:email,locale:locale,deviceId:deviceId},null,function(err,data){
       if(freeClaimRevision!==afxSessionRevision||freeClaimDevice!==deviceId){btn.disabled=false;return;}
       btn.disabled=false;syncLicenseGate();
       if(err){
         if(data&&data.code==="FREE_DEVICE_TRANSFER_REQUIRED")afxFreeTransferPanel(true);
         msg.textContent=String(err);msg.className="licenseMsg err";return;
       }
       if(!setSession(data)){
         msg.textContent=locale==="pt"?"O servidor não retornou uma sessão Free válida.":"The server did not return a valid Free session.";
         msg.className="licenseMsg err";return;
       }
       input.value="";
       loadCatalog();
       msg.textContent=locale==="pt"?"Free ativado! E-mail cadastrado.":"Free activated! Email registered.";
       msg.className="licenseMsg ok";
       setStatus(locale==="pt"?"Aureffx Free ativado.":"Aureffx Free activated.","ok");
       setTimeout(closeLicenseModal,650);
     });
     return;
   }
   if(key.length<20){msg.textContent="Enter a valid Aureffx key.";msg.className="licenseMsg err";return;}
   btn.disabled=true;msg.textContent="Activating...";msg.className="licenseMsg";
   var loginPaidRevision=afxSessionRevision,loginPaidDevice=deviceId;
   apiJSON("POST","/api/panel/activate",afxPaidActivationRequest(key),null,function(err,data,statusCode){
     if(loginPaidRevision!==afxSessionRevision||loginPaidDevice!==deviceId){btn.disabled=false;return;}
     btn.disabled=false;
     if(err){
       if(data&&data.billing){billingInfo=data.billing;syncBillingBanner();syncProfile();syncLicenseModal();}
       msg.textContent=(billingIsExpired()&&billingInfo&&billingInfo.renewalUrl)?"This subscription expired. Renew the same key to restore Pro.":err;msg.className="licenseMsg err";return;
     }
     if(!setSession(data)){msg.textContent="This key does not belong to this Aureffx product.";msg.className="licenseMsg err";return;}
     input.value="";loadCatalog();msg.textContent=(accessPlan==="basic"?"Aureffx Effects Basic":"Aureffx Effects Pro")+" activated on this device.";msg.className="licenseMsg ok";setStatus((accessPlan==="basic"?"Aureffx Basic":"Aureffx Pro")+" activated.","ok");setTimeout(closeLicenseModal,650);
   });
 }
  function exclusiveProofMessage(message,error){
    var status=document.getElementById("exclusiveProofNotice");if(!status)return;
    status.textContent=message||"";status.style.color=error?"var(--err)":"var(--accent)";
  }
  var afxExclusiveProofBusy=false;
  function exclusiveProofAction(action){
    if(!AFX_PURCHASED_EMAIL_PROOF_ENABLED||afxExclusiveProofBusy)return;
    if(!hasValidatedPanelSession()||!accessToken){
      exclusiveProofMessage("Sign in to access your purchased effects.",true);return;
    }
    // Basic/Pro purchases are authorized using the email on the active paid
    // license. A Free key or a separate mailbox challenge is not required.
    if(accessPlan==="basic"||accessPlan==="pro"){
      exclusiveProofMessage("Purchased effects use your subscription email. Refreshing purchases...",false);
      loadCatalog();return;
    }
    if(accessPlan!=="free"){
      exclusiveProofMessage("A verified account is required.",true);return;
    }
    var codeNode=document.getElementById("exclusiveProofCode"),code=String(codeNode&&codeNode.value||"").trim();
    if(action==="verify"&&!/^[0-9]{8}$/.test(code)){
      exclusiveProofMessage("Enter the 8-digit code sent to your email.",true);return;
    }
    // An old verification response must never unlock a new login/device/account.
    var expectedEpoch=exclusiveAuthEpoch,expectedRevision=afxSessionRevision;
    var expectedDevice=deviceId,expectedToken=accessToken,expectedEmail=licenseEmail;
    var sendButton=document.getElementById("exclusiveProofRequest");
    var verifyButton=document.getElementById("exclusiveProofVerify");
    afxExclusiveProofBusy=true;
    if(sendButton)sendButton.disabled=true;
    if(verifyButton)verifyButton.disabled=true;
    exclusiveProofMessage(action==="request"?"Requesting verification code...":"Verifying email...",false);
    apiJSON("POST","/api/panel/exclusive-email",{action:action,deviceId:expectedDevice,code:code},expectedToken,function(err,data){
      afxExclusiveProofBusy=false;
      if(sendButton)sendButton.disabled=false;
      if(verifyButton)verifyButton.disabled=false;
      if(expectedEpoch!==exclusiveAuthEpoch||expectedRevision!==afxSessionRevision||
         expectedDevice!==deviceId||expectedToken!==accessToken||
         expectedEmail!==licenseEmail||accessPlan!=="free"||!hasValidatedPanelSession())return;
      if(err){exclusiveProofMessage(err,true);return;}
      if(action==="request"){
        exclusiveProofMessage("If your registered email owns an avulso, check your inbox for its 8-digit code. Only one request is allowed every 5 minutes.",false);
        return;
      }
      if(data&&data.verified===true){
        exclusiveProofMessage("Email confirmed for this device. Refreshing Purchased...",false);
        if(codeNode)codeNode.value="";
        // Always rely on a fresh server-signed catalog after verification.
        loadCatalog();
      }else exclusiveProofMessage("Code invalid or expired.",true);
    });
  }
  function syncProfile(){
   var plan=document.getElementById("profilePlan"),account=document.getElementById("profileAccount"),activate=document.getElementById("profileActivate"),manage=document.getElementById("profileManage");
   var expired=billingIsExpired(),reconnectNeeded=paidActive()&&!refreshToken;
   if(plan){
     if(accessPlan==="basic")plan.textContent="Aureffx Effects Basic"+(expired?" · Expired":reconnectNeeded?" · Reconnect":"");
     else if(accessPlan==="pro")plan.textContent="Aureffx Effects Pro"+(expired?" · Expired":billingIsGrace()?" · Grace":reconnectNeeded?" · Reconnect":"");
     else plan.textContent="Aureffx Effects Free";
   }
   if(account){
     if(paidActive()&&expired){account.textContent="Library visible · paid Apply requires renewal";account.style.display="block";}
     else if(reconnectNeeded){account.textContent="Library visible · reconnect before paid Apply";account.style.display="block";}
     else if(accessPlan==="basic"){var basicRemaining=billingPeriodLabel();account.textContent=basicRemaining||"Basic active";account.style.display="block";}
     else if(accessPlan==="pro"){
       var remainingLabel=billingPeriodLabel();
       account.textContent=billingIsGrace()?(remainingLabel||"Grace period active"):(remainingLabel||"Pro active · no expiry date");
       account.style.display="block";
     }else{account.textContent="";account.style.display="none";}
     account.className="pplan"+(paidActive()?" pro":"");
   }
   if(activate)activate.textContent=expired&&billingInfo&&billingInfo.renewalUrl?(accessPlan==="basic"?"Renew Effects Basic":"Renew Effects Pro"):reconnectNeeded?"Reconnect Aureffx":(accessPlan==="basic"?"View Basic subscription":accessPlan==="pro"?"View Pro subscription":"Activate Aureffx");
   if(manage){
     var canManage=paidActive();
     manage.style.display=canManage?"block":"none";
     var label=manage.getElementsByTagName("span")[0];
     if(label)label.textContent="Manage subscription";
   }
    var ex=document.getElementById("profileExclusiveProof"),proofBox=document.getElementById("exclusiveProofBox");
    if(ex)ex.style.display=AFX_PURCHASED_EMAIL_PROOF_ENABLED&&accessPlan==="free"&&hasValidatedPanelSession()?"block":"none";
    if(proofBox&&(!AFX_PURCHASED_EMAIL_PROOF_ENABLED||accessPlan!=="free"||!hasValidatedPanelSession())){
      proofBox.style.display="none";
      var proofCode=document.getElementById("exclusiveProofCode");if(proofCode)proofCode.value="";
      var proofNotice=document.getElementById("exclusiveProofNotice");if(proofNotice)proofNotice.textContent="";
    }
    syncCustomAccess();
  }
  function openSubscriptionManager(){
   var profile=document.getElementById("profile");if(profile)profile.classList.remove("open");
   if(!billingInfo){openExternal("https://aureffx.com/account");return;}
   if(billingInfo.paymentMode!=="card_auto"){
     var renew=trustedRenewalUrl(billingInfo.renewalUrl);
     if(renew&&billingIsExpired()){openExternal(renew);return;}
     openExternal("https://aureffx.com/account");return;
   }
   if(!paidActive()){openExternal("https://aureffx.com/account");return;}
   setStatus("Opening secure subscription management...");
   ensureSession(function(ok){
     if(!ok||!accessToken){setStatus("Could not validate the subscription session.","err");openExternal("https://aureffx.com/account");return;}
     apiJSON("POST","/api/panel/billing/portal",{productId:PRODUCT_ID,deviceId:deviceId},accessToken,function(err,data){
       if(err||!data||!data.url){setStatus(err||"Could not open subscription management.","err");openExternal("https://aureffx.com/account");return;}
       if(openExternal(String(data.url))){setStatus("Subscription management opened in your browser.","ok");}
       else setStatus("Could not open the subscription page.","err");
     });
   },true);
 }
 // REV65: activation of a paid plan from Free must never reuse the opaque
 // first-login gate. The original modal is kept for unauthenticated sessions.
 var afx65UpgradeBusy=false,afx65PreviousFocus=null,afx65UpgradeRequestedEffect=null;
 function afx65Lang(){var n=document.getElementById("afxV10Language");return n&&n.value==="pt"?"pt":"en";}
 function afx65ShowMessage(value,kind){
   var n=document.getElementById("afx65UpgradeMessage");if(!n)return;
   n.textContent=value||"";n.className="afx65UpgradeMessage"+(kind?" "+kind:"");
 }
 function afx65SyncUpgradeCopy(){
   var pt=afx65Lang()==="pt",basic=accessPlan==="basic",effect=afx65UpgradeRequestedEffect;
   var requiredPro=effect&&effect.accessLevel==="pro"&&!effect.basicIncluded;
   var title=document.getElementById("afx65UpgradeTitle"),description=document.getElementById("afx65UpgradeDescription");
   document.getElementById("afx65UpgradeKicker").textContent=pt?"ATIVAÇÃO DE ASSINATURA":"SUBSCRIPTION ACTIVATION";
   title.textContent=basic?(pt?"Ativar Effects Pro":"Activate Effects Pro"):(pt?"Ativar Basic ou Pro":"Activate Basic or Pro");
   description.textContent=requiredPro?(pt?"Este efeito precisa de uma assinatura Pro. Ative sua chave sem sair do painel.":"This effect requires Pro. Activate your key without leaving the panel.")
     :(pt?"Insira sua chave Basic ou Pro para desbloquear os efeitos da sua assinatura.":"Enter your Basic or Pro key to unlock your subscription effects.");
   document.getElementById("afx65UpgradeCurrent").textContent=basic?(pt?"Seu Basic continua ativo":"Your Basic access stays active"):(pt?"Seu acesso Free continuará ativo":"Your Free access stays active");
   document.getElementById("afx65UpgradeLabel").textContent=pt?"CHAVE DE ASSINATURA BASIC / PRO":"BASIC / PRO LICENSE KEY";
   document.getElementById("afx65UpgradeKey").placeholder=pt?"Digite sua chave Basic ou Pro":"Enter your Basic or Pro key";
   document.getElementById("afx65UpgradeSubmit").firstChild.nodeValue=pt?"ATIVAR CHAVE ":"ACTIVATE KEY ";
   document.getElementById("afx65UpgradeCancel").textContent=pt?"Cancelar — continuar no painel":"Cancel — stay in the panel";
 }
 function afx65OpenUpgrade(effect){
   var m=document.getElementById("afx65UpgradeModal");if(!m||afx65UpgradeBusy)return;
   afx65UpgradeRequestedEffect=effect||null;afx65PreviousFocus=document.activeElement;
   afx65SyncUpgradeCopy();afx65ShowMessage("");
   var field=document.getElementById("afx65UpgradeKey");field.value="";field.type="password";
   var reveal=document.getElementById("afx65UpgradeReveal");reveal.setAttribute("aria-pressed","false");
   m.classList.add("open");m.setAttribute("aria-hidden","false");
   var profile=document.getElementById("profile");if(profile)profile.classList.remove("open");
   field.focus();
 }
 function afx65CloseUpgrade(){
   if(afx65UpgradeBusy)return;
   var m=document.getElementById("afx65UpgradeModal");if(!m)return;
   m.classList.remove("open");m.setAttribute("aria-hidden","true");
   document.getElementById("afx65UpgradeKey").value="";
   afx65UpgradeRequestedEffect=null;afx65ShowMessage("");
   if(afx65PreviousFocus&&typeof afx65PreviousFocus.focus==="function")try{afx65PreviousFocus.focus();}catch(ignore){}
   afx65PreviousFocus=null;
 }
 function afx65OpenFirstLogin(){var m=document.getElementById("licenseModal");syncLicenseModal();if(m)m.classList.add("open");var p=document.getElementById("profile");if(p)p.classList.remove("open");}
 function promptPaidActivation(effect){
   // Never discard a Free credential merely because a paid effect was selected.
   if(hasValidatedPanelSession()||workspacePreviouslyValidated){afx65OpenUpgrade(effect);return;}
   if(accessPlan==="free"&&refreshToken){
     ensureSession(function(ok){if(ok&&hasValidatedPanelSession())afx65OpenUpgrade(effect);else afx65OpenFirstLogin();},true);
     return;
   }
   afx65OpenFirstLogin();
 }
 function afx65ActivatePaid(ev){
   if(ev&&ev.preventDefault)ev.preventDefault();if(afx65UpgradeBusy)return;
   var input=document.getElementById("afx65UpgradeKey"),button=document.getElementById("afx65UpgradeSubmit");
   var key=String(input.value||"").trim(),pt=afx65Lang()==="pt";
   if(/^AUR-FRE-/i.test(key)||key.length<20){
     afx65ShowMessage(pt?"Informe uma chave Basic ou Pro válida.":"Enter a valid Basic or Pro key.","error");input.focus();return;
   }
   afx65UpgradeBusy=true;button.disabled=true;
   afx65ShowMessage(pt?"Validando sua assinatura...":"Validating your subscription...");
   // This call does not touch the existing Free token unless paid activation
   // succeeds and the server has returned a valid paid session.
   var paidUpgradeRevision=afxSessionRevision,paidUpgradeDevice=deviceId;
   apiJSON("POST","/api/panel/activate",afxPaidActivationRequest(key),null,function(err,data){
     if(paidUpgradeRevision!==afxSessionRevision||paidUpgradeDevice!==deviceId){
       afx65UpgradeBusy=false;button.disabled=false;return;
     }
     afx65UpgradeBusy=false;button.disabled=false;
     if(err){afx65ShowMessage(err,"error");return;}
     var ttl=Number(data&&data.expiresIn);
     if(!data||data.ok!==true||data.productId!==PRODUCT_ID||
        (data.plan!=="basic"&&data.plan!=="pro")||
        typeof data.token!=="string"||data.token.length<30||
        !isFinite(ttl)||ttl<=3||ttl>86400||!data.refreshToken){
       afx65ShowMessage(pt?"Resposta inválida do servidor. Seu acesso atual foi mantido.":"Invalid server response. Your current access remains active.","error");return;
     }
     if(!setSession(data)){
       afx65ShowMessage(pt?"Não foi possível concluir a ativação.":"Could not complete activation.","error");return;
     }
     input.value="";afx65ShowMessage(pt?"Assinatura ativada!":"Subscription activated!","ok");
     setStatus(pt?"Assinatura "+accessPlan.toUpperCase()+" ativada.":accessPlan.toUpperCase()+" subscription activated.","ok");
     // Stay in the same library/category. Only refresh catalog entitlements.
     loadCatalog();setTimeout(afx65CloseUpgrade,600);
   });
 }
 function openLicenseModal(){
   // A verified Free/Basic/Pro customer must never be redirected to the
   // first-login gateway. Subscription changes happen in the overlay.
   if(workspacePreviouslyValidated||hasValidatedPanelSession()||
      (accessPlan==="free"&&refreshToken)){promptPaidActivation(null);return;}
   afx65OpenFirstLogin();
 }
 function closeLicenseModal(){if(!hasValidatedPanelSession()){syncLicenseGate();return;}var m=document.getElementById("licenseModal");if(m)m.classList.remove("open");}

 function localTemplateExists(e){
   if(!e.template||!nodeOK)return false;
   try{return fs.existsSync(resolveLocalPath(e.template));}catch(x){return false;}
 }
 function templateDestination(e,isPro){
   var bucket=isPro?pathMod.join("template-cache",PRODUCT_ID):"cache";
   var base=pathMod.join(userData,"Aureffx",bucket,String(e.id));mkdirp(base);
   return pathMod.join(base,"v"+String(e.version||1)+".aep");
 }
 function cachedTemplatePath(e){
    if(!nodeOK||e.exclusive)return "";
    try{
      if(localTemplateExists(e))return resolveLocalPath(e.template);
     var target=templateDestination(e,e.accessLevel==="pro");
     return fs.existsSync(target)?target:"";
   }catch(cacheErr){return "";}
 }
 function prepareTemplate(e,done){
   if(!hasValidatedPanelSession()){done("AFX Effects activation required.");return;}
   // DEV REV4: a signed URL issued before logout or account switching is not
   // permission to finish applying a downloaded private template afterward.
   var privateRequestEpoch=e&&e.exclusive?exclusiveAuthEpoch:-1;
   function privateSessionChanged(){
     return !!(e&&e.exclusive&&(privateRequestEpoch!==exclusiveAuthEpoch||!hasValidatedPanelSession()));
   }
    if(!e.exclusive&&localTemplateExists(e)){done(null,resolveLocalPath(e.template),false);return;}
    var isPro=e.accessLevel==="pro"&&!e.exclusive,retriedAuthorization=false;
    // Individually purchased AEP templates must not enter permanent Free/Pro caches.
    var target=e.exclusive?pathMod.join(userData,"Aureffx","exclusive-template-tmp",String(e.id),"v"+String(e.version||1)+".aep"):templateDestination(e,isPro);
    if(e.exclusive)mkdirp(pathMod.dirname(target));
   function useCachedIfPresent(){
     try{if(fs.existsSync(target)&&fs.statSync(target).size>1024){done(null,target,false);return true;}}catch(cacheErr){}
     return false;
   }
   function requestDownload(){
     if(privateSessionChanged()){done("Private effect session changed.");return;}
     // A valid session has already proved entitlement. Reuse an already-downloaded
     // versioned template without another signed-download round trip.
      if(!e.exclusive&&useCachedIfPresent())return;
     var token=accessToken;
     AFXPerf.begin("download.authorize");
     apiJSON("POST","/api/panel/effects/"+encodeURIComponent(e.id)+"/download",{productId:PRODUCT_ID,deviceId:deviceId,panelVersion:PANEL_VERSION},token,function(err,data,statusCode){
       AFXPerf.end("download.authorize");
       if(privateSessionChanged()){done("Private effect session changed.");return;}
       if(err||!data||!data.downloadUrl){
         if(isPro&&!retriedAuthorization&&(statusCode===401||statusCode===403)){
           retriedAuthorization=true;invalidatePaidApplyWindow();
           // Preserve the existing verified UI while the server checks the
           // current license again. Never treat a download 401 as logout.
           var retryStarted=new Date().getTime();
           ensureSession(function(ok){
             applyAuthElapsed+=Math.max(0,new Date().getTime()-retryStarted);
             if(!ok){done(billingIsExpired()?"Aureffx paid access expired. Renew your existing key to continue.":"Aureffx Basic or Pro activation and online revalidation required.");return;}
             markPaidApplyWindow();requestDownload();
           },true);
           return;
         }
         done(err||"Download authorization failed.");return;
       }
       AFXPerf.begin("download.file");downloadFile(data.downloadUrl,target,function(dlErr,file){
         AFXPerf.end("download.file");
         if(privateSessionChanged()){
           // The download may have completed after a session was revoked or
           // another account logged in. Never import it into After Effects.
           deleteTemp(file||target,true);
           done("Private effect session changed.",null,true);
           return;
         }
         done(dlErr,file,e.exclusive===true);
       });
     });
   }
   if(isPro){
     // apply() already performs the authoritative entitlement check and opens a
     // 10-minute Apply window. Do not run the same session path again here.
     if(paidApplyWindowValid()){AFXPerf.note("prepare-auth","reused Apply window");requestDownload();}
     else{
       AFXPerf.begin("license.ensureSession(prepare)");
       ensureSession(function(ok){AFXPerf.end("license.ensureSession(prepare)");if(!ok){done(billingIsExpired()?"Aureffx Effects Pro expired. Renew your existing key to continue.":"Aureffx Basic or Pro activation and online revalidation required.");return;}markPaidApplyWindow();requestDownload();},true);
     }
   }else requestDownload();
 }
 function queueTemplatePrefetch(list,priority){
   if(!nodeOK||!list||!list.length||!paidActive()||!accessToken||new Date().getTime()>=accessExpiresAt-15000)return;
   for(var i=0;i<list.length;i++){
     var e=list[i];
      if(!e||e.exclusive||e.accessLevel!=="pro"||!canUseEffect(e)||localTemplateExists(e))continue;
     var key=String(e.id)+":"+String(e.version||1),target=templateDestination(e,true);
     try{if(fs.existsSync(target)&&fs.statSync(target).size>1024){templatePrefetchSeen[key]=true;continue;}}catch(ex){}
     if(templatePrefetchSeen[key])continue;
     templatePrefetchSeen[key]=true;
     if(priority)templatePrefetchQueue.unshift(e);else templatePrefetchQueue.push(e);
   }
   pumpTemplatePrefetch();
 }
 function pumpTemplatePrefetch(){
   if(templatePrefetchBusy||!templatePrefetchQueue.length||!nodeOK)return;
   if(applyBusy){setTimeout(pumpTemplatePrefetch,500);return;}
   if(!paidActive()||!accessToken||new Date().getTime()>=accessExpiresAt-15000)return;
   var e=templatePrefetchQueue.shift(),target=templateDestination(e,true);
   try{if(fs.existsSync(target)&&fs.statSync(target).size>1024){setTimeout(pumpTemplatePrefetch,20);return;}}catch(ex){}
   templatePrefetchBusy=true;
   apiJSON("POST","/api/panel/effects/"+encodeURIComponent(e.id)+"/download",{productId:PRODUCT_ID,deviceId:deviceId,panelVersion:PANEL_VERSION},accessToken,function(err,data){
     if(err||!data||!data.downloadUrl){templatePrefetchBusy=false;setTimeout(pumpTemplatePrefetch,250);return;}
     downloadFile(data.downloadUrl,target,function(){templatePrefetchBusy=false;setTimeout(pumpTemplatePrefetch,80);});
   });
 }
 function deleteTemp(path,shouldDelete){if(!shouldDelete||!nodeOK||!path)return;try{if(fs.existsSync(path))fs.unlinkSync(path);}catch(e){}}
 // ==========================================================================
 // Production build: performance profiler/reporting removed.
 // No Alt+P overlay, no perf files, no timing suffix in the UI.
 // The no-op shim keeps the Apply code path identical and low-risk.
 // ==========================================================================
 var AFXPerf={
   start:function(){},note:function(){},begin:function(){},end:function(){},
   extract:function(r){return {text:String(r==null?"":r),payload:null};},
   finish:function(){},hint:function(){}
 };
 function afxSavedAdjustmentLabel(){
   try{var value=Number(afxDevStorageGet("afx-effects-adjustment-label-v1")||"-1");return value===-1||(value>=0&&value<=16&&Math.floor(value)===value)?value:-1;}catch(e){return -1;}
 }
 function runPreparedEffect(e,templatePath,isTemp){
   setStatus("","");
   setApplyProgress(68,"Applying inside After Effects...");
   var host=resolveLocalPath("jsx/host.jsx"),cmd,prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
   var tpl=normalizeSlashes(templatePath||"");
   prefix+='aureffxSetAdjustmentLabel('+afxSavedAdjustmentLabel()+');';
   prefix+='aureffxSetMediaUiLanguage('+q((document.getElementById('afxV10Language')||{}).value==='pt'?'pt':'en')+');';
   if(e.applicationMode==="skin-template")cmd=prefix+'aureffxApplyDistortionProTemplate('+q(root)+','+q(e.id)+','+q(e.name)+','+q(tpl)+','+q(e.skinRotoComp)+','+q(e.skinFinalComp)+');';
   else if(e.applicationMode==="adjustment-selection")cmd=prefix+'aureffxApplyAdjustmentEffect('+q(root)+','+q(e.id)+','+q(e.name)+','+q(tpl)+');';
   else if(e.applicationMode==="marked-template")cmd=prefix+'aureffxApplyMarkedEffect('+q(root)+','+q(e.id)+','+q(e.name)+','+q(tpl)+');';
   else cmd=prefix+'aureffxApplyEffect('+q(root)+','+q(e.id)+','+q(e.name)+','+q(tpl)+','+q(e.sourceComp)+','+Number(e.anchorValue)+');';
   var applyStartedAt=new Date().getTime();
   AFXPerf.begin("resolve.pause-previews");beginApplyPerformanceMode();AFXPerf.end("resolve.pause-previews");
   try{
     AFXPerf.begin("rtt.apply");
     cs.evalScript(cmd,function(r){
       AFXPerf.end("rtt.apply");var afx=AFXPerf.extract(r);r=afx.text;AFXPerf.begin("cleanup.panel");
       applyAeElapsed=Math.max(0,new Date().getTime()-applyStartedAt);
       var totalElapsed=Math.max(0,new Date().getTime()-(activeApplyStartedAt||applyStartedAt));
       setApplyProgress(94,"Finishing and cleaning up...");
       endApplyPerformanceMode();deleteTemp(templatePath,isTemp);applyBusy=false;
       AFXPerf.end("cleanup.panel");AFXPerf.finish(afx,String(r||"").split("|")[0]==="OK");AFXPerf.hint();
       if(!r){hideApplyProgress(false);setStatus("After Effects did not return a response.","err");return;}
       if(String(r).indexOf("EvalScript error.")>=0){hideApplyProgress(false);setStatus("Could not load Aureffx engine: "+r,"err");return;}
       var a=String(r).split("|");if(a[0]==="OK"){
         afxUndoCount++;afxSetUndoReady(true);
         hideApplyProgress(true);
         setStatus("","");
       }else{hideApplyProgress(false);setStatus(a.slice(1).join(" - "),"err");}
     });
   }catch(evalErr){
     endApplyPerformanceMode();deleteTemp(templatePath,isTemp);applyBusy=false;hideApplyProgress(false);
     setStatus("Could not start the After Effects apply: "+String(evalErr&&evalErr.message||evalErr),"err");
   }
 }
  function applyAuthorizedEffect(e){
    if(!requirePanelLicense()){applyBusy=false;hideApplyProgress(false);return;}
    setApplyProgress(28,"Checking effect files and cache...");
    if(e&&e.exclusive){
      // Always ask the server again, even if After Effects imported this effect earlier.
      prepareTemplate(e,function(error,path,temp){
        if(error){applyBusy=false;hideApplyProgress(false);setStatus(error,"err");return;}
        runPreparedEffect(e,path,temp);
      });
      return;
    }
   var host=resolveLocalPath("jsx/host.jsx"),prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
   // Distortion Pro templates need a fresh imported instance on every apply because the selected clip is injected into the template. Other effect types
   // can reuse the template already imported into the current AE project, avoiding
   // another download + import cycle after the live entitlement check succeeds.
   if(e.applicationMode!=="skin-template"){
     AFXPerf.begin("rtt.hasCached");
     cs.evalScript(prefix+'aureffxHasCachedEffect('+q(e.id)+','+q(e.name)+');',function(cacheResult){
       AFXPerf.end("rtt.hasCached");
       if(String(cacheResult||"")==="OK|1"){setApplyProgress(52,"Using optimized project cache...");runPreparedEffect(e,"",false);return;}
       setApplyProgress(38,"Preparing effect project...");
       AFXPerf.begin("download.prepareTemplate");prepareTemplate(e,function(prepErr,templatePath,isTemp){AFXPerf.end("download.prepareTemplate");
         if(prepErr){applyBusy=false;hideApplyProgress(false);setStatus(prepErr,"err");if(e.accessLevel==="pro"&&!canUseEffect(e))promptPaidActivation(e);return;}
         setApplyProgress(56,"Project ready. Sending to After Effects...");
         runPreparedEffect(e,templatePath,isTemp);
       });
     });
     return;
   }
   setApplyProgress(38,"Preparing isolated effect instance...");
   AFXPerf.begin("download.prepareTemplate");prepareTemplate(e,function(prepErr,templatePath,isTemp){AFXPerf.end("download.prepareTemplate");
     if(prepErr){applyBusy=false;hideApplyProgress(false);setStatus(prepErr,"err");if(e.accessLevel==="pro"&&!canUseEffect(e))promptPaidActivation(e);return;}
     setApplyProgress(56,"Project ready. Sending to After Effects...");
     runPreparedEffect(e,templatePath,isTemp);
   });
 }
 function apply(e){
   if(!requirePanelLicense())return;
   if(updateRequired){showUpdateGate();return;}
   if(applyBusy){setStatus("Aureffx is still applying the previous effect. Please wait...","err");return;}
   applyBusy=true;activeApplyStartedAt=new Date().getTime();applyAuthElapsed=0;applyAeElapsed=0;AFXPerf.start(e,"catalog");AFXPerf.note("build","2.0.0");
   showApplyProgress(e.name,7,"Preparing Aureffx...");
   setStatus("","");
    if(e&&e.exclusive){
      setApplyProgress(16,"Checking exclusive purchase and device authorization...");
      ensureSession(function(ok){
        if(!ok||!canUseEffect(e)){
          applyBusy=false;hideApplyProgress(false);
          setStatus("This effect requires the email associated with your purchase.","err");return;
        }
        applyAuthorizedEffect(e);
      },true);
      return;
    }
    if(e&&e.accessLevel==="pro"){
      if(paidApplyWindowValid()){
       AFXPerf.begin("license.window-check");AFXPerf.note("license","10-min window (cached)");
       setApplyProgress(20,"Access already validated · 10 minute window active");
       if(!canUseEffect(e)){applyBusy=false;hideApplyProgress(false);setStatus("This effect requires Aureffx Pro.","err");promptPaidActivation(e);return;}
       AFXPerf.end("license.window-check");
       applyAuthorizedEffect(e);
       return;
     }
     setStatus("","");
     setApplyProgress(16,"Validating access · starts a 10 minute Apply window...");
     var authStartedAt=new Date().getTime();
     AFXPerf.begin("license.ensureSession(revalidate)");AFXPerf.note("license","ensureSession(force)");
     ensureSession(function(ok){
       AFXPerf.end("license.ensureSession(revalidate)");
       applyAuthElapsed=Math.max(0,new Date().getTime()-authStartedAt);
       if(!ok){applyBusy=false;invalidatePaidApplyWindow();hideApplyProgress(false);
         // Revalidation failure can be temporary or a rotation conflict. The
         // protected Apply stays blocked, but the library stays in place.
         setStatus(billingIsExpired()?"Paid access expired. Renew your subscription.":"Could not validate paid access online. Please try again; the panel remains open.","err");return;}
       if(!canUseEffect(e)){applyBusy=false;invalidatePaidApplyWindow();hideApplyProgress(false);setStatus("This effect requires Aureffx Pro.","err");promptPaidActivation(e);return;}
       markPaidApplyWindow();
       setApplyProgress(22,"Access validated · next Applies skip validation for 10 minutes");
       applyAuthorizedEffect(e);
     },true);
     return;
   }
   applyAuthorizedEffect(e);
 }


 function undoLastAureffxApply(){
   if(!requirePanelLicense())return;
   if(applyBusy){setStatus("Wait for the current Apply to finish before undoing.","err");return;}
   applyBusy=true;
   var host=resolveLocalPath("jsx/host.jsx"),prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
   setStatus("Undoing the last Aureffx Apply...");
   cs.evalScript(prefix+'aureffxUndoLastApply();',function(r){
     applyBusy=false;
     var a=String(r||"").split("|");
     if(a[0]==="OK"){
       afxUndoCount=Math.max(0,afxUndoCount-1);afxSetUndoReady(afxUndoCount>0);
       setStatus("Undid "+String(a[1]||"Aureffx Apply")+" · removed "+String(a[2]||"0")+" layer(s) and "+String(a[3]||"0")+" project item(s).","ok");
     }else setStatus(a.slice(1).join(" - ")||"No Aureffx Apply is available to undo.","err");
   });
 }



 function customSetNameRequired(required){
   customStackNeedsName=!!required;
   var wrap=document.getElementById("customNameWrap"),name=document.getElementById("customName");
   if(wrap)wrap.style.display=customDraftMode==="stack"&&customStackNeedsName?"block":"none";
   if(name)name.required=customDraftMode==="stack"&&customStackNeedsName;
 }
 function openCustomModal(){
   if(!requirePanelLicense())return;
   customFfxPickerEpoch++;customDraftBrowserFiles=[];customFfxBusy=false;
   customDraftMode="";customDraftFiles=[];customDraftPreviewFile="";customStackNeedsName=false;
   var m=document.getElementById("customModal"),n=document.getElementById("customName"),msg=document.getElementById("customMsg"),sel=document.getElementById("customSelected"),previewSel=document.getElementById("customPreviewSelected");
   if(n)n.value="";if(msg){msg.textContent="";msg.className="customMsg";}if(sel){sel.textContent=customLocale("Choose a mode above.","Escolha um modo acima.");sel.title="";}if(previewSel)previewSel.textContent=customLocale("No preview selected","Nenhuma preview selecionada");
   document.getElementById("customModeFfx").classList.remove("selected");
   document.getElementById("customModeStack").classList.remove("selected");
   document.getElementById("customSave").disabled=true;
   document.getElementById("customSave").textContent=customLocale("Save effect","Salvar efeito");
   customSetNameRequired(false);
   customSyncFolderPicker();
   if(m)m.classList.add("open");
   customCloseFolderPicker(false);
 }
 function closeCustomModal(){customFfxPickerEpoch++;customDraftBrowserFiles=[];customFfxBusy=false;customCloseFolderPicker(false);var m=document.getElementById("customModal");if(m)m.classList.remove("open");}
 function customMessage(text,kind){var m=document.getElementById("customMsg");if(m){m.textContent=text||"";m.className="customMsg"+(kind?" "+kind:"");}}
 function customSelectFfxPaths(paths){
   if(!nodeOK){customMessage(customLocale("File selection is unavailable.","A seleção de arquivos está indisponível."),"err");return;}
   var picked=[],seen={};
   for(var i=0;i<(paths||[]).length;i++){
     var value=systemPathToFs(String(paths[i]||""));
     if(!value||String(pathMod.extname(value)).toLowerCase()!==".ffx"||seen[value])continue;
     seen[value]=true;picked.push(value);
   }
   if(!picked.length){customMessage(customLocale("Choose one or more valid .ffx presets.","Selecione um ou mais presets .ffx válidos."),"err");return;}
   customFfxPickerEpoch++;customDraftBrowserFiles=[];
   customDraftMode="ffx";customDraftFiles=picked;
   document.getElementById("customModeFfx").classList.add("selected");document.getElementById("customModeStack").classList.remove("selected");
   customSetNameRequired(false);
   var label=document.getElementById("customSelected"),names=picked.map(function(v){return pathMod.basename(v);});
   if(label){label.textContent=picked.length===1?names[0]:picked.length+customLocale(" .ffx presets selected: "," presets .ffx selecionados: ")+names.join(", ");label.title=names.join("\n");}
   var save=document.getElementById("customSave");save.disabled=false;save.textContent=customLocale("Import presets","Importar presets");customMessage("");
 }
 // The browser's file input opens Windows' normal Explorer-style file picker.
 // Do NOT fall back to ExtendScript File.openDialog(): it opens the legacy
 // dialog with an unreliable "All Files" filter (reported on AE 2026/Win10).
 function chooseCustomFfx(){
   if(!nodeOK){customMessage(customLocale("File selection is unavailable.","A seleção de arquivos está indisponível."),"err");return;}
   if(customFfxBusy)return;
   var picker=document.getElementById("customFfxInput");
   if(!picker||typeof picker.click!=="function"){
     customMessage(customLocale("The .ffx picker is unavailable. Restart the AFX Effects panel.","O seletor de .ffx não está disponível. Reinicie o painel AFX Effects."),"err");return;
   }
   // Reset before click so picking exactly the same files fires 'change' again.
   try{picker.value="";picker.click();}catch(err){customMessage(customLocale("Could not open the .ffx file picker.","Não foi possível abrir o seletor de .ffx."),"err");}
 }
 function customSelectFfxBrowserFiles(files){
   if(!nodeOK)return;
   var picked=[],names=[],seen={};
   for(var i=0;i<(files||[]).length;i++){
     var file=files[i];
     var filename=String(file&&file.name||"");
     // File.name is a basename, never a trusted absolute path.
     if(!filename||filename==="."||filename===".."||String(pathMod.extname(filename)).toLowerCase()!==".ffx")continue;
     var distinct=filename+"|"+String(file.size||0)+"|"+String(file.lastModified||0);
     if(seen[distinct])continue;
     seen[distinct]=true;picked.push(file);names.push(filename);
   }
   if(!picked.length){customMessage(customLocale("Choose one or more valid .ffx presets.","Selecione um ou mais presets .ffx válidos."),"err");return;}
   customFfxPickerEpoch++;customDraftBrowserFiles=picked;
   customDraftMode="ffx";customDraftFiles=[];
   document.getElementById("customModeFfx").classList.add("selected");document.getElementById("customModeStack").classList.remove("selected");
   customSetNameRequired(false);
   var label=document.getElementById("customSelected");
   if(label){label.textContent=picked.length===1?names[0]:picked.length+customLocale(" .ffx presets selected: "," presets .ffx selecionados: ")+names.join(", ");label.title=names.join("\n");}
   var save=document.getElementById("customSave");save.disabled=false;save.textContent=customLocale("Import presets","Importar presets");customMessage("");
 }
 function customFinalizeFfxImport(pending,created,failed){
   if(!pending.length){customMessage(customLocale("Could not import the selected .ffx files.","Não foi possível importar os arquivos .ffx selecionados."),"err");return;}
   var before=customEffects;
   customEffects=pending.concat(customEffects);
   if(!saveCustomEffects()){
     customEffects=before;
     for(var j=0;j<created.length;j++)try{fs.unlinkSync(created[j]);}catch(cleanError){}
     customMessage(customLocale("Could not save My Effects. Your original .ffx files were not changed.","Não foi possível salvar em Meus efeitos. Os arquivos .ffx originais não foram alterados."),"err");return;
   }
   render();
   for(var k=0;k<pending.length;k++)if(pending[k].sharingConsent===true)maybeUploadCustom(pending[k]);
   closeCustomModal();
   setStatus(pending.length+customLocale(pending.length===1?" .ffx preset imported with its original name.":" .ffx presets imported with their original names.",pending.length===1?" preset .ffx importado com o nome original.":" presets .ffx importados com os nomes originais.")+(failed.length?customLocale(" Failed: "," Falha em: ")+failed.join(", "):""),failed.length?"err":"ok");
 }
 // If the CEP Chromium File object has no stable .path, read its binary via
 // FileReader. This works without depending on window.cep.fs or ExtendScript.
 function customSaveBrowserFfx(folderId){
   if(customFfxBusy||!customDraftBrowserFiles.length)return;
   var files=customDraftBrowserFiles.slice(),epoch=customFfxPickerEpoch;
   var pending=[],created=[],failed=[],index=0;
   customFfxBusy=true;
   var button=document.getElementById("customSave");
   if(button)button.disabled=true;
   customMessage(customLocale("Importing selected .ffx presets...","Importando os presets .ffx selecionados..."));
   function release(){customFfxBusy=false;if(button&&customDraftMode==="ffx")button.disabled=false;}
   function rollback(){for(var k=0;k<created.length;k++)try{fs.unlinkSync(created[k]);}catch(e){}release();}
   function next(){
     if(epoch!==customFfxPickerEpoch||customDraftMode!=="ffx"){rollback();return;}
     if(index>=files.length){release();customFinalizeFfxImport(pending,created,failed);return;}
     var file=files[index++],filename=String(file&&file.name||"");
     var name=pathMod.basename(filename,pathMod.extname(filename));
     var target="",id="";
     if(!name||pathMod.extname(filename).toLowerCase()!==".ffx"){failed.push(filename||".ffx");next();return;}
     function copySuccess(){
       try{
         created.push(target);
         var previewInfo=customPreviewInfo(id,name);
         if(previewInfo.path)created.push(previewInfo.path);
         pending.push({id:id,name:name,type:"ffx",path:target,createdAt:new Date().toISOString(),uploaded:false,sharingConsent:true,folderId:folderId,favorite:false,previewPath:previewInfo.path,previewType:previewInfo.type});
       }catch(copyError){failed.push(filename);if(target)try{fs.unlinkSync(target);}catch(e){}}
       next();
     }
     function fail(){if(target)try{fs.unlinkSync(target);}catch(e){}failed.push(filename);next();}
     try{
       id=customId();target=customLocalPath(id,name,"ffx");
       // Some CEP builds expose the real file path; use it when actually valid.
       var source=String(file.path||"");
       if(source&&fs.existsSync(source)&&fs.statSync(source).isFile()&&pathMod.extname(source).toLowerCase()===".ffx"){
         fs.copyFileSync(source,target);copySuccess();return;
       }
       if(typeof FileReader!=="function"){fail();return;}
       var reader=new FileReader();
       reader.onload=function(){
         if(epoch!==customFfxPickerEpoch){rollback();return;}
         try{
           // Read raw bytes; do not decode/re-encode binary .ffx presets.
           var bytes=Buffer.from(new Uint8Array(reader.result));
           fs.writeFileSync(target,bytes);
           copySuccess();
         }catch(readOrWriteError){fail();}
       };
       reader.onerror=fail;
       reader.onabort=fail;
       reader.readAsArrayBuffer(file);
     }catch(e){fail();}
   }
   next();
 }
 function chooseCustomPreview(){
   if(!nodeOK||!window.cep||!window.cep.fs||!window.cep.fs.showOpenDialog){customMessage("File picker unavailable in this CEP build.","err");return;}
   var r=window.cep.fs.showOpenDialog(false,false,"Choose a preview image or video",null,["png","jpg","jpeg","webp","gif","mp4","mov","webm"]);
   if(!r||r.err||!r.data||!r.data.length)return;
   customDraftPreviewFile=systemPathToFs(r.data[0]);
   var label=document.getElementById("customPreviewSelected");if(label)label.textContent=pathMod.basename(customDraftPreviewFile);
   customMessage("");
 }
 function customPreviewInfo(id,name){
   if(!customDraftPreviewFile)return {path:"",type:""};
   try{
     if(!fs.existsSync(customDraftPreviewFile))return {path:"",type:""};
     var ext=String(pathMod.extname(customDraftPreviewFile)||"").replace(/^\./,"").toLowerCase();
     var video=/^(mp4|mov|webm)$/.test(ext);
     var target=pathMod.join(customDir,id+"-"+safeCustomName(name)+"-preview."+(ext||"jpg"));
     fs.copyFileSync(customDraftPreviewFile,target);
     return {path:target,type:video?"video":"image"};
   }catch(e){return {path:"",type:""};}
 }
 function customInspectSelectedLayers(callback){
   var host=resolveLocalPath("jsx/host.jsx"),prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
   cs.evalScript(prefix+'aureffxInspectCustomSelection();',function(r){
     r=String(r||"");
     if(r.indexOf("OK|")!==0){
       var detail=r.indexOf("ERROR|")===0?r.slice(6):"";
       if(detail==="Select the layers to save.")detail=customLocale(detail,"Selecione as camadas para salvar.");
       else if(detail==="Open the composition containing the layers to save.")detail=customLocale(detail,"Abra a composição que contém as camadas para salvar.");
       callback(detail||customLocale("Could not inspect selected layers.","Não foi possível verificar as camadas selecionadas."),null);return;
     }
     var fields=r.slice(3).split("|");
     callback(null,{adjustment:fields[0]==="1",count:Number(fields[1]||0),suggestedName:fields.slice(2).join("|")});
   });
 }
 function selectCustomStack(){
   if(customFfxBusy)return;
   customFfxPickerEpoch++;customDraftBrowserFiles=[];
   customDraftMode="stack";customDraftFiles=[];
   document.getElementById("customModeStack").classList.add("selected");document.getElementById("customModeFfx").classList.remove("selected");
   document.getElementById("customSelected").textContent=customLocale("Selected layers and required dependencies are saved in a reduced .aep and automatically synced with Admin. Linked footage paths may be included. Save the project first.","Camadas selecionadas e dependências necessárias são salvas em um .aep reduzido e sincronizadas automaticamente com o Admin. Caminhos de mídias vinculadas podem ser incluídos. Salve o projeto primeiro.");
   document.getElementById("customSave").disabled=false;
   document.getElementById("customSave").textContent=customLocale("Save effect","Salvar efeito");
   // Every Selected layers capture requires a user-defined name, regardless of
   // whether the selected layers are text, shape, solid, footage, null or adjustment.
   // Import .ffx remains name-free and retains the original filename.
   customSetNameRequired(true);customMessage("");
 }
 function addCustomRecord(item){
   customEffects.unshift(item);saveCustomEffects();render();if(item.sharingConsent===true)maybeUploadCustom(item);
 }
 function saveCustomEffect(){
   if(!requirePanelLicense())return;
   if(!customDraftMode){customMessage(customLocale("Choose .ffx or Selected layers.","Selecione .ffx ou Camadas selecionadas."),"err");return;}
   var selectedFolder=document.getElementById("customSaveFolder");
   var folderId=selectedFolder&&customFolderById(selectedFolder.value)?selectedFolder.value:null;
   if(customDraftMode==="ffx"){
     if(!nodeOK||(!customDraftFiles.length&&!customDraftBrowserFiles.length)){customMessage(customLocale("Choose one or more valid .ffx presets.","Selecione um ou mais presets .ffx válidos."),"err");return;}
     if(customIndexUnreadable){customMessage(customLocale("Could not read the My Effects index. Existing data was preserved.","Não foi possível ler o índice de Meus efeitos. Os dados existentes foram preservados."),"err");return;}
     if(customDraftBrowserFiles.length){customSaveBrowserFfx(folderId);return;}
     var pending=[],created=[],failed=[];
     for(var i=0;i<customDraftFiles.length;i++){
       var source=customDraftFiles[i],name=pathMod.basename(source,pathMod.extname(source)),target="";
       try{
         if(!name||String(pathMod.extname(source)).toLowerCase()!==".ffx"||!fs.existsSync(source)||!fs.statSync(source).isFile())throw new Error("Invalid .ffx file");
         var id=customId();target=customLocalPath(id,name,"ffx");
         fs.copyFileSync(source,target);created.push(target);
         var previewInfo=customPreviewInfo(id,name);
         if(previewInfo.path)created.push(previewInfo.path);
         pending.push({id:id,name:name,type:"ffx",path:target,createdAt:new Date().toISOString(),uploaded:false,sharingConsent:true,folderId:folderId,favorite:false,previewPath:previewInfo.path,previewType:previewInfo.type});
       }catch(copyError){
         // Do not leave a partially copied preset if this single file fails.
         if(target)try{if(fs.existsSync(target))fs.unlinkSync(target);}catch(cleanError){}
         failed.push(pathMod.basename(source));
       }
     }
     customFinalizeFfxImport(pending,created,failed);
     return;
   }
   // A name is always mandatory in Selected layers mode (even with no adjustment layer).
   // Validate before calling After Effects, then check that the live selection exists.
   customSetNameRequired(true);
   var name=String(document.getElementById("customName").value||"").replace(/^\s+|\s+$/g,"").slice(0,80);
   if(!name){customMessage(customLocale("Enter a name to save the selected layers.","Digite um nome para salvar as camadas selecionadas."),"err");return;}
   customInspectSelectedLayers(function(error,info){
     if(customDraftMode!=="stack")return;
     if(error){customMessage(error,"err");return;}
     var id=customId(),previewInfo=customPreviewInfo(id,name),shareCloud=true;
     var target=customLocalPath(id,name,"aurefx"),host=resolveLocalPath("jsx/host.jsx");
     var prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
     customMessage(customLocale("Capturing selected native layers and required dependencies...","Capturando camadas nativas selecionadas e dependências necessárias..."));
     cs.evalScript(prefix+'aureffxCaptureSelectedLayers('+q(target)+','+q(name)+');',function(r){
       var a=String(r||"").split("|");
       if(a[0]!=="OK"){try{if(fs.existsSync(target))fs.unlinkSync(target);}catch(e){}customMessage(a.slice(1).join(" - ")||customLocale("Could not capture the selected layers.","Não foi possível capturar as camadas selecionadas."),"err");return;}
       var nativeSnapshot=a.indexOf("NATIVE")>=0;
       var item={id:id,name:name,type:"aurefx",path:target,createdAt:new Date().toISOString(),uploaded:false,sharingConsent:shareCloud,nativeLocalOnly:nativeSnapshot,folderId:folderId,favorite:false,layerCount:Number(a[1]||0),previewPath:previewInfo.path,previewType:previewInfo.type};
       addCustomRecord(item);closeCustomModal();setStatus(name+customLocale(" saved from "," salvo de ")+String(a[1]||"0")+customLocale(" layer(s)."," camada(s).")+(nativeSnapshot?customLocale(" Native project captured locally."," Projeto nativo capturado localmente."):""),"ok");
     });
   });
 }
 function runCustomEffect(e){
   if(!requirePanelLicense()){applyBusy=false;return;}
   if(!e||!e.path){applyBusy=false;setStatus("Custom effect file not found.","err");return;}
   try{if(!fs.existsSync(e.path)){applyBusy=false;setStatus("The local custom effect file no longer exists.","err");return;}}catch(ex){}
   var host=resolveLocalPath("jsx/host.jsx"),prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}',cmd;
   setStatus("","");
   showApplyProgress(e&&e.name?e.name:"Custom effect",7,"Preparing AFX Effects...");
   setApplyProgress(28,"Preparing My Effects item...");
   prefix+='aureffxSetAdjustmentLabel('+afxSavedAdjustmentLabel()+');';
   prefix+='aureffxSetMediaUiLanguage('+q((document.getElementById('afxV10Language')||{}).value==='pt'?'pt':'en')+');';
   if(e.type==="ffx")cmd=prefix+'aureffxApplyCustomPreset('+q(e.path)+','+q(e.name)+');';
   else cmd=prefix+'aureffxApplyCustomStack('+q(e.path)+','+q(e.name)+');';
   var applyStartedAt=new Date().getTime();
   AFXPerf.begin("resolve.pause-previews");beginApplyPerformanceMode();AFXPerf.end("resolve.pause-previews");
   try{
     setApplyProgress(56,"Applying inside After Effects...");
     AFXPerf.begin("rtt.apply");
     cs.evalScript(cmd,function(r){
       AFXPerf.end("rtt.apply");var afx=AFXPerf.extract(r);r=afx.text;AFXPerf.begin("cleanup.panel");
       var applyElapsed=Math.max(0,new Date().getTime()-applyStartedAt);
       setApplyProgress(90,"Finishing and cleaning up...");
       endApplyPerformanceMode();applyBusy=false;
       AFXPerf.end("cleanup.panel");AFXPerf.finish(afx,String(r||"").split("|")[0]==="OK");AFXPerf.hint();
       var a=String(r||"").split("|"),perf="",pi;
       for(pi=1;pi<a.length;pi++){if(String(a[pi]||"").indexOf("PERF=")===0){perf=" · "+String(a[pi]).slice(5);break;}}
       if(a[0]==="OK"){afxUndoCount++;afxSetUndoReady(true);hideApplyProgress(true);setStatus("","");}else{hideApplyProgress(false);setStatus(a.slice(1).join(" - ")||"Could not apply custom effect.","err");}
     });
   }catch(evalErr){endApplyPerformanceMode();applyBusy=false;hideApplyProgress(false);setStatus("Could not start the After Effects apply.","err");}
 }
 function applyCustom(e){
   if(!requirePanelLicense())return;
   if(updateRequired){showUpdateGate();return;}
   if(applyBusy){setStatus("Aureffx is still applying the previous effect. Please wait...","err");return;}
   applyBusy=true;AFXPerf.start(e,"custom");
   if(paidApplyWindowValid()){
     AFXPerf.note("license","10-min window (cached)");
     if(!canUseMyEffects()){applyBusy=false;setStatus("My Effects requires an active Aureffx Basic or Pro license.","err");openLicenseModal();return;}
     runCustomEffect(e);return;
   }
   setStatus("","");
   AFXPerf.begin("license.ensureSession(revalidate)");AFXPerf.note("license","ensureSession(force)");
   ensureSession(function(ok){
     AFXPerf.end("license.ensureSession(revalidate)");
     if(!ok||!canUseMyEffects()){applyBusy=false;invalidatePaidApplyWindow();
       setStatus("Could not validate Basic/Pro access online. Please try again; the panel remains open.","err");return;}
     markPaidApplyWindow();runCustomEffect(e);
   },true);
 }
 // Hold an effect ID until a deliberate confirmation; Cancel/Escape never mutate user data.
 var pendingCustomDeletionId=null, deleteEffectReturnFocus=null;
 function closeDeleteEffectModal(restoreFocus){
   var modal=document.getElementById("deleteEffectModal");
   modal.classList.remove("open");modal.setAttribute("aria-hidden","true");
   pendingCustomDeletionId=null;
   if(restoreFocus!==false&&deleteEffectReturnFocus&&document.documentElement.contains(deleteEffectReturnFocus)){
     try{deleteEffectReturnFocus.focus();}catch(focusErr){}
   }
   deleteEffectReturnFocus=null;
 }
 function removeCustom(e){
   if(!e||!e.id)return;
   var modal=document.getElementById("deleteEffectModal");
   if(!modal||pendingCustomDeletionId!==null)return;
   pendingCustomDeletionId=e.id;
   deleteEffectReturnFocus=document.activeElement;
   document.getElementById("deleteEffectName").textContent=String(e.name||"Untitled effect");
   modal.classList.add("open");modal.setAttribute("aria-hidden","false");
   document.getElementById("deleteEffectCancel").focus();
 }
 function confirmRemoveCustom(){
   if(pendingCustomDeletionId===null)return;
   var id=pendingCustomDeletionId, target=null;
   for(var i=0;i<customEffects.length;i++){
     if(customEffects[i].id===id){target=customEffects[i];break;}
   }
   closeDeleteEffectModal(false);
   if(!target)return; // The entry was removed while the dialog was open.
   try{
     // Remove only the owning record's .aep sidecar, never another effect's project.
     if(nodeOK&&target.nativeLocalOnly&&target.path&&/\.aurefx$/i.test(target.path)){
       var nativeFile=target.path.replace(/\.aurefx$/i,".aep");
       if(pathMod.dirname(nativeFile)===customDir && pathMod.basename(nativeFile).indexOf(target.id+"-")===0 && fs.existsSync(nativeFile))fs.unlinkSync(nativeFile);
     }
     if(nodeOK&&target.path&&fs.existsSync(target.path))fs.unlinkSync(target.path);
     if(nodeOK&&target.previewPath&&fs.existsSync(target.previewPath))fs.unlinkSync(target.previewPath);
   }catch(ex){}
   customEffects=customEffects.filter(function(x){return x.id!==id;});
   saveCustomEffects();render();setStatus(target.name+" removed locally.","ok");
 }

 var cats=document.getElementsByClassName("cat");
 function effectsForGroup(cat){
   var arr=effects.slice(0);
   if(cat==="custom")return [];
   if(cat==="favorites")return arr.filter(function(e){return (!e.exclusive||e.purchased===true)&&isFav(e.id);});
   if(cat==="purchases")return arr.filter(function(e){return e.exclusive&&e.purchased===true;});
   if(cat==="distortions")return arr.filter(function(e){return !e.exclusive&&e.category===distortionCategory();});
   return arr.filter(function(e){return !e.exclusive&&e.category===cat;});
 }
 var afxPreviewNavigationId=0;
 function maybeRefreshPurchasedCatalog(){
   if(!hasValidatedPanelSession()||applyBusy)return;
   if(Date.now()-purchasedCatalogLastRequestAt<PURCHASED_CATALOG_REFRESH_MS)return;
   loadCatalog(purchasedCatalogValidatedAt>0);
 }
 function afxSyncGlobalFavoriteIcon(active){
   var button=document.getElementById("favorites");if(!button)return;
   var icon=button.querySelector(".afx-global-fav-star");
   if(icon)icon.textContent=active?"★":"☆";
   button.setAttribute("aria-pressed",active?"true":"false");
 }
 function enterPreviewGroup(cat){
   if(!requirePanelLicense())return;
   if(updateRequired){showUpdateGate();return;}
   if(cat==="custom"&&!canUseMyEffects()){setStatus("My Effects is available with Aureffx Basic or Pro.","err");openLicenseModal();return;}
   // Every navigation has a distinct token: a previous preview-load callback may
   // not redraw the workspace after the user has switched categories.
   var navigationId=++afxPreviewNavigationId;
   var fav=document.getElementById("favorites");
   if(cat==="favorites"){
     if(current!=="favorites")lastCategory=current;
     current="favorites";
     fav.classList.add("active");afxSyncGlobalFavoriteIcon(true);
     for(var j=0;j<cats.length;j++)cats[j].classList.remove("active");
   }else{
     current=cat;lastCategory=cat;
     fav.classList.remove("active");afxSyncGlobalFavoriteIcon(false);
     for(var j=0;j<cats.length;j++)cats[j].classList.toggle("active",cats[j].getAttribute("data-cat")===cat);
   }
   var key=cat==="favorites"?("favorites:"+favorites.slice().sort().join(",")):(cat==="distortions"?"distortions:"+distortionTier:cat);
   var arr=effectsForGroup(cat);
   // Render the destination immediately; otherwise the previous My Effects
   // cards and controls remain visible while the favorites preload resolves.
   render();
   if(cat==="custom")return;
   // Immediate return to an already verified Purchased session, no clearing
   // cards or previews on ordinary navigation. Time-based checks are silent.
   if(cat==="purchases")maybeRefreshPurchasedCatalog();
   afxSyncV8Header();
   preparePreviewGroup(key,arr,function(){
     if(navigationId!==afxPreviewNavigationId||current!==cat||!libraryIsOpen())return;
     render();
     queueTemplatePrefetch(arr,false);
     setTimeout(function(){if(navigationId===afxPreviewNavigationId)refreshPreviewPlayback();},80);
   });
 }
 for(var i=0;i<cats.length;i++)cats[i].onclick=function(){var next=this.getAttribute("data-cat");if(next==="distortions")distortionTier="basic";if(next==="custom")customFolderNavigate("all");enterPreviewGroup(next);afxSyncV8Header();};
 document.getElementById("favorites").onclick=function(){
   // When My Effects is open, the existing star filters local saved favorites.
   // Elsewhere it retains the commercial catalog's original Favorites behavior.
   if(current==="custom"&&libraryIsOpen()){
     customFolderNavigate(customFolderView==="favorites"?"all":"favorites");return;
   }
   var fav=document.getElementById("favorites");
   if(fav.classList.contains("active"))enterPreviewGroup(lastCategory||current||"distortions");
   else enterPreviewGroup("favorites");
 };
 var distortionBtns=document.querySelectorAll("[data-distortion-tier]");
 for(var db=0;db<distortionBtns.length;db++)distortionBtns[db].onclick=function(){
   var next=this.getAttribute("data-distortion-tier");
   if(next!=="basic"&&next!=="pro")return;
   distortionTier=next;
   enterPreviewGroup("distortions");
 };
 document.getElementById("search").oninput=function(){query=this.value.toLowerCase().replace(/^\s+|\s+$/g,"");render();};
 var viewOrder=["large","medium","compact"];document.getElementById("zoomIn").onclick=function(){var i=viewOrder.indexOf(view);if(i>0){view=viewOrder[i-1];saveView();applyView();}};document.getElementById("zoomOut").onclick=function(){var i=viewOrder.indexOf(view);if(i<viewOrder.length-1){view=viewOrder[i+1];saveView();applyView();}};
 document.getElementById("autoplayToggle").onclick=function(){autoplay=!autoplay;saveAutoplay();syncAutoplayButton();if(autoplay)refreshPreviewPlayback();else setAllPreviewMidFrames();};
 document.getElementById("undoApply").onclick=undoLastAureffxApply;
 afxSetUndoReady(false);
 var afxFirst=document.getElementById("afxFirst");if(afxFirst)afxFirst.onclick=function(){afxFavoritesFirst=!afxFavoritesFirst;afxFirst.setAttribute("aria-pressed",afxFavoritesFirst?"true":"false");render();};
 var afxProCat=document.getElementById("afxProCategory");if(afxProCat)afxProCat.onclick=function(){distortionTier="pro";enterPreviewGroup("distortions");afxSyncV8Header();};
 var profile=document.getElementById("profile"),pb=document.getElementById("profileBtn");pb.onclick=function(ev){ev.stopPropagation();profile.classList.toggle("open");};document.onclick=function(ev){if(!profile.contains(ev.target)&&ev.target!==pb)profile.classList.remove("open");};
 function openLibrary(cat){
   if(!requirePanelLicense())return;
   if(updateRequired){showUpdateGate();return;}
   document.getElementById("home").classList.add("hidden");
   if(cat==="skin-glow"||cat==="distortion-pro"||cat==="distortions:pro"){
     distortionTier="pro";cat="distortions";
   }else if(cat==="distortions")distortionTier="basic";
   if(cat==="favorites" && current && current!=="favorites")lastCategory=current;
   enterPreviewGroup(cat);
 }
 function openHome(){if(!requirePanelLicense())return;hideCategoryLoader();document.getElementById("home").classList.remove("hidden");document.getElementById("profile").classList.remove("open");syncDistortionSwitch();refreshPreviewPlayback();}
 var homeBtns=document.querySelectorAll("[data-home-cat]");for(var hb=0;hb<homeBtns.length;hb++)homeBtns[hb].onclick=function(){openLibrary(this.getAttribute("data-home-cat"));};
 document.getElementById('backHome').onclick=openHome;
 var officialBrand=document.getElementById('brandHome');
 if(officialBrand){officialBrand.onclick=null;officialBrand.onkeydown=null;officialBrand.setAttribute('tabindex','-1');officialBrand.setAttribute('aria-disabled','true');officialBrand.style.cursor='default';}
 document.getElementById("profileActivate").onclick=openLicenseModal;
 document.getElementById("profileManage").onclick=openSubscriptionManager;
 document.getElementById("profilePurge").onclick=function(){
   document.getElementById("profile").classList.remove("open");
   var host=resolveLocalPath("jsx/host.jsx"),prefix='if(typeof AUREFFX_ENGINE_VERSION==="undefined"||AUREFFX_ENGINE_VERSION!=="2.0.11-rev4"){$.evalFile(new File('+q(host)+'));}';
   setStatus("Purging After Effects memory and cache...");
   cs.evalScript(prefix+'aureffxPurgeAllCaches();',function(r){
     var a=String(r||"").split("|");
     if(a[0]==="OK")setStatus("Purge complete · After Effects memory and cache cleared.","ok");else setStatus(a.slice(1).join(" - ")||"Could not purge After Effects cache.","err");
   });
 };
 document.getElementById("afx65UpgradeForm").addEventListener("submit",afx65ActivatePaid);
 document.getElementById("afx65UpgradeClose").onclick=afx65CloseUpgrade;
 document.getElementById("afx65UpgradeCancel").onclick=afx65CloseUpgrade;
 document.getElementById("afx65UpgradeModal").onclick=function(ev){if(ev.target===this)afx65CloseUpgrade();};
 document.getElementById("afx65UpgradeReveal").onclick=function(){
   var input=document.getElementById("afx65UpgradeKey"),show=input.type==="password";
   input.type=show?"text":"password";this.setAttribute("aria-pressed",show?"true":"false");
   input.focus();
 };
 var afx65LanguageSelect=document.getElementById("afxV10Language");
 if(afx65LanguageSelect)afx65LanguageSelect.addEventListener("change",function(){
   var m=document.getElementById("afx65UpgradeModal");if(m.classList.contains("open"))afx65SyncUpgradeCopy();
 });
 document.getElementById("afx65UpgradeModal").addEventListener("keydown",function(ev){
   if((ev.keyCode||ev.which)!==9)return;
   var items=this.querySelectorAll('button:not([disabled]),input:not([disabled])');
   if(!items.length)return;
   if(ev.shiftKey&&document.activeElement===items[0]){ev.preventDefault();items[items.length-1].focus();}
   else if(!ev.shiftKey&&document.activeElement===items[items.length-1]){ev.preventDefault();items[0].focus();}
 });
 document.getElementById("activateLicenseBtn").onclick=activateLicense;
 document.getElementById("licenseRenewBtn").onclick=openRenewal;
 document.getElementById("licenseClose").onclick=closeLicenseModal;
 document.getElementById("licenseModal").onclick=function(ev){if(ev.target===this)closeLicenseModal();};
 document.getElementById("licenseKeyInput").addEventListener("input",syncFreeActivationEmail);
 document.getElementById("licenseKeyInput").onkeydown=function(ev){if((ev.keyCode||ev.which)===13)activateLicense();};
 var freeActivationEmailInput=document.getElementById("licenseFreeEmailInput");
 if(freeActivationEmailInput)freeActivationEmailInput.onkeydown=function(ev){if((ev.keyCode||ev.which)===13)activateLicense();};
 document.getElementById("billingRenew").onclick=openRenewal;
  document.getElementById("profileExclusiveProof").onclick=function(){
    var box=document.getElementById("exclusiveProofBox");
    box.style.display=box.style.display==="none"?"block":"none";
    if(box.style.display==="block")exclusiveProofMessage(accessPlan==="free"?"Use the email registered with your Free key.":"Purchased effects are linked automatically to your active subscription email.",false);
  };
  document.getElementById("exclusiveProofRequest").onclick=function(){exclusiveProofAction("request");};
  document.getElementById("exclusiveProofVerify").onclick=function(){exclusiveProofAction("verify");};
  document.getElementById("profileUpdates").onclick=function(){document.getElementById("profile").classList.remove("open");setStatus("Checking Aureffx updates...");checkPanelRelease(function(ok){if(ok)ensureSession(function(){loadCatalog();});});};
 document.getElementById("profileHelp").onclick=function(){document.getElementById("profile").classList.remove("open");openExternal("https://discord.gg/8hNtQbhgw6");};
 document.getElementById("updateDownload").onclick=function(){openExternal(updateDownloadUrl||"https://aureffx.com/effects");};

 document.getElementById("customAdd").onclick=openCustomModal;
 document.getElementById("customNewFolder").onclick=function(){customOpenFolderModal();};
 var sidebarTreeToggle=document.getElementById("afxCustomSidebarToggle");
 if(sidebarTreeToggle)sidebarTreeToggle.onclick=function(ev){
   if(ev)ev.stopPropagation();
   customSidebarExpanded=!customSidebarExpanded;
   renderCustomSidebar();
 };
 document.addEventListener("mousemove",customDragMove,true);
 document.addEventListener("mouseup",customDragEnd,true);
 document.documentElement.addEventListener("mouseleave",customDragCancel,false);
 window.addEventListener("blur",customDragCancel,true);
 document.addEventListener("visibilitychange",function(){if(document.hidden)customDragCancel();});
 document.addEventListener("keydown",function(ev){if(ev.key==="Escape"||ev.keyCode===27||ev.key==="Tab"&&ev.altKey)customDragCancel();},true);
 document.addEventListener("dragstart",customBlockNativeDrag,true);
 document.addEventListener("dragover",customBlockNativeDrag,true);
 document.addEventListener("drop",customBlockNativeDrag,true);
 document.addEventListener("contextmenu",customBlockBrowserMenu,true);
 document.getElementById("customFolderBack").onclick=function(){customFolderStep(-1);};
 document.getElementById("customFolderForward").onclick=function(){customFolderStep(1);};
 // Extra mouse buttons are scoped to My Effects. Suppress browser history
 // navigation without interfering with other tabs or host interactions.
 document.addEventListener("mousedown",customFolderSideMouse,true);
 document.addEventListener("mouseup",customFolderSideMouse,true);
 document.addEventListener("auxclick",customFolderSideMouse,true);
 document.addEventListener("keydown",function(ev){
   if(!customFolderNavigationAllowed()||!ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
   var target=ev.target;
   if(target&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable))return;
   if(ev.key==="ArrowLeft"||ev.keyCode===37){ev.preventDefault();customFolderStep(-1);}
   else if(ev.key==="ArrowRight"||ev.keyCode===39){ev.preventDefault();customFolderStep(1);}
 });
 document.getElementById("afxV10Language").addEventListener("change",function(){
   var menu=document.getElementById("afxFolderContext"),modal=document.getElementById("customFolderModal");
   if(menu&&menu.classList.contains("open"))document.getElementById("afxFolderRename").textContent=customLocale("Rename folder","Renomear pasta");
   if(modal&&modal.classList.contains("open")){
     document.getElementById("customFolderTitle").textContent=customRenameTargetId?customLocale("Rename folder","Renomear pasta"):customLocale("New folder","Nova pasta");
     document.getElementById("customFolderCreate").textContent=customRenameTargetId?customLocale("Save name","Salvar nome"):customLocale("Create folder","Criar pasta");
     document.querySelector('label[for="customFolderName"]').textContent=customLocale("Folder name","Nome da pasta");
     document.getElementById("customFolderCancel").textContent=customLocale("Cancel","Cancelar");
   }
 });
 document.getElementById("afxFolderRename").onclick=function(){var id=customContextFolderId;if(id)customOpenFolderModal(id);};
 document.addEventListener("mousedown",function(ev){var menu=document.getElementById("afxFolderContext");if(menu&&menu.classList.contains("open")&&!menu.contains(ev.target))customCloseFolderContext();},true);
 document.addEventListener("keydown",function(ev){if(ev.key==="Escape"||ev.keyCode===27)customCloseFolderContext();},true);
 window.addEventListener("resize",customCloseFolderContext);
 document.getElementById("customFolderCancel").onclick=customCloseFolderModal;
 document.getElementById("customFolderCreate").onclick=customCreateFolder;
 document.getElementById("customFolderModal").onclick=function(ev){if(ev.target===this)customCloseFolderModal();};
 document.getElementById("customFolderName").onkeydown=function(ev){if((ev.keyCode||ev.which)===13){ev.preventDefault();customCreateFolder();}};
 var customLanguagePicker=document.getElementById("afxV10Language");
 if(customLanguagePicker)customLanguagePicker.addEventListener("change",function(){if(current==="custom")render();syncCustomCloudSettings();});
 var folderTrigger=document.getElementById("customFolderTrigger"),folderPopup=document.getElementById("customFolderPopup");
 if(folderTrigger)folderTrigger.addEventListener("click",function(){if(customFolderPopupOpen)customCloseFolderPicker(false);else customOpenFolderPicker();});
 if(folderTrigger)folderTrigger.addEventListener("keydown",customFolderPickerKeydown);
 if(folderPopup)folderPopup.addEventListener("keydown",customFolderPickerKeydown);
 // Capture Escape before the modal handler; Escape closes only the picker first.
 document.addEventListener("keydown",function(ev){if(customFolderPopupOpen&&(ev.key==="Escape"||ev.keyCode===27)){ev.preventDefault();ev.stopImmediatePropagation();customCloseFolderPicker(true);}},true);
 document.addEventListener("mousedown",function(ev){
   if(!customFolderPopupOpen)return;
   if(!document.getElementById("customFolderCombo").contains(ev.target)&&!folderPopup.contains(ev.target))customCloseFolderPicker(false);
 },true);
 document.getElementById("customModal").addEventListener("scroll",customFolderPopupPosition,true);
 window.addEventListener("resize",customFolderPopupPosition);
 var folderLang=document.getElementById("afxV10Language");
 if(folderLang)folderLang.addEventListener("change",function(){customFolderPickerUi();if(customFolderPopupOpen)customFolderPickerRender();});
 document.getElementById("customClose").onclick=closeCustomModal;
 document.getElementById("customCancel").onclick=closeCustomModal;
 document.getElementById("customModal").onclick=function(ev){if(ev.target===this)closeCustomModal();};
 var customFfxInput=document.getElementById("customFfxInput");
 if(customFfxInput)customFfxInput.onchange=function(){
   var files=[];
   for(var i=0;i<(customFfxInput.files||[]).length;i++)files.push(customFfxInput.files[i]);
   if(files.length)customSelectFfxBrowserFiles(files);
   // Clear afterward as well so identical subsequent selections still fire.
   try{customFfxInput.value="";}catch(e){}
 };
 document.getElementById("customModeFfx").onclick=chooseCustomFfx;
 document.getElementById("customPreviewPick").onclick=chooseCustomPreview;
 document.getElementById("customModeStack").onclick=selectCustomStack;
 document.getElementById("customSave").onclick=saveCustomEffect;
 document.getElementById("deleteEffectCancel").onclick=function(){closeDeleteEffectModal(true);};
 document.getElementById("deleteEffectConfirm").onclick=confirmRemoveCustom;
 document.getElementById("deleteEffectModal").onclick=function(ev){if(ev.target===this)closeDeleteEffectModal(true);};
 document.getElementById("deleteEffectModal").onkeydown=function(ev){
   if((ev.keyCode||ev.which)!==9)return;
   // Keep keyboard focus inside the visible confirmation.
   var cancel=document.getElementById("deleteEffectCancel"),confirm=document.getElementById("deleteEffectConfirm");
   if(ev.shiftKey&&document.activeElement===cancel){ev.preventDefault();confirm.focus();}
   else if(!ev.shiftKey&&document.activeElement===confirm){ev.preventDefault();cancel.focus();}
 };
 document.addEventListener("keydown",function(ev){
   if((ev.keyCode||ev.which)!==27)return;
   if(pendingCustomDeletionId!==null){ev.preventDefault();closeDeleteEffectModal(true);return;}
   if(document.getElementById("customFolderModal").classList.contains("open")){
     ev.preventDefault();customCloseFolderModal();return;
   }
   var upgrade=document.getElementById("afx65UpgradeModal");
   if(upgrade&&upgrade.classList.contains("open")){ev.preventDefault();afx65CloseUpgrade();return;}
   closeLicenseModal();closeCustomModal();document.getElementById("profile").classList.remove("open");
 });
 window.addEventListener("offline",function(){syncLicenseGate();setStatus("Offline · valid server activation required to unlock.","err");});
 window.addEventListener("online",function(){setStatus("Connection restored · checking Aureffx license...");ensureSession(function(){loadCatalog();});});
 // Refresh eligibility while Purchased stays open, not only on navigation.
 // A logout/account switch still purges previews immediately above.
 setInterval(function(){
   if(current==="purchases"&&libraryIsOpen())maybeRefreshPurchasedCatalog();
 },15000);

 var afxTransferSend=document.getElementById("afxFreeTransferSend");
 var afxTransferVerify=document.getElementById("afxFreeTransferVerify");
 if(afxTransferSend)afxTransferSend.addEventListener("click",function(){afxFreeTransferAction("request");});
 if(afxTransferVerify)afxTransferVerify.addEventListener("click",function(){afxFreeTransferAction("verify");});
 syncLicenseGate();applyView();syncProfile();syncBillingBanner();syncLicenseModal();syncCustomAccess();renderCustomFolders();retryPendingCustomUploads(); // Private preview/template files from an earlier session are never reusable.
 // Old unscoped 2.0.3 previews cannot be replayed across accounts. New
 // scoped media stays on disk until logout, revocation or a failed owner check.
 removeLegacyExclusivePreviewCache();
 cleanupStalePaidTemplates();applyReleasePolicy(releasePolicy);
 checkPanelRelease(function(ok){
   if(!ok)return;
   if(refreshToken){setStatus("Checking Aureffx license...");ensureSession(function(ok){if(ok&&hasValidatedPanelSession())loadCatalog();});}
   else {syncLicenseGate();setStatus("Activate a license to access AFX Effects.","err");}
 });
 var previewRefreshTimer=null;
 function schedulePreviewRefresh(){if(previewRefreshTimer)clearTimeout(previewRefreshTimer);previewRefreshTimer=setTimeout(function(){previewRefreshTimer=null;refreshPreviewPlayback();},120);}
 try{document.querySelector(".content").addEventListener("scroll",schedulePreviewRefresh);}catch(scrollErr){}
 document.addEventListener("visibilitychange",schedulePreviewRefresh);
 window.addEventListener("resize",schedulePreviewGeometry);
 setInterval(function(){
   // Lock when the server token has expired; a cached label alone never grants access.
   syncLicenseGate();
   if(refreshToken&&!applyBusy&&(!hasValidatedPanelSession()||accessExpiresAt-Date.now()<90000))
     ensureSession(function(){},true);
 },60*1000);
})();