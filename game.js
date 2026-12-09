const $=id=>document.getElementById(id),c=$('scene'),ctx=c.getContext('2d');
let W=390,H=800,state='intro',round=1,total=0,best=0,angle=90,aimTime=0,passed=false,px=.5,gift=null,dir=0,keys=new Set(),last=0,t=0,elapsed=0,muted=true,audio;
const gifts=[{emoji:'🧦',text:'恭喜你获得了Krick的袜子',effect:'✨',color:'#f5d38f'},{emoji:'🐷',text:'你个猪头',effect:'💖',color:'#ffadc4'},{emoji:'💩',text:'你就受着呗',effect:'💫',color:'#d4a878'}];
let burst=[];
const CATCH_HEIGHT=1.45,ARENA_WIDTH=9.5;
const camera={scale:1,near:1,center:.5};
let trail=[],landingTime=0,landingCaught=false;
try{best=Number(localStorage.getItem('snow-gift-best'))||0}catch{} $('best').textContent=best;
const flakes=Array.from({length:65},()=>({x:Math.random(),y:Math.random(),s:Math.random()*1.6+.5,v:Math.random()*.025+.012}));
function resize(){W=c.clientWidth;H=c.clientHeight;let d=Math.min(devicePixelRatio||1,2);c.width=W*d;c.height=H*d;ctx.setTransform(d,0,0,d,0,0);camera.near=W/ARENA_WIDTH;if(state!=='flight')camera.scale=camera.near;else camera.scale=Math.min(camera.scale,camera.near);}addEventListener('resize',resize);resize();
// Unlock effects synchronously in the tap handler, independently of music loading.
function unlockEffects(){try{audio??=new(window.AudioContext||window.webkitAudioContext)();return audio.resume().catch(()=>{});}catch{return Promise.resolve()}}
function tone(f,delay=0,duration=.35,endFrequency=f){if(muted)return;try{unlockEffects();const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+delay;o.type='triangle';o.connect(g);g.connect(audio.destination);o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(endFrequency,at+duration);g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(.22,at+.015);g.gain.exponentialRampToValueAtTime(.001,at+duration);o.onended=()=>{o.disconnect();g.disconnect()};o.start(at);o.stop(at+duration)}catch{}}
const bgm=$('bgm');let soundChosen=false,soundRequest=0,musicBlocked=false;
function updateSoundButton(){$('sound').textContent=muted?'♫ 打开':musicBlocked?'♫ 重试音乐':'♪ 静音';$('sound').setAttribute('aria-label',muted?'打开音乐和音效':musicBlocked?'背景音乐未播放，点击重试':'静音');$('sound').setAttribute('aria-pressed',String(!muted));}
function setSound(enabled){const request=++soundRequest;muted=!enabled;musicBlocked=false;updateSoundButton();if(!enabled){bgm.pause();audio?.suspend().catch(()=>{});return;}unlockEffects();bgm.muted=false;bgm.volume=.65;const playing=bgm.play();playing?.then(()=>{if(request!==soundRequest)return;musicBlocked=false;updateSoundButton()}).catch(()=>{if(request===soundRequest&&!muted){musicBlocked=true;updateSoundButton()}});}
$('sound').onclick=()=>{soundChosen=true;setSound(muted||musicBlocked);if(!muted)tone(660)};
// Retry interrupted audio on the next real gesture without overriding deliberate mute.
document.addEventListener('pointerdown',e=>{if(muted||e.target===$('sound'))return;unlockEffects();if(bgm.paused)setSound(true)},{passive:true});
document.addEventListener('WeixinJSBridgeReady',()=>{if(!muted)setSound(true)});
document.addEventListener('touchend',()=>{if(!muted){unlockEffects();if(bgm.paused)setSound(true)}},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgm.pause();audio?.suspend().catch(()=>{});}else if(!muted)setSound(true);});
function panel(id,on){$(id).hidden=!on}
function updateDial(dt){aimTime+=dt;angle=90+55*Math.sin(aimTime*(1.8+round*.25));$('needle').setAttribute('transform',`rotate(${-angle} 160 160)`);$('value').textContent=Math.round(angle)+'°';}
for(let degree=0;degree<=180;degree+=5){const a=degree*Math.PI/180,major=degree%30===0,inner=major?121:degree%10===0?128:133;const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [key,val] of Object.entries({x1:160+inner*Math.cos(a),y1:160-inner*Math.sin(a),x2:160+139*Math.cos(a),y2:160-139*Math.sin(a),stroke:'#32475a','stroke-width':major?2:1}))line.setAttribute(key,val);$('dialTicks').appendChild(line);if(major){const label=document.createElementNS('http://www.w3.org/2000/svg','text');label.setAttribute('x',160+105*Math.cos(a));label.setAttribute('y',160-105*Math.sin(a)+4);label.setAttribute('text-anchor','middle');label.setAttribute('fill','#32475a');label.setAttribute('font-size','12');label.textContent=degree;$('dialTicks').appendChild(label);}}
function aim(){state='aim';gift=null;burst=[];trail=[];camera.scale=camera.near;camera.center=.5;passed=false;aimTime=Math.random()*Math.PI*2;px=.5;dir=0;keys.clear();panel('intro',false);panel('result',false);panel('finalGift',false);panel('aim',true);panel('controls',false);$('result').classList.remove('final-reveal');$('hud').style.display='block';$('round').textContent=`第 ${round} / 3 关`;$('phase').textContent='神秘礼盒 · 接住才揭晓';$('hint').textContent='点击发射，锁定指针角度';updateDial(0);}
$('start').onclick=()=>{if(!soundChosen)setSound(true);tone(523);aim()};
function advanceParcel(body,step){const speed=Math.hypot(body.vx*ARENA_WIDTH,body.vy),drag=body.vy>0?.026:.28;body.vx+=(body.wind-drag*speed*body.vx)*step;body.vy+=(-(22+round*.8)-drag*speed*body.vy)*step;body.x+=body.vx*step;body.y+=body.vy*step;}
function predictLanding(body){const p={...body};for(let i=0;i<2400;i++){advanceParcel(p,1/120);if(p.vy<0&&p.y<=CATCH_HEIGHT)return p.x;}return p.x;}
$('launch').onclick=()=>{if(state!=='aim')return;state='flight';elapsed=0;trail=[{x:.5,y:CATCH_HEIGHT,time:0}];camera.scale=camera.near;camera.center=.5;const r=angle*Math.PI/180,speed=75+round*2;gift={x:.5,y:CATCH_HEIGHT,vx:Math.cos(r)*speed/ARENA_WIDTH,vy:Math.sin(r)*speed,peak:0,wind:(Math.random()-.5)*(.0007+round*.00015),launchAngle:angle};gift.treeX=predictLanding(gift)-.42;panel('aim',false);panel('controls',true);$('hint').textContent='按住左右按钮，提前对准礼盒';tone(240,0,.5,1100)};
for(const [id,d] of [['left',-1],['right',1]]){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);dir=d};b.onpointerup=b.onpointercancel=()=>dir=0;b.onlostpointercapture=()=>dir=0;}
addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key)});addEventListener('keyup',e=>keys.delete(e.key));addEventListener('blur',()=>{keys.clear();dir=0});document.addEventListener('visibilitychange',()=>{last=0;keys.clear();dir=0});
function finish(){let item=gifts[round-1],caught=Math.abs(gift.x-px)<.055,score=caught?Math.round(3000+gift.peak*60):0;passed=caught;total+=score;state='result';dir=0;keys.clear();panel('controls',false);panel('result',true);panel('points',true);panel('finalGift',caught&&round===3);panel('next',!caught||round<3);$('hud').style.display='none';$('result').style.setProperty('--gift-color',caught?item.color:'#a9c4d4');$('resultIcon').textContent=caught?item.emoji:'🎁';$('resultLabel').textContent=caught?'礼盒打开了':'礼盒没接住';$('resultTitle').textContent=caught?item.text:'再试一次，接住礼盒';$('points').textContent=caught?score.toLocaleString()+' 分':'本关继续';$('resultText').textContent=caught?(round===3?`三关全部完成 · 累计 ${total.toLocaleString()} 分`:`第 ${round} 关完成 · 累计 ${total.toLocaleString()} 分`):'看准指针再发射，按住左右追上礼盒落点。';$('next').textContent=caught?'下一关':'重试本关';if(round===3&&caught&&total>best){best=total;$('best').textContent=best;try{localStorage.setItem('snow-gift-best',best)}catch{}}if(caught)burst=Array.from({length:22},()=>({x:projectX(gift.x),y:groundY()-CATCH_HEIGHT*camera.scale,vx:(Math.random()-.5)*180,vy:-Math.random()*150-40,life:1,mark:Math.random()>.5?item.effect:'✦',color:item.color}));if(caught){const notes=[[659,784,1047],[440,554,440],[294,220,147]][round-1];notes.forEach((note,i)=>tone(note,i*.14,.28));}else tone(220,0,.45,80);}
$('next').onclick=()=>{if(state==='final'){round=1;total=0;}else if(state==='result'){if(passed){if(round===3)return;round++;}}else return;aim()};
$('finalGift').onclick=()=>{if(state!=='result'||round!==3||!passed)return;try{sessionStorage.setItem('giftSound',muted?'muted':'on')}catch{}bgm.pause();location.assign('surprise.html');};
function tree(x,y,s){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#102c31';ctx.fillRect(-6,-20,12,30);for(let i=0;i<3;i++){let yy=-150+i*43;ctx.fillStyle=i%2?'#1e554b':'#19463f';ctx.beginPath();ctx.moveTo(0,yy-50);ctx.lineTo(-45-i*12,yy+45);ctx.lineTo(45+i*12,yy+45);ctx.fill();ctx.fillStyle='#d6e5df';ctx.beginPath();ctx.moveTo(0,yy-50);ctx.lineTo(-19,yy-10);ctx.lineTo(6,yy-17);ctx.lineTo(20,yy-8);ctx.fill()}ctx.fillStyle='#eac48c';for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(Math.sin(i*3)*35,-40-i*20,3,0,7);ctx.fill()}ctx.restore()}
function present(x,y,size,rot=0){ctx.save();ctx.translate(x,y);ctx.scale(size/32,size/32);size=32;ctx.rotate(rot);ctx.fillStyle='#c95260';ctx.fillRect(-size/2,-size/2,size,size);ctx.fillStyle='#f3cf92';ctx.fillRect(-3,-size/2,6,size);ctx.fillRect(-size/2,-3,size,6);ctx.strokeStyle='#f3cf92';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(-5,-size/2-4,6,4,.5,0,7);ctx.ellipse(5,-size/2-4,6,4,-.5,0,7);ctx.stroke();ctx.restore()}
function drawGift(x,y,size){present(x,y,size,Math.sin(t*5)*.15)}
function sled(x,y){ctx.save();ctx.translate(x,y);ctx.strokeStyle='#dbbd86';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-39,18);ctx.quadraticCurveTo(35,30,48,8);ctx.stroke();ctx.fillStyle='#b93e54';ctx.beginPath();ctx.roundRect(-38,-12,76,29,9);ctx.fill();ctx.fillStyle='#edcb91';ctx.fillRect(-24,17,4,8);ctx.fillRect(24,17,4,8);present(18,-22,24);ctx.fillStyle='#f1ccb0';ctx.beginPath();ctx.arc(-14,-28,13,0,7);ctx.fill();ctx.fillStyle='#fff3e3';ctx.beginPath();ctx.arc(-14,-22,12,0,Math.PI);ctx.fill();ctx.fillStyle='#bc3e54';ctx.beginPath();ctx.moveTo(-29,-35);ctx.lineTo(-6,-56);ctx.lineTo(0,-35);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(-29,-37,29,5);ctx.beginPath();ctx.arc(-6,-55,4,0,7);ctx.fill();ctx.fillStyle='#263b45';ctx.fillRect(-20,-30,2,3);ctx.fillRect(-11,-30,2,3);ctx.restore()}
// World height is measured in metres. The ground stays anchored while one
// camera scale projects the parcel, trees, sled and altitude ruler together.
function groundY(){return H*.77;}
function projectX(x){return W/2+(x-camera.center)*ARENA_WIDTH*camera.scale;}
function projectY(y){return groundY()-y*camera.scale;}
function updateCamera(dt){
  const sky=Math.max(190,groundY()-255);
  const tracking=state==='flight'||state==='landing';
  const center=tracking?(gift.x+px)/2:px;
  camera.center+=(center-camera.center)*(1-Math.exp(-8*dt));
  const spread=tracking?Math.max(Math.abs(gift.x-camera.center),Math.abs(px-camera.center))*ARENA_WIDTH:0;
  const horizontalFit=(W/2-34)/Math.max(1,spread+.8);
  const target=state==='flight'?Math.min(camera.near,horizontalFit,sky/(Math.max(CATCH_HEIGHT,gift.y)+(gift.vy<0?2:4))):Math.min(camera.near,horizontalFit);
  const speed=target<camera.scale?12:9;
  camera.scale=Math.exp(Math.log(camera.scale)+(Math.log(target)-Math.log(camera.scale))*(1-Math.exp(-speed*dt)));
  // Keep a fast launch inside the visible sky while the camera pulls back.
  if(state==='flight')camera.scale=Math.min(camera.scale,(sky+25)/Math.max(gift.y,1),horizontalFit);
}
function updateFlight(dt){
  const move=dir+(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
  const landingX=gift.treeX+.42;px=Math.max(Math.min(-.25,landingX-.75),Math.min(Math.max(1.25,landingX+.75),px+Math.sign(move)*dt*.7*camera.near/camera.scale));
  // Short physics steps keep launch drag stable on low-refresh phones.
  let remaining=dt;
  while(remaining>0&&state==='flight'){
    const step=Math.min(remaining,1/120),previousY=gift.y;
    elapsed+=step;
    advanceParcel(gift,step);
    gift.peak=Math.max(gift.peak,gift.y-CATCH_HEIGHT);
    if(gift.vy<0&&previousY>=CATCH_HEIGHT&&gift.y<=CATCH_HEIGHT){
      gift.y=CATCH_HEIGHT;state='landing';landingTime=0;
      landingCaught=Math.abs(gift.x-px)<.055;
      dir=0;keys.clear();panel('controls',false);
      $('phase').textContent=landingCaught?'接住了！':'差一点点！';
      $('hint').textContent=landingCaught?'准备打开礼盒':'礼盒掉进雪地了';
    }
    remaining-=step;
  }
  trail.push({x:gift.x,y:gift.y,time:elapsed});
  trail=trail.filter(p=>elapsed-p.time<.24);
  if(state==='flight'){
    const close=gift.vy<0&&gift.y<9;
    $('phase').textContent=gift.vy>0?'礼盒快速升空':close?'准备接住礼盒':'礼盒正在回落';
    $('hint').textContent=close?'按住左右，接稳这一份礼物':gift.vy>0?'看礼盒飞过圣诞树！':'按住左右，提前对准礼盒';
  }
  const height=Math.max(0,gift.y-CATCH_HEIGHT);
  $('value').textContent=(height<10?height.toFixed(1):Math.round(height))+' m';
}
function drawBackground(){
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0a1427');bg.addColorStop(.65,'#193a50');bg.addColorStop(1,'#496d7e');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#f7dfad';ctx.shadowColor='#eacb8b';ctx.shadowBlur=30;ctx.beginPath();ctx.arc(W*.84,H*.21,23,0,7);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#102039';ctx.beginPath();ctx.arc(W*.84-9,H*.21-8,23,0,7);ctx.fill();
  for(const f of flakes){ctx.globalAlpha=.2+f.s*.23;ctx.fillStyle='#e7eff6';ctx.beginPath();ctx.arc(f.x*W+Math.sin(t+f.x*20)*7,f.y*H,f.s,0,7);ctx.fill();}ctx.globalAlpha=1;
}
function drawStar(x,y,r){ctx.save();ctx.translate(x,y);ctx.fillStyle='#ffe3a1';ctx.shadowColor='#ffcf72';ctx.shadowBlur=12;ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.43:r;ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}ctx.closePath();ctx.fill();ctx.restore();}
function sceneTree(x,height){
  const xx=projectX(x),scale=camera.scale*height/200;
  tree(xx,groundY(),scale);
  drawStar(xx,groundY()-height*camera.scale,Math.max(2,12*scale));
  // Garland and bright ornaments make the large left tree readable in close-up.
  if(scale>.15){ctx.save();ctx.translate(xx,groundY());ctx.scale(scale,scale);ctx.strokeStyle='#dcb975';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-31,-144);ctx.quadraticCurveTo(8,-115,38,-132);ctx.moveTo(-45,-94);ctx.quadraticCurveTo(9,-55,51,-81);ctx.stroke();for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#d85e73':'#f3d08c';ctx.beginPath();ctx.arc(Math.sin(i*2.4)*30,-42-i*16,4,0,7);ctx.fill();}ctx.restore();}
}
function drawSnow(){
  const ground=groundY(),snow=ctx.createLinearGradient(0,ground,0,H);snow.addColorStop(0,'#e7f0ee');snow.addColorStop(1,'#83a7b7');ctx.fillStyle=snow;ctx.beginPath();ctx.moveTo(0,ground+4);ctx.quadraticCurveTo(W*.5,ground-5,W,ground+7);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
  // Footprints shrink with the same camera scale as the landscape.
  ctx.fillStyle='#63899935';for(let i=-6;i<=6;i++){ctx.beginPath();ctx.ellipse(projectX(.5+i*.1),ground+camera.scale*.65,Math.max(.5,camera.scale*.07),Math.max(.5,camera.scale*.025),-.3,0,7);ctx.fill();}
}
function drawRuler(){
  if(state!=='flight'&&state!=='landing')return;
  const maxHeight=(groundY()-260)/camera.scale;
  const raw=maxHeight/5,pow=10**Math.floor(Math.log10(Math.max(.1,raw)));
  const step=[1,2,5,10].map(v=>v*pow).find(v=>v>=raw)||pow*10;
  ctx.save();ctx.font='12px system-ui';ctx.textAlign='left';ctx.textBaseline='middle';
  for(let y=step;y<=maxHeight;y+=step){const yy=projectY(y);ctx.strokeStyle='#c8dce480';ctx.beginPath();ctx.moveTo(14,yy);ctx.lineTo(23,yy);ctx.stroke();const label=Number(y.toFixed(1))+' m';ctx.lineWidth=4;ctx.strokeStyle='#102237';ctx.strokeText(label,28,yy);ctx.fillStyle='#dbe8ee';ctx.fillText(label,28,yy);}
  ctx.restore();
}
function drawScene(){
  // One oversized tree on the left is the height reference through the whole shot.
  const mainTree=gift?.treeX??.08;
  const halfView=W/(2*camera.scale*ARENA_WIDTH);
  const left=camera.center-halfView-1,right=camera.center+halfView+1;
  for(let i=Math.floor(left/1.8);i<=Math.ceil(right/1.8);i++){const x=i*1.8+.08;if(Math.abs(x-mainTree)>.5&&Math.abs(x-.08)>.5)sceneTree(x,5.5+(Math.abs(i)%3)*1.2);}
  sceneTree(.08,12);if(Math.abs(mainTree-.08)>.5)sceneTree(mainTree,12);
  drawSnow();
  ctx.save();ctx.translate(projectX(px),groundY());ctx.scale(camera.scale/40,camera.scale/40);sled(0,0);ctx.restore();
  if(state==='flight'||state==='landing'){
    const gx=projectX(gift.x),gy=projectY(gift.y);
    // Small screen-space labels keep tiny distant objects findable.
    if(camera.scale/camera.near<.45){ctx.fillStyle='#f1ce92';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText('你',projectX(px),groundY()+19);ctx.textAlign='start';}
    ctx.setLineDash([3,7]);ctx.strokeStyle='#d6e6f655';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(gx,gy+10);ctx.lineTo(gx,groundY()-2);ctx.stroke();ctx.setLineDash([]);
    if(gift.vy>0&&state==='flight'){
      ctx.lineWidth=Math.max(1,camera.scale*.05);for(let i=1;i<trail.length;i++){ctx.globalAlpha=(i/trail.length)*.65;ctx.strokeStyle='#ffe3a1';ctx.beginPath();ctx.moveTo(projectX(trail[i-1].x),projectY(trail[i-1].y));ctx.lineTo(projectX(trail[i].x),projectY(trail[i].y));ctx.stroke();}ctx.globalAlpha=1;
    }
    if(state==='landing'&&landingCaught){ctx.save();ctx.translate(gx,gy);ctx.rotate(t*.4);ctx.strokeStyle='#ffdf9870';ctx.lineWidth=3;for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*25,Math.sin(a)*25);ctx.lineTo(Math.cos(a)*55,Math.sin(a)*55);ctx.stroke();}ctx.restore();}
    const size=Math.max(10,.72*camera.scale);present(gx,gy,size,Math.sin(t*4)*.12);
    if(state==='flight'&&elapsed<.3){ctx.strokeStyle='#ffdf98';ctx.globalAlpha=1-elapsed/.3;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(projectX(.5),projectY(CATCH_HEIGHT),12+elapsed*70,6+elapsed*25,0,0,7);ctx.stroke();ctx.globalAlpha=1;}
  }
  drawRuler();
}
function frame(now){
  const dt=last?Math.min((now-last)/1000,.04):0;last=now;t+=dt;
  if(state==='aim')updateDial(dt);
  if(state==='flight')updateFlight(dt);
  else if(state==='landing'){
    landingTime+=dt;
    if(!landingCaught)gift.y=Math.max(.36,CATCH_HEIGHT-landingTime*3.4);
    if(landingTime>.7)finish();
  }
  updateCamera(dt);
  for(const f of flakes)f.y=(f.y+dt*f.v)%1;
  ctx.clearRect(0,0,W,H);drawBackground();drawScene();
  for(const p of burst){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;p.life-=dt*.75;ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.font='22px "Segoe UI Emoji",sans-serif';ctx.fillText(p.mark,p.x,p.y);}ctx.globalAlpha=1;burst=burst.filter(p=>p.life>0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
