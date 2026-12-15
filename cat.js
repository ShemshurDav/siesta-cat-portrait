'use strict';
const $=id=>document.getElementById(id);
const asset=path=>window.embedded?.[path] || path;
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
const choose=(group,index)=>[...group.children].forEach((b,i)=>pressed(b,i===index));
const stage=$('play'), screenBox=$('screen'), photo=$('photo'), movie=$('film');
const still=$('rest'),hint=$('hint'),round=$('round'),notes=$('notes'),yarn=$('yarn');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const intro='Проведите по шёрстке или коснитесь лапки и хвоста.';
let view='play',game='',run=0,active='',visible=null;
let stroke=null,drag=null,feedback=0;
const later=(ms,fn)=>{
  const token=run;
  setTimeout(()=>{if(token===run)fn()},ms);
};
function say(message,back=0){
  clearTimeout(feedback);
  hint.textContent=message;
  if(back)feedback=setTimeout(()=>hint.textContent=intro,back);
}

// The last decoded frame stays visible while the next gesture is loading.
const clips=new Map();
function clip(name){
  if(clips.has(name))return clips.get(name);
  const v=document.createElement('video');
  v.muted=true;
  v.playsInline=true;
  v.loop=name==='idle'||name==='nap';
  v.preload='auto';
  v.style.opacity='0';
  v.src=asset('reactions/'+name+'.mp4');
  v.onplaying=()=>{
    if(active!==name||view!=='play'){v.pause();return}
    if(visible && visible!==v)visible.style.opacity='0';
    visible=v;
    v.style.opacity='1';
  };
  v.onended=()=>{
    if(active!==name||view!=='play')return;
    react(game==='sleep'?'nap':'idle');
  };
  v.onerror=()=>{if(active===name)say('Не удалось загрузить движение. Попробуйте ещё раз.')};
  clips.set(name,v);
  screenBox.append(v);
  return v;
}
function react(name){
  if(view!=='play')return;
  if(active===name && name!=='paw' && !clips.get(name)?.paused)return;
  clips.get(active)?.pause();
  active=name;
  if(name==='idle' && reduced){
    if(visible)visible.style.opacity='0';
    visible=null;
    return;
  }
  const v=clip(name);
  if(v.currentTime)v.currentTime=0;
  v.play().catch(err=>{
    if(active===name && err.name!=='AbortError')say('Коснитесь кота, чтобы запустить движение.');
  });
}

