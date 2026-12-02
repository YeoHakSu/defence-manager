// Visual effects only: deterministic geometry, no damage or timing changes.
export const FLEET_EFFECT_KIND=Object.freeze({red:'laser',orange:'rapid',yellow:'bolt',green:'splash',blue:'frost',purple:'chain'});
export function makeFleetEffect(kind,x,y,tx,ty,color,start,duration=.24,radius=0){return {kind,x,y,tx,ty,color,start,until:start+duration,radius};}
export function drawFleetEffect(ctx,f,time){
 const duration=Math.max(.01,f.until-(f.start??(f.until-.17))),p=Math.max(0,Math.min(1,(time-(f.start??(f.until-.17)))/duration)),fade=1-p;
 const dx=f.tx-f.x,dy=f.ty-f.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,angle=Math.atan2(dy,dx);
 const line=(x,y,tx,ty,width,color=f.color)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();};
 const ring=(x,y,r,width,color=f.color)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,Math.PI*2);ctx.stroke();};
 const spark=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
 ctx.save();ctx.globalAlpha=Math.max(0,fade);ctx.lineCap='round';ctx.lineJoin='round';
 if(f.kind==='laser'){line(f.x,f.y,f.tx,f.ty,7);line(f.x,f.y,f.tx,f.ty,2,'#fff3ef');spark(f.tx,f.ty,5+4*p,'#ffddd9');}
 else if(f.kind==='rapid'){for(let i=0;i<3;i++){const q=Math.max(0,Math.min(1,p*1.6-i*.15)),tail=Math.max(0,q-.16);line(f.x+dx*tail+nx*(i-1)*3,f.y+dy*tail+ny*(i-1)*3,f.x+dx*q+nx*(i-1)*3,f.y+dy*q+ny*(i-1)*3,3.5);spark(f.x+dx*q,f.y+dy*q,2.5,'#fff0c5');}ring(f.tx,f.ty,4+8*p,2);}
 else if(f.kind==='bolt'){const q=Math.min(1,p*2),x=f.x+dx*q,y=f.y+dy*q;line(f.x+dx*Math.max(0,q-.25),f.y+dy*Math.max(0,q-.25),x,y,5);ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#fff4ad';ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(0,5);ctx.lineTo(-12,0);ctx.lineTo(0,-5);ctx.closePath();ctx.fill();ctx.restore();if(p>.45)ring(f.tx,f.ty,7+18*p,2);}
 else if(f.kind==='splash'){line(f.x,f.y,f.tx,f.ty,3);ring(f.tx,f.ty,5+16*p,2);spark(f.tx,f.ty,5*fade,'#d8ffdf');}
 else if(f.kind==='blast'){ring(f.tx,f.ty,(f.radius||110)*p,5*fade+1);ring(f.tx,f.ty,(f.radius||110)*p*.68,2,'#c4ffe3');ctx.fillStyle=f.color;ctx.globalAlpha=.12*fade;ctx.beginPath();ctx.arc(f.tx,f.ty,(f.radius||110)*p,0,Math.PI*2);ctx.fill();ctx.globalAlpha=fade;for(let i=0;i<7;i++){const a=i*Math.PI*2/7;line(f.tx+Math.cos(a)*p*30,f.ty+Math.sin(a)*p*30,f.tx+Math.cos(a)*p*65,f.ty+Math.sin(a)*p*65,2);}}
 else if(f.kind==='frost'){ring(f.tx,f.ty,10+24*p,3);for(let i=0;i<6;i++){const a=i*Math.PI/3;line(f.tx+Math.cos(a)*9,f.ty+Math.sin(a)*9,f.tx+Math.cos(a)*(17+10*p),f.ty+Math.sin(a)*(17+10*p),2,'#d7f4ff');}}
 else if(f.kind==='wave'){ring(f.x,f.y,(f.radius||180)*p,4);ring(f.x,f.y,(f.radius||180)*p*.72,2,'#c3f3ff');}
 else if(f.kind==='chain'){ctx.beginPath();ctx.moveTo(f.x,f.y);for(let i=1;i<7;i++){const q=i/7,k=Math.sin(i*8.7+f.x*.13+f.ty*.1)*Math.min(17,len*.12);ctx.lineTo(f.x+dx*q+nx*k,f.y+dy*q+ny*k);}ctx.lineTo(f.tx,f.ty);ctx.strokeStyle=f.color;ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#f8e3ff';ctx.lineWidth=2;ctx.stroke();spark(f.tx,f.ty,4,'#f8e3ff');}
 else line(f.x,f.y,f.tx,f.ty,3);
 ctx.restore();
}
