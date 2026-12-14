/* AFX Effects v8 TEST integration: visual shell only. Retains real main.js and host.jsx. */
(function(){
 'use strict';
 var $=function(q){return document.querySelector(q)};
 function make(tag,cls,txt){var x=document.createElement(tag);if(cls)x.className=cls;if(txt)x.textContent=txt;return x;}
 function afxLogoHTML(mode){
  // The original alpha artwork is used whole; a CSS mask recolors without rotating or redrawing.
  return '<span class="afx-official-logo afx-official-logo--'+mode+'" role="img" aria-label="AFX">'
   +'<span class="afx-logo-painted" aria-hidden="true"></span></span>';
 }
 function scheduleOfficialLogoRender(){} // CSS automatically follows Main Color and resizes.
 function replaceAFXInlineLogos(){
  [['.categoryLoaderLogo','loader'],['.updateLogo','update'],['.applyProgressLogo','progress']].forEach(function(spec){
   Array.prototype.forEach.call(document.querySelectorAll(spec[0]),function(node){
    if(node.getAttribute('data-afx-logo-replaced')==='1')return;
    var wrap=document.createElement('span');wrap.setAttribute('data-afx-logo-replaced','1');
    wrap.className=(node.className||'')+' afx-logo-replaced';
    // REV68: progress must use a single vector mask. The older PNG alpha
   // reconstruction loses small outline segments in CEP Chromium.
   wrap.innerHTML=spec[1]==='progress'
     ? '<span class="afx68ProgressMark" role="img" aria-label="AFX"></span>'
     : afxLogoHTML(spec[1]);
    if(node.parentNode)node.parentNode.replaceChild(wrap,node);
   });
  });
 }

 var body=document.body, top=$('.topbar'), home=$('#home'), cats=$('#categories'), brand=$('#brandHome'), icons=$('.icons');
 if(!top||!home||!cats||!brand||!icons)return;
 body.classList.add('afx-v8');
 var word=brand.querySelector('.brand-word');if(word)word.remove();
 brand.innerHTML="<span class=\"afx52-logo\" aria-hidden=\"true\"><span class=\"afx52-badge afx52-badge--dark\"></span><span class=\"afx52-badge afx52-badge--light\"></span><span class=\"afx53-glyph\"></span><span class=\"afx52-sweep\"></span></span>"; // REV52: one CSS/JS animated original badge, no legacy media decoders.
 var homeLogo=home.querySelector('.homeLogo');if(homeLogo)homeLogo.outerHTML=afxLogoHTML('hero');
 brand.setAttribute('title','Home');
 var nav=make('div','afx-tabs afx-header-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','Home and Library navigation');
 var homeNav=make('button','afx-tab','HOME');homeNav.type='button';homeNav.id='afxHomeNav';
 var libNav=make('button','afx-tab','LIBRARY');libNav.type='button';libNav.id='afxLibraryNav';
 nav.appendChild(homeNav);nav.appendChild(libNav);
 top.insertBefore(nav,cats);
 var badge=make('div','afx-account-badge');badge.innerHTML='<span class="afx-avatar">A</span><span id="afxAccountTier">Free</span><span class="afx-chevron">⌄</span>';
 icons.insertBefore(badge,icons.firstChild);
 var viewport=make('div','afx-viewport'), workspace=make('div','afx-workspace'), sidebar=make('aside','afx-sidebar'), main=make('main','afx-main');
 viewport.appendChild(home);viewport.appendChild(workspace);workspace.appendChild(sidebar);workspace.appendChild(main);top.after(viewport);
 var sideHead=make('div','afx-side-title');sideHead.innerHTML='<span>WORKSPACE</span><strong>Effect library</strong>';
 var catHeading=make('div','afx-section-label','CATEGORIES');
 sidebar.appendChild(sideHead);sidebar.appendChild(catHeading);sidebar.appendChild(cats);
 var custom=cats.querySelector('.cat[data-cat="custom"]');if(custom)custom.remove();
 var pro=make('button','afx-pro-category','Distortion Pro');pro.id='afxProCategory';pro.type='button';pro.innerHTML='<span class="afx-side-icon">✧</span><span class="afx-side-label">Distortion Pro</span><span class="afx-grip">⠿</span>';var firstDist=cats.querySelector('.cat[data-cat="distortions"]');if(firstDist&&firstDist.nextSibling)cats.insertBefore(pro,firstDist.nextSibling);else cats.appendChild(pro);
 var personal=make('div','afx-personal');personal.appendChild(make('div','afx-section-label','PERSONAL SPACE'));
 if(custom){
  custom.classList.add('afx-personal-row');
  var customTree=make('div','afx-custom-sidebar-tree');customTree.id='afxCustomSidebarTree';
  var customRow=make('div','afx-custom-sidebar-row');
  customRow.appendChild(custom);
  var treeToggle=make('button','afx-custom-sidebar-toggle');treeToggle.id='afxCustomSidebarToggle';treeToggle.type='button';
  treeToggle.setAttribute('aria-expanded','false');treeToggle.setAttribute('aria-controls','afxCustomSidebarFolders');
  treeToggle.setAttribute('aria-label','Expand folders');treeToggle.title='Expand folders';
  treeToggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  customRow.appendChild(treeToggle);customTree.appendChild(customRow);
  var folderList=make('div','afx-custom-sidebar-folders');folderList.id='afxCustomSidebarFolders';
  folderList.setAttribute('role','group');folderList.setAttribute('aria-label','My Effects folders');
  folderList.hidden=true;customTree.appendChild(folderList);
  personal.appendChild(customTree);
 }
 var fav=$('#favorites');if(fav){fav.classList.add('afx-personal-row');personal.appendChild(fav);}
 sidebar.appendChild(personal);
 var paneHead=make('div','afx-pane-header');paneHead.innerHTML='<div class="afx-pane-identity"><span class="afx-pane-symbol">▣</span><span class="afx-pane-title"><small>CATEGORY ONE</small><strong id="afxCategoryTitle">Distortions</strong></span></div>';
 var actions=make('div','afx-pane-actions');var undo=$('#undoApply');undo.classList.add('afx-header-pill');undo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9H4V4"/><path d="M4.5 9A8 8 0 1 1 4 15"/></svg><span>Undo</span>';
 actions.appendChild(undo);
 var first=make('button','afx-header-pill','');first.type='button';first.id='afxFirst';first.title='Favorites first';first.setAttribute('aria-pressed','false');first.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="afx-star" d="m12 3 2.65 5.39 5.95.86-4.3 4.2 1.02 5.93L12 16.58 6.68 19.38l1.02-5.93-4.3-4.2 5.95-.86L12 3Z"/></svg><span>First</span>';
 actions.appendChild(first);var count=$('#count');count.classList.add('afx-count');actions.appendChild(count);
 paneHead.appendChild(actions);main.appendChild(paneHead);
 var billing=$('#billingBanner');main.appendChild(billing);
 var toolbar=$('.toolbar'), autoplay=$('#autoplayToggle');if(autoplay)toolbar.appendChild(autoplay);
 main.appendChild(toolbar);var customFolderToolbar=$('#customFolderToolbar');if(customFolderToolbar)main.appendChild(customFolderToolbar);main.appendChild($('.content'));main.appendChild($('.bottomtools'));main.appendChild($('#status'));
 // Preserve original events: buttons are hooked by main.js immediately after this shell.
 homeNav.onclick=function(){var b=$('#backHome');if(b&&b.onclick)b.onclick();};
 libNav.onclick=function(){home.classList.add('hidden');var c=cats.querySelector('.cat.active')||cats.querySelector('.cat[data-cat="distortions"]');if(c&&c.onclick)c.onclick();};
 var profile=$('#profileBtn');profile.innerHTML='<span class="afx-settings-user">A</span><span class="afx-settings-label">Account</span><span class="afx-chevron">⌄</span>';
 var favIcon=['◈','◒','⇄','⌁','▤'];
 Array.prototype.forEach.call(cats.querySelectorAll('.cat'),function(btn,i){
   var label=btn.textContent.trim();btn.removeAttribute('title');btn.innerHTML='<span class="afx-side-icon">'+favIcon[i%favIcon.length]+'</span><span class="afx-side-label">'+label+'</span><span class="afx-grip">⠿</span>';
 });
 if(custom){custom.removeAttribute('title');custom.innerHTML='<span class="afx-side-icon">✦</span><span class="afx-side-label">My Effects</span><span class="afx-grip">↗</span>';}
 if(fav){fav.innerHTML='<span class="afx-global-fav-label">All favorites</span><span class="afx-global-fav-star" aria-hidden="true">☆</span>';fav.removeAttribute('title');fav.removeAttribute('aria-label');fav.setAttribute('aria-pressed','false');}
 var setView=function(){var onHome=!home.classList.contains('hidden');body.classList.toggle('afx-on-home',onHome);homeNav.classList.toggle('active',onHome);libNav.classList.toggle('active',!onHome);};
 var observer=new MutationObserver(setView);observer.observe(home,{attributes:true,attributeFilter:['class']});setView();
 var plan=$('#profilePlan'),tier=$('#afxAccountTier');if(plan&&tier){var syncPlan=function(){var x=plan.textContent||'';tier.textContent=/Pro/i.test(x)?'Pro':/Basic/i.test(x)?'Basic':'Free';var label=document.querySelector('.afx-settings-label');if(label)label.textContent=tier.textContent;};new MutationObserver(syncPlan).observe(plan,{characterData:true,childList:true,subtree:true});syncPlan();}

 body.classList.add('afx-v9');
 // V9: faithful Home presentation while retaining the seven real category button nodes.
 function v9El(tag,cls,html){var e=document.createElement(tag);e.className=cls||'';if(html!==undefined)e.innerHTML=html;return e;}
 var hero=home.querySelector('.homeHero'),bodyHome=home.querySelector('.homeBody'),homeList=home.querySelector('.homeNav');
 if(hero&&bodyHome&&homeList){
  hero.innerHTML='<div class="afx-home-hero-copy"><div class="afx-home-kicker">YOUR CREATIVE STARTING POINT</div><h1>Effects, <em>without limits.</em></h1><p>Select a library to start creating. Browse effects and previews.</p></div>';
  var toolbarHome=v9El('div','afx-home-heading','<strong>BROWSE CATEGORIES</strong>');
  bodyHome.insertBefore(toolbarHome,homeList);
  homeList.classList.add('afx-home-grid');
  var categoriesHome=[['distortions','Distortions'],['cc','CC'],['transitions','Transitions'],['shakes','Shakes'],['crt','CRT'],['skin-glow','Distortion Pro'],['custom','My Effects'],['favorites','All favorites']];
  for(var n=0;n<categoriesHome.length;n++){
   var spec=categoriesHome[n],node=homeList.querySelector('[data-home-cat="'+spec[0]+'"]');
   if(!node&&spec[0]==='skin-glow'){
    node=v9El('button','homeBtn');node.type='button';node.setAttribute('data-v9-pro','1');node.setAttribute('data-home-cat','skin-glow');node.onclick=function(){home.classList.add('hidden');var b=document.getElementById('afxProCategory');if(b&&b.onclick)b.onclick();};homeList.appendChild(node);
   }
   if(!node)continue;
   node.classList.remove('afx-home-shortcut');
   node.innerHTML='<span>'+spec[1]+'</span>';
   homeList.appendChild(node);
  }
  var shortcuts=bodyHome.querySelector('.afx-home-shortcuts');if(shortcuts)shortcuts.remove();
 }
 // Render when loaders (initially display:none) become visible; no polling.
 ['categoryLoader','applyOverlay','updateOverlay'].forEach(function(id){
  var el=document.getElementById(id);
  if(el&&window.MutationObserver)new MutationObserver(scheduleOfficialLogoRender).observe(el,{attributes:true,attributeFilter:['class','style']});
 });
 // V9: a clear animated official logo, not the old raster symbol.
 var v9Logo=document.getElementById('brandHome');if(v9Logo){v9Logo.classList.add('afx-animated-brand');v9Logo.title='AFX Effects Home';}
 replaceAFXInlineLogos();
 scheduleOfficialLogoRender();
 // These are labels, not the internal extension ID, paths, protocol or API.
 ['.categoryLoaderTitle','.updateTitle','.updateCopy','.version','.licenseKicker','.licenseTitle','.licenseCopy','.applyProgressFoot'].forEach(function(selector){var node=$(selector);if(node)node.textContent=(node.textContent||'').replace(/Aureffx/g,'AFX Effects');});
 var profilePanel=document.getElementById('profile');
 if(profilePanel){
  var appearance=v9El('div','afx-appearance','<div class="afx-appearance-title">APPEARANCE</div><label class="afx-pref-row">Main color <span class="afx-color-picker"><input id="afxV9Accent" type="color" value="#5500ff" title="Select color"><code id="afxV9AccentHex">#5500FF</code></span></label><div class="afx-appearance-palette"><button type="button" data-afx-color="#5500ff" aria-label="Purple" class="chosen"></button><button type="button" data-afx-color="#39649f" aria-label="Blue"></button><button type="button" data-afx-color="#22796f" aria-label="Teal"></button><button type="button" data-afx-color="#9a477e" aria-label="Pink"></button></div><div class="afx-pref-row">Theme <span class="afx-mode-buttons"><button id="afxV9Dark" type="button">Dark</button><button id="afxV9Light" type="button">Light</button></span></div><label class="afx-pref-row afx-language-row">Language <span class="afx-language-select-wrap"><select id="afxV10Language"><option value="en">English</option><option value="pt">Português</option></select></span></label><label class="afx-pref-row">Living light <input id="afxV9Ambient" type="checkbox" checked></label><label class="afx-pref-row">Animations <input id="afxV9Motion" type="checkbox" checked></label>');
  // Adjustment Layer timeline label is an AE label-index setting, not a pixel tint.
  var labelRow=v9El('div','afx-pref-row afx-adjustment-label-row');
  var labelName=v9El('span','afx-adjustment-label-name','Adjustment layer color');
  var labelControl=v9El('span','afx-label-choice');
  var labelSwatch=v9El('span','afx-label-swatch');labelSwatch.id='afxAdjustmentLabelSwatch';labelSwatch.setAttribute('aria-hidden','true');
  var labelSelect=v9El('select','');labelSelect.id='afxAdjustmentLabel';labelSelect.setAttribute('aria-label','Adjustment layer color');
  labelControl.appendChild(labelSwatch);labelControl.appendChild(labelSelect);labelRow.appendChild(labelName);labelRow.appendChild(labelControl);
  appearance.appendChild(labelRow);
  var help=v9El('div','afx-label-help');help.id='afxAdjustmentLabelHelp';appearance.appendChild(help);
  var before=profilePanel.querySelector('.version');if(before)profilePanel.insertBefore(appearance,before);else profilePanel.appendChild(appearance);
 }
 function hexToHue(hex){var r=parseInt(hex.substr(1,2),16)/255,g=parseInt(hex.substr(3,2),16)/255,b=parseInt(hex.substr(5,2),16)/255;var max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,h=0;if(d){if(max===r)h=((g-b)/d)%6;else if(max===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}return (h+360)%360;}
 function setV9Accent(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))return;var rgb=[1,3,5].map(function(i){return parseInt(hex.substr(i,2),16)});document.documentElement.style.setProperty('--accent',hex);document.documentElement.style.setProperty('--afx-rgb',rgb.join(','));body.style.setProperty('--accent',hex);body.style.setProperty('--afx-rgb',rgb.join(','));body.style.setProperty('--afx-accent-fg',(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000>155?'#151519':'#ffffff');var m=Math.max.apply(null,rgb),f=m<170?(182-m)/(255-m):0;body.style.setProperty('--afx29-readable-accent','rgb('+rgb.map(function(v){return Math.round(v+(255-v)*f)}).join(',')+')');body.style.setProperty('--afx-logo-hue',(hexToHue(hex)-260)+'deg');var accent=document.getElementById('afxV9Accent'),out=document.getElementById('afxV9AccentHex');if(accent)accent.value=hex;if(out)out.textContent=hex.toUpperCase();Array.prototype.forEach.call(document.querySelectorAll('[data-afx-color]'),function(btn){btn.classList.toggle('chosen',btn.getAttribute('data-afx-color').toLowerCase()===hex.toLowerCase());});scheduleOfficialLogoRender();try{localStorage.setItem('afx-v9-accent',hex);}catch(e){}}
 function setV9Theme(theme){body.setAttribute('data-afx-theme',theme==='light'?'light':'dark');var dark=document.getElementById('afxV9Dark'),light=document.getElementById('afxV9Light');if(dark)dark.classList.toggle('active',theme!=='light');if(light)light.classList.toggle('active',theme==='light');try{localStorage.setItem('afx-v9-theme',theme);}catch(e){}}
 // The first entry preserves the template's native label; 0 clears its label.
 // AE label colors can be customized in After Effects Preferences, so swatches
 // are indicative of the default palette and IDs are always authoritative.
 var adjustmentLabelColors=['#8b8b8b','#e65555','#ead052','#60c0c0','#c8769e','#a58ada','#ec9b73','#72b8a5','#5580d1','#6fba63','#9c77be','#e3a353','#916853','#d457a4','#48b5cf','#bfa889','#4d8065'];
 var adjustmentLabelNames={en:['Template default','None','Red','Yellow','Aqua','Pink','Lavender','Peach','Seafoam','Blue','Green','Purple','Orange','Brown','Fuchsia','Cyan','Sandstone','Dark Green'],pt:['Padrão do efeito','Sem rótulo','Vermelho','Amarelo','Água','Rosa','Lavanda','Pêssego','Verde-água','Azul','Verde','Roxo','Laranja','Marrom','Fúcsia','Ciano','Areia','Verde-escuro']};
 var adjustmentChoice=document.getElementById('afxAdjustmentLabel'),adjustmentSwatch=document.getElementById('afxAdjustmentLabelSwatch');
 function adjustmentLocale(){return document.getElementById('afxV10Language')&&document.getElementById('afxV10Language').value==='pt'?'pt':'en';}
 function renderAdjustmentLabelLanguage(){
  if(!adjustmentChoice)return;
  var selected=adjustmentChoice.value||'-1',names=adjustmentLabelNames[adjustmentLocale()];
  adjustmentChoice.innerHTML='';
  for(var i=-1;i<=16;i++){
   var opt=document.createElement('option');opt.value=String(i);opt.textContent=names[i+1];adjustmentChoice.appendChild(opt);
  }
  adjustmentChoice.value=selected;
  var rowName=document.querySelector('.afx-adjustment-label-name');if(rowName)rowName.textContent=adjustmentLocale()==='pt'?'Cor da camada de ajuste':'Adjustment layer color';
  adjustmentChoice.setAttribute('aria-label',rowName?rowName.textContent:'Adjustment layer color');
  var help=document.getElementById('afxAdjustmentLabelHelp');if(help)help.textContent=adjustmentLocale()==='pt'?'Cor do rótulo na timeline do After Effects. Aplicada somente às novas camadas de ajuste.':'After Effects timeline label color. Only new adjustment layers are affected.';
 }
 function setAdjustmentLabel(value){
  var index=Number(value);
  if(index!==-1&&(index<0||index>16||Math.floor(index)!==index))index=-1;
  if(adjustmentChoice)adjustmentChoice.value=String(index);
  if(adjustmentSwatch)adjustmentSwatch.style.setProperty('--afx-label-color',index===-1?'transparent':adjustmentLabelColors[index]||'#999');
  try{localStorage.setItem('afx-effects-adjustment-label-v1',String(index));}catch(e){}
 }
 renderAdjustmentLabelLanguage();
 if(adjustmentChoice)adjustmentChoice.onchange=function(){setAdjustmentLabel(this.value);};
 try{var saved=localStorage.getItem('afx-effects-adjustment-label-v1');setAdjustmentLabel(saved===null?'-1':saved);}catch(e){setAdjustmentLabel(-1);}
 var accentPicker=document.getElementById('afxV9Accent');if(accentPicker)accentPicker.oninput=function(){setV9Accent(this.value);};Array.prototype.forEach.call(document.querySelectorAll('[data-afx-color]'),function(b){b.onclick=function(){setV9Accent(this.getAttribute('data-afx-color'));};});
 var darkBtn=document.getElementById('afxV9Dark'),lightBtn=document.getElementById('afxV9Light');if(darkBtn)darkBtn.onclick=function(){setV9Theme('dark');};if(lightBtn)lightBtn.onclick=function(){setV9Theme('light');};
 var amb=document.getElementById('afxV9Ambient'),motion=document.getElementById('afxV9Motion');
 function setV9Ambient(flag){body.classList.toggle('afx-no-ambient',!flag);if(amb)amb.checked=flag;try{localStorage.setItem('afx-v9-ambient',flag?'1':'0');}catch(e){}}
 function setV9Motion(flag){body.classList.toggle('afx-no-motion',!flag);if(motion)motion.checked=flag;try{localStorage.setItem('afx-v9-motion',flag?'1':'0');}catch(e){}}
 if(amb)amb.onchange=function(){setV9Ambient(amb.checked);};if(motion)motion.onchange=function(){setV9Motion(motion.checked);};
 try{setV9Accent(localStorage.getItem('afx-v9-accent')||'#5500ff');setV9Theme(localStorage.getItem('afx-v9-theme')||'dark');setV9Ambient(localStorage.getItem('afx-v9-ambient')!=='0');setV9Motion(localStorage.getItem('afx-v9-motion')!=='0');}catch(e){setV9Accent('#5500ff');setV9Theme('dark');}
 
 // REV8 — lightweight language switch limited to the Home marketing copy and apply-error messages.
 var LANG_KEY='afx-v10-home-language';
 var langSelect=document.getElementById('afxV10Language');
 var textMap={
  en:{
   homeKicker:'YOUR CREATIVE STARTING POINT',
   homeTitle:'Effects, <em>without limits.</em>',
   homeCopy:'Select a library to start creating. Browse effects and previews.',
   homeBrowse:'BROWSE CATEGORIES',
   homeChoose:'CHOOSE A LIBRARY',
   applyErrorPrefix:'Could not apply',
   errorMap:{
    'Wait for the current Apply to finish before undoing.':'Wait for the current Apply to finish before undoing.',
    'No AFX Effects Apply is available to undo.':'No AFX Effects Apply is available to undo.',
    'Could not apply custom effect.':'Could not apply custom effect.',
    'Could not apply effect.':'Could not apply effect.'
   }
  },
  pt:{
   homeKicker:'SEU PONTO DE PARTIDA CRIATIVO',
   homeTitle:'Efeitos, <em>sem limites.</em>',
   homeCopy:'Selecione uma biblioteca para começar a criar. Explore efeitos e previews.',
   homeBrowse:'NAVEGAR CATEGORIAS',
   homeChoose:'ESCOLHA UMA BIBLIOTECA',
   applyErrorPrefix:'Não foi possível aplicar',
   errorMap:{
    'Wait for the current Apply to finish before undoing.':'Aguarde a aplicação atual terminar antes de desfazer.',
    'No AFX Effects Apply is available to undo.':'Nenhuma aplicação do AFX Effects está disponível para desfazer.',
    'No Aureffx Apply is available to undo.':'Nenhuma aplicação do AFX Effects está disponível para desfazer.',
    'Could not apply custom effect.':'Não foi possível aplicar o efeito personalizado.',
    'Could not apply effect.':'Não foi possível aplicar o efeito.'
   }
  }
 };
 function getUILanguage(){
  var raw='en';
  try{raw=localStorage.getItem(LANG_KEY)||'en';}catch(e){}
  return raw==='pt'?'pt':'en';
 }
 function setUILanguage(lang){
  lang=lang==='pt'?'pt':'en';
  try{localStorage.setItem(LANG_KEY,lang);}catch(e){}
  if(langSelect)langSelect.value=lang;
  applyUILanguage();
 }
 function translateApplyErrorMessage(msg){
  var lang=getUILanguage();
  if(lang!=='pt')return msg;
  var dict=textMap.pt.errorMap;
  if(dict[msg])return dict[msg];
  var out=String(msg||'');
  out=out.replace(/Aureffx/g,'AFX Effects');
  if(/^Could not apply\s+/i.test(out))out=out.replace(/^Could not apply\s+/i,'Não foi possível aplicar ');
  else if(/^Could not\s+/i.test(out))out=out.replace(/^Could not\s+/i,'Não foi possível ');
  out=out.replace(/custom effect/gi,'efeito personalizado');
  out=out.replace(/effect/gi,'efeito');
  out=out.replace(/preset/gi,'preset');
  out=out.replace(/preview/gi,'preview');
  return out;
 }
 function applyUILanguage(){
  var lang=getUILanguage(),dict=textMap[lang]||textMap.en;
  var homeKicker=document.querySelector('.afx-home-kicker'); if(homeKicker)homeKicker.textContent=dict.homeKicker;
  var homeTitle=document.querySelector('.afx-home-hero-copy h1'); if(homeTitle)homeTitle.innerHTML=dict.homeTitle;
  var homeCopy=document.querySelector('.afx-home-hero-copy p'); if(homeCopy)homeCopy.textContent=dict.homeCopy;
  var homeBrowse=document.querySelector('.afx-home-heading strong'); if(homeBrowse)homeBrowse.textContent=dict.homeBrowse;
  var homeChoose=document.querySelector('.afx-home-heading span'); if(homeChoose)homeChoose.textContent=dict.homeChoose;
  renderAdjustmentLabelLanguage();
  if(window.__AFX_V27_LOCALE__&&window.__AFX_V27_LOCALE__.refreshStatus)window.__AFX_V27_LOCALE__.refreshStatus();
 }
 if(langSelect)langSelect.onchange=function(){setUILanguage(this.value);};
 if(langSelect)langSelect.value=getUILanguage();
 applyUILanguage();
 // REV27: status translation is handled at the source by setStatus and
 // synchronized by afx-i18n-v27; legacy observer removed to avoid stale errors.
 // REV48: No duplicate visual access gate. The real licenseModal/main.js owns
 // the mandatory activation flow; there is no 'Free preview' escape route.
 var gate = document.createElement('div'); // intentionally detached compatibility stub
 function hideGate(){} // existing UI translation callbacks still reference this
 // Copy only user-facing visible status text; never mutate IDs, API names or license keys.
 function cleanBrandLabels(){
  var selectors=['#profilePlan','#profileAccount','#profileActivate','#licenseKicker','#licenseTitle','#licenseCopy','#licenseState','#licenseMessage','#licenseRenewBtn','#licenseActivateBtn','.version','#status','#billingTitle','#billingSub','.updateTitle','.updateCopy','.categoryLoaderTitle','.applyProgressFoot'];
  selectors.forEach(function(selector){var el=$(selector);if(!el)return;var tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false),list=[],n;while(n=tw.nextNode()){if(n.nodeValue.indexOf('Aureffx')>=0)list.push(n);}list.forEach(function(n){n.nodeValue=n.nodeValue.replace(/Aureffx/g,'AFX Effects').replace(/AFX Effects Effects/g,'AFX Effects');});});
  var lp=document.getElementById('profilePlan'),label=document.querySelector('#profileBtn .afx-settings-label');if(lp&&label){var plan=lp.textContent||'';label.textContent=/Pro/i.test(plan)?'Pro':/Basic/i.test(plan)?'Basic':'Free';}
  var msg=document.getElementById('licenseMessage'),gateMsg=document.getElementById('afxGateMessage');if(msg&&gateMsg&&gate.classList.contains('open')){var s=msg.textContent.trim();if(s)gateMsg.textContent=s;}
  if(lp&&gate.classList.contains('open')&&/Basic|Pro/i.test(lp.textContent)){hideGate();}
 }
 var brandingTimer=false;
 var observerBrand=new MutationObserver(function(){if(brandingTimer)return;brandingTimer=true;requestAnimationFrame(function(){brandingTimer=false;cleanBrandLabels();});});
 ['#profilePlan','#profileAccount','#licenseTitle','#licenseCopy','#licenseMessage','#status','#billingTitle','#billingSub','#licenseState'].forEach(function(s){var el=$(s);if(el)observerBrand.observe(el,{childList:true,characterData:true,subtree:true});});
 window.addEventListener('load',cleanBrandLabels);
 // Living cursor light tied to the animated logo and hero, requestAnimationFrame throttled.
 var cursorBusy=false;document.addEventListener('pointermove',function(e){if(cursorBusy||body.classList.contains('afx-no-ambient'))return;cursorBusy=true;requestAnimationFrame(function(){cursorBusy=false;body.style.setProperty('--afx-cursor-x',e.clientX+'px');body.style.setProperty('--afx-cursor-y',e.clientY+'px');});},{passive:true});
 // Expose only UI state for local testing (no bypass or direct server methods).
 window.addEventListener('resize',function(){scheduleOfficialLogoRender();});
 scheduleOfficialLogoRender();
 window.__AFX_V9_VIEW__={setColor:setV9Accent,setTheme:setV9Theme,hideGate:hideGate,setLanguage:setUILanguage,getLanguage:getUILanguage};

})();


