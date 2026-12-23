// Visual scale and trajectory shared by the live solar effect and its replay.
export const solarVisualScale=limit=>Math.max(27,Math.min(46,limit*.40));
export function solarVisualApproach(limit,p,ground=0){
 const radius=solarVisualScale(limit),t=Math.max(0,Math.min(1,p)),q=t*t;
 const a=[limit*.68,Math.max(112,limit*1.35),limit*.50],b=[0,ground+radius,0];
 return {position:a.map((v,i)=>v+(b[i]-v)*q),radius:radius*(.57+.43*q),direction:a.map((v,i)=>v-b[i])};
}
