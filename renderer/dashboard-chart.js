(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.shekhDashboardChart=api;
})(typeof window!=="undefined"?window:globalThis,function(){
 "use strict";
 function createScale(values,bottom=192,top=28){
  const finite=(values||[]).filter(value=>typeof value==="number"&&Number.isFinite(value));
  let min=Math.min(0,...finite),max=Math.max(0,...finite);
  if(min===0&&max===0)max=1;
  const span=max-min;
  const y=value=>bottom-((Number(value)-min)/span)*(bottom-top);
  return {min,max,zeroY:y(0),y,gridYs:Array.from({length:5},(_,index)=>top+index*(bottom-top)/4)};
 }
 return {createScale};
});
