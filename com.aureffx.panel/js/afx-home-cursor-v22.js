/* REV24 Home dynamic pointer lighting, respects Main Color + Motion switch */
(function(){
 'use strict';
 var home=document.getElementById('home');if(!home)return;
 var light=document.createElement('div');light.className='afx-home-cursor-light';
 light.setAttribute('aria-hidden','true');home.appendChild(light);
 var wantedX=0,wantedY=0,atX=0,atY=0,frame=0,active=false;
 function enabled(){return !document.body.classList.contains('afx-no-motion')&&!home.classList.contains('hidden');}
 function move(ev){
  if(!enabled())return;
  var b=home.getBoundingClientRect();wantedX=ev.clientX-b.left;wantedY=ev.clientY-b.top;
  if(!active){atX=wantedX;atY=wantedY;active=true;light.classList.add('is-active');}
  if(!frame)frame=requestAnimationFrame(draw);
 }
 function draw(){frame=0;
  if(!enabled()||!active){light.classList.remove('is-active');active=false;return;}
  atX+=(wantedX-atX)*.24;atY+=(wantedY-atY)*.24;
  light.style.left=(atX-240)+'px';light.style.top=(atY-240)+'px';
  if(Math.abs(wantedX-atX)>0.3||Math.abs(wantedY-atY)>0.3)frame=requestAnimationFrame(draw);
 }
 function end(){active=false;light.classList.remove('is-active');if(frame){cancelAnimationFrame(frame);frame=0;}}
 home.addEventListener('pointermove',move,false);
 home.addEventListener('mousemove',move,false); // compatibility with older CEP
 home.addEventListener('mouseleave',end,false);
 home.addEventListener('touchstart',end,false);
 document.addEventListener('visibilitychange',function(){if(document.hidden)end();});
 new MutationObserver(function(){if(!enabled())end();}).observe(home,{attributes:true,attributeFilter:['class']});
})();
