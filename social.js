(() => {
const URL='https://tgbeezxvbeelddefqnpi.supabase.co',KEY='sb_publishable_wwHUEh7xr1ukNHL10aSDzQ_4FeShe9O',db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,profile=null,feedMode='following',chosenImage=null,profileUser=null;
function toast(s){const el=$('socialToast');if(!el)return;el.textContent=s;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2600)}
function avatar(p,cls='social-avatar'){const f=(p?.display_name||'M').trim()[0]?.toUpperCase()||'M';return '<div class="'+cls+'">'+(p?.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':esc(f))+'</div>'}
function profileUrl(p){return '#profile/'+encodeURIComponent(p.username)}
function postCard(p,liked=false,comments=[]){
const author=p.profiles||{},mine=p.author_id===me?.id;
return '<article class="post-card" data-post="'+p.id+'"><div class="post-author">'+avatar(author)+'<div class="post-author-info"><a href="'+profileUrl(author)+'">'+esc(author.display_name||'Пользователь')+'</a><span>@'+esc(author.username||'unknown')+' · '+new Date(p.created_at).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</span></div>'+(mine?'<button class="post-action delete-post" type="button">Удалить</button>':'')+'</div>'+(p.content?'<div class="post-text">'+esc(p.content)+'</div>':'')+(p.image_url?'<img class="post-image" src="'+esc(p.image_url)+'" alt="Фото публикации" loading="lazy">':'')+'<div class="post-actions"><button class="post-action like-post '+(liked?'liked':'')+'" type="button">'+(liked?'♥':'♡')+' <span>'+p.like_count+'</span></button><button class="post-action focus-comments" type="button">💬 '+p.comment_count+' комментариев</button></div><div class="comment-list">'+comments.map(c=>'<div class="comment">'+avatar(c.profiles)+'<div><b>'+esc(c.profiles?.display_name||'Пользователь')+'</b> '+esc(c.content)+'</div></div>').join('')+'</div><form class="comment-form"><input name="comment" maxlength="500" placeholder="Написать комментарий…" required><button>Ответить</button></form></article>';
}
async function loadPosts(mode='following',forUser=null){
const root=forUser?$('profilePosts'):($('feedPosts')||$('profilePosts'));if(!root)return;root.innerHTML='<div class="social-loading">Загружаем публикации…</div>';
let query=db.from('posts').select('id,author_id,content,image_url,created_at').order('created_at',{ascending:false}).limit(50);
if(forUser)query=query.eq('author_id',forUser);
else if(mode==='following'&&me){const f=await db.from('follows').select('following_id').eq('follower_id',me.id);if(f.error)throw f.error;const ids=[me.id,...(f.data||[]).map(x=>x.following_id)];query=query.in('author_id',ids);}
const result=await query;if(result.error)throw result.error;const rows=result.data||[];
if(!rows.length){root.innerHTML='<div class="social-card social-muted">'+(forUser?'Пока нет публикаций.':'Здесь пока тихо. Подпишись на людей или переключись на «Все посты».')+'</div>';return;}
const ids=[...new Set(rows.map(x=>x.author_id))],profiles=await db.from('profiles').select('id,username,display_name,avatar_url').in('id',ids);if(profiles.error)throw profiles.error;
const postIds=rows.map(x=>x.id),[likes,comments]=await Promise.all([db.from('post_likes').select('post_id,user_id').in('post_id',postIds),db.from('post_comments').select('id,post_id,author_id,content,created_at').in('post_id',postIds).order('created_at')]);
if(likes.error)throw likes.error;if(comments.error)throw comments.error;
const commentAuthors=[...new Set((comments.data||[]).map(x=>x.author_id))],commentProfiles=commentAuthors.length?await db.from('profiles').select('id,username,display_name,avatar_url').in('id',commentAuthors):{data:[]};
const pmap=new Map((profiles.data||[]).map(x=>[x.id,x])),cmap=new Map((commentProfiles.data||[]).map(x=>[x.id,x]));
root.innerHTML=rows.map(row=>{const ls=(likes.data||[]).filter(x=>x.post_id===row.id),cs=(comments.data||[]).filter(x=>x.post_id===row.id).map(x=>({...x,profiles:cmap.get(x.author_id)}));return postCard({...row,profiles:pmap.get(row.author_id),like_count:ls.length,comment_count:cs.length},ls.some(x=>x.user_id===me?.id),cs)}).join('');
}
async function publish(){
if(!me)return toast('Войди через страницу сообщений, чтобы публиковать.');
const content=$('postText').value.trim();if(!content&&!chosenImage)return toast('Добавь текст или фотографию.');
const btn=$('publishPost');btn.disabled=true;btn.textContent='Публикую…';
try{let image_url=null;if(chosenImage){const ext=chosenImage.type==='image/png'?'png':chosenImage.type==='image/webp'?'webp':'jpg',path=me.id+'/'+crypto.randomUUID()+'.'+ext;const up=await db.storage.from('melli-posts').upload(path,chosenImage,{contentType:chosenImage.type,upsert:false});if(up.error)throw up.error;image_url=db.storage.from('melli-posts').getPublicUrl(path).data.publicUrl;}
const ins=await db.from('posts').insert({author_id:me.id,content,image_url});if(ins.error)throw ins.error;$('postText').value='';$('postCounter').textContent='0 / 2000';chosenImage=null;$('postImage').value='';$('imagePreview').innerHTML='';await loadPosts(feedMode);if(activeView==='profile'&&profileUser?.id===me.id)await loadPosts('latest',profileUser.id);toast('Пост опубликован!');}
catch(e){toast(e.message||'Не удалось опубликовать пост.');}finally{btn.disabled=false;btn.textContent='Опубликовать →';}}
async function setupFeed(){
const session=await db.auth.getSession();me=session.data.session?.user||null;if(!me)return;
const r=await db.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id',me.id).single();if(r.error)throw r.error;profile=r.data;
if($('myProfileLink')){$('myProfileLink').href=profileUrl(profile);$('myProfileLink').textContent='@'+profile.username;}
$('composerAvatar').innerHTML=avatar(profile);$('composerName').textContent=profile.display_name;
$('postText').addEventListener('input',()=>{$('postCounter').textContent=$('postText').value.length+' / 2000';});
$('postImage').onchange=e=>{chosenImage=e.target.files?.[0]||null;if(!chosenImage)return;if(!['image/jpeg','image/png','image/webp'].includes(chosenImage.type)||chosenImage.size>8*1024*1024){chosenImage=null;e.target.value='';return toast('Выбери JPG, PNG или WebP до 8 МБ.');}const u=URL.createObjectURL(chosenImage);$('imagePreview').innerHTML='<img src="'+u+'" alt="Предпросмотр">';};
$('publishPost').onclick=publish;
document.querySelectorAll('[data-feed]').forEach(b=>b.onclick=()=>{feedMode=b.dataset.feed;document.querySelectorAll('[data-feed]').forEach(x=>x.classList.toggle('active',x===b));loadPosts(feedMode).catch(e=>toast(e.message));});
$('feedPosts').addEventListener('click',async e=>{const card=e.target.closest('[data-post]');if(!card)return;const id=card.dataset.post;if(e.target.closest('.like-post')){if(!me)return toast('Войди, чтобы ставить лайки.');const existing=await db.from('post_likes').select('post_id').eq('post_id',id).eq('user_id',me.id).maybeSingle();if(existing.error)return toast(existing.error.message);const r=existing.data?await db.from('post_likes').delete().eq('post_id',id).eq('user_id',me.id):await db.from('post_likes').insert({post_id:id,user_id:me.id});if(r.error)toast(r.error.message);else loadPosts(feedMode).catch(x=>toast(x.message));}
if(e.target.closest('.delete-post')){if(!confirm('Удалить эту публикацию?'))return;const r=await db.from('posts').delete().eq('id',id).eq('author_id',me.id);if(r.error)toast(r.error.message);else loadPosts(feedMode).catch(x=>toast(x.message));}
if(e.target.closest('.focus-comments'))card.querySelector('input[name=comment]')?.focus();});
$('feedPosts').addEventListener('submit',async e=>{if(!e.target.matches('.comment-form'))return;e.preventDefault();const card=e.target.closest('[data-post]'),content=e.target.comment.value.trim();if(!content)return;const r=await db.from('post_comments').insert({post_id:card.dataset.post,author_id:me.id,content});if(r.error)toast(r.error.message);else loadPosts(feedMode).catch(x=>toast(x.message));});
if($('peopleSearch'))$('peopleSearch').addEventListener('input',async e=>{const q=e.target.value.trim();if(q.length<2){$('peopleResults').innerHTML='<p class="social-muted">Введи хотя бы 2 символа</p>';return;}const r=await db.from('profiles').select('id,username,display_name,avatar_url').or('username.ilike.%'+q+'%,display_name.ilike.%'+q+'%').neq('id',me.id).limit(8);if(r.error){$('peopleResults').textContent=r.error.message;return;}$('peopleResults').innerHTML=(r.data||[]).map(p=>'<a class="person-result" href="'+profileUrl(p)+'">'+avatar(p)+'<span>'+esc(p.display_name)+'<small>@'+esc(p.username)+'</small></span></a>').join('')||'<p class="social-muted">Никого не нашли</p>';});
await loadPosts('following');
}
let profileCatTimer=null,profileCatFrameTimer=null,profileCatGeneration=0,profileCatBusy=false,profileCatCurrentWord=null;
let profileCatTravelCancel=null;
let profileCatTheftPatrol=false; let profileCatLock=null;
function stopProfileCat(){
  profileCatGeneration++;
  if(profileCatTimer)clearTimeout(profileCatTimer);
  if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
  if(profileCatTravelCancel){profileCatTravelCancel();profileCatTravelCancel=null;}
  profileCatTheftPatrol=false;
  if(profileCatLock){profileCatLock.remove();profileCatLock=null;}
  profileCatTimer=null;profileCatFrameTimer=null;profileCatBusy=false;
  if(profileCatCurrentWord?.isConnected)profileCatCurrentWord.style.visibility='';
  profileCatCurrentWord=null;
  const sprite=$('melliCatSprite'),carry=$('melliCatCarry');
  if(sprite){sprite.style.display='none';sprite.style.position='fixed';}
  if(carry)carry.style.display='none';
}
function initProfileCat(ownerProfile,own,barrierColumnReady){
  stopProfileCat();
  const generation=profileCatGeneration,root=$('profileRoot');
  const sprite=$('melliCatSprite'),art=$('melliPetArt'),carry=$('melliCatCarry');
  const status=$('melliPetStatus'),prize=$('melliPetPrize'),barrier=$('melliPetBarrier');
  if(!sprite||!art||!status||!carry)return;
  // Remove stale duplicate cat sprites left by a previous profile render.
  document.querySelectorAll('#melliCatSprite').forEach(node=>{if(node!==sprite)node.remove();});
  document.querySelectorAll('#melliCatCarry').forEach(node=>{if(node!==carry)node.remove();});
  sprite.removeAttribute('srcset');
  sprite.style.display='block';
  const storageKey='melli-cat-barrier:'+ownerProfile.id;
  let barrierOn=barrierColumnReady?ownerProfile.pet_barrier_enabled===true:(own?localStorage.getItem(storageKey)==='1':true);
  let patrolActive=false;
  if(barrier){barrier.checked=barrierOn;barrier.addEventListener('change',async()=>{
    const next=barrier.checked;barrier.disabled=true;
    if(barrierColumnReady){
      const saved=await db.from('profiles').update({pet_barrier_enabled:next}).eq('id',ownerProfile.id);
      barrier.disabled=false;
      if(saved.error){barrier.checked=barrierOn;toast('Не удалось сохранить барьер: '+saved.error.message);return;}
      ownerProfile.pet_barrier_enabled=next;
    }else{
      localStorage.setItem(storageKey,next?'1':'0');barrier.disabled=false;
    }
    barrierOn=next;
    status.textContent=barrierOn?'Барьер включён — слова в безопасности.':'Барьер выключен — кошка может шалить.';
    if(barrierOn){patrolActive=false;toast('Барьер включён. Кошка пока отдыхает 🐾');}
    else startPatrol();
  });}
  const frames={sit:'1.png',crouch:'3.png',grab:'9.png',runRight:['4.png','5.png'],runLeft:['7.png','6.png']};
  const allFrames=[frames.sit,frames.crouch,...frames.runRight,...frames.runLeft];
  allFrames.forEach(file=>{const img=new Image();img.src=new window.URL(file,document.baseURI).href;});
  function setFrame(file){const next=new window.URL(file,document.baseURI).href;if(sprite.src!==next)sprite.src=next;sprite.style.display='block';}
  function animate(files){
    if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
    let i=0;setFrame(files[0]);
    if(files.length>1)profileCatFrameTimer=setInterval(()=>{i=(i+1)%files.length;setFrame(files[i]);},190);
  }
  // One fixed overlay lets the same cat roam over every MELLI section without
  // changing the messenger's message list, scroll area, or composer layout.
  const profileView=$('profileView'),messagesArea=$('messagesArea'),messenger=$('messenger'),chatPanel=messenger?.querySelector('.chat-panel');
  const contextPanel=$('contextPanel'),chatList=$('chatList');
  let messengerPillow=contextPanel?.querySelector('.melli-cat-pillow');
  if(contextPanel&&!messengerPillow){
    messengerPillow=document.createElement('div');messengerPillow.className='melli-cat-pillow';
    messengerPillow.setAttribute('aria-hidden','true');
    const sidebarBottom=contextPanel.querySelector('.sidebar-bottom');
    if(sidebarBottom)sidebarBottom.prepend(messengerPillow);else contextPanel.appendChild(messengerPillow);
  }
  // Messenger keeps the cat pillow only; the fish toy lives exclusively in the profile.
  messengerPillow?.querySelector('#melliPetFishMessenger')?.remove();
  messagesArea?.querySelector('.melli-cat-pillow')?.remove();
  const catOverlay=document.getElementById('melliCatOverlay')||document.createElement('div');
  catOverlay.id='melliCatOverlay';if(!catOverlay.isConnected)document.body.appendChild(catOverlay);
  // Keep the live sprite directly under <body>. A fixed child inside the
  // overlay could remain visually hidden by section stacking contexts until
  // the first drag moved it to <body>.
  let catLayer=profileView;
  if(sprite.parentElement!==document.body)document.body.appendChild(sprite);
  if(carry.parentElement!==document.body)document.body.appendChild(carry);
  function pointInLayer(clientX,clientY){return {x:clientX,y:clientY};}
  function pagePoint(clientX,clientY){return {x:clientX,y:clientY};}
  function homePoint(){const r=art.getBoundingClientRect();return {x:r.left+8,y:r.top+42};}
  function fishRoomPoint(room=catLayer===chatPanel?messengerPillow:art){
    if(room===messengerPillow&&messengerPillow){const r=messengerPillow.getBoundingClientRect();return {x:r.left+r.width/2-118,y:r.top+r.height/2-108};}
    const r=art.getBoundingClientRect();return {x:r.left+r.width*.52-118,y:r.top+r.height*.53-108};
  }
  function pointForMouth(rect){return {x:rect.left+rect.width/2-131,y:rect.top+rect.height/2-85};}
  let catDragging=false,lastDragX=0;
  const positionStorageKey='melli-cat-position:'+ownerProfile.id;
  const locationStorageKey='melli-cat-location:'+ownerProfile.id;
  function saveCatLocation(location){try{localStorage.setItem(locationStorageKey,location);}catch(_){}}
  function loadCatLocation(){try{return localStorage.getItem(locationStorageKey)||'profile';}catch(_){return 'profile';}}
  function saveCatPosition(x=parseFloat(sprite.style.left),y=parseFloat(sprite.style.top)){
    if(Number.isFinite(x)&&Number.isFinite(y)){
      try{localStorage.setItem(positionStorageKey,JSON.stringify({x,y}));}catch(_){}
    }
  }
  function loadCatPosition(){
    try{
      const saved=JSON.parse(localStorage.getItem(positionStorageKey)||'null');
      if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))return saved;
    }catch(_){}
    return null;
  }
  function setPosition(x,y){
    sprite.style.position='fixed';sprite.style.left=x+'px';sprite.style.top=y+'px';
    if(window.MelliPetOnboardingActive)return;
    sprite.style.display='block';positionPetHat(x,y);
  }
  // Use capture-phase handlers on the profile scroll area so grabbing works
  // even if another decorative layer overlaps part of the cat.
  let dragPointerId=null;
  const catRectHit=(x,y)=>{
    const r=sprite.getBoundingClientRect();
    return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  };
  let dragOriginLayer=null,dragStart={x:0,y:0};
  const navTargetAt=(x,y)=>{
    const buttons=[...document.querySelectorAll('#bottomAppNav [data-view="messenger"],#bottomAppNav [data-view="profile"]')];
    return buttons.find(button=>{const r=button.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;})||null;
  };
  document.addEventListener('pointerdown',(event)=>{
    if(event.button!==0||catDragging||(profileCatBusy&&!profileCatLock)||generation!==profileCatGeneration||!catRectHit(event.clientX,event.clientY))return;
    event.preventDefault();event.stopPropagation();
    if(profileCatBusy&&profileCatLock)profileCatTheftPatrol=false;
    catDragging=true;dragPointerId=event.pointerId;patrolActive=false;dragOriginLayer=catLayer;
    if(profileCatTimer)clearTimeout(profileCatTimer);
    profileCatTimer=null;
    if(profileCatTravelCancel)profileCatTravelCancel();
    if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
    profileCatFrameTimer=null;
    const r=sprite.getBoundingClientRect();
    dragStart={x:r.left,y:r.top};
    document.body.appendChild(sprite);document.body.appendChild(carry);
    sprite.style.position='fixed';sprite.style.width='236px';sprite.style.height='216px';sprite.style.left=r.left+'px';sprite.style.top=r.top+'px';
    carry.style.position='fixed';
    lastDragX=event.clientX;
    sprite.style.setProperty('pointer-events','auto','important');
    sprite.style.setProperty('z-index','999999','important');
    setFrame(frames.grab);
    sprite.classList.remove('melli-cat-landing');
    sprite.classList.add('melli-cat-held');
    try{sprite.setPointerCapture(event.pointerId);}catch(_){}
    if(status)status.textContent='Перетащи кошку на кнопку «Чаты» или «Профиль» в меню 🐾';
  },true);
  document.addEventListener('pointermove',(event)=>{
    if(!catDragging||event.pointerId!==dragPointerId)return;
    event.preventDefault();
    const dx=event.clientX-lastDragX;lastDragX=event.clientX;
    // Keep the scruff-grab pose (frame 9) for the entire drag.
    setFrame(frames.grab);
    sprite.style.left=(event.clientX-118)+'px';sprite.style.top=(event.clientY-108)+'px';
    positionPetHat(event.clientX-118,event.clientY-108);
    sprite.style.setProperty('--melli-cat-tilt',Math.max(-18,Math.min(18,dx*1.8))+'deg');
  },true);
  const releaseCat=(event)=>{
    if(!catDragging||event.pointerId!==dragPointerId)return;
    event.preventDefault();
    const target=navTargetAt(event.clientX,event.clientY);
    // Moving the cat around the current screen must never change sections.
    // A transfer happens only when it is deliberately dropped on a bottom-nav button.
    if(target?.dataset.view==='messenger'){
      catLayer=chatPanel;catOverlay.dataset.room='messenger';saveCatLocation('messenger');activeView='messenger';window.MelliCatInMessenger=true;revealSection('messenger');
    }else if(target?.dataset.view==='profile'){
      catLayer=profileView;catOverlay.dataset.room='profile';saveCatLocation('profile');activeView='profile';window.MelliCatInMessenger=false;revealSection('profile');
    }
      let dropX,dropY;
    if(target?.dataset.view==='messenger'){
      const r=messengerPillow?.getBoundingClientRect();
      dropX=r?Math.max(8,Math.min(innerWidth-236,r.left+r.width/2-118)):Math.max(8,innerWidth-260);
      dropY=r?Math.max(70,r.top-174):Math.max(70,innerHeight-250);
    }else if(target?.dataset.view==='profile'){
      const saved=loadCatPosition(),home=homePoint();
      dropX=saved?.x??(home.x-118);dropY=saved?.y??(home.y-108);
    }else{dropX=event.clientX-118;dropY=event.clientY-108;}
    setPosition(dropX,dropY);
    if(catLayer===profileView)saveCatPosition(dropX,dropY);
    sprite.style.position='fixed';
    catDragging=false;dragPointerId=null;
    sprite.classList.remove('melli-cat-held','melli-cat-landing');
    void sprite.offsetWidth;sprite.classList.add('melli-cat-landing');
    sprite.style.removeProperty('--melli-cat-tilt');
    setFrame(frames.sit);
    if(target?.dataset.view==='messenger'&&status)status.textContent='Кошка переехала в мессенджер! Теперь она путешествует с тобой между чатами 😺';
    else if(target?.dataset.view==='profile'&&status)status.textContent='Кошка вернулась в профиль! 🏡';
    else if(status)status.textContent='Кошка осталась на прежнем месте — перенеси её прямо на кнопку меню';
    if(catLayer===profileView){
      if(profileCatBusy&&profileCatLock){setTimeout(()=>{if(generation===profileCatGeneration&&!catDragging&&profileCatBusy&&profileCatLock)patrolWhileHoldingWord(generation);},5000);}
      else if(!barrierOn)setTimeout(()=>{if(generation===profileCatGeneration&&!catDragging&&!profileCatBusy)startPatrol();},5000);
      else scheduleNext(60000);
    }else if(catLayer===chatPanel){startMessengerWander();}
    try{if(sprite.hasPointerCapture(event.pointerId))sprite.releasePointerCapture(event.pointerId);}catch(_){}
  };
  document.addEventListener('pointerup',releaseCat,true);
  document.addEventListener('pointercancel',releaseCat,true);
  let messengerWanderTimer=null;
  function startMessengerWander(){
    if(messengerWanderTimer)clearInterval(messengerWanderTimer);
    const wander=()=>{
      if(catDragging||catLayer!==chatPanel||generation!==profileCatGeneration)return;
      const width=236,height=216;
      const nextX=12+Math.random()*Math.max(0,innerWidth-width-24);
      const nextY=72+Math.random()*Math.max(0,innerHeight-height-92);
      const fromX=parseFloat(sprite.style.left)||nextX;
      animate(fromX<nextX?frames.runRight:frames.runLeft);
      sprite.style.transition='left 2.2s ease-in-out,top 2.2s ease-in-out';
      setPosition(nextX,nextY);
      setTimeout(()=>{if(catLayer===chatPanel&&!catDragging){sprite.style.transition='';setFrame(frames.sit);}},2300);
    };
    messengerWanderTimer=setInterval(wander,6500);
  }
  function mouth(x,y,direction='grab'){
    // Coordinates are measured in the displayed 236x216 sprite box.
    // The running sprites face right (4/5) or left (7/6), so their
    // muzzle positions differ from the upright grab frame (9).
    const offset=direction==='right'?{x:188,y:110}:direction==='left'?{x:42,y:112}:{x:131,y:85};
    carry.style.position='fixed';
    carry.style.left=(x+offset.x)+'px';
    carry.style.top=(y+offset.y)+'px';
    carry.style.transform='translate(-50%,-50%)';
    carry.style.fontSize='10px';
  }
  function travel(destination,carrying,token){
    if(profileCatTravelCancel)profileCatTravelCancel();
    return new Promise(resolve=>{
      const currentX=parseFloat(sprite.style.left),currentY=parseFloat(sprite.style.top);
      const from={
        x:Number.isFinite(currentX)?currentX:homePoint().x,
        y:Number.isFinite(currentY)?currentY:homePoint().y
      };
      const to=typeof destination==='function'?destination():destination;
      const run=to.x>=from.x?frames.runRight:frames.runLeft;
      let cancelled=false,raf=0,settled=false;
      const finish=(result)=>{
        if(settled)return;
        settled=true;
        if(raf)cancelAnimationFrame(raf);
        if(profileCatTravelCancel===cancel)profileCatTravelCancel=null;
        resolve(result);
      };
      const cancel=()=>{
        cancelled=true;
        if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
        profileCatFrameTimer=null;
        finish(false);
      };
      profileCatTravelCancel=cancel;
      // While carrying, keep the normal running animation (4/5 or 7/6)
      // and follow the muzzle position for the matching direction.
      const carryDirection=to.x>=from.x?'right':'left';
      animate(run);
      const started=performance.now(),duration=1900;
      function tick(now){
        if(cancelled||token!==profileCatGeneration){finish(false);return;}
        const t=Math.min(1,(now-started)/duration),ease=t*t*(3-2*t);
        const x=from.x+(to.x-from.x)*ease,y=from.y+(to.y-from.y)*ease;
        setPosition(x,y);if(carrying)mouth(x,y,carryDirection);
        if(t<1)raf=requestAnimationFrame(tick);
        else{
          if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
          profileCatFrameTimer=null;
          finish(true);
        }
      }
      raf=requestAnimationFrame(tick);
    });
  }
  // Two independent fish toys: one permanently belongs to the profile room,
  // the other permanently belongs to the Messenger pillow. Only the cat's
  // current room can activate its own fish.
  if(own){
    function setupRoomFish(fish,room){
      if(!fish||!room)return;
      let fishHeld=false,fishPointer=null,fishSpin=0,chaseRaf=0,carryRaf=0,chaseDirection='';
      let fishTarget={x:0,y:0},lastChaseTime=0,lastFishPointer=null,fishThrowVelocity={x:0,y:0};
      const isCatInThisRoom=()=>room===(catLayer===chatPanel?messengerPillow:art);
      const roomPoint=()=>{
        const r=room.getBoundingClientRect();
        return room===messengerPillow?{x:r.left+r.width/2-118,y:r.top+r.height/2-108}:{x:r.left+r.width*.52-118,y:r.top+r.height*.53-108};
      };
      const placeFishHome=()=>{
        if(fish.parentElement!==room)room.appendChild(fish);
        fish.classList.remove('melli-fish-carried');
        fish.style.position='absolute';fish.style.left=room===messengerPillow?'50%':'52%';fish.style.top=room===messengerPillow?'50%':'53%';
        fish.style.transform='translate(-50%,-50%)';fish.style.display='block';fish.style.zIndex='4';fish.style.width=room===messengerPillow?'68px':'92px';fish.style.maxHeight=room===messengerPillow?'48px':'76px';fish.style.cursor='grab';
      };
      placeFishHome();
      fish.addEventListener('pointerdown',event=>{
        if(event.button!==0||fishHeld||generation!==profileCatGeneration||!isCatInThisRoom())return;
        event.preventDefault();event.stopPropagation();
        fishHeld=true;fishPointer=event.pointerId;patrolActive=false;chaseDirection='';
        if(profileCatTimer)clearTimeout(profileCatTimer);
        if(profileCatTravelCancel)profileCatTravelCancel();
        if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
        profileCatFrameTimer=null;
        const r=fish.getBoundingClientRect();
        fish.style.position='fixed';fish.style.left=(r.left+r.width/2-48)+'px';fish.style.top=(r.top+r.height/2-34)+'px';
        fish.style.transform='rotate(0deg)';fishSpin=0;fish.style.zIndex='100002';fish.style.cursor='grabbing';
        fishTarget={x:r.left+r.width/2,y:r.top+r.height/2};lastFishPointer={x:event.clientX,y:event.clientY,t:event.timeStamp};fishThrowVelocity={x:0,y:0};
        try{fish.setPointerCapture(event.pointerId);}catch(_){}
        if(status)status.textContent='Ой! Кошка заметила рыбку! 😼';
        const chase=now=>{
          if(!fishHeld||generation!==profileCatGeneration){chaseRaf=0;return;}
          if(!isCatInThisRoom()){chaseRaf=0;return;}
          const dt=Math.min(32,now-(lastChaseTime||now));lastChaseTime=now;
          const home=roomPoint(),sx=parseFloat(sprite.style.left)||home.x,sy=parseFloat(sprite.style.top)||home.y;
          const tx=fishTarget.x-118,ty=fishTarget.y-108,dx=tx-sx,dy=ty-sy,dist=Math.hypot(dx,dy);
          if(dist>5){const direction=dx>=0?'right':'left';if(direction!==chaseDirection){chaseDirection=direction;animate(direction==='right'?frames.runRight:frames.runLeft);}const amount=1-Math.exp(-dt/430);setPosition(sx+dx*amount,sy+dy*amount);}
          chaseRaf=requestAnimationFrame(chase);
        };
        lastChaseTime=0;chaseRaf=requestAnimationFrame(chase);
      });
      fish.addEventListener('pointermove',event=>{
        if(!fishHeld||event.pointerId!==fishPointer)return;
        event.preventDefault();
        const now=event.timeStamp||performance.now();if(lastFishPointer){const dt=Math.max(1,now-lastFishPointer.t);fishThrowVelocity={x:(event.clientX-lastFishPointer.x)/dt,y:(event.clientY-lastFishPointer.y)/dt};}lastFishPointer={x:event.clientX,y:event.clientY,t:now};
        fishSpin+=(event.movementX||0)*1.5+(event.movementY||0)*.8;
        fish.style.left=(event.clientX-48)+'px';fish.style.top=(event.clientY-34)+'px';fish.style.transform='rotate('+fishSpin+'deg)';fishTarget={x:event.clientX,y:event.clientY};
      });
      const releaseFish=async event=>{
        if(!fishHeld||event.pointerId!==fishPointer)return;
        event.preventDefault();fishHeld=false;fishPointer=null;
        if(chaseRaf)cancelAnimationFrame(chaseRaf);chaseRaf=0;fish.style.cursor='grab';
        if(!isCatInThisRoom()){lastFishPointer=null;placeFishHome();return;}
        const speed=Math.hypot(fishThrowVelocity.x,fishThrowVelocity.y);
        if(speed>.42){
          let vx=Math.max(-1.65,Math.min(1.65,fishThrowVelocity.x*1.35)),vy=Math.max(-1.8,Math.min(1.8,fishThrowVelocity.y*1.35));
          const fishW=fish.getBoundingClientRect().width||92,fishH=fish.getBoundingClientRect().height||68;
          const minX=8,maxX=Math.max(8,innerWidth-fishW-8),minY=64,maxY=Math.max(64,innerHeight-fishH-18);
          let px=Math.max(minX,Math.min(maxX,parseFloat(fish.style.left)||event.clientX-48)),py=Math.max(minY,Math.min(maxY,parseFloat(fish.style.top)||event.clientY-34)),angle=fishSpin,start=performance.now(),last=start;
          await new Promise(resolve=>{const fly=now=>{const dt=Math.min(32,now-last);last=now;px+=vx*dt;py+=vy*dt;vy+=.0022*dt;vx*=.997;angle+=dt*.42;if(px<minX){px=minX;vx=Math.abs(vx)*.58;}else if(px>maxX){px=maxX;vx=-Math.abs(vx)*.58;}if(py<minY){py=minY;vy=Math.abs(vy)*.48;}else if(py>maxY){py=maxY;vy=-Math.abs(vy)*.48;}fish.style.left=px+'px';fish.style.top=py+'px';fish.style.transform='rotate('+angle+'deg)';if(now-start<620)requestAnimationFrame(fly);else resolve();};requestAnimationFrame(fly);});
        }
        lastFishPointer=null;fish.style.transform='translate(-50%,-50%) rotate(90deg)';
        if(!isCatInThisRoom()){placeFishHome();return;}
        const fr=fish.getBoundingClientRect(),catchPoint={x:fr.left+fr.width/2-118,y:fr.top+fr.height/2-108};
        if(status)status.textContent='Кошка поймала рыбку! Несёт домой… 🐈';
        const token=generation;
        await travel(catchPoint,false,token);
        if(token!==profileCatGeneration||!isCatInThisRoom()){placeFishHome();return;}
        let overlay=document.getElementById('melliFishCarryOverlay');if(!overlay){overlay=document.createElement('div');overlay.id='melliFishCarryOverlay';document.body.appendChild(overlay);}
        overlay.appendChild(fish);fish.classList.add('melli-fish-carried');
        fish.style.position='fixed';fish.style.display='block';fish.style.zIndex='2147483647';fish.style.width='66px';fish.style.maxHeight='54px';fish.style.left='0px';fish.style.top='0px';fish.style.transform='translate(-50%,-50%) rotate(90deg)';
        const followMouth=()=>{if(token!==profileCatGeneration||!isCatInThisRoom()){cancelAnimationFrame(carryRaf);return;}const x=parseFloat(sprite.style.left)||0,y=parseFloat(sprite.style.top)||0;const dir=catchPoint.x>roomPoint().x?'left':'right';fish.style.left=(x+(dir==='left'?42:188))+'px';fish.style.top=(y+110)+'px';carryRaf=requestAnimationFrame(followMouth);};
        followMouth();
        const home=roomPoint();await travel(home,false,token);
        if(carryRaf)cancelAnimationFrame(carryRaf);carryRaf=0;
        if(token!==profileCatGeneration){placeFishHome();return;}
        setFrame(frames.sit);placeFishHome();
        if(status)status.textContent='Рыбка снова в своей комнате. Попробуй поймать её ещё раз! 🐟';
        if(!barrierOn)startPatrol();else scheduleNext(60000);
      };
      fish.addEventListener('pointerup',releaseFish);fish.addEventListener('pointercancel',releaseFish);
      window.addEventListener('resize',()=>{if(!fishHeld&&!fish.classList.contains('melli-fish-carried'))placeFishHome();});
    }
    setupRoomFish($('melliPetFish'),art);
  }
  function patrolPoint(){
    // Roam across the visible site viewport, never changing any section layout.
    const margin=12,catWidth=236,catHeight=216;
    const maxX=Math.max(margin,innerWidth-catWidth-margin);
    const maxY=Math.max(72,innerHeight-catHeight-72);
    return {x:margin+Math.random()*(maxX-margin),y:72+Math.random()*(maxY-72)};
  }
  const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
  async function startPatrol(){
    if(barrierOn||patrolActive||profileCatBusy||catDragging||window.MelliPetOnboardingActive||generation!==profileCatGeneration)return;
    patrolActive=true;
    const token=generation;
    while(patrolActive&&!barrierOn&&!window.MelliPetOnboardingActive&&token===profileCatGeneration&&!profileCatBusy){
      await wait(5000);
      if(!patrolActive||barrierOn||window.MelliPetOnboardingActive||token!==profileCatGeneration||profileCatBusy)break;
      const destination=patrolPoint();
      if(!await travel(destination,false,token))break;
      if(token!==profileCatGeneration)break;
      if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
      profileCatFrameTimer=null;
      setFrame(frames.sit);
      await wait(5000);
    }
    patrolActive=false;
    if(token===profileCatGeneration&&!profileCatBusy&&!barrierOn&&!window.MelliPetOnboardingActive){
      if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
      profileCatFrameTimer=null;
      setFrame(frames.sit);
    }
  }
  window.MelliResumeCatPatrol=()=>{if(!barrierOn&&!window.MelliPetOnboardingActive)startPatrol();};
  function visibleRect(el){
    if(!el?.isConnected)return null;
    const cs=getComputedStyle(el),r=el.getBoundingClientRect();
    if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0)return null;
    if(r.width<2||r.height<2||r.bottom<=0||r.right<=0||r.top>=innerHeight||r.left>=innerWidth)return null;
    return r;
  }
  function allowedWordCandidates(){
    const containers=[];
    const displayName=root.querySelector('.profile-name-row h1');
    if(displayName)containers.push(displayName);
    const posts=$('profilePosts');
    if(posts)containers.push(...posts.querySelectorAll('.post-text'));
    const found=[];
    for(const container of containers){
      if(!visibleRect(container))continue;
      const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
      let node;
      while((node=walker.nextNode())){
        const value=node.nodeValue||'';
        const re=/[\p{L}]+(?:[’'-][\p{L}]+)*/gu;
        let match;
        while((match=re.exec(value))){
          const range=document.createRange();
          range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);
          const rect=range.getBoundingClientRect();
          if(rect.width>1&&rect.height>1&&rect.bottom>0&&rect.right>0&&rect.top<innerHeight&&rect.left<innerWidth){
            found.push({node,start:match.index,end:match.index+match[0].length,text:match[0]});
          }
        }
      }
    }
    return found;
  }
  function wrapWord(candidate){
    const range=document.createRange();
    range.setStart(candidate.node,candidate.start);range.setEnd(candidate.node,candidate.end);
    const word=document.createElement('span');word.className='melli-cat-word';
    word.appendChild(range.extractContents());range.insertNode(word);
    return word;
  }
  function scheduleNext(delay=60000){
    if(generation!==profileCatGeneration)return;
    if(profileCatTimer)clearTimeout(profileCatTimer);
    profileCatTimer=setTimeout(()=>runPrank(generation),delay);
  }
  function showWordLock(){
    if(profileCatLock)profileCatLock.remove();
    profileCatLock=document.createElement('span');
    profileCatLock.className='melli-cat-word-lock';
    profileCatLock.textContent='🔒';
    profileCatLock.setAttribute('aria-label','Слово временно украдено кошкой');
    art.appendChild(profileCatLock);
  }
  function hideWordLock(){
    if(profileCatLock)profileCatLock.remove();
    profileCatLock=null;
  }
  async function patrolWhileHoldingWord(token){
    profileCatTheftPatrol=true;
    while(profileCatTheftPatrol&&token===profileCatGeneration){
      await wait(5000);
      if(!profileCatTheftPatrol||token!==profileCatGeneration)break;
      if(catDragging)continue;
      const ok=await travel(patrolPoint(),false,token);
      if(!ok||!profileCatTheftPatrol)break;
      if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
      profileCatFrameTimer=null;setFrame(frames.sit);
      await wait(5000);
    }
  }
  async function runAvatarPrank(token,avatarEl){
    if(token!==profileCatGeneration||profileCatBusy||catDragging)return;
    const rect=avatarEl.getBoundingClientRect();if(rect.width<1||rect.height<1){scheduleNext(60000);return;}
    profileCatBusy=true;patrolActive=false;
    const target={x:rect.left+rect.width/2-131,y:rect.top+rect.height/2-85};
    status.textContent='Кошка заметила твою аватарку… 👀';
    if(!await travel(target,false,token)){profileCatBusy=false;return;}
    setFrame(frames.crouch);await new Promise(resolve=>setTimeout(resolve,450));
    if(token!==profileCatGeneration){profileCatBusy=false;return;}
    const stolen=avatarEl.cloneNode(true);stolen.classList.add('melli-stolen-avatar');
    Object.assign(stolen.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',margin:'0',zIndex:'2147483646',pointerEvents:'none',visibility:'visible',transform:'none'});
    document.body.appendChild(stolen);avatarEl.style.visibility='hidden';
    const follow=()=>{if(token!==profileCatGeneration){stolen.remove();avatarEl.style.visibility='';return;}const x=parseFloat(sprite.style.left)||target.x,y=parseFloat(sprite.style.top)||target.y;stolen.style.left=(x+94)+'px';stolen.style.top=(y+88)+'px';carryRaf=requestAnimationFrame(follow);};
    status.textContent='ХА! Кошка утащила твою аватарку!';
    follow();const home=homePoint();
    if(!await travel(home,false,token)){cancelAnimationFrame(carryRaf);stolen.remove();avatarEl.style.visibility='';profileCatBusy=false;return;}
    cancelAnimationFrame(carryRaf);carryRaf=0;setFrame(frames.sit);
    stolen.style.left=(home.x+94)+'px';stolen.style.top=(home.y+88)+'px';
    if(prize){prize.textContent='Твоя аватарка!';prize.classList.add('has-prize');}
    await new Promise(resolve=>setTimeout(resolve,9000));
    if(token!==profileCatGeneration){stolen.remove();avatarEl.style.visibility='';return;}
    if(prize){prize.textContent='';prize.classList.remove('has-prize');}
    const backRect=avatarEl.getBoundingClientRect(),back={x:backRect.left+backRect.width/2-131,y:backRect.top+backRect.height/2-85};
    status.textContent='Кошка возвращает аватарку на место…';
    if(!await travel(back,false,token)){stolen.remove();avatarEl.style.visibility='';profileCatBusy=false;return;}
    stolen.remove();avatarEl.style.visibility='';setFrame(frames.sit);
    status.textContent='Аватарка на месте! Кошка довольна собой 😼';profileCatBusy=false;scheduleNext(60000);if(!barrierOn)startPatrol();
  }
  async function runPrank(token,force=false){
    if(token!==profileCatGeneration||profileCatBusy||catDragging)return;
    prankInterrupted=false;
    patrolActive=false;
    if((barrierOn&&!force)||$('profileView')?.classList.contains('hidden')||document.visibilityState==='hidden'){
      scheduleNext(60000);return;
    }
    const ownAvatar=document.querySelector('#profileRoot .profile-avatar-large');
    if(own&&ownAvatar&&ownAvatar.getBoundingClientRect().width>0&&Math.random()<.28){await runAvatarPrank(token,ownAvatar);return;}
    const candidates=allowedWordCandidates();
    if(!candidates.length){scheduleNext(60000);return;}
    const candidate=candidates[Math.floor(Math.random()*candidates.length)];
    const word=wrapWord(candidate),targetRect=word.getBoundingClientRect();
    if(targetRect.width<1||targetRect.height<1){word.remove();scheduleNext(60000);return;}
    profileCatBusy=true;profileCatCurrentWord=word;
    // Start the theft from the cat's exact current patrol position; do not teleport home.
    setFrame(frames.sit);
    status.textContent='Кошка заметила слово и крадётся за добычей…';
    const targetPoint=pointForMouth(targetRect);
    if(!await travel(targetPoint,false,token))return;
    setFrame(frames.crouch);await new Promise(resolve=>setTimeout(resolve,420));
    if(token!==profileCatGeneration||prankInterrupted)return;
    word.style.visibility='hidden';carry.textContent=candidate.text;carry.style.display='block';
    setFrame(frames.grab);
    mouth(targetPoint.x,targetPoint.y);
    status.textContent='Украла «'+candidate.text+'» и несёт домой. Вернёт через минуту!';
    const home=homePoint();
    if(!await travel(home,true,token)||prankInterrupted)return;
    if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
    profileCatFrameTimer=null;setFrame(frames.sit);carry.style.display='none';
    showWordLock();
    if(prize){prize.textContent='«'+candidate.text+'»';prize.classList.add('has-prize');}
    status.textContent='Слово под замком! Кошка гуляет, а через минуту вернётся за ним.';
    const theftPatrol=patrolWhileHoldingWord(token);
    await new Promise(resolve=>{resolvePrankWait=resolve;setTimeout(()=>{if(resolvePrankWait===resolve)resolvePrankWait=null;resolve();},60000);});
    if(prankInterrupted)return;
    profileCatTheftPatrol=false;
    if(profileCatTravelCancel)profileCatTravelCancel();
    await theftPatrol;
    if(token!==profileCatGeneration||prankInterrupted)return;
    if(!word.isConnected){profileCatCurrentWord=null;profileCatBusy=false;scheduleNext();return;}
    // First return to the room without the word. Only there does the cat
    // unlock it, pick it up in its teeth, and carry it back to the exact spot.
    status.textContent='Кошка возвращается в комнату за украденным словом…';
    const returnHome=homePoint();
    if(!await travel(returnHome,false,token))return;
    setFrame(frames.grab);await new Promise(resolve=>setTimeout(resolve,350));
    if(token!==profileCatGeneration)return;
    const currentRect=word.getBoundingClientRect();
    const returnPoint=pointForMouth(currentRect);
    carry.textContent=candidate.text;
    carry.style.display='block';
    mouth(returnHome.x,returnHome.y);
    hideWordLock();
    if(!await travel(returnPoint,true,token))return;
    setFrame(frames.crouch);await new Promise(resolve=>setTimeout(resolve,350));
    if(token!==profileCatGeneration)return;
    word.style.visibility='';carry.style.display='none';
    if(prize){prize.textContent='';prize.classList.remove('has-prize');}
    status.textContent='Вернула слово на место и снова отдыхает 😺';
    const homeAgain=homePoint();
    if(!await travel(homeAgain,false,token))return;
    if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
    profileCatFrameTimer=null;setFrame(frames.sit);
    profileCatCurrentWord=null;profileCatBusy=false;scheduleNext(60000);if(!barrierOn)startPatrol();
  }
  setFrame(frames.sit);
  const home=homePoint();
  const savedCatPosition=loadCatPosition();
  // On every fresh page load, place the cat safely in the Profile room.
  // Messenger placement is temporary for the current session only: it must
  // never restore a fixed overlay over the Messenger interface after reload.
  const savedLocation='profile';
  if(own)saveCatLocation('profile');
  catLayer=profileView;
  catOverlay.dataset.room='profile';
  window.MelliCatInMessenger=false;
  // Profile can be initialized while its panel is hidden (e.g. startup opens
  // Messenger first). In that case art.getBoundingClientRect() is zero-sized,
  // so defer the home position until Profile has actually been laid out.
  const profileIsLaidOut=art.getBoundingClientRect().width>0&&art.getBoundingClientRect().height>0;
  if(profileIsLaidOut){
    setPosition(home.x,home.y);
    catOverlay.dataset.waitingForProfileLayout='0';
  }else{
    catOverlay.dataset.waitingForProfileLayout='1';
    setPosition(12,72);
  }
  catOverlay.style.display=activeView==='profile'?'block':'none';
  sprite.style.display='block';

  if(own){
    status.textContent=barrierOn?'Барьер включён — слова в безопасности.':'Барьер выключен — кошка может иногда шалить.';
  }else{
    status.textContent=barrierOn?'Барьер владельца включён.':'Кошка отдыхает между шалостями.';
  }
  scheduleNext(60000);
  if(!barrierOn)startPatrol();
  const testButton=$('melliCatTestPrank');
  if(testButton)testButton.addEventListener('click',()=>{
    if(profileCatBusy){toast('Кошка уже занята своей шалостью 😺');return;}
    if(profileCatTimer)clearTimeout(profileCatTimer);
    profileCatTimer=null;
    runPrank(generation,true);
  });
}

let activePetHat=null;
function positionPetHat(x,y){
  const hat=document.getElementById('melliPetHatOverlay');
  if(!hat)return;
  hat.style.left=(x+76)+'px';hat.style.top=(y+4)+'px';
}
function renderPetHat(hatId,host=document.body){
  const old=document.getElementById('melliPetHatOverlay');if(old)old.remove();
  if(!hatId)return;
  const hat=document.createElement('div');hat.id='melliPetHatOverlay';hat.className='melli-hat-sprite melli-hat-'+hatId;
  hat.setAttribute('aria-label','Шляпка питомца');
  host.appendChild(hat);
  const cat=document.getElementById('melliCatSprite');
  if(cat)positionPetHat(parseFloat(cat.style.left)||0,parseFloat(cat.style.top)||0);
}
function applyPetRoom(p){
  const art=document.getElementById('melliPetArt');if(!art)return;
  const color=p.pet_room_color||'#f5eafa';art.style.setProperty('--pet-room-color',color);
  const name=document.getElementById('melliPetName');if(name)name.textContent=p.pet_name?'♥ '+p.pet_name:'';
  activePetHat=p.pet_hat||null;renderPetHat(activePetHat);
}
async function savePetSettings(values){
  if(!me)throw new Error('Войди в аккаунт.');
  const result=await db.from('profiles').update(values).eq('id',me.id);
  if(result.error)throw result.error;
  Object.assign(profileUser||{},values);
}
function showPetOnboarding(p){
  if(!me||me.id!==p.id||document.getElementById('petOnboarding'))return;
  window.MelliPetOnboardingActive=true;
  const liveCat=$('melliCatSprite'),liveHat=$('melliPetHatOverlay');
  if(profileCatTimer)clearTimeout(profileCatTimer);
  if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
  if(profileCatTravelCancel)profileCatTravelCancel();
  if(liveCat)liveCat.style.display='none';if(liveHat)liveHat.style.display='none';
  document.body.classList.add('pet-onboarding-open');
  const overlay=document.createElement('div');overlay.className='pet-onboarding-backdrop';overlay.id='petOnboarding';overlay.style.zIndex='2147483647';overlay.style.pointerEvents='auto';
  overlay.innerHTML='<section class="pet-onboarding-window"><div class="pet-onboarding-sparkle">✦</div><p class="eyebrow">MELLI PET CLUB</p><h2 id="petOnboardingTitle"></h2><p id="petOnboardingText"></p><div id="petOnboardingContent"></div><div class="pet-onboarding-actions"><button type="button" class="secondary-btn" id="petOnboardingBack">Назад</button><button type="button" class="primary-btn" id="petOnboardingNext">Начать →</button></div><div class="pet-onboarding-progress"><span id="petOnboardingProgress"></span></div></section>';
  document.body.appendChild(overlay);
  const titles=['Знакомься: твой питомец MELLI!','Добро пожаловать в кошачий уголок!','Как назовём котика?','Выбери комнату','Поздоровайся с котиком','Поиграй с рыбкой','Всё готово!'];
  const texts=['Это твой личный виртуальный питомец! Он живёт в комнате твоего профиля. Его можно гладить, перетаскивать, играть с ним и рыбкой, а позже наряжать в маркете. Иногда котик может шалить и воровать слова из публикаций, если выключен барьер. Имя, комната и аксессуары сохраняются за твоим аккаунтом.','Сейчас мы вместе обустроим его комнату: придумаем имя, выберем цвет и попробуем несколько действий.','Придумай имя своему пушистому другу. Его будут видеть посетители твоего профиля.','Выбери любимый цвет комнаты. Его можно будет поменять позже.','Вот он! Попробуй перетащить котика внутри этой маленькой комнаты.','А теперь перетащи рыбку — котик обожает с ней играть!','Ура! Всё готово. Твой котик будет жить в профиле, а имя и комната сохранятся за тобой.'];
  const colors=[['Лавандовая','#f1e8ff'],['Розовая','#ffe8f1'],['Мятная','#e4f6ed'],['Голубая','#e5f1ff'],['Персиковая','#fff0e2']];
  let step=0,name=p.pet_name||'',color=p.pet_room_color||'#f1e8ff',catTouched=false,fishTouched=false;
  const content=overlay.querySelector('#petOnboardingContent'),next=overlay.querySelector('#petOnboardingNext'),back=overlay.querySelector('#petOnboardingBack');
  const finish=()=>{window.MelliPetOnboardingActive=false;document.body.classList.remove('pet-onboarding-open');overlay.remove();if(liveCat)liveCat.style.display='block';if(liveHat)liveHat.style.display='';if(window.MelliResumeCatPatrol)window.MelliResumeCatPatrol();};
  const drag=(el,field,done)=>{
    let held=false,ox=0,oy=0;
    el.addEventListener('pointerdown',e=>{
      e.preventDefault();held=true;
      const r=el.getBoundingClientRect();ox=e.clientX-r.left;oy=e.clientY-r.top;
      try{el.setPointerCapture(e.pointerId);}catch(_){}el.classList.add('is-held');
      if(el.id==='petTutorialCat'){el.src='9.png';el.style.display='block';el.style.opacity='1';el.style.visibility='visible';}
    });
    el.addEventListener('pointermove',e=>{
      if(!held)return;
      const r=field.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
      el.style.left=Math.max(0,Math.min(r.width-w,e.clientX-r.left-ox))+'px';
      el.style.top=Math.max(0,Math.min(r.height-h,e.clientY-r.top-oy))+'px';
    });
    const up=()=>{if(!held)return;held=false;el.classList.remove('is-held');if(el.id==='petTutorialCat')el.src='1.png';done();};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  };
  const paint=()=>{
    overlay.querySelector('#petOnboardingTitle').textContent=titles[step];overlay.querySelector('#petOnboardingText').textContent=texts[step];
    back.disabled=step===0;next.textContent=step===6?'Готово 💗':'Дальше →';
    overlay.querySelector('#petOnboardingProgress').style.width=((step+1)/7*100)+'%';
    if(step===2){content.innerHTML='<label class="pet-name-label" for="petNameInput">Имя котика<input id="petNameInput" type="text" autocomplete="off" maxlength="20" placeholder="Например, Плюша" value="'+esc(name)+'"></label>';const input=content.querySelector('#petNameInput');input.addEventListener('input',()=>name=input.value);setTimeout(()=>input.focus(),30);}
    else if(step===3)content.innerHTML='<div class="pet-room-options">'+colors.map(([label,value])=>'<button type="button" class="pet-room-choice '+(color===value?'selected':'')+'" data-color="'+value+'"><i style="background:'+value+'"></i>'+label+'</button>').join('')+'</div>';
    else if(step===4){content.innerHTML='<div class="pet-tutorial-room" id="petTutorialRoom"><span class="pet-tutorial-room-label">ТВОЯ КОМНАТА</span><span class="pet-tutorial-bed"></span><img id="petTutorialCat" src="1.png" alt="Перетащи котика" draggable="false"><span class="pet-tutorial-hint">Перетащи меня! 🐾</span></div>';drag(content.querySelector('#petTutorialCat'),content.querySelector('#petTutorialRoom'),()=>{catTouched=true;content.querySelector('.pet-tutorial-hint').textContent='Ура! Мы познакомились 😻';next.disabled=false;});}
    else if(step===5){
      content.innerHTML='<div class="pet-tutorial-room pet-tutorial-fish-room" id="petTutorialFishRoom"><span class="pet-tutorial-room-label">ИГРУШКИ КОТИКА</span><span class="pet-tutorial-bed"></span><img id="petTutorialChasingCat" src="1.png" alt="Котик бежит за рыбкой" draggable="false"><img id="petTutorialFish" src="рыбка.png" alt="Перетащи рыбку" draggable="false"><span class="pet-tutorial-hint">Перетащи рыбку — котик побежит за ней! 🐟</span></div>';
      const room=content.querySelector('#petTutorialFishRoom'),fish=content.querySelector('#petTutorialFish'),chaser=content.querySelector('#petTutorialChasingCat');
      let dragging=false,pointerId=null,offsetX=0,offsetY=0,chaseTimer=null,chaseFrame=0,catchTimer=null;
      const rightFrames=['4.png','5.png'],leftFrames=['6.png','7.png'];
      const stopRun=()=>{if(chaseTimer){clearInterval(chaseTimer);chaseTimer=null;}};
      const paintRun=direction=>{const frames=direction==='left'?leftFrames:rightFrames;chaser.src=frames[chaseFrame++%2];};
      const point=el=>({x:parseFloat(el.style.left)||0,y:parseFloat(el.style.top)||0});
      const chaseStep=()=>{
        const f=point(fish),p=point(chaser),dx=f.x-p.x,dy=f.y-p.y,distance=Math.hypot(dx,dy);
        chaser.dataset.direction=dx<0?'left':'right';
        if(distance>12){const speed=Math.min(9,distance);chaser.style.left=(p.x+dx/distance*speed)+'px';chaser.style.top=(p.y+dy/distance*speed)+'px';return false;}
        stopRun();chaser.src='1.png';return true;
      };
      const startRun=()=>{if(!chaseTimer)chaseTimer=setInterval(()=>paintRun(chaser.dataset.direction||'right'),145);};
      const catchFish=()=>{
        if(catchTimer)clearTimeout(catchTimer);
        const arrive=()=>{
          if(!room.isConnected)return;
          if(chaseStep()){fish.style.opacity='0';fish.style.pointerEvents='none';chaser.src='1.png';fishTouched=true;content.querySelector('.pet-tutorial-hint').textContent='Котик догнал и поймал рыбку! 😻';next.disabled=false;return;}
          startRun();catchTimer=setTimeout(arrive,30);
        };
        arrive();
      };
      fish.addEventListener('pointerdown',e=>{
        if(fishTouched)return;
        e.preventDefault();e.stopPropagation();dragging=true;pointerId=e.pointerId;
        const fr=fish.getBoundingClientRect(),rr=room.getBoundingClientRect();
        offsetX=e.clientX-fr.left;offsetY=e.clientY-fr.top;
        fish.style.left=(fr.left-rr.left)+'px';fish.style.top=(fr.top-rr.top)+'px';
        try{fish.setPointerCapture(e.pointerId);}catch(_){}
        fish.classList.add('is-held');
        chaser.style.display='block';chaser.style.visibility='visible';chaser.style.opacity='1';
        chaser.style.left=Math.max(0,fish.offsetLeft-205)+'px';
        chaser.style.top=Math.max(35,Math.min(room.clientHeight-230,fish.offsetTop-70))+'px';
        chaser.dataset.direction='right';chaseFrame=0;paintRun('right');startRun();
      });
      fish.addEventListener('pointermove',e=>{
        if(!dragging||e.pointerId!==pointerId)return;
        e.preventDefault();
        const rr=room.getBoundingClientRect();
        const x=Math.max(0,Math.min(room.clientWidth-fish.offsetWidth,e.clientX-rr.left-offsetX));
        const y=Math.max(35,Math.min(room.clientHeight-fish.offsetHeight-25,e.clientY-rr.top-offsetY));
        const oldX=parseFloat(fish.style.left)||0;
        fish.style.left=x+'px';fish.style.top=y+'px';
        const dx=x-oldX;if(Math.abs(dx)>1)chaser.dataset.direction=dx<0?'left':'right';
        chaseStep();startRun();
      });
      const releaseFish=e=>{if(!dragging||e.pointerId!==pointerId)return;dragging=false;pointerId=null;fish.classList.remove('is-held');catchFish();};
      fish.addEventListener('pointerup',releaseFish);fish.addEventListener('pointercancel',releaseFish);
    }
    else if(step===6)content.innerHTML='<div class="pet-tutorial-finish">✨ '+esc(name||'Твой котик')+' готов исследовать MELLI!</div>';
    else content.innerHTML='<div class="pet-onboarding-emoji">🐱💗</div>';
    content.querySelectorAll('[data-color]').forEach(btn=>btn.onclick=()=>{color=btn.dataset.color;paint();});
    next.disabled=(step===4&&!catTouched)||(step===5&&!fishTouched);
  };
  next.onclick=async()=>{
    if(step===2){name=content.querySelector('#petNameInput')?.value.trim()||'';if(!name){toast('Придумай имя котику 💗');return;}}
    if(step===4&&!catTouched){toast('Попробуй перетащить котика в его комнатке 🐾');return;}
    if(step===5&&!fishTouched){toast('Перетащи рыбку, чтобы поиграть! 🐟');return;}
    if(step===6){next.disabled=true;next.textContent='Сохраняю…';try{await savePetSettings({pet_name:name,pet_room_color:color,pet_onboarding_done:true});p.pet_name=name;p.pet_room_color=color;p.pet_onboarding_done=true;applyPetRoom(p);finish();toast('Кошачий уголок готов! 💗');}catch(e){toast('Не удалось сохранить в Supabase: '+e.message);next.disabled=false;paint();}return;}
    step++;paint();
  };
  back.onclick=()=>{if(step>0){step--;paint();}};paint();
}

function initMarket(){
  const view=document.getElementById('marketView');if(!view||view.dataset.ready==='1')return;view.dataset.ready='1';
  const cat=document.getElementById('marketCartCat'),zone=document.getElementById('marketWardrobeDrop');
  const modal=document.getElementById('melliWardrobeModal'),preview=document.getElementById('wardrobeCatPreview'),hatLayer=document.getElementById('wardrobeHatPreview');
  const hats=[{id:'beret',name:'Розовый берет',desc:'Мягкий беретик с маленьким бантиком',mark:'♧'},{id:'bucket',name:'Лавандовая панама',desc:'Лёгкая панама на каждый день',mark:'✿'},{id:'crown',name:'Золотая корона',desc:'Для самого главного котика',mark:'✦'}];
  let selected=profileUser?.pet_hat||null,owned=profileUser?.pet_owned_hats||[];
  const render=()=>{
    if(!modal)return;
    if(hatLayer){hatLayer.className='wardrobe-hat-overlay'+(selected?' melli-hat-'+selected:'');}
    const cards=modal.querySelector('#wardrobeHatList');cards.innerHTML=hats.map(h=>'<article class="wardrobe-hat-card '+(selected===h.id?'active':'')+'" data-hat="'+h.id+'"><div class="wardrobe-hat-art melli-hat-'+h.id+'"></div><strong>'+h.name+'</strong><p>'+h.desc+'</p><span>БЕСПЛАТНО</span><button type="button" data-get-hat="'+h.id+'">'+(selected===h.id?'Надето ✓':owned.includes(h.id)?'Надеть':'Забрать бесплатно')+'</button></article>').join('');
    cards.querySelectorAll('[data-get-hat]').forEach(btn=>btn.onclick=async()=>{
      const id=btn.dataset.getHat;btn.disabled=true;btn.textContent='Сохраняю…';
      const nextOwned=[...new Set([...owned,id])];
      try{await savePetSettings({pet_hat:id,pet_owned_hats:nextOwned});owned=nextOwned;selected=id;profileUser.pet_hat=id;profileUser.pet_owned_hats=owned;render();renderPetHat(id);toast('Шляпка теперь твоя! 🎀');}
      catch(e){btn.disabled=false;btn.textContent='Ошибка';toast('Не удалось сохранить шляпку: '+e.message);}
    });
  };
  const open=()=>{selected=profileUser?.pet_hat||null;owned=profileUser?.pet_owned_hats||[];modal.classList.remove('hidden');render();};
  document.getElementById('wardrobeClose')?.addEventListener('click',()=>modal.classList.add('hidden'));
  document.getElementById('marketWardrobeButton')?.addEventListener('click',open);
  document.getElementById('marketWardrobeButton2')?.addEventListener('click',open);
  document.getElementById('marketCartCat')?.addEventListener('click',open);
  if(cat&&zone){
    let held=false,pointer=null;
    cat.addEventListener('pointerdown',e=>{if(e.button!==0)return;held=true;pointer=e.pointerId;cat.setPointerCapture(pointer);cat.classList.add('dragging');});
    cat.addEventListener('pointermove',e=>{if(!held||e.pointerId!==pointer)return;cat.style.left=(e.clientX-95)+'px';cat.style.top=(e.clientY-100)+'px';cat.style.position='fixed';cat.style.zIndex='100001';});
    cat.addEventListener('pointerup',e=>{if(!held||e.pointerId!==pointer)return;held=false;cat.classList.remove('dragging');const r=zone.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)open();else{cat.style.position='';cat.style.left='';cat.style.top='';cat.style.zIndex='';}});
    cat.addEventListener('pointercancel',()=>{held=false;cat.classList.remove('dragging');cat.style.position='';cat.style.left='';cat.style.top='';cat.style.zIndex='';});
  }
  render();
}

async function setupProfile(username=null){
stopProfileCat();
const session=await db.auth.getSession();me=session.data.session?.user||null;
let q=db.from('profiles').select('id,username,display_name,avatar_url,bio');if(username)q=q.eq('username',username);else if(me)q=q.eq('id',me.id);else{$('profileRoot').innerHTML='<div class="social-card">Войди, чтобы открыть профиль.</div>';return;}
const found=await q.maybeSingle();if(found.error)throw found.error;if(!found.data){$('profileRoot').innerHTML='<div class="social-card">Профиль не найден.</div>';return;}profileUser=found.data;const own=me?.id===profileUser.id;let petSettingsReady=false;if(own){const petSettings=await db.from('profiles').select('pet_name,pet_room_color,pet_onboarding_done,pet_hat,pet_owned_hats').eq('id',profileUser.id).maybeSingle();if(!petSettings.error){Object.assign(profileUser,petSettings.data||{});petSettingsReady=true;}}const barrierResult=await db.from('profiles').select('pet_barrier_enabled').eq('id',profileUser.id).maybeSingle();const barrierColumnReady=!barrierResult.error;if(barrierColumnReady)profileUser.pet_barrier_enabled=barrierResult.data?.pet_barrier_enabled===true;else profileUser.pet_barrier_enabled=own&&localStorage.getItem('melli-cat-barrier:'+profileUser.id)==='1';
const [followers,following,followed]=await Promise.all([db.from('follows').select('follower_id',{count:'exact',head:true}).eq('following_id',profileUser.id),db.from('follows').select('following_id',{count:'exact',head:true}).eq('follower_id',profileUser.id),me&&!own?db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle():Promise.resolve({data:null})]);
const count=await db.from('posts').select('id',{count:'exact',head:true}).eq('author_id',profileUser.id);
if($('myProfileLink'))$('myProfileLink').href=me?profileUrl((await db.from('profiles').select('username').eq('id',me.id).single()).data):'index.html';
$('profileRoot').innerHTML='<div class="profile-top-grid"><div class="profile-main-card"><div class="profile-cover"><span class="profile-cover-orbit"></span><span class="profile-cover-word">YOUR SPACE</span></div><div class="profile-info">'+avatar(profileUser,'profile-avatar-large')+'<div class="profile-name-row"><div><h1>'+esc(profileUser.display_name)+'</h1><div class="profile-handle">@'+esc(profileUser.username)+'</div></div></div><p class="profile-bio">'+esc(profileUser.bio||'')+'</p><div class="profile-stats-row"><span><b>'+(count.count||0)+'</b> публикаций</span><span><b>'+(followers.count||0)+'</b> подписчиков</span><span><b>'+(following.count||0)+'</b> подписок</span></div><div class="profile-buttons">'+(own?'<button class="follow-btn" id="editBioBtn">Изменить описание</button>':'<button class="follow-btn '+(followed.data?'following':'')+'" id="followBtn">'+(followed.data?'Вы подписаны':'Подписаться')+'</button><a class="message-link" href="index.html">Написать</a>')+'</div>'+(own?'<div class="edit-bio hidden" id="bioEditor"><textarea id="bioText" maxlength="240" placeholder="Расскажи о себе…">'+esc(profileUser.bio||'')+'</textarea><button class="follow-btn" id="saveBio">Сохранить</button></div>':'')+'</div></div><section class="melli-pet-card" aria-label="Кошка-питомец"><div class="melli-pet-copy">'+(own?'<label class="melli-pet-barrier melli-pet-barrier-compact" title="Барьер от шалостей"><input id="melliPetBarrier" type="checkbox"><span class="melli-pet-switch"></span></label>':'')+'</div><div class="melli-pet-art" id="melliPetArt"><span class="melli-pet-room-title" id="melliPetRoomTitle">КОШАЧИЙ УГОЛОК</span><span class="melli-pet-name" id="melliPetName"></span>'+(own?'<button type="button" class="melli-pet-rename" id="editPetNameBtn" aria-label="Изменить имя питомца" title="Изменить имя">✎</button>':'')+'<span class="melli-pet-bed"></span><img id="melliPetFish" src="рыбка.png" alt="Рыбка MELLI" draggable="false"><img id="melliCatSprite" src="1.png" alt="Кошка MELLI"><span class="melli-pet-prize" id="melliPetPrize"></span></div><div class="melli-pet-status" id="melliPetStatus">Кошка сладко спит…</div>'+(own?'<button class="melli-pet-test" id="melliCatTestPrank" type="button">Проверить шалость</button>':'')+'<span id="melliCatCarry" class="melli-cat-carry"></span></section><div class="profile-posts-head"><h2 class="profile-posts-heading">Публикации</h2></div><div id="profilePosts" class="post-list"></div>';
if(own){$('editBioBtn').onclick=()=>$('bioEditor').classList.toggle('hidden');$('saveBio').onclick=async()=>{const r=await db.from('profiles').update({bio:$('bioText').value.trim()}).eq('id',me.id);if(r.error)toast(r.error.message);else{profileUser.bio=$('bioText').value.trim();$('bioEditor').classList.add('hidden');toast('Описание обновлено');}};}
else if(me){$('followBtn').onclick=async()=>{const exists=await db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle();if(exists.error)return toast(exists.error.message);const r=exists.data?await db.from('follows').delete().eq('follower_id',me.id).eq('following_id',profileUser.id):await db.from('follows').insert({follower_id:me.id,following_id:profileUser.id});if(r.error)toast(r.error.message);else setupProfile().catch(x=>toast(x.message));};}
await loadPosts('latest',profileUser.id);
if(own){
  initProfileCat(profileUser,own,barrierColumnReady);
  applyPetRoom(profileUser);
  const renamePet=$('editPetNameBtn');if(renamePet)renamePet.onclick=async()=>{const value=prompt('Как теперь зовут котика?',profileUser.pet_name||'');if(value===null)return;const clean=value.trim().slice(0,20);if(!clean)return toast('Имя не может быть пустым.');renamePet.disabled=true;try{await savePetSettings({pet_name:clean});profileUser.pet_name=clean;applyPetRoom(profileUser);toast('Имя питомца изменено! 💗');}catch(e){toast('Не удалось сохранить имя: '+e.message);}finally{renamePet.disabled=false;}};
  if(petSettingsReady&&!profileUser.pet_onboarding_done)showPetOnboarding(profileUser);
  const head=$('profileView').querySelector('.profile-posts-head');
  // Remove the old one-off "Write a post" action; the composer is always inline.
  head.querySelectorAll('button,a').forEach(el=>{
    if(/написать пост/i.test(el.textContent||''))el.remove();
  });
  const host=document.createElement('section');
  host.className='composer-card profile-inline-composer';
  host.id='profileInlineComposer';
  host.innerHTML='<div class="profile-composer-layout">'+avatar(profileUser,'profile-composer-avatar')+'<div class="profile-composer-main"><textarea id="profileInlinePostText" maxlength="2000" placeholder="Что нового?"></textarea><div class="composer-preview" id="profileInlineImagePreview"></div><div class="profile-composer-toolbar"><label class="profile-composer-photo">▧ Фото<input id="profileInlinePostImage" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><span id="profileInlinePostCounter">0 / 2000</span><button class="profile-composer-publish" id="profileInlinePublish" type="button">Опубликовать →</button></div></div></div>';
  head.before(host);
  const textInput=$('profileInlinePostText'),fileInput=$('profileInlinePostImage');
  textInput.addEventListener('input',()=>{$('profileInlinePostCounter').textContent=textInput.value.length+' / 2000';});
  fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){fileInput.value='';toast('Выбери JPG, PNG или WebP до 8 МБ.');return;}$('profileInlineImagePreview').innerHTML='<img src="'+URL.createObjectURL(file)+'" alt="Предпросмотр">';});
  $('profileInlinePublish').onclick=async()=>{
    const content=textInput.value.trim(),file=fileInput.files?.[0]||null;
    if(!content&&!file)return toast('Добавь текст или фотографию.');
    const button=$('profileInlinePublish');button.disabled=true;button.textContent='Публикую…';
    try{
      let image_url=null;
      if(file){const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg',path=me.id+'/'+crypto.randomUUID()+'.'+ext;const up=await db.storage.from('melli-posts').upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;image_url=db.storage.from('melli-posts').getPublicUrl(path).data.publicUrl;}
      const ins=await db.from('posts').insert({author_id:me.id,content,image_url});if(ins.error)throw ins.error;
      host.remove();await loadPosts('latest',profileUser.id);toast('Пост опубликован!');
    }catch(error){toast(error.message||'Не удалось опубликовать пост.');button.disabled=false;button.textContent='Опубликовать →';}
  };
}
}

