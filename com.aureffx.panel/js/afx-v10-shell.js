/* AFX Effects v10 CEP visual corrections. Loaded AFTER original functional engine. */
(function(){
 'use strict';
 var body=document.body;body.classList.add('afx-v10');
 var $=function(q){return document.querySelector(q);};
 var make=function(tag,cls){var e=document.createElement(tag);e.className=cls;return e;};
 var logo='assets/afx-monogram.svg';
 ['.brand-logo','.homeLogo','.categoryLoaderLogo','.updateLogo','.applyProgressLogo','.afx-access-logo img'].forEach(function(sel){var e=$(sel);if(e&&e.tagName.toLowerCase()==='img')e.setAttribute('src',logo);});
 // Home hero has a separate standalone AFX mark without the enclosing logo frame.
 var heroMark=$('.afx-hero-mark-img');if(heroMark)heroMark.setAttribute('src','assets/afx-hero-mark.svg');
 var profileBtn=$('#profileBtn'),quick=make('button','afx-theme-quick');
 quick.id='afxThemeQuick';quick.type='button';quick.setAttribute('aria-label','Switch light/dark mode');quick.title='Toggle light / dark mode';
 var icons=$('.icons');if(icons&&profileBtn){
  quick.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.9A8.4 8.4 0 0 1 9.1 3.5a8.5 8.5 0 1 0 11.4 11.4Z"/></svg>';
  icons.insertBefore(quick,profileBtn);
  profileBtn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 2.8h3l.5 2.3a7.4 7.4 0 0 1 1.7.9l2.2-.8 2.1 2.1-.8 2.2c.4.5.7 1.1.9 1.7l2.2.5v3l-2.2.5a7.5 7.5 0 0 1-.9 1.7l.8 2.2-2.1 2.1-2.2-.8a7.4 7.4 0 0 1-1.7.9l-.5 2.2h-3l-.5-2.2a7.4 7.4 0 0 1-1.7-.9l-2.2.8-2.1-2.1.8-2.2a7.4 7.4 0 0 1-.9-1.7l-2.2-.5v-3l2.2-.5a7.4 7.4 0 0 1 .9-1.7l-.8-2.2 2.1-2.1 2.2.8a7.4 7.4 0 0 1 1.7-.9l.5-2.3Z"/><circle cx="12" cy="12" r="3"/></svg>';
  profileBtn.title='Settings';profileBtn.setAttribute('aria-label','Settings');
  var updateMoon=function(){var light=body.getAttribute('data-afx-theme')==='light';quick.setAttribute('aria-pressed',light?'true':'false');quick.innerHTML=light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2m10-10h-2M4 12H2m17.07-7.07-1.42 1.42M6.35 17.65l-1.42 1.42m14.14 0-1.42-1.42M6.35 6.35 4.93 4.93"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.9A8.4 8.4 0 0 1 9.1 3.5a8.5 8.5 0 1 0 11.4 11.4Z"/></svg>';};
  quick.addEventListener('click',function(e){e.stopPropagation();var next=body.getAttribute('data-afx-theme')==='light'?'dark':'light';if(window.__AFX_V9_VIEW__&&window.__AFX_V9_VIEW__.setTheme)window.__AFX_V9_VIEW__.setTheme(next);else body.setAttribute('data-afx-theme',next);updateMoon();});
  var obs=new MutationObserver(updateMoon);obs.observe(body,{attributes:true,attributeFilter:['data-afx-theme']});updateMoon();
 }
 // Update only icons of home-category buttons, leaving original click handlers intact.
 var iconsMap={distortions:'<path d="m12 3 9 9-9 9-9-9Z"/><path d="m12 8 4 4-4 4-4-4Z"/>',cc:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a9 9 0 0 1 0 18"/>',transitions:'<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>',shakes:'<path d="M2 13c2-4 3 4 5 0s3-4 5 0 3 4 5 0 3-4 5 0"/>',crt:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 8h10M7 12h10M7 16h6"/>','skin-glow':'<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>'};
 Array.prototype.forEach.call(document.querySelectorAll('.homeNav .homeBtn'),function(btn){var key=btn.getAttribute('data-home-cat')||(btn.hasAttribute('data-v9-pro')?'skin-glow':'');var icon=btn.querySelector('.afx-home-card-icon');if(icon&&iconsMap[key])icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+iconsMap[key]+'</svg>';});
 Array.prototype.forEach.call(document.querySelectorAll('.afx-home-shortcut'),function(btn){var icon=btn.querySelector('.afx-home-shortcut-icon');if(!icon)return;icon.innerHTML=btn.getAttribute('data-home-cat')==='custom'?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/></svg>';});
 // Preserve original effect preview loading screen EXACTLY (approved); do not modify its behavior.
 // Responsive density: actual v2.0.0 zoom handlers change grid class; CSS uses computed effective columns.
 var grid=$('#grid'),content=$('.content'), zoomIn=$('#zoomIn'),zoomOut=$('#zoomOut');
 function refreshDensity(){if(!grid||!content)return;var desired=grid.classList.contains('view-large')?2:grid.classList.contains('view-compact')?4:3;var width=content.clientWidth-24;var maxCols=Math.max(1,Math.floor((width+10)/(170+10)));var cols=Math.max(1,Math.min(maxCols,desired));grid.style.setProperty('--afx-effective-columns',String(cols));if(zoomIn)zoomIn.setAttribute('aria-disabled',desired<=2?'true':'false');if(zoomOut)zoomOut.setAttribute('aria-disabled',desired>=4?'true':'false');}
 if(grid){var gridObserver=new MutationObserver(refreshDensity);gridObserver.observe(grid,{attributes:true,attributeFilter:['class']});}
 if(zoomIn)zoomIn.addEventListener('click',refreshDensity);if(zoomOut)zoomOut.addEventListener('click',refreshDensity);
 if(content){if(typeof ResizeObserver==='function'){new ResizeObserver(refreshDensity).observe(content);}window.addEventListener('resize',refreshDensity);}
 var density=$('.density');if(density)density.classList.add('afx-zoom-control');
 // Apply label and badges now come from server-backed effect data; decorate rows only.
 function decorateCards(){var cards=document.querySelectorAll('#grid .card');Array.prototype.forEach.call(cards,function(card){var badge=card.querySelector('.proBadge');if(badge){badge.classList.toggle('afx-free-badge',badge.textContent.trim()==='FREE');badge.classList.toggle('afx-basic-badge',badge.textContent.trim()==='BASIC');}});}
 if(grid){var cardObserver=new MutationObserver(function(){decorateCards();refreshDensity();});cardObserver.observe(grid,{childList:true});}
 decorateCards();refreshDensity();
 // Change any still-hardcoded visual logo used when applying. Leave legitimate host paths unchanged.
 var aLogo=$('.applyProgressLogo');if(aLogo&&aLogo.tagName.toLowerCase()==='img')aLogo.src=logo;
 window.__AFX_V10_VIEW__={refreshDensity:refreshDensity};
})();

(function(){
  function pressAnim(btn){if(!btn)return;btn.classList.remove('afx-tab-press');void btn.offsetWidth;btn.classList.add('afx-tab-press');setTimeout(function(){btn.classList.remove('afx-tab-press');},260);}
  Array.prototype.forEach.call(document.querySelectorAll('.afx-tab'),function(btn){btn.addEventListener('click',function(){pressAnim(btn);});});
  Array.prototype.forEach.call(document.querySelectorAll('.homeNav .homeBtn small,.afx-home-shortcut small'),function(el){el.parentNode&&el.parentNode.removeChild(el);});
  var ap=document.getElementById('autoplayToggle');
  function syncAutoplaySkin(){if(!ap)return;ap.classList.toggle('off',!ap.classList.contains('on'));}
  if(ap){new MutationObserver(syncAutoplaySkin).observe(ap,{attributes:true,attributeFilter:['class']});syncAutoplaySkin();}
})();
