function gameStatus({state,gameChecking,gameError,unavailable,lastGameCheck,busy,operationMessage}){
 if(busy)return operationMessage||'Working…';
 if(state.running)return 'Game running';
 if(gameChecking)return 'Checking game release…';
 if(gameError)return gameError;
 if(operationMessage)return operationMessage;
 if(state.available&&state.available!==state.installed)return state.installed?'Game update available':'Ready to install';
 if(state.installed&&state.available===state.installed)return 'Ready to play';
 if(unavailable)return state.installed?'Installed game ready — release feed unavailable':'Awaiting first public release';
 return lastGameCheck?(state.installed?'Ready to play':'No release available'):'Checking game release…';
}
const $=id=>document.getElementById(id);
let operationMessage='';
let state={},busy=false,action='',unavailable=false,gameChecking=false,launcherChecking=false,launcherInfo={},lastGameCheck=0,lastLauncherCheck=0,gameError='',launcherError='';
const panel=$('panel'),CHECK_INTERVAL=60000;
function draw(){
 $('launcher').textContent='v'+(state.launcher||'');
 $('versions').textContent=(state.installed?'Installed '+state.installed:'Not installed')+(state.available?'  ·  Latest '+state.available:'');
 $('location').textContent=state.root||'';
 const update=state.available&&state.available!==state.installed;
 const transferring=busy&&['install','verify'].includes(action);
 $('primary').textContent=state.running?'Game running':transferring?'Updating…':!state.installed?(state.available?'Install game':gameChecking?'Checking…':unavailable?'Coming soon':'Install game'):update?'Update game':'Play';
 $('primary').disabled=busy||state.running||(!state.installed&&!state.available);
 $('verify').disabled=busy||state.running||!state.installed;
 $('choose').disabled=busy||state.running||!!state.installed;
 $('check').disabled=$('game-check-main').disabled=gameChecking||busy;
 $('pause').hidden=!transferring;
 $('state-dot').classList.toggle('ready',!!state.installed||!!state.available);
 $('game-check-status').textContent=gameChecking?'Checking game updates…':gameError?gameError:state.available?(update?(state.installed?'Game update available: ':'Available: ')+state.available:'Game is up to date'):unavailable?'Awaiting first public release':lastGameCheck?'No release available':'Checking for game updates…';
 $('message').textContent=gameStatus({state,gameChecking,gameError,unavailable,lastGameCheck,busy,operationMessage});
 const ready=!!launcherInfo.ready, available=!!launcherInfo.available;
 $('launcher-update-status').textContent=action==='launcher-download'?'Downloading launcher update…':ready?'Update ready — restart to install':launcherChecking?'Checking for updates…':launcherError?launcherError:available?'Version '+(launcherInfo.version||'new')+' available':launcherInfo.development?'Development build — updater inactive':lastLauncherCheck?'Up to date · checked '+(launcherInfo.version||state.launcher):'Checking for updates…';
 document.querySelector('.launcher-update-bar').dataset.update=available||ready?'available':'idle';
 for(const id of ['launcher-check','launcher-check-main'])$(id).disabled=busy||launcherChecking;
 for(const id of ['launcher-download','launcher-download-main']){$(id).hidden=!available||ready;$(id).disabled=busy||state.running||launcherChecking}
 for(const id of ['launcher-restart','launcher-restart-main']){$(id).hidden=!ready;$(id).disabled=busy||state.running}
 renderService();
}
async function refresh(){const r=await api.call('status');if(r.ok)state=r;draw()}
async function checkGame(){
 if(gameChecking||busy)return;
 gameChecking=true;gameError='';operationMessage='';draw();
 try{const r=await api.call('check');unavailable=!r.ok&&/HTTP 404/.test(r.error||'');if(r.ok){state=r;unavailable=false}else if(!unavailable)gameError='Game update check failed: '+(r.error||'Unknown error');else state.available=null}
 catch(e){gameError='Game update check failed: '+e.message}
 finally{lastGameCheck=Date.now();gameChecking=false;draw()}
}
async function checkLauncherUpdate(){
 if(launcherChecking||busy||launcherInfo.ready)return;
 launcherChecking=true;launcherError='';draw();
 try{const r=await api.call('launcher-check');if(!r.ok)throw Error(r.error||'Unknown error');launcherInfo=r}
 catch(e){launcherError='Launcher check failed: '+e.message}
 finally{lastLauncherCheck=Date.now();launcherChecking=false;draw()}
}
function scanUpdates(){if(busy)return;checkGame();checkLauncherUpdate()}
async function run(name){
 if(busy)return;
 busy=true;action=name;operationMessage='';if(name==='launcher-download')launcherError='';draw();
 if(['install','verify','launcher-download'].includes(name))$('transfer').hidden=false;
 try{
 const r=await api.call(name);
 if(!r.ok)throw Error(r.error||'Operation failed');
 if(name==='launcher-download'){launcherInfo={...launcherInfo,...r};$('message').textContent=r.ready?'Launcher update ready':r.available?'Launcher download complete':'Launcher is up to date'}
 else $('message').textContent=name==='play'?'Game launched':'Ready';
 operationMessage=name.startsWith('launcher-')?'':$('message').textContent==='Ready'?'':$('message').textContent;
 $('settings-status').textContent=$('message').textContent;
 }catch(e){operationMessage=e.message;$('message').textContent=e.message;$('settings-status').textContent=e.message;if(name.startsWith('launcher-'))launcherError=e.message}
 finally{busy=false;action='';$('transfer').hidden=true;await refresh().catch(()=>draw())}
}
for(const id of ['choose','folder','verify'])$(id).onclick=()=>run(id);
for(const id of ['check','game-check-main'])$(id).onclick=checkGame;
for(const id of ['launcher-check','launcher-check-main'])$(id).onclick=checkLauncherUpdate;
for(const id of ['launcher-download','launcher-download-main'])$(id).onclick=()=>run('launcher-download');
for(const id of ['launcher-restart','launcher-restart-main'])$(id).onclick=()=>run('launcher-restart');
for(const id of ['minimize','maximize','close'])$(id).onclick=()=>api.call(id);
for(const id of ['settings','manage'])$(id).onclick=()=>panel.showModal();
$('dismiss').onclick=()=>panel.close();$('pause').onclick=()=>api.call('pause');
$('primary').onclick=()=>run(!state.installed||state.available&&state.available!==state.installed?'install':'play');
api.progress(v=>{
 if(v.launcherError)launcherError=v.launcherError;
 if(v.launcherReady)launcherInfo={...launcherInfo,available:true,ready:true};
 if(!v.launcherError&&!v.launcherReady&&!v.launcherTransfer){operationMessage=v.phase+(v.file?' · '+v.file:'');$('message').textContent=operationMessage;}
 if(v.total){$('transfer').hidden=false;$('progress').value=Math.min(100,100*v.done/v.total)}
 $('speed').textContent=v.speed?(v.speed/1048576).toFixed(2)+' MiB/s · '+Math.max(0,Math.ceil((v.total-v.done)/v.speed))+'s remaining':'';
 draw();
});

