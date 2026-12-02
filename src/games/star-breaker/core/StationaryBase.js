import {coreSize} from './betaConfig.js';
import {SLOW_ZONE_RADIUS} from './recruitQueue.js';
import {coreVisualTier} from "./balance.js";
// V21 stationary hexagonal defense base. Pure canvas geometry, no external assets.
import { COLORS, SHAPES, unitXpGoal } from "./Fleet.js";

export function portPosition(engine,index){
  const a=-Math.PI/2+index*Math.PI/3;const radius=126+Math.max(0,coreSize(Object.values(engine.shopLevels||{}).reduce((a,b)=>a+b,0))-1)*30;
  // Preserve the V20 firing origin radius: the new docking geometry is visual.
  return {x:engine.player.x+Math.cos(a)*radius,y:engine.player.y+Math.sin(a)*radius,a};
}
function poly(ctx,x,y,r,n=6,angle=-Math.PI/2){
  ctx.beginPath();for(let i=0;i<n;i++){const a=angle+i*Math.PI*2/n;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();
}
function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);}
function metal(ctx,x,y,r){const g=ctx.createLinearGradient(x-r,y-r,x+r,y+r);g.addColorStop(0,'#8395b2');g.addColorStop(.27,'#34485f');g.addColorStop(.6,'#15283f');g.addColorStop(1,'#415976');return g;}
function glowLine(ctx,x,y,tx,ty,color,w=2){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=w;ctx.shadowColor=color;ctx.shadowBlur=10;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();ctx.restore();}
export function drawBase(ctx,e){
  const {x,y}=e.player,full=e.fleet.units.length===6,active=e.recruitmentUnlocked;
  const points=Array.from({length:6},(_,i)=>portPosition(e,i));
  const field=ctx.createRadialGradient(x,y,20,x,y,230);field.addColorStop(0,'rgba(32,110,225,.16)');field.addColorStop(1,'rgba(20,80,200,0)');ctx.fillStyle=field;circle(ctx,x,y,230);ctx.fill();
  ctx.save();ctx.strokeStyle=full?'#55dfff':'#254c7e';ctx.globalAlpha=full?.8:.52;ctx.lineWidth=1.6;ctx.setLineDash([7,8]);circle(ctx,x,y,SLOW_ZONE_RADIUS);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;const t=e.state.elapsedTime;ctx.strokeStyle='#7bdbff';ctx.lineWidth=3;for(let age=t%1;age<2&&age<=t;age+=1){const phase=age/2;ctx.globalAlpha=.15*(1-phase);circle(ctx,x,y,Math.max(12,SLOW_ZONE_RADIUS*phase));ctx.stroke();}ctx.globalAlpha=1;
  if((e.slotCapacity??6)===6){poly(ctx,x,y,Math.hypot(points[0].x-x,points[0].y-y));ctx.fillStyle='rgba(24,52,84,.16)';ctx.fill();ctx.strokeStyle=full?'#61dcff':'#365d91';ctx.lineWidth=2;ctx.stroke();}
  for(let i=0;i<points.length;i++){
    const p=points[i],u=e.fleet.units.find(v=>v.slot===i),lit=Boolean(u),open=i<(e.slotCapacity??6),c=u?COLORS[u.colorId].hex:open?'#8da5bb':'#526175';ctx.save();ctx.globalAlpha=open?1:.1;
    glowLine(ctx,x+Math.cos(p.a)*46,y+Math.sin(p.a)*46,p.x,p.y,c,lit?3:1.5);
    ctx.save();ctx.translate(p.x,p.y);if(!lit&&open)ctx.globalAlpha=.62;
    poly(ctx,0,5,42);ctx.fillStyle='#050b15';ctx.fill();poly(ctx,0,0,41);ctx.fillStyle=metal(ctx,0,0,41);ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();
    poly(ctx,0,0,34);ctx.fillStyle=lit?'#12233d':'#0b1728';ctx.fill();ctx.strokeStyle=lit?'#395e85':'#293d56';ctx.lineWidth=2;ctx.stroke();
    ctx.shadowColor=c;ctx.shadowBlur=lit?12:0;ctx.strokeStyle=c;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-18,30);ctx.lineTo(18,30);ctx.stroke();ctx.shadowBlur=0;
    if(!lit){ctx.fillStyle=c;ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(open?'+':'·',0,0);}
    if(e.fleet.storageSelected>=0){poly(ctx,0,0,45);ctx.strokeStyle='#ffe0a0';ctx.lineWidth=2;ctx.stroke();}
    ctx.restore();ctx.restore();
  }
  ctx.restore();
}
export function drawCore(ctx,e){
  const {x,y}=e.player,t=e.state.elapsedTime,tier=coreVisualTier(e.shopLevels,e.state.level,e.livesUsed),full=e.fleet.units.length===6;
  ctx.save();ctx.translate(x,y);
  const upgrades=Object.values(e.shopLevels||{}).reduce((a,b)=>a+b,0),rank=[30,75,150,225,300].filter(n=>upgrades>=n).length;const size=coreSize(upgrades),bodyScale=size*(rank?43/57:1);ctx.save();ctx.scale(bodyScale,bodyScale);
  if(rank===0){circle(ctx,0,0,43);ctx.fillStyle='#122944';ctx.fill();ctx.strokeStyle='#75c9ff';ctx.lineWidth=3;ctx.stroke();const g=ctx.createRadialGradient(0,0,0,0,0,31);g.addColorStop(0,'#d5ffff');g.addColorStop(.3,'#51dfff');g.addColorStop(1,'#144889');ctx.fillStyle=g;circle(ctx,0,0,30);ctx.fill();} 
  if(rank){ctx.save();ctx.rotate(t*.12);for(let j=0;j<rank;j++){poly(ctx,0,0,63+j*4,6,j*.16);ctx.strokeStyle=['#5deaff','#8aafff','#c99aff','#ffd46b','#fff0ae'][j];ctx.lineWidth=2;ctx.stroke();}ctx.restore();}
  if(rank>0){
  circle(ctx,0,4,59);ctx.fillStyle='#040a14';ctx.fill();
  circle(ctx,0,0,57);ctx.fillStyle=metal(ctx,0,0,57);ctx.fill();ctx.strokeStyle='#7598bf';ctx.lineWidth=2;ctx.stroke();
  circle(ctx,0,0,47);ctx.fillStyle='#0c2037';ctx.fill();ctx.strokeStyle='#385d81';ctx.lineWidth=3;ctx.stroke();
  for(let i=0;i<6;i++){
    ctx.save();ctx.rotate(i*Math.PI/3);ctx.beginPath();ctx.moveTo(-17,-53);ctx.lineTo(17,-53);ctx.lineTo(23,-43);ctx.lineTo(13,-36);ctx.lineTo(-13,-36);ctx.lineTo(-23,-43);ctx.closePath();ctx.fillStyle=metal(ctx,0,-45,25);ctx.fill();ctx.strokeStyle='#8da7c1';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=tier>=2?'#ffd46b':'#7de9ff';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=7;ctx.fillRect(-4,-50,8,12);ctx.restore();
  }
  circle(ctx,0,0,35);ctx.strokeStyle='#319bfc';ctx.shadowColor='#38caff';ctx.shadowBlur=10;ctx.lineWidth=3;ctx.stroke();ctx.shadowBlur=0;
  const g=ctx.createRadialGradient(0,0,0,0,0,33);g.addColorStop(0,'#f1ffff');g.addColorStop(.15,'#b5ffff');g.addColorStop(.42,'#22c7ff');g.addColorStop(.8,'#1264d3');g.addColorStop(1,'#0a254b');ctx.fillStyle=g;circle(ctx,0,0,32);ctx.fill();
  ctx.save();ctx.rotate(t*.22);ctx.strokeStyle='rgba(180,250,255,.8)';ctx.lineWidth=1.5;poly(ctx,0,0,24);ctx.stroke();poly(ctx,0,0,15,3);ctx.stroke();ctx.restore();
  ctx.shadowColor='#7effff';ctx.shadowBlur=10+Math.sin(t*3)*2.8;ctx.fillStyle='#e5ffff';circle(ctx,0,0,7);ctx.fill();ctx.shadowBlur=0;
  for(let j=0;j<tier;j++){circle(ctx,0,0,62+j*5);ctx.lineWidth=1.5;ctx.strokeStyle=['#54e8ff','#ae8dff','#ffcf72','#e7b1ff','#fff0ae'][j];ctx.stroke();}if(e.livesUsed>0){ctx.save();ctx.rotate(t*.5);ctx.strokeStyle='#c59aff';ctx.shadowColor='#b480ff';ctx.shadowBlur=12;ctx.lineWidth=3;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,69+tier*5,i*2*Math.PI/3,i*2*Math.PI/3+Math.PI/3);ctx.stroke();}ctx.restore();}
  }
  ctx.restore();
  const relics=[['color:red','#ff526a'],['color:orange','#ff9c45'],['color:yellow','#ffdf52'],['color:green','#56e58a'],['color:blue','#4aa7ff'],['color:purple','#be83ff'],['color:rainbow','#ff8ee3']];for(let i=0;i<relics.length;i++){const [id,color]=relics[i],lit=e.lifeClaims?.has(id),a=-Math.PI/2+i*Math.PI*2/7;ctx.fillStyle=lit?color:'#26384d';ctx.shadowColor=lit?color:'transparent';ctx.shadowBlur=lit?8:0;circle(ctx,Math.cos(a)*88,Math.sin(a)*88,lit?5:3.5);ctx.fill();ctx.shadowBlur=0;}
  if(e.livesUsed>0){ctx.strokeStyle='#c59aff';ctx.lineWidth=2;for(let i=0;i<Math.min(5,e.livesUsed);i++){circle(ctx,0,0,48+i*5);ctx.stroke();}}
  if(!e.autoAim||e.manualAim){ctx.strokeStyle='#a9efff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(Math.cos(e.aimAngle)*36,Math.sin(e.aimAngle)*36);ctx.lineTo(Math.cos(e.aimAngle)*62,Math.sin(e.aimAngle)*62);ctx.stroke();}
  if(full){circle(ctx,0,0,Math.min(83,65+tier*3));ctx.strokeStyle='#6deeff';ctx.shadowColor='#6deeff';ctx.shadowBlur=12;ctx.stroke();}
  ctx.restore();
}
export function drawDockedUnit(ctx,u,e){
  const p=portPosition(e,u.slot),c=COLORS[u.colorId].hex,n=SHAPES[u.shape]?.sides||3,tier=n-3;
  ctx.save();ctx.translate(p.x,p.y);circle(ctx,0,0,24);ctx.fillStyle=metal(ctx,0,0,24);ctx.fill();ctx.strokeStyle='#8ca8c9';ctx.lineWidth=2;ctx.stroke();
  circle(ctx,0,0,20);ctx.fillStyle='#101b30';ctx.fill();ctx.strokeStyle=c;ctx.shadowColor=c;ctx.shadowBlur=8;ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0;
  const target=e.findNearestEnemy();const angle=target?Math.atan2(target.y-p.y,target.x-p.x):p.a;ctx.save();ctx.rotate(angle+Math.PI/2);
  // Different armament silhouettes by role; center rank emblem stays readable.
  if(u.colorId==='green'){ctx.fillStyle='#263d45';ctx.fillRect(-12,-19,24,34);circle(ctx,0,-15,13);ctx.fillStyle='#195d47';ctx.fill();ctx.strokeStyle=c;ctx.stroke();ctx.fillStyle='#ddfff1';ctx.fillRect(-7,-17,14,4);ctx.fillRect(-2,-22,4,14);}
  else if(u.colorId==='blue'){for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(i*10-6,7);ctx.lineTo(i*10,-26-Math.abs(i)*-5);ctx.lineTo(i*10+6,7);ctx.closePath();ctx.fillStyle='#1a75a4';ctx.fill();ctx.strokeStyle=c;ctx.stroke();}}
  else if(u.colorId==='purple'){for(let i=0;i<3;i++){circle(ctx,0,-17-i*5,12-i*2);ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();}ctx.fillStyle='#9f70e3';ctx.fillRect(-5,-26,10,29);}
  else{const count=n>=4?2:1;for(let i=0;i<count;i++){const bx=(i-(count-1)/2)*12;ctx.fillStyle=metal(ctx,bx,-16,20);ctx.fillRect(bx-5,-28-tier*2,10,33+tier*2);ctx.strokeStyle='#9fb9d4';ctx.lineWidth=1;ctx.strokeRect(bx-5,-28-tier*2,10,33+tier*2);ctx.fillStyle=c;ctx.shadowColor=c;ctx.shadowBlur=7;ctx.fillRect(bx-3,-29-tier*2,6,10);ctx.shadowBlur=0;}}
  ctx.restore();
  poly(ctx,0,4,11+tier*1.5,n);ctx.fillStyle='#0b1a2c';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();
  ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#e7f6ff';const max=(u.level||1)>=10;ctx.fillStyle=max?'#ffd46b':'#e7f6ff';ctx.fillText(max?'MAX':'Lv.'+(u.level||1),0,45);const progress=max?1:Math.max(0,Math.min(1,(Number(u.xp)||0)/unitXpGoal(u)));ctx.fillStyle='#07111d';ctx.fillRect(-29,54,58,6);ctx.fillStyle=max?'#ffd46b':c;ctx.fillRect(-28,55,56*progress,4);ctx.strokeStyle='#647a96';ctx.lineWidth=1;ctx.strokeRect(-29,54,58,6);
  
  if(e.fleet.units[e.fleet.selected]===u){poly(ctx,0,0,44);ctx.strokeStyle='#efffff';ctx.shadowColor=c;ctx.shadowBlur=10;ctx.lineWidth=2;ctx.stroke();}
  ctx.restore();
}
