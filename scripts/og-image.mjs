import jpeg from 'jpeg-js';
import {writeFileSync,mkdirSync} from 'node:fs';import {deflateSync} from 'node:zlib';
const W=1200,H=630,raw=Buffer.alloc(H*(W*3+1));const colors=[[255,82,106],[255,156,69],[255,223,82],[86,229,138],[74,167,255],[190,131,255]];
function pix(x,y,c){x=Math.round(x);y=Math.round(y);if(x<0||x>=W||y<0||y>=H)return;const i=y*(W*3+1)+1+x*3;raw[i]=c[0];raw[i+1]=c[1];raw[i+2]=c[2];}
function rect(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)pix(i,j,c)}
function ring(x,y,r,width,c){for(let j=Math.floor(y-r-width);j<=y+r+width;j++)for(let i=Math.floor(x-r-width);i<=x+r+width;i++)if(Math.abs(Math.hypot(i-x,j-y)-r)<width)pix(i,j,c)}
function line(x,y,u,v,c,w=2){const n=Math.ceil(Math.hypot(u-x,v-y));for(let i=0;i<=n;i++)rect(Math.round(x+(u-x)*i/n-w/2),Math.round(y+(v-y)*i/n-w/2),w,w,c)}
function poly(x,y,r,n,c,w=3){for(let i=0;i<n;i++){let a=i*Math.PI*2/n-Math.PI/2,b=(i+1)*Math.PI*2/n-Math.PI/2;line(x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),c,w)}}
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=Math.max(0,1-Math.hypot((x-810)/750,(y-300)/540));pix(x,y,[8+Math.round(q*15),13+Math.round(q*23),29+Math.round(q*49)])}
for(let i=0;i<260;i++){let x=(i*157+47)%W,y=(i*i*31+139)%H;rect(x,y,i%7===0?2:1,i%7===0?2:1,[91,123,160])}
const X=875,Y=324;for(const rad of [108,126,180,233])ring(X,Y,rad,1,[48,83,121]);for(let i=0;i<6;i++){let ang=i*Math.PI/3-Math.PI/2,xx=X+155*Math.cos(ang),yy=Y+155*Math.sin(ang);line(X,Y,xx,yy,[42,84,116],3);ring(xx,yy,36,2,colors[i]);poly(xx,yy,25,i%4+3,colors[i],4)}
poly(X,Y,91,6,[119,226,255],5);poly(X,Y,72,6,[63,143,189],4);for(let i=38;i>0;i--)ring(X,Y,i,1,[Math.round(45+140*(1-i/38)),Math.round(139+100*(1-i/38)),255]);for(let i=0;i<6;i++)ring(X+107*Math.cos(i*Math.PI/3),Y+107*Math.sin(i*Math.PI/3),5,2,colors[i]);
const font={S:['11111','10000','10000','11111','00001','00001','11111'],T:['11111','00100','00100','00100','00100','00100','00100'],A:['01110','10001','10001','11111','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],U:['10001','10001','10001','10001','10001','10001','01110'],H:['10001','10001','10001','11111','10001','10001','10001'],E:['11111','10000','10000','11110','10000','10000','11111'],C:['01111','10000','10000','10000','10000','10000','01111'],I:['11111','00100','00100','00100','00100','00100','11111'],V:['10001','10001','10001','10001','10001','01010','00100'],O:['01110','10001','10001','10001','10001','10001','01110'],L:['10000','10000','10000','10000','10000','10000','11111'],F:['11111','10000','10000','11110','10000','10000','10000'],N:['10001','11001','10101','10011','10001','10001','10001'],D:['11110','10001','10001','10001','10001','10001','11110'],B:['11110','10001','10001','11110','10001','10001','11110']};
function txt(str,x,y,scale,c){for(const ch of str){const pat=font[ch];if(pat)pat.forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')rect(x+i*scale,y+j*scale,scale-1,scale-1,c)}));x+=scale*6;}}
txt('STAR',74,120,19,[217,239,255]);txt('RUSH',74,267,19,[126,225,255]);rect(76,430,480,3,[81,153,196]);txt('RECRUIT EVOLVE',76,459,5,[180,207,232]);txt('SURVIVE',76,502,5,[180,207,232]);rect(0,0,W,4,[89,168,207]);rect(0,H-4,W,4,[89,168,207]);
function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(type,data){let t=Buffer.from(type),h=Buffer.alloc(4),z=Buffer.alloc(4);h.writeUInt32BE(data.length);z.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([h,t,data,z])}
let ih=Buffer.alloc(13);ih.writeUInt32BE(W);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=2;mkdirSync('public',{recursive:true});writeFileSync('public/star-rush-og.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));

// Versioned share URL avoids stale cached thumbnails; retain previous image URL.
import {copyFileSync} from 'node:fs';
copyFileSync('public/star-rush-og.png','public/star-rush-og-v43.png');

// Standard RGB JPEG for link preview crawlers. Keep original PNG aliases.
const rgba=Buffer.alloc(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*(W*3+1)+1+x*3,j=(y*W+x)*4;rgba[j]=raw[i];rgba[j+1]=raw[i+1];rgba[j+2]=raw[i+2];rgba[j+3]=255;}
const jpg=jpeg.encode({data:rgba,width:W,height:H},85).data;writeFileSync('public/star-rush-og-v45.jpg',jpg);
if(jpg.length>300000)throw Error('Share thumbnail exceeds 300 KB');