let initialized=false,activeView='messenger';
async function start(){
  if(!initialized){await setupFeed();initialized=true;}
  const nav=$('bottomAppNav');if(nav)nav.classList.remove('hidden');
  initMarket();
  setView('messenger');
  if(me&&!$('melliCatSprite'))setupProfile().catch(e=>console.warn('MELLI pet startup:',e));
}
function revealSection(view){
  const messenger=$('messenger'),feed=$('feedView'),profileView=$('profileView'),market=$('marketView');
  messenger.classList.toggle('social-hidden',view!=='messenger');
  feed.classList.toggle('hidden',view!=='feed');
  profileView.classList.toggle('hidden',view!=='profile');
  if(market)market.classList.toggle('hidden',view!=='market');
  const catOverlay=document.getElementById('melliCatOverlay');
  if(catOverlay){
    const catInMessenger=catOverlay.dataset.room==='messenger'||window.MelliCatInMessenger===true;
    catOverlay.style.display=((catInMessenger&&view==='messenger')||(!catInMessenger&&view==='profile'))?'block':'none';
    const catSprite=document.getElementById('melliCatSprite');
    if(catSprite)catSprite.style.display=catOverlay.style.display==='block'?'block':'none';
  }
  if(view==='profile'){
    profileView.style.setProperty('display','block','important');
    profileView.style.setProperty('visibility','visible','important');
    profileView.style.setProperty('z-index','99990','important');
    profileView.style.setProperty('position','fixed','important');
    profileView.style.setProperty('inset','0 0 54px 0','important');
    profileView.style.setProperty('overflow-y','auto','important');
    // Once the hidden profile has layout dimensions, put the waiting cat in
    // its actual room instead of leaving it at the temporary top-left point.
    requestAnimationFrame(()=>{
      if(activeView!=='profile')return;
      const overlay=document.getElementById('melliCatOverlay');
      const cat=document.getElementById('melliCatSprite');
      const art=document.getElementById('melliPetArt');
      if(!overlay||!cat||!art||overlay.dataset.waitingForProfileLayout!=='1')return;
      const r=art.getBoundingClientRect();
      if(r.width<1||r.height<1)return;
      cat.style.left=(r.left+8)+'px';cat.style.top=(r.top+42)+'px';
      cat.style.display='block';overlay.style.display='block';
      overlay.dataset.waitingForProfileLayout='0';
    });
  }else{
    profileView.style.removeProperty('display');
    profileView.style.removeProperty('visibility');
    profileView.style.removeProperty('z-index');
    profileView.style.removeProperty('position');
    profileView.style.removeProperty('inset');
    profileView.style.removeProperty('overflow-y');
  }
  $('bottomAppNav').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
}
function setView(view){
  if(view==='profile'&&window.MelliCatInMessenger){
    activeView='profile';revealSection('profile');return;
  }
  if(view==='profile'){openProfile().catch(e=>toast(e.message||'Не удалось загрузить профиль'));return;}
  if(view==='messenger'&&window.MelliCatInMessenger){activeView='messenger';revealSection('messenger');return;}
  if(view==='market'&&!initialized){start().then(()=>{activeView='market';revealSection('market');initMarket();}).catch(e=>toast(e.message||'Не удалось открыть маркет'));return;}
  activeView=view;revealSection(view);
  if(view==='feed')loadPosts(feedMode).catch(e=>toast(e.message));
  if(view==='market')initMarket();
}
async function openProfile(username){
  if(!initialized)await start();
  stopProfileCat();activeView='profile';revealSection('profile');
  try{await setupProfile(username);}
  catch(error){$('profileRoot').innerHTML='<div class="social-card">Не удалось загрузить профиль. '+esc(error.message||'Попробуй ещё раз.')+'</div>';throw error;}
}
$('bottomAppNav').querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#profile/"]');if(!link)return;
  e.preventDefault();openProfile(decodeURIComponent(link.getAttribute('href').slice(9))).catch(x=>toast(x.message));
});
window.MelliSocial={start,setView,openProfile};
})();