/* AFX Effects 2.0.8 REV4 — custom AE adjustment label selector.
 * Pure UI: the REV3 native select remains authoritative for persistence and host.jsx.
 * Use a body-level fixed popover so Settings scrolling never clips the palette.
 */
(function () {
  'use strict';
  var select = document.getElementById('afxAdjustmentLabel');
  var profile = document.getElementById('profile');
  var choice = select && select.parentNode;
  if (!select || !choice || !profile || document.getElementById('afxAdjustmentLabelTrigger')) return;

  // AE label indices 0..16; the template-native label is index -1.
  // Swatches approximate Adobe defaults: users can redefine actual colors in AE Preferences.
  var palette = [null, '#e65555', '#ead052', '#60c0c0', '#c8769e', '#a58ada', '#ec9b73', '#72b8a5', '#5580d1', '#6fba63', '#9c77be', '#e3a353', '#916853', '#d457a4', '#48b5cf', '#bfa889', '#4d8065'];
  var optionIndices = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  var activeIndex = -1;
  var open = false;

  function getLang() {
    var picker = document.getElementById('afxV10Language');
    return picker && picker.value === 'pt' ? 'pt' : 'en';
  }
  function titleFor(index) {
    var item = select.querySelector('option[value="' + index + '"]');
    return item ? item.textContent : String(index);
  }
  function currentValue() {
    var index = Number(select.value);
    return optionIndices.indexOf(index) !== -1 ? index : -1;
  }
  function swatchClass(index) { return index === -1 ? ' afx-adjustment-palette-default' : index === 0 ? ' afx-adjustment-palette-none' : ''; }
  function swatch(index) {
    var s = document.createElement('span');
    s.className = 'afx-adjustment-palette-swatch' + swatchClass(index);
    s.setAttribute('aria-hidden', 'true');
    if (index > 0) s.style.backgroundColor = palette[index] || '#888';
    return s;
  }

  var trigger = document.createElement('button');
  trigger.id = 'afxAdjustmentLabelTrigger';
  trigger.className = 'afx-adjustment-palette-trigger';
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'afxAdjustmentPopoverList');
  var triggerDot = swatch(-1), triggerText = document.createElement('span');
  triggerText.className = 'afx-adjustment-palette-current';
  var arrow = document.createElement('span');
  arrow.className = 'afx-adjustment-palette-chevron';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13"><path d="m3.5 5.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  trigger.appendChild(triggerDot);trigger.appendChild(triggerText);trigger.appendChild(arrow);

  // Do not remove the native control; REV3 handlers and localStorage remain intact.
  select.classList.add('afx-adjustment-native-hidden');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  choice.appendChild(trigger);

  var menu = document.createElement('div');
  menu.id = 'afxAdjustmentPopover';
  menu.className = 'afx-adjustment-palette-popover';
  menu.setAttribute('aria-hidden', 'true');
  var header = document.createElement('div');
  header.className = 'afx-adjustment-palette-heading';
  var headerTitle = document.createElement('span');
  var headerAccent = document.createElement('span');
  headerAccent.className = 'afx-adjustment-palette-heading-dot';
  header.appendChild(headerTitle);header.appendChild(headerAccent);
  var list = document.createElement('div');
  list.id = 'afxAdjustmentPopoverList';
  list.className = 'afx-adjustment-palette-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Adjustment layer color');
  menu.appendChild(header);menu.appendChild(list);
  document.body.appendChild(menu);

  function getOption(index) { return list.querySelector('[data-afx-label-index="' + index + '"]'); }
  function selectItem(index) {
    select.value = String(index);
    // Existing REV3 onChange sets swatch and persistent value; do not duplicate logic.
    var ev;
    try { ev = new Event('change', { bubbles: true }); }
    catch (e) { ev = document.createEvent('Event'); ev.initEvent('change', true, false); }
    select.dispatchEvent(ev);
    synchronize();
    closeMenu(true);
  }
  function updateSelection() {
    var selected = currentValue();
    var options = list.querySelectorAll('[data-afx-label-index]');
    for (var i = 0; i < options.length; i++) {
      var chosen = Number(options[i].getAttribute('data-afx-label-index')) === selected;
      options[i].classList.toggle('selected', chosen);
      options[i].setAttribute('aria-selected', chosen ? 'true' : 'false');
      var check = options[i].querySelector('.afx-adjustment-palette-check');
      if (check) check.textContent = chosen ? '✓' : '';
    }
  }
  function synchronize() {
    var selected = currentValue();
    triggerDot.className = 'afx-adjustment-palette-swatch' + swatchClass(selected);
    triggerDot.style.backgroundColor = selected > 0 ? palette[selected] : '';
    triggerText.textContent = titleFor(selected);
    var label = document.querySelector('.afx-adjustment-label-name');
    var accessible = (label ? label.textContent + ': ' : '') + titleFor(selected);
    trigger.setAttribute('aria-label', accessible);
    var isPt = getLang() === 'pt';
    headerTitle.textContent = isPt ? 'CORES DO RÓTULO' : 'LABEL COLORS';
    list.setAttribute('aria-label', isPt ? 'Cor da camada de ajuste' : 'Adjustment layer color');
    optionIndices.forEach(function (index) {
      var item = getOption(index);
      if (item) {
        var text = item.querySelector('.afx-adjustment-palette-option-name');
        if (text) text.textContent = titleFor(index);
        item.setAttribute('aria-label', titleFor(index));
      }
    });
    updateSelection();
  }
  function buildOptions() {
    optionIndices.forEach(function (index) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'afx-adjustment-palette-option';
      item.setAttribute('role', 'option');
      item.setAttribute('data-afx-label-index', String(index));
      item.setAttribute('aria-selected', 'false');
      item.tabIndex = -1;
      var name = document.createElement('span');name.className = 'afx-adjustment-palette-option-name';
      var check = document.createElement('span');check.className = 'afx-adjustment-palette-check';check.setAttribute('aria-hidden', 'true');
      item.appendChild(swatch(index));item.appendChild(name);item.appendChild(check);
      item.addEventListener('click', function (evt) { evt.stopPropagation(); selectItem(index); });
      list.appendChild(item);
    });
  }
  function placeMenu() {
    if (!open) return;
    var rect = trigger.getBoundingClientRect();
    var vw = Math.max(180, document.documentElement.clientWidth || window.innerWidth);
    var vh = Math.max(165, document.documentElement.clientHeight || window.innerHeight);
    var width = Math.min(230, vw - 16);
    var availableAbove = Math.max(0, rect.top - 12);
    var availableBelow = Math.max(0, vh - rect.bottom - 12);
    var above = availableAbove > availableBelow && availableBelow < 245;
    var room = above ? availableAbove : availableBelow;
    var height = Math.max(95, Math.min(340, room));
    var left = Math.max(8, Math.min(rect.right - width, vw - width - 8));
    var top = above ? Math.max(8, rect.top - height - 6) : Math.min(vh - height - 8, rect.bottom + 6);
    menu.style.width = width + 'px';
    menu.style.maxHeight = height + 'px';
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.classList.toggle('opens-up', above);
    menu.classList.toggle('opens-down', !above);
  }
  function focusIndex(index) {
    var item = getOption(index);
    if (!item) return;
    activeIndex = index;
    try { item.focus({ preventScroll: true }); } catch (e) { item.focus(); }
    // Make the keyboard navigation visible without scrolling the Settings panel.
    var top = item.offsetTop - list.offsetTop, bottom = top + item.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }
  function openMenu() {
    if (open || !profile.classList.contains('open')) return;
    open = true;
    synchronize();
    placeMenu();
    menu.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    // Force the initial CSS state before triggering the transition.
    menu.offsetHeight;
    menu.classList.add('is-open');
    focusIndex(currentValue());
  }
  function closeMenu(restoreFocus) {
    if (!open) return;
    open = false;
    menu.classList.remove('is-open');
    menu.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && profile.classList.contains('open')) trigger.focus();
  }
  trigger.addEventListener('click', function (evt) {
    evt.stopPropagation();
    if (open) closeMenu(true); else openMenu();
  });
  trigger.addEventListener('keydown', function (evt) {
    if (evt.key === 'ArrowDown' || evt.key === 'ArrowUp' || evt.key === 'Enter' || evt.key === ' ') {
      evt.preventDefault();evt.stopPropagation();
      if (!open) openMenu();
      if (evt.key === 'ArrowDown' || evt.key === 'ArrowUp') {
        var at = optionIndices.indexOf(currentValue());
        focusIndex(optionIndices[(at + (evt.key === 'ArrowDown' ? 1 : optionIndices.length - 1)) % optionIndices.length]);
      }
    }
  });
  menu.addEventListener('click', function (evt) { evt.stopPropagation(); });
  menu.addEventListener('keydown', function (evt) {
    if (!open) return;
    if (evt.key === 'Escape' || evt.key === 'Tab') {
      if (evt.key === 'Escape') evt.preventDefault();
      closeMenu(evt.key === 'Escape');return;
    }
    var at = optionIndices.indexOf(activeIndex), next = at;
    if (evt.key === 'ArrowDown') next = (at + 1) % optionIndices.length;
    else if (evt.key === 'ArrowUp') next = (at + optionIndices.length - 1) % optionIndices.length;
    else if (evt.key === 'Home') next = 0;
    else if (evt.key === 'End') next = optionIndices.length - 1;
    else if (evt.key === 'Enter' || evt.key === ' ') {
      evt.preventDefault();selectItem(activeIndex);return;
    } else return;
    evt.preventDefault();focusIndex(optionIndices[next]);
  });
  document.addEventListener('mousedown', function (evt) {
    if (open && !menu.contains(evt.target) && !trigger.contains(evt.target)) closeMenu(false);
  }, true);
  profile.addEventListener('scroll', function () { if (open) placeMenu(); });
  window.addEventListener('scroll', function () { if (open) placeMenu(); });
  window.addEventListener('resize', function () { if (open) placeMenu(); });
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () {
      if (!profile.classList.contains('open')) closeMenu(false);
    }).observe(profile, { attributes: true, attributeFilter: ['class'] });
    // The existing localization code rebuilds native <option> elements.
    new MutationObserver(function () { synchronize(); }).observe(select, { childList: true, subtree: true, characterData: true });
  }
  select.addEventListener('change', synchronize);
  var lang = document.getElementById('afxV10Language');
  if (lang) lang.addEventListener('change', synchronize);
  buildOptions();synchronize();
})();

