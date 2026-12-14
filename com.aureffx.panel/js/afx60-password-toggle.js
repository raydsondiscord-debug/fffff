/* REV60 — presentational password visibility only; activation remains in main.js. */
(function(){
  "use strict";
  var input=document.getElementById("licenseKeyInput");
  var toggle=document.getElementById("afx60RevealKey");
  if(!input||!toggle)return;
  toggle.addEventListener("click",function(){
    var visible=input.type==="password";
    input.type=visible?"text":"password";
    toggle.setAttribute("aria-pressed",visible?"true":"false");
    toggle.setAttribute("aria-label",visible?"Hide license key":"Show license key");
    toggle.title=visible?"Hide license key":"Show license key";
    input.focus();
  });
})();
