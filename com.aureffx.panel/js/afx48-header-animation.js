/* REV48 — AFX Effects header. One animation, one real badge. CEP-safe ES5.
 * No Canvas, no remote images, no duplicate gate, no licensing changes.
 */
(function(){
 'use strict';
 if(window.AFXEffectsHeader48)return;
 var interval=null,started=Date.now(),frames=0,changes=0,lastAngle=-1,lastError='',badge=null;
 function getBadge(){return document.getElementById('brandHome');}
 function disabled(){
  // Honor the panel Animations preference. A Windows preference is reported
  // by check() but will not suppress an explicitly enabled panel animation.
  return document.body.classList.contains('afx-no-motion');
 }
 function mount(){
  var host=getBadge();if(!host)return false;
  if(badge!==host)badge=host;
  var old=host.querySelectorAll('.afx128-motion-badge,.afx46-header-anim,.afx47-light,.afx47-reflection,#afxBadgeScriptSweep');
  for(var i=0;i<old.length;i++){if(old[i].parentNode)old[i].parentNode.removeChild(old[i]);}
  var rotor=host.querySelector('.afx48-rotor');
  if(!rotor){
   rotor=document.createElement('span');rotor.className='afx48-rotor';rotor.setAttribute('aria-hidden','true');
   rotor.innerHTML='<i class="afx48-spark"></i><i class="afx48-beam"></i>';
   host.appendChild(rotor);
  }
  if(!host.querySelector('.afx48-glyph-glint')){
   var sheen=document.createElement('span');sheen.className='afx48-glyph-glint';
   sheen.setAttribute('aria-hidden','true');host.appendChild(sheen);
  }
  host.setAttribute('data-afx48-mounted','1');
  return true;
 }
 function tick(){
  try{
   var host=getBadge();if(!host)return;
   var r=host.querySelector('.afx48-rotor');if(!r||badge!==host){if(!mount())return;r=host.querySelector('.afx48-rotor');}
   if(!r)return;
   if(disabled()){
    host.setAttribute('data-afx48-state','paused');
    r.style.display='none';var sh=host.querySelector('.afx48-glyph-glint');if(sh)sh.style.display='none';return;
   }
   r.style.display='block';
   // Time-based progression prevents a stalled frame counter from speeding up
   // or rewinding after the CEP window is minimized/restored.
   var angle=((Date.now()-started)%7200)/7200*360;
   r.style.webkitTransform='rotate('+angle.toFixed(2)+'deg)';
   r.style.transform='rotate('+angle.toFixed(2)+'deg)';
   var sheen=host.querySelector('.afx48-glyph-glint');
   if(sheen){
    sheen.style.display='block';
    sheen.style.backgroundPosition=(100-angle/360*200).toFixed(1)+'% 50%';
   }
   frames++;
   if(lastAngle>=0&&Math.abs(lastAngle-angle)>0.18)changes++;
   lastAngle=angle;
   host.setAttribute('data-afx48-state','running');
  }catch(e){lastError=String(e&&e.message||e).slice(0,140);}
 }
 function check(){
  var host=getBadge(),r=host&&host.querySelector('.afx48-rotor');
  return {mounted:!!r,enabled:!disabled(),frames:frames,positionChanges:changes,
    state:host&&host.getAttribute('data-afx48-state'),lastError:lastError};
 }
 function boot(){
  if(interval!==null)return;
  mount();tick();interval=setInterval(tick,55);
  if(typeof MutationObserver==='function'){
   var top=document.querySelector('.topbar');
   if(top)new MutationObserver(function(){
    var host=getBadge();if(host&&!host.querySelector('.afx48-rotor'))mount();
   }).observe(top,{childList:true,subtree:false});
  }
  document.addEventListener('visibilitychange',tick,false);
  window.addEventListener('focus',tick,false);
 }
 window.AFXEffectsHeader48={check:check,refresh:function(){mount();tick();}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,false);
 else boot();
})();