let service='unknown',serviceEndpoint='',checkingService=false;const labels={online:'Services online',maintenance:'Maintenance',unavailable:'Services unavailable',unconfigured:'Server not configured',unknown:'Status unknown'};async function checkService(){if(checkingService)return;checkingService=true;try{const r=await api.call('service-status');service=r.ok&&Object.hasOwn(labels,r.state)?r.state:'unknown';serviceEndpoint=r.endpoint||''}catch{service='unknown'}finally{checkingService=false;renderService()}}function renderService(){const el=$('service-status');el.dataset.state=service;$('service-label').textContent=labels[service];const warning=$('service-warning');warning.hidden=!['unavailable','maintenance'].includes(service);warning.textContent=service==='maintenance'?'Online services are undergoing maintenance. Local gameplay remains available.':'Online services could not be reached. Local gameplay remains available.';el.title=service==='unconfigured'?'Public HTTPS endpoint not configured.':(serviceEndpoint||'Service endpoint unavailable')+' · Click to refresh';if(state.installed&&!state.running&&!busy&&$('primary').textContent==='Play'&&['unavailable','maintenance'].includes(service))$('primary').textContent='Play offline'}$('service-status').onclick=checkService;checkService();setInterval(checkService,15000);

let refreshingNews=false,hasLiveNews=false,promoEnd=0,promoClockOffset=0,feed='events',feeds={events:[],notices:[],news:[]},currentArt=null;
function renderFeed(){const wrap=$('news-list');wrap.replaceChildren();for(const item of feeds[feed]){if(item.end&&Date.now()+promoClockOffset>=item.end)continue;const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=item.title;p.textContent=item.body;a.append(h,p);wrap.append(a)}if(!wrap.children.length)newsMessage('No '+feed+' at this time.');for(const b of document.querySelectorAll('[data-feed]'))b.setAttribute('aria-pressed',String(b.dataset.feed===feed))}
for(const b of document.querySelectorAll('[data-feed]'))b.onclick=()=>{feed=b.dataset.feed;renderFeed()};
function updatePromoTime(){const el=$('promotion-time');el.hidden=!promoEnd;if(promoEnd){const mins=Math.max(0,Math.ceil((promoEnd-Date.now()-promoClockOffset)/60000));el.textContent='Remaining '+Math.floor(mins/1440)+'d '+Math.floor(mins%1440/60)+'h '+mins%60+'m'}}
function expirePromotion(){if(promoEnd&&Date.now()+promoClockOffset>=promoEnd){promoEnd=0;currentArt=null;$('news-feature').hidden=true;$('news-feature-art').hidden=true;$('news-feature-art').removeAttribute('src');$('promotion-time').hidden=true;$('promotion').hidden=true;$('promotion').textContent='';$('live-art').hidden=true;$('live-art').removeAttribute('src')}}
function newsMessage(message){const p=document.createElement('p');p.textContent=message;$('news-list').replaceChildren(p)}
async function liveRefresh(){
 if(refreshingNews)return;
 refreshingNews=true;$('refresh-news').disabled=true;
 try{
  const v=await api.call('live-content');if(!v.ok)throw Error(v.error||'Live news unavailable');
  feeds={events:v.events||[],notices:v.notices||[],news:v.news||[]};hasLiveNews=true;
  promoClockOffset=Number.isFinite(v.serverTime)?v.serverTime-Date.now():0;renderFeed();
  const banner=v.banners[0],promo=$('promotion');promoEnd=banner?.end||0;promo.hidden=!banner;promo.textContent=banner?.title||'';
  $('news-feature').hidden=!banner;$('news-feature-title').textContent=banner?.title||'';$('news-feature-copy').textContent=banner?.body||'';
  if(!banner?.image){currentArt=null;for(const id of ['live-art','news-feature-art']){$(id).hidden=true;$(id).removeAttribute('src')}}
  else if(currentArt!==banner.image){const art=await api.call('artwork');if(art.ok&&art.image){currentArt=banner.image;for(const id of ['live-art','news-feature-art']){$(id).src=art.image;$(id).hidden=false}}else{currentArt=null;for(const id of ['live-art','news-feature-art']){$(id).hidden=true;$(id).removeAttribute('src')}}}
  updatePromoTime();
 expirePromotion();
 }catch{expirePromotion();if(!hasLiveNews)newsMessage('News is temporarily unavailable.');}
 finally{refreshingNews=false;$('refresh-news').disabled=false}
}
async function heartbeat(){try{await api.call('presence')}catch{}}
$('refresh-news').onclick=liveRefresh;liveRefresh();heartbeat();setInterval(liveRefresh,10000);setInterval(()=>{expirePromotion();updatePromoTime();if(hasLiveNews&&feeds[feed].some(x=>x.end&&Date.now()+promoClockOffset>=x.end)){feeds[feed]=feeds[feed].filter(x=>!x.end||Date.now()+promoClockOffset<x.end);renderFeed()}},1000);window.addEventListener('focus',liveRefresh);setInterval(heartbeat,45000);

refresh().catch(()=>{}).finally(scanUpdates);setInterval(()=>{if(!busy)refresh().catch(()=>{})},3000);setInterval(scanUpdates,CHECK_INTERVAL);window.addEventListener('focus',()=>{if(Date.now()-Math.min(lastGameCheck,lastLauncherCheck)>15000)scanUpdates()});
