function CSInterface(){}
CSInterface.prototype.evalScript=function(script,callback){
 if(window.__adobe_cep__){window.__adobe_cep__.evalScript(script,callback||function(){});}
};
CSInterface.prototype.getSystemPath=function(type){
 return window.__adobe_cep__ ? window.__adobe_cep__.getSystemPath(type) : "";
};
CSInterface.prototype.openURLInDefaultBrowser=function(url){
 if(window.__adobe_cep__&&window.__adobe_cep__.openURLInDefaultBrowser){
  return window.__adobe_cep__.openURLInDefaultBrowser(url);
 }
 return false;
};
CSInterface.SystemPath={
 USER_DATA:"userData",
 COMMON_FILES:"commonFiles",
 MY_DOCUMENTS:"myDocuments",
 APPLICATION:"application",
 EXTENSION:"extension",
 HOST_APPLICATION:"hostApplication"
};
