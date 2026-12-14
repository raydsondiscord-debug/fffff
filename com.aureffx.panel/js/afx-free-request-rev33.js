/* AFX Effects REV33 — Free key request UI.
   The server registers email immediately and emails the shared key. */
(function(){
  "use strict";
  var form=document.getElementById("freeKeyRequestForm");
  if(!form)return;
  var input=document.getElementById("freeKeyRequestEmail"),button=document.getElementById("freeKeyRequestButton"),message=document.getElementById("freeKeyRequestMessage");
  var title=document.getElementById("freeKeyRequestTitle"),help=document.getElementById("freeKeyRequestHelp");
  function locale(){var node=document.getElementById("afxV10Language");return node&&node.value==="pt"?"pt":"en";}
  function translate(){var pt=locale()==="pt";
    title.textContent=pt?"Não tem uma chave Free?":"Need a Free key?";
    help.textContent=pt?"Informe seu e-mail para cadastrá-lo e receber a chave Free, sem confirmação.":"Enter your email to register immediately and receive the Free key.";
    button.textContent=pt?"Enviar chave Free por e-mail":"Send Free key to my email";
    input.setAttribute("placeholder",pt?"seu@email.com":"you@example.com");
  }
  translate();
  var lang=document.getElementById("afxV10Language");if(lang)lang.addEventListener("change",translate);
  var pending=false;
  function status(txt,isError){message.textContent=txt;message.className="freeKeyRequestMessage"+(isError?" error":"");}
  form.addEventListener("submit",function(ev){
    ev.preventDefault();if(pending)return;
    var email=String(input.value||"").trim().toLowerCase();var pt=locale()==="pt";
    if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)){status(pt?"Informe um e-mail válido.":"Enter a valid email.",true);return;}
    var https;
    try{https=require("https");}catch(error){status(pt?"Envio indisponível nesta instalação.":"Email requests unavailable in this installation.",true);return;}
    pending=true;button.disabled=true;status(pt?"Solicitando chave Free...":"Requesting Free key...",false);
    var payload=JSON.stringify({email:email,locale:locale()});
    var finished=false;
    function complete(err){if(finished)return;finished=true;pending=false;button.disabled=false;
      status(err?(pt?"Não foi possível enviar. Confira a conexão e tente novamente.":"Could not send. Check your connection and try again.")
        :(pt?"E-mail cadastrado. Sua chave Free será enviada por e-mail.":"Email registered. Your Free key will be sent by email."),!!err);
    }
    try{
      var req=https.request({protocol:"https:",hostname:"aureffx.com",path:"/api/panel/free/request",method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json","Content-Length":Buffer.byteLength(payload)}},function(res){
        var chunks=[];res.on("data",function(d){chunks.push(d);});res.on("end",function(){complete(res.statusCode<200||res.statusCode>=300);});
      });
      req.setTimeout(12000,function(){req.destroy(new Error("timeout"));});
      req.on("error",function(){complete(true);});req.end(payload);
    }catch(e){complete(true);}
  });
})();
