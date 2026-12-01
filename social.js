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
  if(sprite&&sprite.parentElement?.id==='profileView'){sprite.style.display='none';sprite.style.position='absolute';}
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
  // The cat belongs to the profile's scrollable document, never to the viewport.
  const profileView=$('profileView'),messagesArea=$('messagesArea'),messenger=$('messenger'),chatPanel=messenger?.querySelector('.chat-panel');
  let messengerPillow=messagesArea?.querySelector('.melli-cat-pillow');
  if(messagesArea&&!messengerPillow){messengerPillow=document.createElement('div');messengerPillow.className='melli-cat-pillow';messengerPillow.setAttribute('aria-hidden','true');messengerPillow.innerHTML='<span>местечко для кошки</span>';messagesArea.appendChild(messengerPillow);}
  let catLayer=profileView;
  profileView.style.position='relative';
  profileView.appendChild(sprite);
  profileView.appendChild(carry);
  function pointInLayer(clientX,clientY,layer=catLayer){
    const r=layer.getBoundingClientRect();
    return {x:clientX-r.left+layer.scrollLeft,y:clientY-r.top+layer.scrollTop};
  }
  function pagePoint(clientX,clientY){return pointInLayer(clientX,clientY,profileView);}
  function homePoint(){
    const r=art.getBoundingClientRect();
    return pagePoint(r.left+8,r.top+42);
  }
  function pointForMouth(rect){
    // Put the center of the muzzle (131,85 in the 236x216 sprite)
    // exactly over the center of the target word.
    return pagePoint(rect.left+rect.width/2-131,rect.top+rect.height/2-85);
  }
  let catDragging=false,lastDragX=0;
  const positionStorageKey='melli-cat-position:'+ownerProfile.id;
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
    sprite.style.position='absolute';sprite.style.left=x+'px';sprite.style.top=y+'px';
    sprite.style.display='block';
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
    sprite.style.left=(event.clientX-118)+'px';sprite.style.top=(event.clientY-108)+'px';
    sprite.style.setProperty('--melli-cat-tilt',Math.max(-18,Math.min(18,dx*1.8))+'deg');
  },true);
  const releaseCat=(event)=>{
    if(!catDragging||event.pointerId!==dragPointerId)return;
    event.preventDefault();
    const target=navTargetAt(event.clientX,event.clientY);
    const overChatList=(()=>{const list=$('chatList'),r=list?.getBoundingClientRect();return !!r&&event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom;})();
    const overMessenger=(()=>{const panel=$('messenger'),r=panel?.getBoundingClientRect();return !!r&&event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom;})();
    let nextLayer=dragOriginLayer;
    if(target?.dataset.view==='messenger'||(dragOriginLayer===messagesArea&&(overChatList||overMessenger)))nextLayer=messagesArea;
    else if(target?.dataset.view==='profile')nextLayer=profileView;
    if(nextLayer===messagesArea){
      messagesArea.appendChild(sprite);messagesArea.appendChild(carry);catLayer=chatPanel;
      activeView='messenger';window.MelliCatInMessenger=true;revealSection('messenger');
    }else if(nextLayer===profileView){
      profileView.appendChild(sprite);profileView.appendChild(carry);catLayer=profileView;
      activeView='profile';window.MelliCatInMessenger=false;revealSection('profile');
    }else{
      dragOriginLayer.appendChild(sprite);dragOriginLayer.appendChild(carry);catLayer=dragOriginLayer;
    }
    let dropX,dropY;
    if(target?.dataset.view==='messenger'){
      // The cat always lands on her dedicated cushion in the chat panel.
      const areaRect=messagesArea.getBoundingClientRect(),panelRect=chatPanel.getBoundingClientRect();
      dropX=areaRect.right-panelRect.left-252;
      dropY=areaRect.bottom-panelRect.top-238;
    }else if(target?.dataset.view==='profile'){
      // Return the cat to her saved profile spot (or the pet room on first visit).
      const saved=loadCatPosition();
      const home=homePoint();
      dropX=saved?.x??(home.x-118);
      dropY=saved?.y??(home.y-108);
    }else if(catLayer===chatPanel&&(overChatList||overMessenger)){
      // Dropping onto a conversation row keeps her on the dedicated cushion.
      const areaRect=messagesArea.getBoundingClientRect(),panelRect=chatPanel.getBoundingClientRect();
      dropX=areaRect.right-panelRect.left-252;
      dropY=areaRect.bottom-panelRect.top-238;
    }else{
      const p=pointInLayer(event.clientX,event.clientY,catLayer);
      dropX=p.x-118;dropY=p.y-108;
    }
    setPosition(dropX,dropY);
    if(catLayer===profileView)saveCatPosition(dropX,dropY);
    sprite.style.position='absolute';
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
      const area=messagesArea.getBoundingClientRect(),panel=chatPanel.getBoundingClientRect();
      const laneLeft=area.right-panel.left-250;
      const laneTop=area.top-panel.top+12;
      const laneBottom=area.bottom-panel.top-224;
      const maxY=Math.max(laneTop,laneBottom);
      const nextX=Math.max(8,laneLeft+Math.random()*18);
      const nextY=laneTop+Math.random()*Math.max(0,maxY-laneTop);
      const fromX=parseFloat(sprite.style.left)||nextX,fromY=parseFloat(sprite.style.top)||nextY;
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
    carry.style.position='absolute';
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
  function patrolPoint(){
    // Pick a fresh random destination inside the currently visible part of the profile.
    // Keep the whole 118x108 sprite inside both the profile bounds and the viewport.
    const r=profileView.getBoundingClientRect();
    const margin=12,catWidth=236,catHeight=216;
    const left=Math.max(r.left,0)+margin;
    const right=Math.min(r.right,innerWidth)-catWidth-margin;
    const top=Math.max(r.top,0)+margin;
    const bottom=Math.min(r.bottom,innerHeight)-catHeight-margin;
    const minX=Math.min(left,right),maxX=Math.max(left,right);
    const minY=Math.min(top,bottom),maxY=Math.max(top,bottom);
    const clientX=minX+Math.random()*(maxX-minX);
    const clientY=minY+Math.random()*(maxY-minY);
    return pagePoint(clientX,clientY);
  }
  const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
  async function startPatrol(){
    if(barrierOn||patrolActive||profileCatBusy||catDragging||generation!==profileCatGeneration)return;
    patrolActive=true;
    const token=generation;
    while(patrolActive&&!barrierOn&&token===profileCatGeneration&&!profileCatBusy){
      await wait(5000);
      if(!patrolActive||barrierOn||token!==profileCatGeneration||profileCatBusy)break;
      const destination=patrolPoint();
      if(!await travel(destination,false,token))break;
      if(token!==profileCatGeneration)break;
      if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
      profileCatFrameTimer=null;
      setFrame(frames.sit);
      await wait(5000);
    }
    patrolActive=false;
    if(token===profileCatGeneration&&!profileCatBusy&&!barrierOn){
      if(profileCatFrameTimer)clearInterval(profileCatFrameTimer);
      profileCatFrameTimer=null;
      setFrame(frames.sit);
    }
  }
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
  async function runPrank(token,force=false){
    if(token!==profileCatGeneration||profileCatBusy||catDragging)return;
    prankInterrupted=false;
    patrolActive=false;
    if((barrierOn&&!force)||$('profileView')?.classList.contains('hidden')||document.visibilityState==='hidden'){
      scheduleNext(60000);return;
    }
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
  setPosition(savedCatPosition?savedCatPosition.x:home.x,savedCatPosition?savedCatPosition.y:home.y);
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
async function setupProfile(username=null){
stopProfileCat();
const session=await db.auth.getSession();me=session.data.session?.user||null;
let q=db.from('profiles').select('id,username,display_name,avatar_url,bio');if(username)q=q.eq('username',username);else if(me)q=q.eq('id',me.id);else{$('profileRoot').innerHTML='<div class="social-card">Войди, чтобы открыть профиль.</div>';return;}
const found=await q.maybeSingle();if(found.error)throw found.error;if(!found.data){$('profileRoot').innerHTML='<div class="social-card">Профиль не найден.</div>';return;}profileUser=found.data;const own=me?.id===profileUser.id;const barrierResult=await db.from('profiles').select('pet_barrier_enabled').eq('id',profileUser.id).maybeSingle();const barrierColumnReady=!barrierResult.error;if(barrierColumnReady)profileUser.pet_barrier_enabled=barrierResult.data?.pet_barrier_enabled===true;else profileUser.pet_barrier_enabled=own&&localStorage.getItem('melli-cat-barrier:'+profileUser.id)==='1';
const [followers,following,followed]=await Promise.all([db.from('follows').select('follower_id',{count:'exact',head:true}).eq('following_id',profileUser.id),db.from('follows').select('following_id',{count:'exact',head:true}).eq('follower_id',profileUser.id),me&&!own?db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle():Promise.resolve({data:null})]);
const count=await db.from('posts').select('id',{count:'exact',head:true}).eq('author_id',profileUser.id);
if($('myProfileLink'))$('myProfileLink').href=me?profileUrl((await db.from('profiles').select('username').eq('id',me.id).single()).data):'index.html';
$('profileRoot').innerHTML='<div class="profile-top-grid"><div class="profile-main-card"><div class="profile-cover"><span class="profile-cover-orbit"></span><span class="profile-cover-word">YOUR SPACE</span></div><div class="profile-info">'+avatar(profileUser,'profile-avatar-large')+'<div class="profile-name-row"><div><h1>'+esc(profileUser.display_name)+'</h1><div class="profile-handle">@'+esc(profileUser.username)+'</div></div></div><p class="profile-bio">'+esc(profileUser.bio||'')+'</p><div class="profile-stats-row"><span><b>'+(count.count||0)+'</b> публикаций</span><span><b>'+(followers.count||0)+'</b> подписчиков</span><span><b>'+(following.count||0)+'</b> подписок</span></div><div class="profile-buttons">'+(own?'<button class="follow-btn" id="editBioBtn">Изменить описание</button>':'<button class="follow-btn '+(followed.data?'following':'')+'" id="followBtn">'+(followed.data?'Вы подписаны':'Подписаться')+'</button><a class="message-link" href="index.html">Написать</a>')+'</div>'+(own?'<div class="edit-bio hidden" id="bioEditor"><textarea id="bioText" maxlength="240" placeholder="Расскажи о себе…">'+esc(profileUser.bio||'')+'</textarea><button class="follow-btn" id="saveBio">Сохранить</button></div>':'')+'</div></div><section class="melli-pet-card" aria-label="Кошка-питомец"><div class="melli-pet-copy">'+(own?'<label class="melli-pet-barrier melli-pet-barrier-compact" title="Барьер от шалостей"><input id="melliPetBarrier" type="checkbox"><span class="melli-pet-switch"></span></label>':'')+'</div><div class="melli-pet-art" id="melliPetArt"><span class="melli-pet-room-title">КОШАЧИЙ УГОЛОК</span><span class="melli-pet-bed"></span><img id="melliCatSprite" src="1.png" alt="Кошка MELLI"><span class="melli-pet-prize" id="melliPetPrize"></span></div><div class="melli-pet-status" id="melliPetStatus">Кошка сладко спит…</div>'+(own?'<button class="melli-pet-test" id="melliCatTestPrank" type="button">Проверить шалость</button>':'')+'<span id="melliCatCarry" class="melli-cat-carry"></span></section><div class="profile-posts-head"><h2 class="profile-posts-heading">Публикации</h2></div><div id="profilePosts" class="post-list"></div>';
if(own){$('editBioBtn').onclick=()=>$('bioEditor').classList.toggle('hidden');$('saveBio').onclick=async()=>{const r=await db.from('profiles').update({bio:$('bioText').value.trim()}).eq('id',me.id);if(r.error)toast(r.error.message);else{profileUser.bio=$('bioText').value.trim();$('bioEditor').classList.add('hidden');toast('Описание обновлено');}};}
else if(me){$('followBtn').onclick=async()=>{const exists=await db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle();if(exists.error)return toast(exists.error.message);const r=exists.data?await db.from('follows').delete().eq('follower_id',me.id).eq('following_id',profileUser.id):await db.from('follows').insert({follower_id:me.id,following_id:profileUser.id});if(r.error)toast(r.error.message);else setupProfile().catch(x=>toast(x.message));};}
await loadPosts('latest',profileUser.id);
if(own){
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
initProfileCat(profileUser,own,barrierColumnReady);
}

let initialized=false,activeView='messenger';
async function start(){
  if(!initialized){await setupFeed();initialized=true;}
  const nav=$('bottomAppNav');if(nav)nav.classList.remove('hidden');
  setView('messenger');
}
function revealSection(view){
  const messenger=$('messenger'),feed=$('feedView'),profileView=$('profileView'),market=$('marketView');
  messenger.classList.toggle('social-hidden',view!=='messenger');
  feed.classList.toggle('hidden',view!=='feed');
  profileView.classList.toggle('hidden',view!=='profile');
  if(market)market.classList.toggle('hidden',view!=='market');
  if(view==='profile'){
    profileView.style.setProperty('display','block','important');
    profileView.style.setProperty('visibility','visible','important');
    profileView.style.setProperty('z-index','99990','important');
    profileView.style.setProperty('position','fixed','important');
    profileView.style.setProperty('inset','0 0 54px 0','important');
    profileView.style.setProperty('overflow-y','auto','important');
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
  stopProfileCat();activeView=view;revealSection(view);
  if(view==='feed')loadPosts(feedMode).catch(e=>toast(e.message));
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