let audio=null,master=null,enabled=false;
function tone(freq,duration=.32,vol=.09,delay=0,purr=false){
  if(!enabled)return;
  const t=audio.currentTime+delay, osc=audio.createOscillator(), gain=audio.createGain();
  osc.frequency.value=freq;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(vol,t+.035);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  if(purr){
    osc.type='triangle';
    const pulse=audio.createOscillator(),depth=audio.createGain();
    pulse.frequency.value=24.5;
    depth.gain.value=1.6;
    pulse.connect(depth).connect(osc.frequency);
    pulse.start(t);
    pulse.stop(t+duration);
  }
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t+duration);
}
$('sound').onclick=()=>{
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context){$('sound').hidden=true;return}
  if(!audio){
    audio=new Context();
    master=audio.createGain();
    master.connect(audio.destination);
  }
  enabled=!enabled;
  master.gain.value=enabled?1:0;
  if(enabled){audio.resume().catch(()=>{});tone(660);tone(880,.3,.06,.12)}
  pressed($('sound'),enabled);
  $('sound').title=enabled?'Выключить звук':'Включить звук';
};
function rumble(){
  for(let i=0;i<36;i++)tone(97+4*Math.sin(i/5),.115,.12+.03*Math.sin(i/6),i*.041,true);
}
function sparkle(x,y,text='♥'){
  const item=document.createElement('span');
  item.textContent=text;
  item.style.left=x*100+'%';
  item.style.top=y*100+'%';
  $('effects').append(item);
  setTimeout(()=>item.remove(),1150);
}
function point(e){
  const r=stage.getBoundingClientRect();
  return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
}
function reset(next=''){
  run++;
  drag=stroke=null;
  game=next;
  $('invite').hidden=true;
  $('effects').replaceChildren();
  $('again').hidden=true;
  notes.hidden=next!=='echo';
  for(const b of notes.children)b.classList.remove('lit');
  yarn.hidden=$('target').hidden=next!=='ball';
  round.hidden=!['ball','echo'].includes(next);
  for(const id of ['sleep','ball','echo'])pressed($(id),next===id);
  $('sleep').querySelector('span').textContent=next==='sleep'?'Разбудить':'Усыпить';
  say(intro);
}
function touch(name,x,y){
  reset();
  react(name);
  if(name==='pet'){sparkle(x,y);rumble();say('Мур-р-р…',2000)}
  if(name==='call'){tone(784);tone(988,.45,.06,.15);say('Навострил ушки!',2000)}
  if(name==='tail'){sparkle(x,y,'✦');say('Хвост живёт своей жизнью.',2000)}
  if(name==='paw'){sparkle(x,y,'✦');tone(392);say('Дай пять!',1800)}
}
$('pet').onclick=()=>touch('pet',.46,.27);
$('call').onclick=()=>touch('call');
$('sleep').onclick=()=>{
  if(game==='sleep'){reset();react('wake');say('Доброе утро!',1500);return}
  reset('sleep');react('sleep');say('Тихо, он спит. Коснитесь кота, чтобы разбудить.');
  function snooze(){sparkle(.86,.29,'z');later(2100,snooze)}
  later(900,snooze);
};
stage.onpointerdown=e=>{
  if(e.target.closest('button')||e.button!==0||!e.isPrimary)return;
  if(game==='sleep'){$('sleep').click();return}
  if(game)return;
  const {x,y}=point(e);
  if(x<.32 && y>.45 && y<.66){touch('paw',x,y);return}
  if(y>.71 && x<.66){touch('tail',x,y);return}
  if((x<.41 && y<.42)||x>.9||y>.94){touch('call');return}
  touch('pet',x,y);
  stage.setPointerCapture(e.pointerId);
  stroke={id:e.pointerId,x,y,last:performance.now()};
};
stage.onpointermove=e=>{
  if(!stroke||stroke.id!==e.pointerId)return;
  const {x,y}=point(e),now=performance.now();
  if(Math.hypot(x-stroke.x,y-stroke.y)<.043 || now-stroke.last<115)return;
  if(active==='idle')touch('pet',x,y);
  else sparkle(x,y);
  stroke={id:e.pointerId,x,y,last:now};
};
stage.onlostpointercapture=()=>stroke=null;
$('snap').onclick=()=>{
  const canvas=document.createElement('canvas'),source=visible||photo;
  canvas.width=source.videoWidth||source.naturalWidth;
  canvas.height=source.videoHeight||source.naturalHeight;
  if(!canvas.width)return;
  canvas.getContext('2d').drawImage(source,0,0);
  const a=document.createElement('a');
  a.download='Сиеста.png';a.href=canvas.toDataURL();a.click();
  sparkle(.9,.89,'✓');
};


