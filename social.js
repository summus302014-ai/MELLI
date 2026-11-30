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
const root=$('feedPosts')||$('profilePosts');if(!root)return;root.innerHTML='<div class="social-loading">Загружаем публикации…</div>';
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
const ins=await db.from('posts').insert({author_id:me.id,content,image_url});if(ins.error)throw ins.error;$('postText').value='';$('postCounter').textContent='0 / 2000';chosenImage=null;$('postImage').value='';$('imagePreview').innerHTML='';await loadPosts(feedMode);toast('Пост опубликован!');}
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
async function setupProfile(username=null){
const session=await db.auth.getSession();me=session.data.session?.user||null;
let q=db.from('profiles').select('id,username,display_name,avatar_url,bio');if(username)q=q.eq('username',username);else if(me)q=q.eq('id',me.id);else{$('profileRoot').innerHTML='<div class="social-card">Войди, чтобы открыть профиль.</div>';return;}
const found=await q.maybeSingle();if(found.error)throw found.error;if(!found.data){$('profileRoot').innerHTML='<div class="social-card">Профиль не найден.</div>';return;}profileUser=found.data;const own=me?.id===profileUser.id;
const [followers,following,followed]=await Promise.all([db.from('follows').select('follower_id',{count:'exact',head:true}).eq('following_id',profileUser.id),db.from('follows').select('following_id',{count:'exact',head:true}).eq('follower_id',profileUser.id),me&&!own?db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle():Promise.resolve({data:null})]);
const count=await db.from('posts').select('id',{count:'exact',head:true}).eq('author_id',profileUser.id);
if($('myProfileLink'))$('myProfileLink').href=me?profileUrl((await db.from('profiles').select('username').eq('id',me.id).single()).data):'index.html';
$('profileRoot').innerHTML='<div class="profile-main-card"><div class="profile-cover"></div><button class="room-teaser" type="button" aria-label="Комната — скоро откроется"><span class="room-teaser-title">Комната</span><span class="room-teaser-lock">🔒</span><span class="room-teaser-tooltip">Скоро откроется!</span></button><div class="profile-info">'+avatar(profileUser,'profile-avatar-large')+'<div class="profile-name-row"><div><h1>'+esc(profileUser.display_name)+'</h1><div class="profile-handle">@'+esc(profileUser.username)+'</div></div></div><p class="profile-bio">'+esc(profileUser.bio||'')+'</p><div class="profile-stats-row"><span><b>'+(count.count||0)+'</b> публикаций</span><span><b>'+(followers.count||0)+'</b> подписчиков</span><span><b>'+(following.count||0)+'</b> подписок</span></div><div class="profile-buttons">'+(own?'<button class="follow-btn" id="editBioBtn">Изменить описание</button>':'<button class="follow-btn '+(followed.data?'following':'')+'" id="followBtn">'+(followed.data?'Вы подписаны':'Подписаться')+'</button><a class="message-link" href="index.html">Написать</a>')+'</div>'+(own?'<div class="edit-bio hidden" id="bioEditor"><textarea id="bioText" maxlength="240" placeholder="Расскажи о себе…">'+esc(profileUser.bio||'')+'</textarea><button class="follow-btn" id="saveBio">Сохранить</button></div>':'')+'</div></div><h2 class="profile-posts-heading">Публикации</h2><div id="profilePosts" class="post-list"></div>';
if(own){$('editBioBtn').onclick=()=>$('bioEditor').classList.toggle('hidden');$('saveBio').onclick=async()=>{const r=await db.from('profiles').update({bio:$('bioText').value.trim()}).eq('id',me.id);if(r.error)toast(r.error.message);else{profileUser.bio=$('bioText').value.trim();$('bioEditor').classList.add('hidden');toast('Описание обновлено');}};}
else if(me){$('followBtn').onclick=async()=>{const exists=await db.from('follows').select('follower_id').eq('follower_id',me.id).eq('following_id',profileUser.id).maybeSingle();if(exists.error)return toast(exists.error.message);const r=exists.data?await db.from('follows').delete().eq('follower_id',me.id).eq('following_id',profileUser.id):await db.from('follows').insert({follower_id:me.id,following_id:profileUser.id});if(r.error)toast(r.error.message);else setupProfile().catch(x=>toast(x.message));};}
await loadPosts('latest',profileUser.id);
}
let initialized=false,activeView='messenger';
async function start(){
  if(!initialized){await setupFeed();initialized=true;}
  const nav=$('bottomAppNav');if(nav)nav.classList.remove('hidden');
  setView('messenger');
}
function setView(view){
  activeView=view;
  $('messenger').classList.toggle('social-hidden',view!=='messenger');
  $('feedView').classList.toggle('hidden',view!=='feed');
  $('profileView').classList.toggle('hidden',view!=='profile');
  if($('marketView'))$('marketView').classList.toggle('hidden',view!=='market');
  $('bottomAppNav').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  if(view==='feed')loadPosts(feedMode).catch(e=>toast(e.message));
  if(view==='profile')setupProfile().catch(e=>toast(e.message||'Не удалось загрузить профиль'));
}
async function openProfile(username){
  if(!initialized)await start();
  $('messenger').classList.add('social-hidden');$('feedView').classList.add('hidden');$('profileView').classList.remove('hidden');if($('marketView'))$('marketView').classList.add('hidden');
  $('bottomAppNav').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='profile'));
  activeView='profile';await setupProfile(username);
}
$('bottomAppNav').querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#profile/"]');if(!link)return;
  e.preventDefault();openProfile(decodeURIComponent(link.getAttribute('href').slice(9))).catch(x=>toast(x.message));
});
window.MelliSocial={start,setView,openProfile};
})();