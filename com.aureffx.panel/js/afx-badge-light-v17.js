/* AFX Effects v10 REV17: AFX Script-style rounded-sector illumination.
   The user-approved logo and tilted outline are static. Only a rounded light
   sector sweeps inside the badge. No SVG/CSS clip-path/conic gradients,
   for compatibility with older Adobe CEP Chromium versions.
*/
(function(){
 'use strict';
 var badge=document.getElementById('brandHome');
 if(!badge)return;
 // REV40 restored this script but no code inserted the required canvas.
 // Create it inside the badge without touching the approved AFX artwork.
 var canvas=document.getElementById('afxBadgeScriptSweep');
 if(!canvas){
  canvas=document.createElement('canvas');
  canvas.id='afxBadgeScriptSweep';
  canvas.className='afx-badge-script-sweep';
  canvas.setAttribute('aria-hidden','true');
  badge.insertBefore(canvas,badge.firstChild);
 }
 if(!canvas.getContext)return;
 var ctx=canvas.getContext('2d');
 if(!ctx)return;
 var start=Date.now(),period=7200,timer=null;
 var lastColor='',rgba=[85,0,255];
 var TAU=Math.PI*2;
 function extractColor(){
  var v='';
  try{v=window.getComputedStyle(document.body).getPropertyValue('--afx-rgb').trim();}catch(e){}
  if(v===lastColor)return;
  lastColor=v;
  var parts=v.split(',').map(function(x){return Number(x.trim());});
  if(parts.length===3&&parts.every(function(x){return isFinite(x)&&x>=0&&x<=255})){rgba=parts;return;}
  var hex='';
  try{hex=window.getComputedStyle(document.body).getPropertyValue('--accent').trim();}catch(e){}
  if(/^#[0-9a-f]{6}$/i.test(hex))rgba=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
 }
 function fill(alpha){return 'rgba('+rgba[0]+','+rgba[1]+','+rgba[2]+','+alpha+')';}
 function roundClip(w,h,r){
  ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(w-r,0);ctx.quadraticCurveTo(w,0,w,r);
  ctx.lineTo(w,h-r);ctx.quadraticCurveTo(w,h,w-r,h);
  ctx.lineTo(r,h);ctx.quadraticCurveTo(0,h,0,h-r);
  ctx.lineTo(0,r);ctx.quadraticCurveTo(0,0,r,0);ctx.closePath();ctx.clip();
 }
 function draw(){
  if(!document.body||!document.body.contains(badge))return;
  var inactive=document.body.classList.contains('afx-no-motion') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(inactive){canvas.style.display='none';badge.removeAttribute('data-afx-sweep-running');return;}
  canvas.style.display='block';
  var cssW=canvas.clientWidth||badge.clientWidth||46;
  var cssH=canvas.clientHeight||badge.clientHeight||46;
  var dpr=Math.min(2,window.devicePixelRatio||1);
  var pw=Math.round(cssW*dpr),ph=Math.round(cssH*dpr);
  if(canvas.width!==pw)canvas.width=pw;
  if(canvas.height!==ph)canvas.height=ph;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,cssW,cssH);
  extractColor();
  ctx.save();roundClip(cssW,cssH,Math.max(7,cssW*.245));
  var cx=cssW*.51,cy=cssH*.52;
  var radius=Math.max(cssW,cssH)*.81;
  // Original AFX Script image: a medium-width crescent/wedge segment;
  // center stays in place, only the light angle changes.
  var phase=((Date.now()-start)%period)/period;
  var end=(phase*TAU)+2.93;
  var spread=.91; // 52 degree sector, not the oversized REV16 spotlight.
  var steps=38;
  var grd=ctx.createRadialGradient(cx,cy,radius*.04,cx,cy,radius);
  grd.addColorStop(0,fill(.10));
  grd.addColorStop(.28,fill(.26));
  grd.addColorStop(.69,fill(.83));
  grd.addColorStop(1,fill(1.0));
  // Angular falloff creates the smooth crescent seen in AFX Script, not a triangle.
  for(var n=0;n<steps;n++){
   var p=(n+.5)/steps;
   var a0=end-spread+p*spread;
   var a1=a0+spread/steps+.005;
   var alpha=Math.pow(p,.54)*.84+.16;
   ctx.globalAlpha=alpha;
   ctx.fillStyle=grd;
   ctx.beginPath();ctx.moveTo(cx,cy);
   ctx.arc(cx,cy,radius,a0,a1,false);
   ctx.closePath();ctx.fill();
  }
  // Soft outer edge highlights the curved corner as the sector travels.
  ctx.globalAlpha=.25;
  ctx.lineWidth=1.2;
  ctx.strokeStyle=fill(.60);
  ctx.beginPath();ctx.arc(cx,cy,radius*.74,end-spread*.35,end,false);ctx.stroke();
  ctx.restore();
  badge.setAttribute('data-afx-sweep-running','1');
 }
 draw();
 timer=window.setInterval(draw,33);
 window.addEventListener('resize',draw);
 window.addEventListener('focus',draw);
})();
