/* REV26: UI-only localization. No changes to effect IDs, catalog names, host commands or search values. */
(function () {
  'use strict';
  var STORAGE_KEY = 'afx-v10-home-language';
  var pt = {
    'HOME':'INÍCIO', 'LIBRARY':'BIBLIOTECA',
    'WORKSPACE':'ESPAÇO DE TRABALHO', 'Effect library':'Biblioteca de efeitos',
    'CATEGORIES':'CATEGORIAS','PERSONAL SPACE':'ESPAÇO PESSOAL',
    'Transitions':'Transições',
    'My Effects':'Meus efeitos','All favorites':'Todos os favoritos',
    'My Effects folders':'Pastas de Meus efeitos','My Effects favorites':'Favoritos de Meus efeitos',
    'All effects':'Todos os efeitos','No folder':'Sem pasta','New folder':'Nova pasta',
    'Folder navigation':'Navegação entre pastas','Back to previous folder':'Voltar à pasta anterior','Forward to next folder':'Avançar para a próxima pasta',
    'Expand folders':'Expandir pastas','Collapse folders':'Recolher pastas','My Effects folders':'Pastas de Meus efeitos',
    'Open folder: ':'Abrir pasta: ','effect':'efeito','effects':'efeitos',
    'Folder name':'Nome da pasta','Create folder':'Criar pasta',
    'Save in folder':'Salvar na pasta','Move to folder':'Mover para pasta',
    'No favorite effects yet.':'Ainda não há efeitos favoritos.',
    'This folder is empty. Add an effect or drag one here.':'Esta pasta está vazia. Adicione um efeito ou arraste um aqui.',
    'Undo':'Desfazer','Undo Apply':'Desfazer aplicação','First':'Primeiro','Favorites first':'Favoritos primeiro',
    'Autoplay previews':'Reproduzir previews','Search effects':'Buscar efeitos',
    'Preview zoom':'Zoom das previews','Zoom out · show more previews':'Diminuir zoom · mostrar mais previews',
    'Zoom in · larger previews':'Aumentar zoom · previews maiores',
    'Favorite':'Favoritar','Toggle favorite':'Alternar favorito','Locked effect':'Efeito bloqueado',
    'Free':'Grátis','Apply':'Aplicar','APPLY':'APLICAR','Effects':'Efeitos',
    'No effects here yet.':'Ainda não há efeitos aqui.',
    'Double-click an effect to apply it at the playhead.':'Clique duas vezes em um efeito para aplicá-lo na posição atual.',
    'APPEARANCE':'APARÊNCIA','Main color':'Cor principal','Theme':'Tema','Dark':'Escuro','Light':'Claro',
    'Language':'Idioma','Living light':'Iluminação dinâmica','Animations':'Animações',
    'Activate AFX Effects':'Ativar AFX Effects','View Pro subscription':'Ver assinatura Pro',
    'Manage subscription':'Gerenciar assinatura','Purge Cache & Memory':'Limpar cache e memória',
    'Check for Updates':'Verificar atualizações','Help':'Ajuda','Account':'Conta',
    'Renew Pro':'Renovar Pro','Home':'Início','Favorites':'Favoritos','Profile':'Perfil',
    'Save your own effect':'Salve seu próprio efeito',
    'Import one or more .ffx presets at once, keeping their original filenames, or capture selected layers.':'Importe um ou vários presets .ffx de uma vez, mantendo seus nomes originais, ou capture camadas selecionadas.',
    'Select multiple .ffx presets at once. Their original file names become effect names.':'Selecione vários presets .ffx de uma vez. Os nomes originais dos arquivos serão os nomes dos efeitos.',
    'Required when saving Selected layers, regardless of layer type.':'Obrigatório ao salvar Camadas selecionadas, independentemente do tipo de camada.',
    'Import presets':'Importar presets',
    'Select .ffx presets':'Selecionar presets .ffx',

    'Import an .ffx preset or capture selected supported layers. The preset picker only shows After Effects .ffx files.':'Importe um preset .ffx ou capture camadas selecionadas compatíveis. O seletor só mostra arquivos .ffx do After Effects.',
    'Import .ffx':'Importar .ffx','Save layers':'Salvar camadas','No custom effects yet. Use + to add one.':'Ainda não há efeitos personalizados. Use + para adicionar.','Choose an After Effects Animation Preset. Only .ffx files are shown.':'Escolha um preset de animação do After Effects. Apenas arquivos .ffx são exibidos.',
    'Selected layers':'Camadas selecionadas','Capture supported selected effect layers and reuse the stack at the playhead.':'Capture efeitos das camadas selecionadas e reutilize-os na posição atual.','Capture supported selected effect layers and reuse the stack at the playhead. When a plugin needs native capture, save your After Effects project first.':'Capture as camadas selecionadas e reutilize-as na posição atual. Para capturar plugins nativamente, salve o projeto do After Effects antes.',
    'Save Text, Shape, Solid, Null and Adjustment layers with their native effects, animations, masks and fonts. Save the After Effects project first.':'Salve camadas de Texto, Forma, Sólido, Nulo e Ajuste, preservando efeitos, animações, máscaras e fontes. Salve primeiro o projeto do After Effects.',
    'Save selected native layers, animation, fonts, masks and required media references. The reduced snapshot syncs to Admin automatically. Save your After Effects project first.':'Salve as camadas nativas selecionadas, animação, fontes, máscaras e referências de mídia necessárias. A captura reduzida é sincronizada automaticamente com o Admin. Salve primeiro o projeto do After Effects.',
    'Choose a mode above.':'Escolha um modo acima.','Preview image or video':'Imagem ou vídeo de preview',
    '(optional)':'(opcional)','Choose preview':'Escolher preview','No preview selected':'Nenhuma preview selecionada',
    'Add a PNG, JPG, WEBP, GIF, MP4, MOV or WEBM file to identify this effect in My Effects.':'Adicione um PNG, JPG, WEBP, GIF, MP4, MOV ou WEBM para identificar este efeito em Meus efeitos.',
    'Cancel':'Cancelar','Save effect':'Salvar efeito','Delete effect':'Excluir efeito','Delete this effect?':'Excluir este efeito?',
    'This will remove the preset and its preview':'Isso removerá o preset e sua preview',
    'from this computer only.':'somente deste computador.','Any server copy will not be affected.':'Nenhuma cópia no servidor será afetada.',
    'Close':'Fechar','Effect name':'Nome do efeito','Add custom effect':'Adicionar efeito personalizado',
    'Activation key':'Chave de ativação','ACTIVATION KEY':'CHAVE DE ATIVAÇÃO',
    'ACCOUNT EMAIL':'E-MAIL DA CONTA','ACTIVATE WORKSPACE':'ATIVAR ESPAÇO DE TRABALHO',
    'Continue in Free preview':'Continuar na versão Grátis',
    'Enter your AFX Effects key':'Digite sua chave do AFX Effects',
    'AFX WORKSPACE / LICENSE ACCESS':'AFX / ACESSO À LICENÇA',
    'Make every frame':'Faça cada quadro','yours.':'seu.',
    'One creative workspace for all your AFX effects.':'Um espaço criativo para todos os seus efeitos AFX.',
    'PREVIEW LIBRARY':'BIBLIOTECA DE PREVIEWS','CATEGORY WORKSPACES':'ESPAÇOS POR CATEGORIA','YOUR OWN EFFECTS':'SEUS PRÓPRIOS EFEITOS',
    'DEV TEST · FREE SHARED-KEY VERIFICATION NOT IMPLEMENTED YET':'TESTE DEV · VALIDAÇÃO DA CHAVE FREE COMPARTILHADA AINDA NÃO IMPLEMENTADA',
    'Applying effect':'Aplicando efeito','Preparing AFX Effects...':'Preparando AFX Effects...',
    'Completed':'Concluído','Keep After Effects open while AFX Effects finishes the application.':'Mantenha o After Effects aberto até o AFX Effects concluir a aplicação.',
    'Loading previews':'Carregando previews','Update required':'Atualização necessária',
    'Install the latest AFX Effects':'Instale a versão mais recente do AFX Effects',
    'This panel version is no longer compatible with the current effect library. Download and install the latest version from the AFX Effects website to continue using the categories.':'Esta versão do painel não é mais compatível com a biblioteca atual. Baixe e instale a versão mais recente no site do AFX Effects para continuar usando as categorias.',
    'Download latest version':'Baixar versão mais recente','Installed':'Instalada','Required':'Necessária',
    'No preview available':'Preview indisponível','Preview unavailable':'Preview indisponível',
    'My Effects is available with Aureffx Basic or Pro.':'Meus efeitos está disponível com AFX Effects Basic ou Pro.',
    'My Effects requires an active Aureffx Basic or Pro license.':'Meus efeitos requer uma licença Basic ou Pro ativa.',
    'Paste your Aureffx Basic or Pro activation key. Basic unlocks My Effects and selected Pro effects; Pro unlocks the complete library.':'Digite sua chave Basic ou Pro. Basic libera Meus efeitos e efeitos selecionados; Pro libera toda a biblioteca.',
    'This effect requires Aureffx Pro.':'Este efeito requer AFX Effects Pro.',
    'Aureffx Basic or Pro is required for this effect.':'Este efeito requer AFX Effects Basic ou Pro.',
    'Could not load catalog.':'Não foi possível carregar o catálogo.'
  };
  var en = {};
  Object.keys(pt).forEach(function(key){ en[pt[key]] = key; });
  function locale(){var picker=document.getElementById('afxV10Language');if(picker&&/^(pt|en)$/.test(picker.value))return picker.value;try{return localStorage.getItem(STORAGE_KEY)==='pt'?'pt':'en';}catch(e){return 'en';}}
  function translate(source, lang){
    if(!source)return source;
    if(source==='Distorções'||source==='Distortions')return 'Distortions';
    if(source==='Distorção Pro'||source==='Distortion Pro')return 'Distortion Pro';
    if(source==='Tremores'||source==='Shakes')return 'Shakes';
    var dict = lang==='pt'?pt:en;
    if(Object.prototype.hasOwnProperty.call(dict,source))return dict[source];
    // Dynamic UI counts and non-catalog progress text. Never touch effect names.
    var m;
    if(lang==='pt'){
      m=/^(\d+) effects?$/.exec(source);if(m)return m[1]+(source.endsWith(' effects')?' efeitos':' efeito');
      m=/^Applying (.+)$/.exec(source);if(m)return 'Aplicando '+m[1];
      m=/^Loading (.+)$/.exec(source);if(m)return 'Carregando '+(pt[m[1]]||m[1]);
      m=/^(\d+) effects? found$/.exec(source);if(m)return m[1]+' efeitos encontrados';
    }else{
      m=/^(\d+) efeitos?$/.exec(source);if(m)return m[1]+(source.endsWith(' efeitos')?' effects':' effect');
      m=/^Aplicando (.+)$/.exec(source);if(m)return 'Applying '+m[1];
      m=/^Carregando (.+)$/.exec(source);if(m)return 'Loading '+(en[m[1]]||m[1]);
      m=/^(\d+) efeitos encontrados$/.exec(source);if(m)return m[1]+' effects found';
    }
    return source;
  }
  var scopes=[
    '.afx-header-nav','.afx-sidebar','.afx-pane-header','.toolbar','.bottomtools',
    '.afx-home-grid','.afx-home-hero-copy','.afx-home-heading','.afx-custom-quick-tools',
    '.profile','.afx-access-gate','.afx-appearance','.licenseModal',
    '.deleteEffectModal','.customModal','.customFolderToolbar','.categoryLoader','.updateGate',
    '.applyOverlay','.billingBanner','.empty','.afx-count'
  ];
  function localizeText(node,lang){
    var s=node.nodeValue||'',trim=s.trim();if(!trim)return;
    // SVG labels, code and content strings are never translated.
    if(node.parentNode && node.parentNode.closest && node.parentNode.closest('script,style,code,.name,.card,.grid,.afx-custom-sidebar-name,#customName,#customSelected,#customPreviewSelected'))return;
    var result=translate(trim,lang);
    if(result!==trim){node.nodeValue=s.replace(trim,result);}
  }
  function localizeScope(el,lang){
    var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false),n;
    while((n=w.nextNode()))localizeText(n,lang);
  }
  var attributes={
    '#search':['placeholder'], '#customName':['placeholder'], '#afxGateKey':['placeholder'],
    '#brandHome':['title'], '#backHome':['title'], '#favorites':['title'],
    '#autoplayToggle':['title'], '#customAdd':['title'], '#customNewFolder':['title','aria-label'], '#customFolderName':['placeholder'],
    '#customFolderBack':['title','aria-label'],'#customFolderForward':['title','aria-label'],
    '#afxCustomSidebarToggle':['title','aria-label'],'#afxCustomSidebarFolders':['aria-label'],
    '#zoomIn':['title'], '#zoomOut':['title'], '.density':['title'],
    '.heart':['title','aria-label'], '.lockBadge':['aria-label'],
    '#afxFirst':['title'], '#profileBtn':['title']
  };
  function syncAttributes(lang){
    Object.keys(attributes).forEach(function(sel){
      document.querySelectorAll(sel).forEach(function(el){
        attributes[sel].forEach(function(attr){
          var raw=el.getAttribute(attr);if(!raw)return;
          var t=translate(raw,lang);if(t!==raw)el.setAttribute(attr,t);
        });
      });
    });
  }
  var running=false,scheduled=false;
  function apply(){
    if(running)return;
    running=true;
    try{
      var lang=locale();
      scopes.forEach(function(sel){document.querySelectorAll(sel).forEach(function(el){localizeScope(el,lang);});});
      syncAttributes(lang);
      document.documentElement.setAttribute('lang',lang==='pt'?'pt-BR':'en');
    }finally{running=false;}
  }
  function schedule(){
    if(scheduled)return;scheduled=true;
    requestAnimationFrame(function(){scheduled=false;apply();});
  }
  var picker=document.getElementById('afxV10Language');
  if(picker)picker.addEventListener('change',schedule);
  var observer=new MutationObserver(function(){schedule();});
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  schedule();
  window.__AFX_V26_LOCALE__={refresh:apply,translate:translate};
}());