// Yarn can be dragged all the way, flicked, or sent with a tap.
let ballPos,locked=false,catches=0,score=0;
function moveBall(x,y,angle=0){
  ballPos={x,y};
  yarn.style.left=x*100+'%';yarn.style.top=y*100+'%';
  yarn.firstElementChild.style.transform='rotate('+angle+'deg)';
}
function fly(toX,toY,arc,duration,done){
  const token=run,start=performance.now(),from=ballPos;
  locked=true;
  function tick(now){
    if(run!==token)return;
    const t=reduced?1:Math.min(1,Math.max(0,(now-start)/duration));
    moveBall(from.x+(toX-from.x)*t,from.y+(toY-from.y)*t-4*arc*t*(1-t),360*t);
    if(t<1)requestAnimationFrame(tick);
    else done();
  }
  requestAnimationFrame(tick);
}
function caught(points){
  locked=true;
  catches++;
  score+=points;
  round.textContent=catches+' / 5  ·  '+score+' ★';
  react('paw');
  fly(.17,.43,.01,290,()=>{
    tone(392+catches*55);
    sparkle(.2,.44,'+'+points);
    if(catches===5){
      yarn.hidden=$('target').hidden=true;
      let best=score;
      try{
        best=Math.max(score,Number(localStorage.getItem('siesta-best'))||0);
        localStorage.setItem('siesta-best',String(best));
      }catch{}
      finish('Пять ловких ударов! '+score+' из 15 ★ · Рекорд '+best,startBall);
      return;
    }
    const [x,y]=[[.73,.78],[.33,.23],[.88,.47],[.42,.84]][catches-1];
    fly(x,y,.19,620,()=>{
      say('Бросок в цель +3 ★ · Перетаскивание +2 · Касание +1');
      later(330,()=>locked=false);
    });
  });
}
function startBall(){
  reset('ball');react('idle');clip('paw');
  locked=false;catches=score=0;
  round.textContent='Поймано 0 / 5';
  moveBall(.28,.225);
  say('Бросьте клубок к лапке коротким взмахом или перетащите его в круг.');
}
function sendBall(points=1){
  if(locked||game!=='ball')return;
  fly(.18,.54,.07,320,()=>caught(points));
}
$('ball').onclick=()=>{if(game==='ball'){reset();react('idle')}else startBall()};
yarn.onpointerdown=e=>{
  if(locked||e.button!==0||!e.isPrimary)return;
  const p=point(e);
  yarn.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,from:p,at:p,time:performance.now(),vx:0,vy:0,moved:false};
};
const clamp=n=>Math.min(.91,Math.max(.09,n));
yarn.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const p=point(e),now=performance.now();
  if(!drag.moved && Math.hypot(p.x-drag.from.x,p.y-drag.from.y)<.018)return;
  const dt=Math.max(10,now-drag.time);
  drag.vx=(p.x-drag.at.x)/dt;
  drag.vy=(p.y-drag.at.y)/dt;
  drag.moved=true;drag.at=p;drag.time=now;
  moveBall(clamp(p.x),clamp(p.y),p.x*450);
};
yarn.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;
  if(!d.moved){sendBall();return}
  const {x,y}=ballPos;
  if(Math.hypot(x-.18,y-.54)<.125){caught(2);return}
  const inertia=performance.now()-d.time<90?150:0;
  const tx=clamp(x+d.vx*inertia),ty=clamp(y+d.vy*inertia);
  for(let i=1;i<=16;i++){
    if(Math.hypot(x+(tx-x)*i/16-.18,y+(ty-y)*i/16-.54)<.114){sendBall(3);return}
  }
  fly(tx,ty,.035,225,()=>{locked=false;say('Чуть ближе к кружку на лапке. Попробуйте ещё!')});
};
yarn.onlostpointercapture=()=>drag=null;
yarn.onclick=e=>{if(e.detail===0)sendBall()};

function finish(text,replay){
  say(text);
  $('again').hidden=false;
  $('again').onclick=replay;
  for(let i=0;i<5;i++)later(i*130,()=>{tone(440*2**(i/6));sparkle(.23+i*.13,.5+Math.random()*.25,'✦')});
}

// One more note each round. The cue is both visual and audible.
let sequence=[],cursor=0,listening=false;
function flash(i){
  const pad=notes.children[i];
  pad.classList.add('lit');
  tone([523.25,659.25,783.99,1046.5][i],.52);
  later(345,()=>pad.classList.remove('lit'));
}
function teach(){
  listening=false;cursor=0;
  round.textContent='Раунд '+(sequence.length-1)+' / 5';
  say('Запомните, какие цифры загораются.');
  sequence.forEach((value,i)=>later(510+650*i,()=>flash(value)));
  later(440+650*sequence.length,()=>{
    listening=true;
    say('Ваш ход! Нажимайте цифры в том же порядке.');
  });
}
function addNote(){
  const previous=sequence.at(-1);
  sequence.push(previous===undefined?Math.floor(Math.random()*4):(previous+1+Math.floor(Math.random()*3))%4);
}
function startEcho(){
  reset('echo');react('idle');
  sequence=[];
  addNote();addNote();teach();
}
$('echo').onclick=()=>{if(game==='echo'){reset();react('idle')}else startEcho()};
[...notes.children].forEach((pad,i)=>pad.onclick=()=>{
  if(game!=='echo'||!listening)return;
  flash(i);
  if(sequence[cursor]!==i){
    listening=false;
    say('Почти! Посмотрим эту цепочку ещё раз.');
    react('tail');
    later(1500,teach);return;
  }
  cursor++;
  say('Верно! '+cursor+' из '+sequence.length);
  if(cursor<sequence.length)return;
  listening=false;
  react('pet');
  if(sequence.length===6){finish('Все пять мелодий сыграны!',startEcho);return}
  say('Точно! Теперь на одну ноту длиннее.');
  addNote();later(1400,teach);
});


