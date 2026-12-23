// A single content-sized dialog layout. The viewport is in logical safe-area pixels.
// Use rows for short choices, a compact slider for ranges, and a button row for confirmations.
export function menuDialogLayout(width,height,{kind='choice',count=0,detailLines=2}={}){
  const maxW=Math.max(200,width-24),maxH=Math.max(170,height-20);
  const gap=4,pad=12,header=48,row=48;
  let w,h,cols=1,rows=1;
  if(kind==='choice'){
    cols=count===3?3:count>3?2:Math.min(count,2);
    w=Math.min(maxW,count>4?440:count===3?420:360);
    rows=Math.ceil(count/Math.max(1,cols));
    h=header+rows*(row+gap)+60;
  }else if(kind==='range'){
    w=Math.min(maxW,400);h=218;
  }else if(kind==='scope'){
    w=Math.min(maxW,400);h=header+count*(row+gap)+60;
  }else{
    w=Math.min(maxW,420);h=header+Math.max(38,detailLines*18)+pad+row+pad;
  }
  h=Math.min(maxH,h);
  return {x:(width-w)/2,y:(height-h)/2,w,h,pad,header,row,gap,cols,rows};
}
