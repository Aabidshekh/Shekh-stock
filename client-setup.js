const form=document.getElementById("pairForm"),button=document.getElementById("pairButton"),status=document.getElementById("status");
form.addEventListener("submit",async event=>{
 event.preventDefault();
 button.disabled=true;status.textContent="Checking the host certificate and redeeming the one-time code…";
 try{
  const result=await window.shekhDesktop.pairShopClient({
   baseUrl:document.getElementById("host").value.trim(),
   fingerprint:document.getElementById("fingerprint").value.trim(),
   pairingCode:document.getElementById("code").value.trim(),
   label:document.getElementById("label").value.trim()
  });
  status.textContent="This PC is paired with "+result.label+". Opening Shekh Stock…";
 }catch(error){status.textContent=error.message||"Pairing failed. No local stock database was created.";}
 finally{button.disabled=false;}
});