// Turntable, original film and album.
const frames=Array.from({length:48},(_,i)=>asset('views/'+String(i).padStart(2,'0')+'.jpg'));
let index=0,grab=null,part=0,albumIndex=0;
const warmed=new Set();
function preload(n){
  const i=(n+48)%48;
  if(warmed.has(i))return;
  warmed.add(i);
  const next=new Image();next.src=frames[i];
}
function show(n){
  index=(n%48+48)%48;
  photo.src=frames[index];
  $('pos').value=index;
  preload(index-1);preload(index+1);
  $('deg').textContent=String(index*7.5).replace('.',',')+'°';
}
photo.onpointerdown=e=>{
  photo.setPointerCapture(e.pointerId);
  grab={x:e.clientX,base:index};
};
photo.onpointermove=e=>{if(grab)show(grab.base+Math.round((grab.x-e.clientX)/photo.width*36))};
photo.onlostpointercapture=()=>grab=null;
$('prev').onclick=()=>show(index-1);
$('next').onclick=()=>show(index+1);
$('home').onclick=()=>show(0);
$('pos').oninput=e=>show(+e.target.value);
document.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(view==='play' && game==='echo' && /^[1-4]$/.test(e.key))notes.children[+e.key-1].click();
  if(view==='play' && game && e.key==='Escape'){reset();react('idle')}
  if(view!=='spin'||e.target===$('pos'))return;
  if(e.key==='ArrowRight')show(index+1);
  if(e.key==='ArrowLeft')show(index-1);
  if(e.key==='Home')show(0);
};
function exhibit(i){
  albumIndex=i;
  choose($('album'),i);
  still.src=asset(['face-A.jpg','belly.jpg','face-B.jpg'][i]);
  still.alt=['Портрет кота','Кот на спине с поджатыми лапками','Мордочка кота в позе на спине'][i];
  still.style.cursor=i===1?'zoom-in':'zoom-out';
}
[...$('album').children].forEach((b,i)=>b.onclick=()=>exhibit(i));
still.onclick=()=>{if(!albumIndex)mode('spin');else exhibit(albumIndex===1?2:1)};
function playPart(i){
  part=i;choose($('list'),i);
  movie.loop=!i;
  movie.currentTime=i?3*(i-1):0;
  movie.play().catch(()=>{});
}
function monitor(){
  if(view!=='film')return;
  if(part&&!movie.paused&&!movie.seeking&&(movie.currentTime>=part*3-.012||movie.currentTime<3*(part-1)-.05))movie.currentTime=3*(part-1);
  laterFrame();
}
let frameId;
function laterFrame(){frameId=requestAnimationFrame(monitor)}
movie.onended=()=>{if(part&&view==='film')playPart(part)};
[...$('list').children].forEach((b,i)=>b.onclick=()=>playPart(i));
const tabs=document.querySelectorAll('nav button');
function mode(name){
  if(view===name)return;
  view=name;
  cancelAnimationFrame(frameId);
  reset();
  movie.pause();
  clips.get(active)?.pause();active='';
  if(visible)visible.style.opacity='0';
  visible=null;
  tabs.forEach(b=>pressed(b,b.dataset.view===view));
  photo.hidden=view!=='spin' && view!=='play';
  stage.hidden=$('actions').hidden=view!=='play';
  movie.hidden=$('list').hidden=view!=='film';
  still.hidden=$('album').hidden=view!=='album';
  $('rotate').hidden=view!=='spin';
  photo.parentElement.classList.toggle('square',view==='album');
  if(view==='play'){photo.src=frames[0];react('idle')}
  if(view==='spin'){
    show(index);
    if(!navigator.connection?.saveData)for(let k=1;k<=24;k++)later(k*75,()=>{preload(index+k);preload(index-k)});
  }
  if(view==='film'){
    if(!movie.src)movie.src=asset('siesta.mp4');
    playPart(0);monitor();
  }
  if(view==='album')exhibit(albumIndex);
}
tabs.forEach(b=>b.onclick=()=>mode(b.dataset.view));
say(intro);
react('idle');
if(!navigator.connection?.saveData && !reduced){
  ['pet','call','paw','tail','sleep','nap','wake'].forEach((name,i)=>setTimeout(()=>{if(view==='play')clip(name)},800+750*i));
}
