/* REV52: CEP-safe rotation of the light only, not the badge or glyph.
   ES5, no video, GIF, WebP animation, canvas, fetch, or remote dependencies. */
(function(){
 'use strict';
 if(window.AFXEffectsLogo52)return;
 var start=Date.now(),frames=0,moved=0,last=-1,error='',interval=null,roots=0;
 function tick(){
  try{
   var parts=document.querySelectorAll('.afx52-logo .afx52-sweep');
   roots=parts.length;
   var paused=document.body.classList.contains('afx-no-motion');
   var angle=(((Date.now()-start)%4740)/4740)*360;
   for(var i=0;i<parts.length;i++){
    if(paused){parts[i].style.display='none';continue;}
    parts[i].style.display='block';
    var trans='rotate('+angle.toFixed(2)+'deg) scale(1.65)';
    parts[i].style.webkitTransform=trans;
    parts[i].style.transform=trans;
   }
   if(!paused&&parts.length){frames++;if(last>=0&&Math.abs(last-angle)>0.5)moved++;last=angle;}
  }catch(e){error=String(e&&e.message||e).slice(0,160);}
 }
 function boot(){
  if(interval!==null)return;
  tick();interval=window.setInterval(tick,60);
  document.addEventListener('visibilitychange',tick,false);
  window.addEventListener('focus',tick,false);
 }
 window.AFXEffectsLogo52={status:function(){return {elements:roots,frames:frames,movementChanges:moved,angle:last,paused:document.body.classList.contains('afx-no-motion'),error:error};},refresh:tick};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,false);else boot();
})();
