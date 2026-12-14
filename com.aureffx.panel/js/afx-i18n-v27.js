/* REV27: translate host/status diagnostics; keep effect IDs and category names unchanged. */
(function(){
 'use strict';
 var statusEl=document.getElementById('status');
 var picker=document.getElementById('afxV10Language');
 function lang(){
   if(picker && picker.value==='pt')return 'pt';
   try{return localStorage.getItem('afx-v10-home-language')==='pt'?'pt':'en';}catch(e){return 'en';}
 }
 var messages={
  'Multiple Effect compositions contain media slots.':'Várias composições Effect contêm entradas de mídia.',
  'Effect contains more than one Clip source.':'Effect contém mais de uma composição Clip.',
  'The final Distortion Pro Effect does not contain a usable media slot.':'A composição Effect não contém uma entrada de mídia válida.',

  'Select exactly one clip before applying Distortion Pro.':'Selecione exatamente um clipe antes de aplicar Distortion Pro.',
  'Distortion Pro has multiple final compositions containing clip. Set one unique Effect composition.':'Há várias composições finais que contêm clip. Mantenha apenas uma composição Effect.',
  'Distortion Pro requires exactly one reachable composition named clip in the final Effect.':'O Distortion Pro precisa de exatamente uma composição clip ligada à composição Effect final.',
  'Distortion Pro has more than one precomp path to clip in the final Effect.':'O Distortion Pro tem mais de um caminho de pré-composição até clip na composição Effect final.',
  'The final Effect must contain the clip composition through a precomp layer.':'A composição Effect final precisa conter clip por meio de uma camada de pré-composição.',
  'Distortion Pro has a clip composition but no final Effect containing it.':'O Distortion Pro contém uma composição clip, mas não há uma composição Effect final que a utilize.',
  'The clip composition has an invalid duration or frame rate.':'A composição clip tem duração ou taxa de quadros inválida.',
  'Could not copy the selected video into clip composition.':'Não foi possível copiar o vídeo selecionado para a composição clip.',
  'Could not align the selected video to the last frame of clip.':'Não foi possível alinhar o vídeo selecionado ao último quadro de clip.',
  'The selected video does not cover the last frame of clip.':'O vídeo selecionado não alcança o último quadro de clip.',
  'The final Distortion Pro Effect does not contain clip.':'A composição Effect final do Distortion Pro não contém clip.',
  'Distortion Pro final Effect has no valid time anchor.':'A composição Effect final do Distortion Pro não tem um ponto de tempo válido.',
  'No valid Distortion Pro layers were found in Effect.':'Nenhuma camada válida de Distortion Pro foi encontrada em Effect.',
  'Could not rebuild the clip-driven Distortion Pro adjustment layers.':'Não foi possível reconstruir as camadas de ajuste do Distortion Pro com clip.',
  'The selected video could not be verified on the last frame of clip.':'Não foi possível confirmar o vídeo selecionado no último quadro de clip.',

  'Select exactly one layer before applying this .ffx preset.':'Selecione exatamente uma camada antes de aplicar este preset .ffx.',
  'Select only one layer, or deselect all layers.':'Selecione apenas uma camada ou desmarque todas as camadas.',
  'No project is open.':'Nenhum projeto está aberto.',
  'Open the destination composition.':'Abra a composição de destino.',
  'Open the composition containing the effect.':'Abra a composição que contém o efeito.',
  'The selected layer must be a video/precomp layer.':'A camada selecionada deve ser de vídeo ou pré-composição.',
  'Select the effect layers before saving.':'Selecione as camadas do efeito antes de salvar.',
  'No Adjustment Layer was found in the effect template.':'Nenhuma camada de ajuste foi encontrada no modelo do efeito.',
  'Could not identify the copied Adjustment Layer.':'Não foi possível identificar a camada de ajuste copiada.',
  'No marker was found in the transition template.':'Nenhum marcador foi encontrado no modelo da transição.',
  'Add a marker on the last intended frame of the Skin glow layer or the Distortion Pro final comp.':'Adicione um marcador no último quadro desejado da camada Skin glow ou da composição final de Distortion Pro.',
  'The Distortion Pro final composition must contain at least one Skin glow layer.':'A composição final de Distortion Pro deve conter pelo menos uma camada Skin glow.',
  'No valid Distortion Pro layers were found after category isolation.':'Nenhuma camada válida de Distortion Pro foi encontrada após isolar a categoria.',
  'Custom effect file not found.':'Arquivo do efeito personalizado não encontrado.',
  'The local custom effect file no longer exists.':'O arquivo local do efeito personalizado não existe mais.',
  'Preset file not found.':'Arquivo do preset não encontrado.',
  'Choose an After Effects .ffx preset.':'Selecione um preset .ffx do After Effects.',
  'Invalid custom effect file.':'Arquivo do efeito personalizado inválido.',
  'This custom effect has no layers.':'Este efeito personalizado não contém camadas.',
  'Could not create the local custom effect file.':'Não foi possível criar o arquivo local do efeito personalizado.',
  'No AFX Effects Apply is available to undo.':'Não há nenhuma aplicação do AFX Effects para desfazer.',
  'No Aureffx Apply is available to undo.':'Não há nenhuma aplicação do AFX Effects para desfazer.',
  'Wait for the current Apply to finish before undoing.':'Aguarde a aplicação atual terminar antes de desfazer.',
  'After Effects did not return a response.':'O After Effects não retornou uma resposta.',
  'Could not start the After Effects apply.':'Não foi possível iniciar a aplicação no After Effects.',
  'This effect requires Aureffx Pro.':'Este efeito requer AFX Effects Pro.',
  'Aureffx Basic or Pro is required for this effect.':'Este efeito requer AFX Effects Basic ou Pro.',
  'My Effects requires an active Aureffx Basic or Pro license.':'Meus Efeitos requer uma licença Basic ou Pro ativa.',
  'Could not load catalog.':'Não foi possível carregar o catálogo.',
  'Purge is not available in this After Effects version.':'A limpeza não está disponível nesta versão do After Effects.',
  'Select a composition before applying.':'Selecione uma composição antes de aplicar.',
  'Could not apply custom effect.':'Não foi possível aplicar o efeito personalizado.',
  'A secure renewal link is not available yet.':'Ainda não há um link seguro de renovação disponível.',
  'Could not open the renewal page.':'Não foi possível abrir a página de renovação.',
  'Could not validate the subscription session.':'Não foi possível validar a sessão da assinatura.',
  'Could not open subscription management.':'Não foi possível abrir o gerenciamento da assinatura.',
  'Could not open the subscription page.':'Não foi possível abrir a página da assinatura.',
  'Aureffx paid session is no longer authorized.':'A sessão paga do AFX Effects não está mais autorizada.',
  'Connection unavailable · Aureffx will retry automatically.':'Conexão indisponível · o AFX Effects tentará novamente automaticamente.',
  'Offline · Free effects already loaded remain available.':'Sem conexão · os efeitos Free já carregados continuam disponíveis.',
  'File picker unavailable in this CEP build.':'O seletor de arquivos está indisponível nesta versão CEP.',
  'Enter an effect name.':'Digite um nome para o efeito.',
  'Enter a name to save the selected layers.':'Digite um nome para salvar as camadas selecionadas.',
  'Choose .ffx or Selected layers.':'Escolha .ffx ou Camadas selecionadas.',
  'Choose a valid .ffx file.':'Escolha um arquivo .ffx válido.',
  'Could not open the After Effects file picker.':'Não foi possível abrir o seletor de arquivos do After Effects.',
  'Could not capture the selected layers.':'Não foi possível capturar as camadas selecionadas.',
  'Save your After Effects project before capturing Selected layers.':'Salve seu projeto do After Effects antes de capturar Camadas selecionadas.',
  'Select the parent layer as well to preserve parenting.':'Selecione também a camada pai para preservar o vínculo de parentesco.',
  'Select the track matte layer as well to preserve the matte.':'Selecione também a camada usada como máscara de faixa (track matte).',
  'Could not identify the track matte. Select the matte layer as well.':'Não foi possível identificar o track matte. Selecione também sua camada.',
  'Selected layer cannot be copied natively. Please select a supported After Effects layer.':'A camada selecionada não pode ser copiada nativamente. Selecione uma camada compatível do After Effects.',
  'Cannot restore parent layer.':'Não foi possível restaurar a camada pai.',
  'Cannot restore the track matte on this After Effects version.':'Não foi possível restaurar o track matte nesta versão do After Effects.',
  'Track matte type is unavailable; could not preserve the matte.':'O tipo de track matte não está disponível; não foi possível preservar a máscara.',
  'Could not verify the restored track matte.':'Não foi possível confirmar a restauração do track matte.',
  'Complete native layer data saved locally.':'Dados nativos completos das camadas salvos localmente.',
  'Capturing complete native layers...':'Capturando camadas nativas completas...',
  'Text, Shape, Solid, Null and Adjustment layers are captured natively with fonts, animations, masks and effects. Save the After Effects project first.':'Camadas de Texto, Forma, Sólido, Nulo e Ajuste são capturadas nativamente, com fontes, animações, máscaras e efeitos. Salve o projeto do After Effects primeiro.',
  'Save your After Effects project before capturing plugin effects with Selected layers.':'Salve seu projeto do After Effects antes de capturar efeitos de plugins em Camadas selecionadas.',
  'Cannot confirm that the After Effects project is saved; save it first.':'Não foi possível confirmar que o projeto está salvo. Salve-o primeiro.',
  'Native snapshot path conflicts with the original project.':'O arquivo da captura nativa coincide com o projeto original.',
  'This native snapshot already exists. Choose another effect name.':'Esta captura nativa já existe. Escolha outro nome de efeito.',
  'The project is too large for a My Effects native snapshot (500 MB limit).':'O projeto é grande demais para uma captura nativa de Meus efeitos (limite de 500 MB).',
  'Could not write native .aep snapshot.':'Não foi possível gravar a captura nativa .aep.',
  'This After Effects version cannot isolate a native capture safely.':'Esta versão do After Effects não permite isolar a captura nativa com segurança.',
  'Could not preserve original plugin layer':'Não foi possível preservar a camada com plugin original',
  'Native project reduction removed the selected capture.':'A redução do projeto removeu a composição do efeito selecionado.',
  'Could not write the reduced native .aep project.':'Não foi possível gravar o projeto nativo .aep reduzido.',
  'Reduced native .aep exceeds the 200 MB synchronization limit.':'O projeto nativo .aep reduzido ultrapassa o limite de sincronização de 200 MB.',
  'Could not restore the original After Effects project. Reopen the saved original .aep manually before continuing:':'Não foi possível restaurar o projeto original do After Effects. Reabra o .aep original salvo manualmente antes de continuar:',
  'Original project could not be verified after reopening.':'Não foi possível confirmar o projeto original após reabri-lo.',
  'Could not save the isolated native capture.':'Não foi possível salvar a captura nativa isolada.',
  'Could not restore the original After Effects project path. Check your project before closing it.':'Não foi possível restaurar o caminho original do projeto. Confira o projeto antes de fechá-lo.',
  'Native effect project is missing. Restore the .aep file next to this My Effects preset.':'O projeto nativo do efeito não foi encontrado. Restaure o arquivo .aep junto do preset em Meus efeitos.',
  'Invalid native effect project.':'Projeto nativo do efeito inválido.',
  'Native plugin data saved locally.':'Dados nativos do plugin salvos localmente.',
  'Native My Effects composition was not found in the saved project.':'A composição nativa de Meus efeitos não foi encontrada no projeto salvo.',

  'Real activation engine unavailable.':'O sistema de ativação não está disponível.',
  'Enter your activation key.':'Digite sua chave de ativação.'
 };
 var dynamic=[
  [/^Multiple possible media placeholders inside (.+)\. Name the target layer AFX Media\.$/,'Há várias camadas possíveis em $1. Nomeie a camada de destino como AFX Media.'],
  [/^No video or image placeholder inside (.+)\.$/,'Nenhuma camada de vídeo ou imagem encontrada em $1.'],
  [/^Multiple labeled media sources inside (.+)\. Use one placeholder source\.$/,'Há várias fontes de mídia marcadas em $1. Use apenas uma.'],
  [/^Could not open the media picker for (.+)\.$/,'Não foi possível abrir o seletor para $1.'],
  [/^Media selection cancelled: (.+)\.$/,'Seleção de mídia cancelada: $1.'],
  [/^File not found for (.+)\.$/,'Arquivo não encontrado para $1.'],
  [/^Could not import media for (.+?): (.+)$/,'Não foi possível importar mídia para $1: $2'],
  [/^Could not replace placeholder in (.+?): (.+)$/,'Não foi possível substituir o arquivo em $1: $2'],
  [/^(.+) saved from (\d+) layer\(s\)\. Native plugin data saved locally\.$/,'$1 salvo de $2 camada(s). Dados nativos de plugins salvos localmente.'],
  [/^Source comp not found: (.+)$/,'Composição de origem não encontrada: $1'],
  [/^Could not identify copied layer (.+)$/,'Não foi possível identificar a camada copiada $1'],
  [/^Could not identify copied Distortion Pro layer (.+)$/,'Não foi possível identificar a camada copiada de Distortion Pro $1'],
  [/^Could not copy the selected clip into (.+)$/,'Não foi possível copiar o clipe selecionado para $1'],
  [/^Could not copy clip-driven Distortion Pro layer (.+)$/,'Não foi possível copiar a camada $1 de Distortion Pro com clip.'],
  [/^Add a marker on the last intended frame inside (.+)$/,'Adicione um marcador no último quadro desejado dentro de $1'],
  [/^Could not load Aureffx engine: (.*)$/,'Não foi possível carregar o motor do AFX Effects: $1'],
  [/^Could not start the After Effects apply: (.*)$/,'Não foi possível iniciar a aplicação no After Effects: $1'],
  [/^Aureffx Effects Pro expired · renew the same key to use (.+)\.$/,'AFX Effects Pro expirou · renove a mesma chave para usar $1.'],
  [/^Unsupported layer '(.+)'\. For this test build use Adjustment, Solid, Null or Text layers\.$/,'Camada não compatível: "$1". Nesta versão de teste, use camadas de Ajuste, Sólido, Nulo ou Texto.'],
  [/^Could not (.+)$/,'Não foi possível $1'],
  [/^Unable to (.+)$/,'Não foi possível $1']
 ];
 function translateStatus(text){
   var raw=String(text||'');
   if(lang()!=='pt')return raw;
   if(Object.prototype.hasOwnProperty.call(messages,raw))return messages[raw];
   for(var i=0;i<dynamic.length;i++){
     if(dynamic[i][0].test(raw)){
       // Preserve diagnostic tail and original file/layer names unchanged.
       return raw.replace(dynamic[i][0],dynamic[i][1]);
     }
   }
   // Unknown host errors remain visible verbatim rather than creating misleading translations.
   return raw;
 }
 function refreshStatus(){
   if(!statusEl || !statusEl.classList.contains('err'))return;
   var raw=statusEl.getAttribute('data-afx-original-error');
   if(raw!==null){var output=translateStatus(raw);if(statusEl.textContent!==output)statusEl.textContent=output;}
 }
 // Source UI messages in the custom dialog are not routed through main.setStatus.
 var managed=['customMsg','licenseMessage','afxGateMessage'], rawMessages={};
 function refreshSupplemental(){
   var locale=lang();
   managed.forEach(function(id){
     var el=document.getElementById(id);if(!el)return;
     var current=el.textContent||'';
     if(rawMessages[id] && (current===messages[rawMessages[id]] || current===rawMessages[id])){
       var localized=locale==='pt'?translateStatus(rawMessages[id]):rawMessages[id];
       if(current!==localized)el.textContent=localized;
       return;
     }
     rawMessages[id]=current;
     if(current && locale==='pt'){
       var translated=translateStatus(current);
       if(translated!==current)el.textContent=translated;
     }
   });
 }
 if(picker)picker.addEventListener('change',function(){refreshStatus();refreshSupplemental();});
 var deferred=false;
 function queueRefresh(){
   if(deferred)return;
   deferred=true;
   requestAnimationFrame(function(){deferred=false;refreshStatus();refreshSupplemental();});
 }
 ['status'].concat(managed).forEach(function(id){
   var node=document.getElementById(id);
   if(node)new MutationObserver(queueRefresh).observe(node,{childList:true,characterData:true,subtree:true});
 });
 window.__AFX_V27_LOCALE__={status:translateStatus,refreshStatus:refreshStatus,refreshSupplemental:refreshSupplemental};
 refreshStatus();refreshSupplemental();
}());
