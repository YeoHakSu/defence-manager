// Original procedural score: 16-bar harmonic phrases, warm pads, bass, lead and drums.
// AudioContext time keeps music independent of simulation speed.
const hz=n=>440*Math.pow(2,(n-69)/12);
const progressions=[
 [[57,60,64,67],[53,57,60,64],[48,52,55,59],[55,59,62,65]],
 [[50,53,57,60],[58,62,65,69],[53,57,60,64],[48,52,55,58]],
 [[52,55,59,62],[48,52,55,59],[55,59,62,66],[50,54,57,60]],
 [[55,58,62,65],[51,55,58,62],[58,62,65,69],[53,57,60,63]]
];
const leadPhrases=[
 [0,null,2,null,4,2,null,1,0,null,3,null,2,1,null,null],
 [2,null,1,0,null,2,4,null,3,null,2,null,1,0,null,null],
 [0,1,null,2,null,3,4,null,2,null,4,3,null,1,2,null],
 [3,null,2,1,null,0,2,null,1,null,0,null,2,1,0,null]
];
export default class SpaceMusic{
 constructor(ctx,status,volume=.65){this.ctx=ctx;this.status=status;this.master=ctx.createGain();this.master.gain.value=.0001;this.master.connect(ctx.destination);this.volume=volume;this.step=0;this.next=ctx.currentTime+.08;this.sources=new Set();this.running=false;this.noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.5),ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}
 setVolume(v){this.volume=v;this.master.gain.setTargetAtTime(Math.max(.0001,v*.28),this.ctx.currentTime,.08);}
 start(){if(this.running)return;this.running=true;this.setVolume(this.volume);this.timer=setInterval(()=>this.schedule(),45);this.schedule();}
 stop(){this.running=false;clearInterval(this.timer);try{const now=this.ctx.currentTime;this.master.gain.cancelScheduledValues(now);this.master.gain.setTargetAtTime(.0001,now,.045);for(const s of this.sources){try{s.stop(now+.15);}catch{}}setTimeout(()=>{try{this.master.disconnect();}catch{}},220);}catch{}}
 track(s,g,filter){this.sources.add(s);s.onended=()=>{this.sources.delete(s);try{s.disconnect();g.disconnect();filter?.disconnect();}catch{}};}
 tone(note,time,duration,volume,type='sine',attack=.02,cutoff=0,detune=0){
 const ctx=this.ctx,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=hz(note);o.detune.value=detune;g.gain.setValueAtTime(.0001,time);g.gain.linearRampToValueAtTime(volume,time+attack);g.gain.exponentialRampToValueAtTime(.0001,time+duration);let f=null;o.connect(g);if(cutoff){f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cutoff;g.connect(f);f.connect(this.master);}else g.connect(this.master);this.track(o,g,f);o.start(time);o.stop(time+duration+.025);}
 drum(time,kind,volume){const ctx=this.ctx,g=ctx.createGain();let src,filter=null,duration=kind==='kick'?.22:kind==='snare'?.14:.055;
 if(kind==='kick'){src=ctx.createOscillator();src.frequency.setValueAtTime(135,time);src.frequency.exponentialRampToValueAtTime(43,time+.15);}
 else{src=ctx.createBufferSource();src.buffer=this.noise;filter=ctx.createBiquadFilter();filter.type=kind==='hat'?'highpass':'bandpass';filter.frequency.value=kind==='hat'?6500:1900;filter.Q.value=.7;}
 g.gain.setValueAtTime(volume,time);g.gain.exponentialRampToValueAtTime(.0001,time+duration);if(filter){src.connect(filter);filter.connect(g);}else src.connect(g);g.connect(this.master);this.track(src,g,filter);src.start(time);src.stop(time+duration+.02);}
 schedule(){if(!this.running||this.ctx.state!=='running')return;const now=this.ctx.currentTime;if(this.next<now-.1)this.next=now+.05;let limit=0;while(this.next<now+.17&&limit++<16){if(this.step%16===0||!this.scene)this.scene=this.status();const {chapter,boss,revives}=this.scene;const beat=60/(boss?132:106+(chapter%3)*4),dt=beat/4;this.play(this.step,this.next,dt,chapter,boss,revives);this.next+=dt;this.step++;}}
 play(step,t,dt,chapter,boss,revives){const beatStep=step%16,bar=Math.floor(step/16),section=Math.floor(bar/4)%4;const prog=progressions[(Math.max(1,chapter)-1)%progressions.length],chord=prog[bar%4],root=chord[0];
 if(beatStep===0){for(const n of chord){this.tone(n+12,t,dt*15.8,boss?.037:.047,'sine',dt*2);this.tone(n,t,dt*15.8,.025,'triangle',dt*2,1000,-5);} }
 if([0,3,6,8,11,14].includes(beatStep)&&(boss||beatStep%2===0||section>0)){const note=root-12+(beatStep===6||beatStep===14?7:0);this.tone(note,t,dt*2.1,boss?.18:.13,'triangle',.016,650);this.tone(note-12,t,dt*1.9,.075,'sine',.01);}
 const idx=leadPhrases[(bar+section)%4][beatStep];if(idx!==null){const n=chord[idx%4]+12+(idx===4?12:0);this.tone(n,t,dt*(beatStep%4===0?3.2:1.8),boss?.095:.085,'triangle',.035,2300);if(section===2||revives>0)this.tone(n+12,t+dt*.75,dt*2,.022,'sine',.03);}
 if(beatStep%4===0||(boss&&beatStep===14))this.drum(t,'kick',boss?.26:.17);
 if(beatStep===4||beatStep===12)this.drum(t,'snare',boss?.14:.085);
 if(beatStep%2===0||boss&&beatStep%4===3)this.drum(t,'hat',beatStep%4===0?.045:.026);
 if((section===1||section===3||boss)&&beatStep%2===1){this.tone(chord[(beatStep>>1)%4]+24,t,dt*1.4,.035,'sine',.015);}
 }
}
