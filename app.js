(() => {
  const SUPABASE_URL = 'https://tgbeezxvbeelddefqnpi.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_wwHUEh7xr1ukNHL10aSDzQ_4FeShe9O';
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);
  const state = { user:null, profile:null, chats:[], activeId:null, channel:null, presenceChannel:null, onlineUsers:new Set(), typingByChat:{}, typingTimers:{}, typingSendTimer:null, authMode:'signup', busy:false, avatarFile:null, stickerImage:null, erasing:false, eraseHistory:[] };
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const time = value => new Date(value).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  const toast = msg => { const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800); };
  const activeChat = () => state.chats.find(c=>c.id===state.activeId);
  function avatarMarkup(url, fallback){return url?'<img src="'+esc(url)+'" alt="">':esc(fallback||'M');}
  function renderMyProfile(){
    if(!state.profile)return;
    const fallback=(state.profile.display_name||'M').trim()[0]?.toUpperCase()||'M';
    $('myName').textContent=state.profile.display_name;$('myHandle').textContent='@'+state.profile.username;
    $('rightName').textContent=state.profile.display_name;$('rightHandle').textContent='@'+state.profile.username;
    $('myAvatar').innerHTML=avatarMarkup(state.profile.avatar_url,fallback);
    $('rightAvatar').innerHTML=avatarMarkup(state.profile.avatar_url,fallback);
    $('editAvatarPreview').innerHTML=avatarMarkup(state.profile.avatar_url,fallback);
  }
  function showProfileEditor(){
    if(!state.profile)return;
    $('editDisplayName').value=state.profile.display_name||'';
    $('editUsername').value=state.profile.username||'';
    $('editAvatarPreview').innerHTML=avatarMarkup(state.profile.avatar_url,(state.profile.display_name||'M')[0].toUpperCase());
    state.avatarFile=null;$('avatarFile').value='';
    $('profileModal').classList.remove('hidden');
  }
  async function uploadAvatar(file){
    if(!file)return null;
    if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Подойдут JPG, PNG, WebP или GIF.');
    if(file.size>5*1024*1024)throw new Error('Аватарка должна быть не больше 5 МБ.');
    const form=new FormData();form.append('file',file);
    const {data,error}=await db.functions.invoke('upload-avatar',{body:form});
    if(error)throw error;
    if(!data?.url)throw new Error(data?.error||'Не удалось получить ссылку на изображение.');
    return data.url;
  }
  $('myAvatar').title='Открыть настройки профиля';
  $('myAvatar').style.cursor='pointer';
  $('myAvatar').onclick=showProfileEditor;
  $('myName').style.cursor='pointer';$('myName').onclick=showProfileEditor;
  $('rightAvatar').style.cursor='pointer';$('rightAvatar').onclick=showProfileEditor;
  $('rightName').style.cursor='pointer';$('rightName').onclick=showProfileEditor;
  $('closeProfileModal').onclick=()=>$('profileModal').classList.add('hidden');
  $('avatarFile').onchange=e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(file.size>5*1024*1024){toast('Аватарка должна быть не больше 5 МБ.');e.target.value='';return;}
    state.avatarFile=file;
    const reader=new FileReader();reader.onload=()=>{$('editAvatarPreview').innerHTML='<img src="'+reader.result+'" alt="">';};reader.readAsDataURL(file);
  };
  $('saveProfileBtn').onclick=async()=>{
    if(!state.user||!state.profile)return;
    const display_name=$('editDisplayName').value.trim(),username=$('editUsername').value.trim().toLowerCase();
    if(!display_name)return toast('Напиши имя для профиля.');
    if(!/^[a-z0-9_]{3,20}$/.test(username))return toast('Ник: 3–20 символов, латиница, цифры и _.');
    const btn=$('saveProfileBtn');btn.disabled=true;btn.textContent='Сохраняю…';
    try{
      let avatar_url=state.profile.avatar_url||null;
      if(state.avatarFile)avatar_url=await uploadAvatar(state.avatarFile);
      const {data,error}=await db.from('profiles').update({display_name,username,avatar_url}).eq('id',state.user.id).select('id,username,display_name,avatar_url').single();
      if(error)throw error;
      state.profile=data;renderMyProfile();$('profileModal').classList.add('hidden');await loadChats(state.activeId);toast('Профиль обновлён! 💜');
    }catch(err){
      const message=String(err?.message||err);
      if(/duplicate key|unique constraint|profiles_username_key/i.test(message))toast('Этот ник уже занят. Придумай другой.');
      else toast(message);
    }finally{btn.disabled=false;btn.textContent='Сохранить изменения →';}
  };
  function setBusy(v){state.busy=v;$('authSubmit').disabled=v;$('authSubmit').textContent=v?'Подожди…':(state.authMode==='signup'?'Создать аккаунт →':'Войти в MELLI →');}
  function renderAuthMode(){
    const signup=state.authMode==='signup';
    $('displayNameLabel').classList.toggle('hidden',!signup);
    $('usernameLabel').classList.toggle('hidden',!signup);
    $('avatarPicker').classList.toggle('hidden',!signup);
    $('displayName').required=signup;$('username').required=signup;
    $('password').autocomplete=signup?'new-password':'current-password';
    $('password').minLength=signup?8:1;
    $('authSubmit').textContent=signup?'Создать аккаунт →':'Войти в MELLI →';
    $('authSwitch').textContent=signup?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться';
    $('authHint').textContent=signup?'После регистрации Supabase может прислать письмо для подтверждения email.':'Войди с email и паролем, которые использовала при регистрации.';
  }
  function openAuthModal(mode='signup'){$('welcomeScreen').classList.remove('hidden');state.authMode=mode;renderAuthMode();setTimeout(()=>$((mode==='signup'?'displayName':'email')).focus(),30);}
  function requireAuth(){if(state.user)return true;openAuthModal('signup');return false;}
  $('authClose').onclick=()=>$('welcomeScreen').classList.add('hidden');$('guestStartBtn').onclick=()=>openAuthModal('signup');
  $('authSwitch').onclick=()=>{state.authMode=state.authMode==='signup'?'login':'signup';renderAuthMode();};
  document.addEventListener('click',e=>{if(state.user)return;const t=e.target.closest('#newChatBtn,#attachBtn,#pickerBtn,#voiceBtn,#videoBtn,#sendBtn,#appearanceBtn');if(t){e.preventDefault();e.stopImmediatePropagation();openAuthModal('signup');}},true);
  $('messageInput').addEventListener('focus',()=>{if(!state.user){$('messageInput').blur();openAuthModal('signup');}});
  $('signupForm').addEventListener('submit',async e=>{
    e.preventDefault();if(state.busy)return;
    const email=$('email').value.trim().toLowerCase(),password=$('password').value;
    setBusy(true);
    try{
      if(state.authMode==='signup'){
        const display_name=$('displayName').value.trim(),username=$('username').value.trim().toLowerCase();
        if(!display_name||!/^[a-z0-9_]{3,20}$/.test(username)){toast('Ник: 3–20 символов, латиница, цифры и _');return;}
        const {data,error}=await db.auth.signUp({email,password,options:{data:{username,display_name}}});
        if(error)throw error;
        if(data.session){await openMessenger(data.session.user);}
        else{toast('Аккаунт создан! Проверь почту и подтверди email, затем войди.');state.authMode='login';renderAuthMode();}
      }else{
        const {data,error}=await db.auth.signInWithPassword({email,password});
        if(error)throw error;
        await openMessenger(data.user);
      }
    }catch(err){toast(readableError(err));}
    finally{setBusy(false);}
  });
  function readableError(err){
    const m=String(err?.message||err);
    if(/already registered|already exists/i.test(m))return 'Этот email уже зарегистрирован. Попробуй войти.';
    if(/username/i.test(m))return 'Этот ник уже занят или некорректен.';
    if(/invalid login credentials/i.test(m))return 'Неверный email или пароль.';
    if(/email not confirmed/i.test(m))return 'Сначала подтверди email по ссылке из письма.';
    return m;
  }
  async function openMessenger(user){
    if(!user)return;
    state.user=user;
    const {data:profile,error}=await db.from('profiles').select('id,username,display_name,avatar_url').eq('id',user.id).maybeSingle();
    if(error)throw error;
    if(!profile){toast('Профиль ещё создаётся. Если включено подтверждение email, подтверди адрес и войди снова.');return;}
    state.profile=profile;
    $('welcomeScreen').classList.add('hidden');$('messenger').classList.remove('hidden');$('guestWelcome').classList.add('hidden');$('messagesArea').classList.remove('guest-empty');
    renderMyProfile();
    await loadChats();
    if(state.channel)await db.removeChannel(state.channel);
    state.channel=db.channel('melli-messages-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'messages'},payload=>{
      const msg=payload.new||payload.old;
      if(state.chats.some(c=>c.id===msg.chat_id))loadChats(msg.chat_id);
    }).subscribe();
    setupLiveStatus();
  }
  async function loadChats(preferredId){
    const {data:members,error:mErr}=await db.from('chat_members').select('chat_id,user_id').eq('user_id',state.user.id);
    if(mErr)throw mErr;
    const ids=[...new Set((members||[]).map(x=>x.chat_id))];
    if(!ids.length){state.chats=[];state.activeId=null;renderChats();renderActive();return;}
    const {data:chats,error:cErr}=await db.from('chats').select('id,title,is_group,created_at').in('id',ids).order('created_at',{ascending:false});
    if(cErr)throw cErr;
    const {data:allMembers,error:amErr}=await db.from('chat_members').select('chat_id,user_id').in('chat_id',ids);
    if(amErr)throw amErr;
    const otherIds=[...new Set((allMembers||[]).filter(x=>x.user_id!==state.user.id).map(x=>x.user_id))];
    let profiles=[];
    if(otherIds.length){const p=await db.from('profiles').select('id,username,display_name,avatar_url').in('id',otherIds);if(p.error)throw p.error;profiles=p.data||[];}
    const {data:messages,error:mgsErr}=await db.from('messages').select('id,chat_id,author_id,content,message_type,media_path,created_at').in('chat_id',ids).order('created_at',{ascending:true}).limit(500);
    if(mgsErr)throw mgsErr;
    const mediaPaths=[...new Set((messages||[]).filter(m=>['voice','video'].includes(m.message_type)&&m.media_path&&!String(m.media_path).startsWith('http')).map(m=>m.media_path))];
    const signedMedia=new Map();
    if(mediaPaths.length){
      const {data:signedRows,error:signedError}=await db.storage.from('chat-media').createSignedUrls(mediaPaths,3600);
      if(signedError)console.warn('MELLI media signed URLs:',signedError.message);
      (signedRows||[]).forEach(item=>{if(item.path&&item.signedUrl)signedMedia.set(item.path,item.signedUrl);});
    }
    state.chats=(chats||[]).map(c=>{
      const other=(allMembers||[]).find(x=>x.chat_id===c.id&&x.user_id!==state.user.id);
      const person=profiles.find(p=>p.id===other?.user_id);
      const msgs=(messages||[]).filter(m=>m.chat_id===c.id).map(m=>({id:m.id,mine:m.author_id===state.user.id,text:m.content,media:m.media_path,mediaUrl:m.media_path&&String(m.media_path).startsWith('http')?m.media_path:(signedMedia.get(m.media_path)||null),time:time(m.created_at),createdAt:m.created_at,kind:m.message_type}));
      const last=msgs[msgs.length-1];
      return {id:c.id,userId:c.is_group?null:(other?.user_id||null),name:c.is_group?c.title:(person?.display_name||c.title||'Личный чат'),username:person?.username||'',avatar:(person?.display_name||c.title||'M')[0].toUpperCase(),avatarUrl:person?.avatar_url||null,messages:msgs,preview:last?(last.kind==='image'?'📷 Фото':last.kind==='sticker'?'◇ Стикер':last.text||'Сообщение'):'Пока нет сообщений',time:last?.time||''};
    });
    if(preferredId&&state.chats.some(c=>c.id===preferredId))state.activeId=preferredId;
    else if(!state.chats.some(c=>c.id===state.activeId))state.activeId=state.chats[0]?.id||null;
    renderChats();renderActive();
  }
  function renderChats(filter=''){
    const list=$('chatList');list.innerHTML='';
    const visible=state.chats.filter(c=>(c.name+' '+c.username).toLowerCase().includes(filter.toLowerCase()));
    $('chatCount').textContent=state.chats.length;
    if(!visible.length){list.innerHTML='<p class="empty-emoji">'+(state.chats.length?'Ничего не найдено':'Пока нет чатов. Нажми ＋ и найди собеседника по нику.')+'</p>';return;}
    visible.forEach(c=>{const el=document.createElement('div');el.className='chat-item'+(c.id===state.activeId?' active':'');el.innerHTML='<div class="avatar">'+esc(c.avatar)+'</div><div class="chat-meta"><div class="chat-meta-top"><strong>'+esc(c.name)+'</strong><span class="chat-time">'+esc(c.time)+'</span></div><div class="chat-preview">'+esc(c.preview)+'</div></div>';el.onclick=()=>{state.activeId=c.id;renderChats($('searchInput').value);renderActive();$('messenger').classList.add('chat-open');};list.appendChild(el);});
  }
  let searchTimer=null,searchSequence=0;
  function renderSearchResults(query,chatMatches,messageMatches){
    const list=$('chatList');list.innerHTML='';
    $('chatCount').textContent=String(chatMatches.length+messageMatches.length);
    const heading=document.createElement('div');heading.className='search-result-heading';heading.textContent='ЧАТЫ';list.appendChild(heading);
    chatMatches.forEach(c=>{
      const item=document.createElement('button');item.type='button';item.className='search-chat-result';
      const name=document.createElement('strong');name.textContent=c.name;
      const sub=document.createElement('span');sub.textContent=c.username?'@'+c.username:'Открыть чат';
      item.append(name,sub);item.onclick=()=>{state.activeId=c.id;renderChats();renderActive();$('messenger').classList.add('chat-open');};
      list.appendChild(item);
    });
    const msgHeading=document.createElement('div');msgHeading.className='search-result-heading';msgHeading.textContent='СООБЩЕНИЯ';list.appendChild(msgHeading);
    if(!messageMatches.length){const empty=document.createElement('p');empty.className='empty-emoji';empty.textContent='Совпадений в сообщениях не найдено';list.appendChild(empty);}
    messageMatches.forEach(hit=>{
      const c=state.chats.find(x=>x.id===hit.chat_id);if(!c)return;
      const item=document.createElement('button');item.type='button';item.className='search-message-result';
      const top=document.createElement('span');top.className='search-result-top';
      const name=document.createElement('strong');name.textContent=c.name;
      const date=document.createElement('time');date.textContent=new Date(hit.created_at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
      top.append(name,date);
      const excerpt=document.createElement('span');excerpt.className='search-result-excerpt';
      const excerptText=hit.content||'Медиа-сообщение',needle=query.toLocaleLowerCase();
      let cursor=0,lowerText=excerptText.toLocaleLowerCase(),foundAt=lowerText.indexOf(needle);
      while(foundAt!==-1){
        excerpt.appendChild(document.createTextNode(excerptText.slice(cursor,foundAt)));
        const mark=document.createElement('mark');mark.textContent=excerptText.slice(foundAt,foundAt+query.length);excerpt.appendChild(mark);
        cursor=foundAt+query.length;foundAt=lowerText.indexOf(needle,cursor);
      }
      excerpt.appendChild(document.createTextNode(excerptText.slice(cursor)));
      item.append(top,excerpt);
      item.onclick=()=>{
        state.activeId=c.id;
        if(!c.messages.some(m=>m.id===hit.id)){
          c.messages.push({id:hit.id,mine:hit.author_id===state.user.id,text:hit.content,media:hit.media_path,time:time(hit.created_at),createdAt:hit.created_at,kind:hit.message_type});
          c.messages.sort((a,b)=>new Date(a.createdAt||0)-new Date(b.createdAt||0));
        }
        renderChats();renderActive();$('messenger').classList.add('chat-open');
        requestAnimationFrame(()=>{const target=$('messages').querySelector('[data-message-id="'+CSS.escape(String(hit.id))+'"]');if(target){target.scrollIntoView({block:'center',behavior:'smooth'});target.classList.add('search-message-focus');setTimeout(()=>target.classList.remove('search-message-focus'),2200);}});
      };
      list.appendChild(item);
    });
  }
  async function searchEverywhere(raw){
    const query=raw.trim();const sequence=++searchSequence;
    $('searchClearBtn').classList.toggle('hidden',!query);
    if(!query){renderChats();return;}
    const normalized=query.toLocaleLowerCase();
    const chatMatches=state.chats.filter(c=>(c.name+' '+c.username).toLocaleLowerCase().includes(normalized));
    const ids=state.chats.map(c=>c.id);
    if(!ids.length){renderSearchResults(query,chatMatches,[]);return;}
    $('chatList').innerHTML='<p class="empty-emoji">Ищем по перепискам…</p>';
    const pattern='%'+query+'%';
    const {data,error}=await db.from('messages').select('id,chat_id,author_id,content,message_type,media_path,created_at').in('chat_id',ids).ilike('content',pattern).order('created_at',{ascending:false}).limit(100);
    if(sequence!==searchSequence)return;
    if(error){toast('Не удалось выполнить поиск: '+readableError(error));renderChats();return;}
    renderSearchResults(query,chatMatches,data||[]);
  }

  function setupLiveStatus(){
    if(state.presenceChannel)db.removeChannel(state.presenceChannel);
    const channel=db.channel('melli-live',{config:{presence:{key:state.user.id},broadcast:{self:false}}});
    channel.on('presence',{event:'sync'},()=>{
      const snapshot=channel.presenceState();
      state.onlineUsers=new Set(Object.keys(snapshot));
      updateActiveStatus();
    }).on('broadcast',{event:'typing'},({payload})=>{
      if(!payload||payload.user_id===state.user.id||!payload.chat_id)return;
      if(payload.isTyping){
        state.typingByChat[payload.chat_id]=payload.display_name||'Собеседник';
        clearTimeout(state.typingTimers[payload.chat_id]);
        state.typingTimers[payload.chat_id]=setTimeout(()=>{delete state.typingByChat[payload.chat_id];updateActiveStatus();},2600);
      }else{
        delete state.typingByChat[payload.chat_id];clearTimeout(state.typingTimers[payload.chat_id]);
      }
      updateActiveStatus();
    }).subscribe(async status=>{
      if(status==='SUBSCRIBED'){
        await channel.track({user_id:state.user.id,display_name:state.profile?.display_name||'Пользователь'});
      }
    });
    state.presenceChannel=channel;
  }
  function broadcastTyping(isTyping){
    const c=activeChat();if(!c||!state.presenceChannel)return;
    clearTimeout(state.typingSendTimer);
    state.typingSendTimer=setTimeout(()=>{
      state.presenceChannel?.send({type:'broadcast',event:'typing',payload:{chat_id:c.id,user_id:state.user.id,display_name:state.profile?.display_name,isTyping}});
    },isTyping?180:0);
  }
  function updateActiveStatus(){
    const c=activeChat();if(!c)return;
    const typing=state.typingByChat[c.id];
    const online=c.userId&&state.onlineUsers.has(c.userId);
    $('activeStatus').textContent=typing?'печатает…':(online?'● в сети':'● не в сети');
    $('activeStatus').classList.toggle('is-online',!!online&&!typing);
    $('activeStatus').classList.toggle('is-typing',!!typing);
  }
  async function showPublicProfile(user){
    if(!user)return;
    const own=user.id===state.user?.id;
    $('publicProfileAvatar').innerHTML=avatarMarkup(user.avatar_url,user.display_name?.[0]||'M');
    $('publicProfileName').textContent=user.display_name||'Пользователь';
    $('publicProfileHandle').textContent='@'+(user.username||'unknown');
    $('publicProfileStatus').textContent=own?'Это твой профиль':(state.onlineUsers.has(user.id)?'● Сейчас в сети':'● Не в сети');
    $('publicProfileMessageBtn').classList.toggle('hidden',own);
    $('publicProfileModal').classList.remove('hidden');
    $('publicProfileMessageBtn').onclick=async()=>{
      const existing=state.chats.find(c=>c.userId===user.id);
      if(existing){state.activeId=existing.id;renderChats();renderActive();$('messenger').classList.add('chat-open');}
      else{
        try{const {data,error}=await db.rpc('create_direct_chat',{target_username:user.username});if(error)throw error;await loadChats(data);$('messenger').classList.add('chat-open');}
        catch(err){toast(readableError(err));}
      }
      $('publicProfileModal').classList.add('hidden');
    };
  }
  $('publicProfileClose').onclick=()=>$('publicProfileModal').classList.add('hidden');
  $('headerPerson').onclick=()=>{
    const c=activeChat();if(!c?.userId)return;
    showPublicProfile({id:c.userId,username:c.username,display_name:c.name,avatar_url:c.avatarUrl});
  };
  $('headerPerson').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('headerPerson').click();}};

  function renderActive(){
    const c=activeChat();$('messages').innerHTML='';
    if(!c){$('activeName').textContent='Добро пожаловать в MELLI';$('activeAvatar').textContent='m';$('activeStatus').textContent='● выбери или создай чат';$('messages').innerHTML='<p class="empty-emoji">Здесь появятся ваши сообщения 💜</p>';return;}
    $('activeName').textContent=c.name;$('activeAvatar').innerHTML=avatarMarkup(c.avatarUrl,c.avatar);updateActiveStatus();
    applyChatBackground(c.id);
    c.messages.forEach(m=>{
      const row=document.createElement('div');
      row.className='message-row'+(m.mine?' mine':'')+(m.kind==='sticker'?' sticker-message':'');
      row.dataset.messageId=m.id;
      if(m.kind==='sticker'&&m.media){
        row.innerHTML='<a class="sticker-image-link" href="'+esc(m.media)+'" target="_blank" rel="noopener noreferrer" aria-label="Открыть стикер"><img class="chat-sticker" src="'+esc(m.media)+'" alt="Стикер" loading="lazy"></a><span class="message-time">'+esc(m.time)+'</span>';
      }else{
        let mediaMarkup=renderRichMessage(m.text);
        if(m.kind==='image'&&m.media)mediaMarkup='<a class="message-image-link" href="'+esc(m.media)+'" target="_blank" rel="noopener noreferrer"><img class="message-media" src="'+esc(m.media)+'" alt="Фото из чата" loading="lazy"></a>';
        else if(m.kind==='voice'&&m.mediaUrl){const bars=Array.from({length:30},(_,i)=>'<i style="--bar:'+((i*17+23)%55+25)+'%"></i>').join('');mediaMarkup='<div class="voice-player"><button class="voice-play-btn" type="button" aria-label="Воспроизвести голосовое">▶</button><div class="voice-player-main"><div class="voice-waveform">'+bars+'</div><div class="voice-player-bottom"><span class="voice-current">0:00</span><input class="voice-seek" type="range" min="0" max="1000" value="0" aria-label="Позиция воспроизведения"><span class="voice-duration">0:00</span></div></div><audio class="voice-audio" preload="metadata" src="'+esc(m.mediaUrl)+'"></audio></div>';}
        else if(m.kind==='video'&&m.mediaUrl)mediaMarkup='<div class="video-note"><video class="message-video-circle" playsinline preload="metadata" src="'+esc(m.mediaUrl)+'"></video><button class="video-note-play" type="button" aria-label="Воспроизвести видеокружок">▶</button><span class="video-note-duration">ВИДЕО</span></div>';
        else if(['voice','video'].includes(m.kind))mediaMarkup='<span class="media-unavailable">Медиа пока недоступно</span>';
        row.innerHTML='<div class="message-bubble">'+mediaMarkup+'</div><span class="message-time">'+esc(m.time)+'</span>';
      }
      $('messages').appendChild(row);
      const voicePlayer=row.querySelector('.voice-player');
      if(voicePlayer){
        const audio=voicePlayer.querySelector('.voice-audio'),play=voicePlayer.querySelector('.voice-play-btn'),seek=voicePlayer.querySelector('.voice-seek'),current=voicePlayer.querySelector('.voice-current'),duration=voicePlayer.querySelector('.voice-duration');
        const formatTime=value=>{if(!Number.isFinite(value))return '0:00';const mins=Math.floor(value/60),secs=Math.floor(value%60);return mins+':'+String(secs).padStart(2,'0');};
        const syncVoice=()=>{const total=audio.duration||0,progress=total?audio.currentTime/total:0;seek.value=String(Math.round(progress*1000));voicePlayer.style.setProperty('--played',(progress*100)+'%');current.textContent=formatTime(audio.currentTime);duration.textContent=formatTime(total);};
        play.addEventListener('click',async()=>{if(audio.paused){try{await audio.play();}catch(err){toast('Не удалось воспроизвести голосовое.');}}else audio.pause();});
        audio.addEventListener('play',()=>{play.textContent='Ⅱ';play.setAttribute('aria-label','Поставить на паузу');voicePlayer.classList.add('is-playing');});
        audio.addEventListener('pause',()=>{play.textContent='▶';play.setAttribute('aria-label','Воспроизвести голосовое');voicePlayer.classList.remove('is-playing');});
        audio.addEventListener('loadedmetadata',syncVoice);audio.addEventListener('timeupdate',syncVoice);audio.addEventListener('ended',()=>{audio.currentTime=0;syncVoice();});
        seek.addEventListener('input',()=>{if(audio.duration)audio.currentTime=(Number(seek.value)/1000)*audio.duration;});
        syncVoice();
      }
      const videoNote=row.querySelector('.video-note');
      if(videoNote){
        const video=videoNote.querySelector('video'),play=videoNote.querySelector('.video-note-play');
        const toggleVideo=async()=>{if(video.paused){try{await video.play();}catch(err){toast('Не удалось воспроизвести видеокружок.');}}else video.pause();};
        play.addEventListener('click',toggleVideo);video.addEventListener('click',toggleVideo);
        video.addEventListener('play',()=>{videoNote.classList.add('is-playing');play.textContent='Ⅱ';play.setAttribute('aria-label','Поставить на паузу');});
        video.addEventListener('pause',()=>{videoNote.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Воспроизвести видеокружок');});
        video.addEventListener('ended',()=>{video.currentTime=0;});
      }
    });
    $('messagesArea').scrollTop=$('messagesArea').scrollHeight;
  }
  async function sendText(){
    const c=activeChat(),input=$('messageInput'),content=composerText().trim();
    if(!content)return;if(!c)return toast('Сначала создай чат с собеседником.');
    $('sendBtn').disabled=true;
    const storedContent=encodeCustomEmojiMessage(content);
    const {error}=await db.from('messages').insert({chat_id:c.id,author_id:state.user.id,content:storedContent,message_type:'text'});
    $('sendBtn').disabled=false;
    if(error){toast(readableError(error));return;}
    input.innerHTML='';input.style.height='auto';await loadChats(c.id);
  }
  $('mobileBackBtn').onclick=()=>{$('messenger').classList.remove('chat-open');};
  $('sendBtn').onclick=sendText;
  $('messageInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendText();}});
  $('messageInput').addEventListener('input',e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,120)+'px';broadcastTyping(!!composerText().trim());});
  $('messageInput').addEventListener('blur',()=>broadcastTyping(false));
  $('searchInput').addEventListener('input',e=>{clearTimeout(searchTimer);const value=e.target.value;searchTimer=setTimeout(()=>searchEverywhere(value),220);});
  $('searchClearBtn').onclick=()=>{$('searchInput').value='';searchSequence++;$('searchClearBtn').classList.add('hidden');renderChats();$('searchInput').focus();};
  let selectedUser=null,registeredUsers=[];
  async function openUserPicker(){if(!requireAuth())return;$('newChatModal').classList.remove('hidden');$('userSearchInput').value='';$('registeredUsersList').innerHTML='<div class="empty-emoji">Загружаем пользователей…</div>';selectedUser=null;$('createChatBtn').disabled=true;$('createChatBtn').textContent='Выбери собеседника';try{const {data,error}=await db.from('profiles').select('id,username,display_name,avatar_url').neq('id',state.user.id).order('display_name').limit(200);if(error)throw error;registeredUsers=data||[];renderRegisteredUsers();}catch(err){$('registeredUsersList').innerHTML='<div class="empty-emoji">Не удалось загрузить пользователей.</div>';toast(readableError(err));}}
  function renderRegisteredUsers(){const q=$('userSearchInput').value.trim().toLowerCase(),list=$('registeredUsersList');list.innerHTML='';const rows=registeredUsers.filter(u=>(u.display_name||'').toLowerCase().includes(q)||(u.username||'').toLowerCase().includes(q));if(!rows.length){list.innerHTML='<div class="empty-emoji">Пользователи не найдены.</div>';return;}rows.forEach(user=>{const b=document.createElement('button');b.type='button';b.className='registered-user'+(selectedUser?.id===user.id?' selected':'');b.innerHTML='<span class="registered-user-avatar">'+avatarMarkup(user.avatar_url,(user.display_name||'M')[0])+'</span><span class="registered-user-copy"><strong>'+esc(user.display_name)+'</strong><small>@'+esc(user.username)+'</small></span><span class="registered-user-check">✓</span>';b.onclick=()=>{selectedUser=user;renderRegisteredUsers();$('createChatBtn').disabled=false;$('createChatBtn').textContent='Начать чат с '+user.display_name;};list.appendChild(b);});}
  $('newChatBtn').onclick=openUserPicker;$('userSearchInput').addEventListener('input',renderRegisteredUsers);
  $('createChatBtn').onclick=async()=>{if(!requireAuth()||!selectedUser)return;$('createChatBtn').disabled=true;try{const {data,error}=await db.rpc('create_direct_chat',{target_username:selectedUser.username});if(error)throw error;await loadChats(data);$('newChatModal').classList.add('hidden');}catch(err){toast(readableError(err));}finally{$('createChatBtn').disabled=!selectedUser;}};
  $('settingsBtn').onclick=async()=>{if(!confirm('Выйти из аккаунта MELLI?'))return;await db.auth.signOut();if(state.channel)await db.removeChannel(state.channel);if(state.presenceChannel)await db.removeChannel(state.presenceChannel);state.presenceChannel=null;state.user=null;state.profile=null;state.chats=[];state.activeId=null;$('messenger').classList.remove('hidden');$('welcomeScreen').classList.add('hidden');$('guestWelcome').classList.remove('hidden');$('messagesArea').classList.add('guest-empty');};
  async function uploadChatImage(file){
    if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Подойдут JPG, PNG, WebP или GIF.');
    if(file.size>8*1024*1024)throw new Error('Фото должно быть не больше 8 МБ.');
    const form=new FormData();form.append('file',file);
    const {data,error}=await db.functions.invoke('upload-chat-image',{body:form});
    if(error)throw error;
    if(!data?.url)throw new Error(data?.error||'Не удалось получить ссылку на фото.');
    return data.url;
  }
  $('attachBtn').onclick=()=>{if(!activeChat())return toast('Сначала открой чат.');$('attachmentInput').click();};
  $('attachmentInput').onchange=async e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    const c=activeChat();if(!c)return toast('Сначала открой чат.');
    const btn=$('attachBtn');btn.disabled=true;btn.querySelector('span').textContent='Загружаю…';
    try{
      const url=await uploadChatImage(file);
      const {error}=await db.from('messages').insert({chat_id:c.id,author_id:state.user.id,content:'Фото',message_type:'image',media_path:url});
      if(error)throw error;
      await loadChats(c.id);toast('Фото отправлено! 💜');
    }catch(err){toast(readableError(err));}
    finally{btn.disabled=false;btn.querySelector('span').textContent='Фото';}
  };
  const MEDIA_BUCKET='chat-media';
  let mediaRecorder=null,mediaStream=null,recordedChunks=[],recordedBlob=null,recordingKind=null,recordingStartedAt=0,recordingInterval=null,recordingObjectUrl=null;
  const formatDuration=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  function stopMediaTracks(){if(mediaStream){mediaStream.getTracks().forEach(track=>track.stop());mediaStream=null;}}
  function clearRecordingPreview(){
    if(recordingObjectUrl){URL.revokeObjectURL(recordingObjectUrl);recordingObjectUrl=null;}
    $('recordingVideoPreview').pause();$('recordingVideoPreview').srcObject=null;$('recordingVideoPreview').removeAttribute('src');$('recordingVideoPreview').load();$('recordingVideoPreview').controls=false;$('recordingVideoPreview').muted=true;
    $('recordingAudioPreview').pause();$('recordingAudioPreview').removeAttribute('src');$('recordingAudioPreview').load();
    $('recordingVideoPreview').classList.add('hidden');$('recordingAudioPreview').classList.add('hidden');
  }
  function closeRecording(){
    if(mediaRecorder&&mediaRecorder.state!=='inactive'){mediaRecorder.onstop=null;mediaRecorder.stop();}
    stopMediaTracks();clearInterval(recordingInterval);recordingInterval=null;$('recordingModal').classList.add('hidden');clearRecordingPreview();
    mediaRecorder=null;recordedChunks=[];recordedBlob=null;recordingKind=null;
    $('stopRecordingBtn').classList.add('hidden');$('sendRecordingBtn').classList.add('hidden');$('cancelRecordingBtn').textContent='Отмена';
  }
  function recordingMime(kind){
    const choices=kind==='video'?['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['audio/webm;codecs=opus','audio/webm','audio/mp4'];
    return choices.find(type=>MediaRecorder.isTypeSupported(type))||'';
  }
  async function beginRecording(kind){
    if(!requireAuth())return;if(!activeChat())return toast('Сначала открой чат.');
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return toast('Запись не поддерживается этим браузером. Открой актуальный Chrome или Edge.');
    if(!window.isSecureContext)return toast('Для записи нужен защищённый адрес HTTPS.');
    closeRecording();recordingKind=kind;recordedChunks=[];recordedBlob=null;
    $('recordingTitle').textContent=kind==='voice'?'Голосовое сообщение':'Видеокружок';
    $('recordingStatus').textContent='Запрашиваем доступ…';$('recordingHelp').textContent=kind==='voice'?'Говори после начала записи. Максимум — 3 минуты.':'Посмотри в камеру. Максимум — 60 секунд.';
    $('recordingTimer').textContent='00:00';$('recordingLiveIndicator').classList.remove('is-recording');
    $('recordingVideoPreview').classList.toggle('hidden',kind!=='video');$('recordingAudioPreview').classList.add('hidden');
    $('stopRecordingBtn').classList.add('hidden');$('sendRecordingBtn').classList.add('hidden');$('cancelRecordingBtn').textContent='Отмена';$('recordingModal').classList.remove('hidden');
    try{
      mediaStream=await navigator.mediaDevices.getUserMedia(kind==='voice'?{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}:{audio:{echoCancellation:true,noiseSuppression:true},video:{facingMode:'user',width:{ideal:720},height:{ideal:720},frameRate:{ideal:24,max:30}}});
      if(kind==='video'){$('recordingVideoPreview').srcObject=mediaStream;await $('recordingVideoPreview').play().catch(()=>{});}
      const mime=recordingMime(kind);mediaRecorder=new MediaRecorder(mediaStream,mime?{mimeType:mime}:undefined);
      mediaRecorder.ondataavailable=e=>{if(e.data&&e.data.size)recordedChunks.push(e.data);};
      mediaRecorder.onerror=()=>{toast('Ошибка записи. Попробуй ещё раз.');closeRecording();};
      mediaRecorder.onstop=()=>{
        recordedBlob=new Blob(recordedChunks,{type:mediaRecorder?.mimeType||mime||(kind==='voice'?'audio/webm':'video/webm')});
        stopMediaTracks();clearInterval(recordingInterval);recordingInterval=null;
        if(!recordedBlob.size){toast('Запись получилась пустой. Попробуй ещё раз.');closeRecording();return;}
        recordingObjectUrl=URL.createObjectURL(recordedBlob);
        if(kind==='voice'){$('recordingAudioPreview').src=recordingObjectUrl;$('recordingAudioPreview').classList.remove('hidden');}
        else{$('recordingVideoPreview').srcObject=null;$('recordingVideoPreview').src=recordingObjectUrl;$('recordingVideoPreview').muted=false;$('recordingVideoPreview').controls=true;$('recordingVideoPreview').classList.remove('hidden');}
        $('recordingStatus').textContent='Запись готова';$('recordingHelp').textContent='Прослушай или посмотри запись. Если всё хорошо — отправляй!';
        $('recordingLiveIndicator').classList.remove('is-recording');$('sendRecordingBtn').classList.remove('hidden');$('stopRecordingBtn').classList.add('hidden');$('cancelRecordingBtn').textContent='Удалить';
      };
      mediaRecorder.start(250);recordingStartedAt=Date.now();$('recordingStatus').textContent=kind==='voice'?'Идёт запись голоса':'Идёт запись кружка';$('recordingLiveIndicator').classList.add('is-recording');$('stopRecordingBtn').classList.remove('hidden');
      recordingInterval=setInterval(()=>{const elapsed=Math.floor((Date.now()-recordingStartedAt)/1000);$('recordingTimer').textContent=formatDuration(elapsed);if(elapsed>=(kind==='voice'?180:60)&&mediaRecorder?.state==='recording')mediaRecorder.stop();},250);
    }catch(err){
      stopMediaTracks();clearInterval(recordingInterval);recordingInterval=null;$('recordingStatus').textContent='Не удалось начать запись';
      const reason=err?.name==='NotAllowedError'?'Разреши доступ к микрофону и камере в настройках браузера.':err?.name==='NotFoundError'?'Не найдены микрофон или камера.':(err?.message||'Проверь подключение устройств.');
      $('recordingHelp').textContent=reason;toast(reason);
    }
  }
  async function uploadRecordedMedia(blob,kind,chatId){
    const ext=blob.type.includes('mp4')?'mp4':blob.type.includes('ogg')?'ogg':'webm',path=chatId+'/'+state.user.id+'/'+crypto.randomUUID()+'.'+ext;
    if(blob.size>(kind==='voice'?15:50)*1024*1024)throw new Error(kind==='voice'?'Голосовое получилось слишком большим (лимит 15 МБ).':'Видео получилось слишком большим (лимит 50 МБ).');
    const {error}=await db.storage.from(MEDIA_BUCKET).upload(path,blob,{contentType:(blob.type|| (kind==='voice'?'audio/webm':'video/webm')).split(';')[0],cacheControl:'3600',upsert:false});
    if(error)throw error;return path;
  }
  async function sendRecordedMedia(){
    const c=activeChat(),blob=recordedBlob,kind=recordingKind;if(!c||!blob)return;
    $('sendRecordingBtn').disabled=true;$('sendRecordingBtn').textContent='Загружаю…';let path=null;
    try{
      path=await uploadRecordedMedia(blob,kind,c.id);
      const {error}=await db.from('messages').insert({chat_id:c.id,author_id:state.user.id,content:kind==='voice'?'Голосовое сообщение':'Видеокружок',message_type:kind,media_path:path});
      if(error){await db.storage.from(MEDIA_BUCKET).remove([path]);throw error;}
      closeRecording();await loadChats(c.id);toast(kind==='voice'?'Голосовое отправлено! 🎙':'Кружок отправлен! ◉');
    }catch(err){toast(readableError(err));}
    finally{$('sendRecordingBtn').disabled=false;$('sendRecordingBtn').textContent='Отправить →';}
  }
  $('voiceBtn').onclick=()=>beginRecording('voice');$('videoBtn').onclick=()=>beginRecording('video');
  $('stopRecordingBtn').onclick=()=>{if(mediaRecorder?.state==='recording')mediaRecorder.stop();};
  $('sendRecordingBtn').onclick=sendRecordedMedia;$('cancelRecordingBtn').onclick=closeRecording;$('closeRecordingBtn').onclick=closeRecording;
  $('recordingModal').addEventListener('click',e=>{if(e.target===$('recordingModal'))closeRecording();});

  // Sticker studio: transparent PNG canvas, manual eraser, auto-trim and send.
  const stickerCanvas=$('artCanvas');
  const stickerCtx=stickerCanvas.getContext('2d',{willReadFrequently:true});
  const sourceCanvas=document.createElement('canvas');
  sourceCanvas.width=600;sourceCanvas.height=600;
  const sourceCtx=sourceCanvas.getContext('2d',{willReadFrequently:true});
  let originalStickerImage=null;
  function paintStickerSource(){
    sourceCtx.clearRect(0,0,600,600);
    if(!originalStickerImage)return;
    const scale=Number($('artScale').value)/100;
    const angle=Number($('artRotate').value)*Math.PI/180;
    const maxW=520*scale,maxH=520*scale;
    const ratio=Math.min(maxW/originalStickerImage.width,maxH/originalStickerImage.height);
    const w=originalStickerImage.width*ratio,h=originalStickerImage.height*ratio;
    sourceCtx.save();sourceCtx.translate(300,300);sourceCtx.rotate(angle);
    sourceCtx.drawImage(originalStickerImage,-w/2,-h/2,w,h);sourceCtx.restore();
    state.eraseHistory=[];
    drawStickerPreview();
  }
  function drawStickerPreview(){
    stickerCtx.clearRect(0,0,600,600);
    stickerCtx.drawImage(sourceCanvas,0,0);
    const caption=$('artCaption').value.trim();
    if(caption){
      stickerCtx.save();stickerCtx.font='bold 42px Manrope, sans-serif';stickerCtx.textAlign='center';stickerCtx.textBaseline='bottom';
      stickerCtx.lineWidth=7;stickerCtx.strokeStyle='rgba(40,30,55,.72)';stickerCtx.fillStyle=$('artColor').value;
      stickerCtx.strokeText(caption,300,555,540);stickerCtx.fillText(caption,300,555,540);stickerCtx.restore();
    }
  }
  function loadStickerFile(file){
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return toast('Для стикера выбери PNG, JPG или WebP.');
    if(file.size>8*1024*1024)return toast('Картинка должна быть не больше 8 МБ.');
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);originalStickerImage=img;state.stickerImage=file;paintStickerSource();$('canvasEmpty').classList.add('hidden');};
    img.onerror=()=>{URL.revokeObjectURL(url);toast('Не удалось открыть эту картинку.');};
    img.src=url;
  }
  const STICKER_META_PREFIX='__MELLI_STICKER_V1__';
  function parseStickerMeta(item){
    const raw=String(item.content||'');
    if(raw.startsWith(STICKER_META_PREFIX)){
      try{return JSON.parse(raw.slice(STICKER_META_PREFIX.length));}catch{}
    }
    return {pack:'Мои стикеры',caption:raw==='Стикер'?'':raw};
  }
  function stickerContent(pack,caption){
    return STICKER_META_PREFIX+JSON.stringify({pack,caption});
  }
  async function fetchStickerLibrary(){
    const {data,error}=await db.from('messages').select('id,content,media_path,created_at').eq('message_type','sticker').not('media_path','is',null).order('created_at',{ascending:false}).limit(500);
    if(error)throw error;
    return [...new Map((data||[]).filter(x=>x.media_path).map(x=>[x.media_path,x])).values()];
  }
  async function refreshStickerPackOptions(){
    const select=$('stickerPackSelect');if(!select)return;
    const previous=select.value;
    select.innerHTML='<option value="">Выбери пак…</option>';
    try{
      const items=await fetchStickerLibrary();
      const names=[...new Set(items.map(item=>parseStickerMeta(item).pack||'Мои стикеры'))].sort((a,b)=>a.localeCompare(b,'ru'));
      names.forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;select.appendChild(option);});
      if(names.includes(previous))select.value=previous;
    }catch(err){toast(readableError(err));}
  }
  async function openStickerPicker(){
    const c=activeChat();
    $('stickerPickerModal').classList.remove('hidden');
    const grid=$('stickerPickerGrid');grid.innerHTML='<div class="empty-emoji">Загружаю наборы…</div>';
    let unique;
    try{unique=await fetchStickerLibrary();}
    catch(error){grid.innerHTML='<div class="empty-emoji">Не удалось загрузить коллекцию.</div>';toast(readableError(error));return;}
    if(!unique.length){grid.innerHTML='<div class="empty-emoji">Пока нет стикеров. Нажми на плюс, чтобы создать первый.</div>';return;}
    const packs=new Map();
    unique.forEach(item=>{
      const meta=parseStickerMeta(item),name=(meta.pack||'Мои стикеры').trim()||'Мои стикеры';
      if(!packs.has(name))packs.set(name,[]);
      packs.get(name).push({...item,stickerMeta:meta});
    });
    grid.innerHTML='';
    [...packs.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ru')).forEach(([name,items])=>{
      const section=document.createElement('section');section.className='sticker-pack-section';
      const heading=document.createElement('h3');heading.textContent='Пак '+name;
      const stickers=document.createElement('div');stickers.className='sticker-pack-items';
      items.forEach(item=>{
        const button=document.createElement('button');button.type='button';button.className='sticker-picker-item';
        button.innerHTML='<img src="'+esc(item.media_path)+'" alt="Стикер" loading="lazy">';
        button.title=item.stickerMeta.caption||name;
        button.onclick=async()=>{
          const chat=activeChat();if(!chat){toast('Открой чат, чтобы отправить стикер.');return;}
          button.disabled=true;
          const {error:sendError}=await db.from('messages').insert({chat_id:chat.id,author_id:state.user.id,content:stickerContent(name,item.stickerMeta.caption||''),message_type:'sticker',media_path:item.media_path});
          if(sendError){button.disabled=false;toast(readableError(sendError));return;}
          $('stickerPickerModal').classList.add('hidden');await loadChats(chat.id);
        };
        stickers.appendChild(button);
      });
      section.append(heading,stickers);grid.appendChild(section);
    });
  }

  const CUSTOM_EMOJI_KEY='melli-custom-emojis-v1';
  function getCustomEmojis(){try{return JSON.parse(localStorage.getItem(CUSTOM_EMOJI_KEY)||'[]').filter(x=>x&&typeof x.url==='string'&&typeof x.id==='string');}catch{return [];}}
  function refreshCustomEmojiPacks(){
    const select=$('customEmojiPackSelect');if(!select)return;
    const previous=select.value;select.innerHTML='<option value="">Выбери пак…</option>';
    [...new Set(getCustomEmojis().map(x=>x.pack||'Мои эмодзи'))].sort((a,b)=>a.localeCompare(b,'ru')).forEach(name=>{
      const option=document.createElement('option');option.value=name;option.textContent=name;select.appendChild(option);
    });
    if([...select.options].some(o=>o.value===previous))select.value=previous;
  }
  function openStickerEditor(mode='sticker'){
    $('stickerPickerModal').classList.add('hidden');
    state.artMode=mode;
    document.querySelectorAll('.editor-tabs .tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.tab===mode));
    $('editorTitle').textContent=mode==='emoji'?'Создать свой эмодзи':'Создать стикер';
    $('artCaption').closest('label').classList.toggle('hidden',mode==='emoji');
    $('stickerPackFields').classList.toggle('hidden',mode==='emoji');
    $('customEmojiPackFields').classList.toggle('hidden',mode!=='emoji');
    $('saveArtBtn').innerHTML=mode==='emoji'?'Сохранить эмодзи <span>→</span>':'Сохранить и отправить <span>→</span>';
    $('editorModal').classList.remove('hidden');
    $('artInput').value='';$('artCaption').value='';$('artScale').value=85;$('artRotate').value=0;
    $('packName').value='';$('stickerPackSelect').value='';
    $('customEmojiPackName').value='';$('customEmojiPackSelect').value='';
    state.stickerImage=null;state.erasing=false;state.eraseHistory=[];originalStickerImage=null;
    stickerCtx.clearRect(0,0,600,600);sourceCtx.clearRect(0,0,600,600);
    $('canvasEmpty').classList.remove('hidden');$('eraserToggle').textContent='⌫ Ластик: выкл.';$('eraserToggle').classList.remove('active');
    refreshStickerPackOptions();refreshCustomEmojiPacks();
  }
  $('createStickerBtn').onclick=()=>{if(requireAuth())openStickerEditor('sticker');};
  $('createCustomEmojiBtn').onclick=()=>{if(requireAuth())openStickerEditor('emoji');};
  document.querySelectorAll('.editor-tabs .tab').forEach(tab=>tab.addEventListener('click',()=>{
    const mode=tab.dataset.tab==='emoji'?'emoji':'sticker';
    document.querySelectorAll('.editor-tabs .tab').forEach(x=>x.classList.toggle('active',x===tab));
    state.artMode=mode;$('editorTitle').textContent=mode==='emoji'?'Создать свой эмодзи':'Создать стикер';
    $('artCaption').closest('label').classList.toggle('hidden',mode==='emoji');
    $('stickerPackFields').classList.toggle('hidden',mode==='emoji');$('customEmojiPackFields').classList.toggle('hidden',mode!=='emoji');
    $('saveArtBtn').innerHTML=mode==='emoji'?'Сохранить эмодзи <span>→</span>':'Сохранить и отправить <span>→</span>';
  }));
  $('artInput').onchange=e=>loadStickerFile(e.target.files?.[0]);
  $('artScale').oninput=()=>{if(originalStickerImage)paintStickerSource();};
  $('artRotate').oninput=()=>{if(originalStickerImage)paintStickerSource();};
  $('artCaption').oninput=drawStickerPreview;
  $('artColor').oninput=drawStickerPreview;
  $('eraserToggle').onclick=()=>{
    state.erasing=!state.erasing;
    $('eraserToggle').textContent=state.erasing?'⌫ Ластик: вкл.':'⌫ Ластик: выкл.';
    $('eraserToggle').classList.toggle('active',state.erasing);
    stickerCanvas.style.cursor=state.erasing?'crosshair':'default';
    toast(state.erasing?'Проводи по картинке, чтобы стирать фон.':'Ластик выключен.');
  };
  function canvasPoint(e){const r=stickerCanvas.getBoundingClientRect();return{x:(e.clientX-r.left)*600/r.width,y:(e.clientY-r.top)*600/r.height};}
  let eraseLast=null;
  stickerCanvas.addEventListener('pointerdown',e=>{
    if(!state.erasing||!originalStickerImage)return;
    stickerCanvas.setPointerCapture(e.pointerId);
    state.eraseHistory.push(sourceCtx.getImageData(0,0,600,600));
    if(state.eraseHistory.length>8)state.eraseHistory.shift();
    eraseLast=canvasPoint(e);eraseAt(eraseLast,eraseLast);
  });
  stickerCanvas.addEventListener('pointermove',e=>{
    if(!state.erasing||!eraseLast)return;
    const p=canvasPoint(e);eraseAt(eraseLast,p);eraseLast=p;
  });
  function eraseAt(a,b){
    const radius=Number($('eraserSize').value)/2;
    sourceCtx.save();sourceCtx.globalCompositeOperation='destination-out';sourceCtx.lineCap='round';sourceCtx.lineJoin='round';sourceCtx.lineWidth=radius*2;
    sourceCtx.beginPath();sourceCtx.moveTo(a.x,a.y);sourceCtx.lineTo(b.x,b.y);sourceCtx.stroke();sourceCtx.restore();drawStickerPreview();
  }
  const finishErase=()=>{eraseLast=null;};
  stickerCanvas.addEventListener('pointerup',finishErase);stickerCanvas.addEventListener('pointercancel',finishErase);
  $('undoEraseBtn').onclick=()=>{
    const previous=state.eraseHistory.pop();
    if(!previous)return toast('Пока нечего отменять.');
    sourceCtx.putImageData(previous,0,0);drawStickerPreview();
  };
  $('autoCropBtn').onclick=()=>{
    if(!originalStickerImage)return toast('Сначала загрузи картинку.');
    const pixels=sourceCtx.getImageData(0,0,600,600).data;let minX=600,minY=600,maxX=-1,maxY=-1;
    for(let y=0;y<600;y++)for(let x=0;x<600;x++){if(pixels[(y*600+x)*4+3]>8){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}
    if(maxX<0)return toast('На холсте ничего не осталось.');
    const w=maxX-minX+1,h=maxY-minY+1,pad=24,fit=Math.min(512/(w+pad*2),512/(h+pad*2));
    const out=document.createElement('canvas');out.width=512;out.height=512;const ctx=out.getContext('2d');
    ctx.drawImage(sourceCanvas,minX,minY,w,h, (512-w*fit)/2,(512-h*fit)/2,w*fit,h*fit);
    sourceCtx.clearRect(0,0,600,600);sourceCtx.drawImage(out,0,0,600,600);
    drawStickerPreview();toast('Картинка автоматически обрезана! ✂');
  };
  $('saveArtBtn').onclick=async()=>{
    const isCustomEmoji=state.artMode==='emoji';
    const c=activeChat();if(!isCustomEmoji&&!c)return toast('Сначала открой чат.');
    if(!originalStickerImage)return toast('Сначала загрузи картинку.');
    const output=document.createElement('canvas');output.width=512;output.height=512;const ctx=output.getContext('2d');
    const pixels=sourceCtx.getImageData(0,0,600,600).data;let minX=600,minY=600,maxX=-1,maxY=-1;
    for(let y=0;y<600;y++)for(let x=0;x<600;x++){if(pixels[(y*600+x)*4+3]>8){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}
    if(maxX<0)return toast('Сначала добавь изображение и не сотри его целиком.');
    const w=maxX-minX+1,h=maxY-minY+1,scale=Math.min(440/w,440/h);
    ctx.drawImage(sourceCanvas,minX,minY,w,h,(512-w*scale)/2,(512-h*scale)/2,w*scale,h*scale);
    const caption=$('artCaption').value.trim();
    if(caption&&!isCustomEmoji){ctx.font='bold 38px Manrope, sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=7;ctx.strokeStyle='rgba(40,30,55,.75)';ctx.fillStyle=$('artColor').value;ctx.strokeText(caption,256,500,480);ctx.fillText(caption,256,500,480);}
    const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
    if(!blob)return toast('Не удалось подготовить изображение.');
    const file=new File([blob],isCustomEmoji?'melli-emoji.png':'melli-sticker.png',{type:'image/png'});
    const btn=$('saveArtBtn');btn.disabled=true;btn.textContent=isCustomEmoji?'Сохраняю…':'Отправляю…';
    try{
      const url=await uploadChatImage(file);
      if(isCustomEmoji){
        const packName=$('customEmojiPackName').value.trim(),selectedPack=$('customEmojiPackSelect').value.trim();
        if(packName&&selectedPack&&packName!==selectedPack)throw new Error('Выбери существующий пак ИЛИ укажи название нового.');
        const pack=packName||selectedPack||'Мои эмодзи';
        const list=getCustomEmojis();
        list.unshift({id:crypto.randomUUID(),url,pack,createdAt:Date.now()});
        localStorage.setItem(CUSTOM_EMOJI_KEY,JSON.stringify(list.slice(0,300)));
        $('editorModal').classList.add('hidden');openCollection('emoji');activeEmojiCategory='all';renderEmojiPicker();
        toast('Свой эмодзи сохранён! 💜');
      }else{
        const packName=$('packName').value.trim(),selectedPack=$('stickerPackSelect').value.trim();
        if(packName&&selectedPack&&packName!==selectedPack)throw new Error('Выбери существующий пак ИЛИ укажи название нового.');
        const pack=packName||selectedPack||'Мои стикеры';
        const {error}=await db.from('messages').insert({chat_id:c.id,author_id:state.user.id,content:stickerContent(pack,caption),message_type:'sticker',media_path:url});
        if(error)throw error;
        $('editorModal').classList.add('hidden');await loadChats(c.id);toast('Стикер отправлен! 💜');
      }
    }catch(err){toast(readableError(err));}
    finally{btn.disabled=false;btn.innerHTML='Сохранить и отправить <span>→</span>';}
  };
  const EMOJI_RECENT_KEY='melli-recent-emojis';
  const emojiCategories=[
    {id:'all',label:'Обычные эмодзи',icon:'☺',items:[]},
    {id:'recent',label:'Недавние',icon:'◷',items:[]},
    {id:'custom',label:'Мои эмодзи',icon:'✧',items:[]},
    {id:'smileys',label:'Смайлы',icon:'☺',items:'😀 😃 😄 😁 😆 😅 😂 🤣 🥲 ☺️ 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👻 👽 👾 🤖'.split(' ')},
    {id:'gestures',label:'Жесты',icon:'✋',items:'👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 👂 🦻 👃'.split(' ')},
    {id:'hearts',label:'Сердца',icon:'♥',items:'❤️ 🧡 💛 💚 💙 💜 🖤 🩶 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 ❣️💕 💞 💓 💗 💖 💘 💝 💟'.split(' ')},
    {id:'animals',label:'Животные',icon:'🐻',items:'🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐻‍❄️ 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐒 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🦋 🐌 🐞 🐜 🪰 🪲 🪳 🦟 🦗 🕷️ 🦂 🐢 🐍 🦎 🦖 🦕 🐙 🦑 🦐 🦞 🦀 🐡 🐠 🐟 🐬 🐳 🦈 🐊'.split(' ')},
    {id:'food',label:'Еда',icon:'🍕',items:'🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥔 🥕 🌽 🌶️ 🥒 🥬 🥦 🧄 🧅 🍄 🥜 🌰 🍞 🥐 🥨 🧀 🥚 🍳 🥞 🧇 🥓 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🌮 🌯 🫔 🥗 🍝 🍜 🍣 🍱 🥟 🍤 🍙 🍚 🍛 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 ☕ 🧋 🥤'.split(' ')},
    {id:'activities',label:'Активности',icon:'⚽',items:'⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥅 🏒 🏑 🥍 🏏 🪃 🥊 🥋 🛹 🛼 🛷 ⛸️ 🎿 🏂 🏋️ 🤸 🤺 🏇 🧘 🏄 🏊 🚴 🚵 🏆 🥇 🥈 🥉 🏅 🎖️ 🎮 🕹️ 🎲 ♟️ 🧩 🎯 🎳 🎨 🎭 🎤 🎧 🎼 🎹 🥁 🎷 🎸 🎻'.split(' ')},
    {id:'travel',label:'Путешествия',icon:'🚗',items:'🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🛵 🏍️ 🚲 🛴 🚏 🛣️ 🚦 🚥 🚧 ⚓ ⛵ 🚤 🛳️ ⛴️ 🚢 ✈️ 🛩️ 🛫 🛬 🚀 🛸 🛰️ 🌍 🌎 🌏 🌕 🌙 ⭐ 🌟 ✨ ☀️ 🌤️ ⛅ 🌈 ☁️ ⚡ ❄️ ☃️ 🔥 💧 🌊'.split(' ')},
    {id:'objects',label:'Предметы',icon:'💡',items:'💡 🔦 🕯️ 🪔 🧯 🛠️ 🔧 🔨 ⚙️ 🧰 🪛 🔩 ⚖️ 💎 🔮 🪄 🎁 🎈 🎉 🎊 🪅 🏮 🪩 📱 💻 🖥️ ⌨️ 🖱️ 🖨️ 📷 📸 🎥 📺 📻 🎙️ ⏰ ⌚ 📚 📖 ✏️ 🖊️ 📝 📌 📎 ✂️ 🔒 🔑 🔨 💰 💳 🧸 🪆 🪞 🛏️ 🚪 🪑'.split(' ')}
  ];
  let activeEmojiCategory='all';
  function getRecentEmojis(){try{return JSON.parse(localStorage.getItem(EMOJI_RECENT_KEY)||'[]').filter(x=>typeof x==='string');}catch{return [];}}
  function rememberEmoji(emoji){
    const recent=[emoji,...getRecentEmojis().filter(x=>x!==emoji)].slice(0,30);
    localStorage.setItem(EMOJI_RECENT_KEY,JSON.stringify(recent));
  }
  function customEmojiToken(item){return ':melli_'+item.id+'_'+btoa(unescape(encodeURIComponent(item.url))).replace(/=/g,'')+':';}
  const CUSTOM_EMOJI_MARKER='[[MELLI_CUSTOM_EMOJI|';
  function decodeCustomEmojiToken(token){
    const match=token.match(/^:melli_[a-zA-Z0-9-]+_([A-Za-z0-9+/]+):$/);
    if(!match)return null;
    try{return decodeURIComponent(escape(atob(match[1])));}catch{return null;}
  }
  function encodeCustomEmojiMessage(text){
    return text.replace(/:melli_[a-zA-Z0-9-]+_[A-Za-z0-9+/]+:/g,token=>{
      const url=decodeCustomEmojiToken(token);
      return url&&/^https:\/\//i.test(url)?CUSTOM_EMOJI_MARKER+encodeURIComponent(url)+']]':token;
    });
  }
  function renderRichMessage(text){
    const source=String(text||'');const marker=/\[\[MELLI_CUSTOM_EMOJI\|([^\]]+)\]\]/g;
    const token=/\:melli_[a-zA-Z0-9-]+_[A-Za-z0-9+/]+\:/g;
    let html='',last=0,match;
    const parts=[];
    while((match=marker.exec(source)))parts.push({index:match.index,end:marker.lastIndex,url:(()=>{try{return decodeURIComponent(match[1]);}catch{return '';}})()});
    while((match=token.exec(source)))parts.push({index:match.index,end:token.lastIndex,url:decodeCustomEmojiToken(match[0])||''});
    parts.sort((a,b)=>a.index-b.index);
    for(const part of parts){
      if(part.index<last)continue;
      html+=esc(source.slice(last,part.index)).replace(/\n/g,'<br>');
      if(/^https:\/\//i.test(part.url))html+='<img class="inline-custom-emoji" src="'+esc(part.url)+'" alt="Пользовательский эмодзи" loading="lazy">';
      else html+=esc(source.slice(part.index,part.end));
      last=part.end;
    }
    html+=esc(source.slice(last)).replace(/\n/g,'<br>');return html;
  }
  function composerInsertNode(node){
    const input=$('messageInput');input.focus();
    const selection=window.getSelection();let range;
    if(selection&&selection.rangeCount&&input.contains(selection.anchorNode))range=selection.getRangeAt(0);
    else{range=document.createRange();range.selectNodeContents(input);range.collapse(false);}
    range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);
    selection.removeAllRanges();selection.addRange(range);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function composerText(node=$('messageInput')){
    let out='';
    node.childNodes.forEach(child=>{
      if(child.nodeType===Node.TEXT_NODE)out+=child.nodeValue||'';
      else if(child.nodeType===Node.ELEMENT_NODE){
        if(child.matches('img[data-custom-emoji-token]'))out+=child.dataset.customEmojiToken;
        else if(child.tagName==='BR')out+='\\n';
        else{out+=composerText(child);if(child.tagName==='DIV'||child.tagName==='P')out+='\\n';}
      }
    });
    return out.replace(/\\n$/,'');
  }
  function insertCustomEmojiToken(item){
    const img=document.createElement('img');img.className='composer-custom-emoji';img.src=item.url;
    img.alt='Пользовательский эмодзи';img.contentEditable='false';img.dataset.customEmojiToken=customEmojiToken(item);
    composerInsertNode(img);$('stickerPickerModal').classList.add('hidden');
  }
  function renderEmojiPicker(){
    const query=$('emojiSearch').value.trim().toLocaleLowerCase();
    const categories=$('emojiCategories');
    categories.innerHTML='';
    const customs=getCustomEmojis(),packs=new Map();
    customs.forEach(item=>{const name=item.pack||'Мои эмодзи';if(!packs.has(name))packs.set(name,[]);packs.get(name).push(item);});
    emojiCategories.filter(c=>c.id!=='custom').forEach(category=>{
      const button=document.createElement('button');button.type='button';button.className='emoji-category'+(activeEmojiCategory===category.id?' active':'');
      button.textContent=category.icon;button.title=category.label;button.onclick=()=>{activeEmojiCategory=category.id;renderEmojiPicker();};categories.appendChild(button);
    });
    let items=[],label='';
    const grid=$('emojiPickerGrid');grid.innerHTML='';
    if(!query&&activeEmojiCategory.startsWith('pack:')){
      const name=activeEmojiCategory.slice(5),packItems=packs.get(name)||[];$('emojiSectionLabel').textContent='Пак '+name;
      if(!packItems.length){grid.innerHTML='<div class="empty-emoji">В этом паке пока нет эмодзи.</div>';return;}
      packItems.forEach(item=>{const button=document.createElement('button');button.type='button';button.className='emoji-choice custom-emoji-choice';button.title=name;button.innerHTML='<img src="'+esc(item.url)+'" alt="Свой эмодзи" loading="lazy">';button.onclick=()=>insertCustomEmojiToken(item);grid.appendChild(button);});return;
    }
    if(query){
      items=emojiCategories.filter(c=>c.id!=='recent'&&c.id!=='custom').flatMap(c=>c.items);
      label='Результаты поиска';
    }else{
      const selected=emojiCategories.find(c=>c.id===activeEmojiCategory)||emojiCategories[0];
      items=selected.id==='recent'?getRecentEmojis():selected.id==='all'?emojiCategories.filter(c=>!['recent','custom','all'].includes(c.id)).flatMap(c=>c.items):selected.items;
      label=selected.id==='all'?'Все эмодзи':selected.label;
    }
    $('emojiSectionLabel').textContent=label;
    if(!query&&activeEmojiCategory==='all'&&customs.length){
      [...packs.entries()].forEach(([name,packItems])=>{
        const title=document.createElement('div');title.className='custom-emoji-pack-title';title.textContent='Пак '+name;grid.appendChild(title);
        packItems.forEach(item=>{const button=document.createElement('button');button.type='button';button.className='emoji-choice custom-emoji-choice';button.title='Пак '+name;button.innerHTML='<img src="'+esc(item.url)+'" alt="Эмодзи из пака '+esc(name)+'" loading="lazy">';button.onclick=()=>insertCustomEmojiToken(item);grid.appendChild(button);});
      });
      const ordinaryTitle=document.createElement('div');ordinaryTitle.className='custom-emoji-pack-title ordinary-emoji-title';ordinaryTitle.textContent='Обычные эмодзи';grid.appendChild(ordinaryTitle);
    }
    const unique=[...new Set(items)];
    const shown=query?unique.filter(x=>x.includes(query)):unique;
    if(!shown.length&&!customs.length){grid.innerHTML='<div class="empty-emoji">Ничего не найдено</div>';return;}
    shown.forEach(emoji=>{
      const button=document.createElement('button');button.type='button';button.className='emoji-choice';button.textContent=emoji;button.title=emoji;
      button.onclick=()=>{
        composerInsertNode(document.createTextNode(emoji));
        rememberEmoji(emoji);$('stickerPickerModal').classList.add('hidden');
      };
      grid.appendChild(button);
    });
  }
  $('pickerBtn').onclick=()=>openCollection('emoji');
  function openCollection(tab='emoji'){if(!requireAuth())return;$('stickerPickerModal').classList.remove('hidden');switchCollectionTab(tab);}
  function switchCollectionTab(tab){document.querySelectorAll('.picker-tab').forEach(b=>b.classList.toggle('active',b.dataset.pickerTab===tab));$('emojiPane').classList.toggle('hidden',tab!=='emoji');$('stickerPane').classList.toggle('hidden',tab!=='sticker');if(tab==='sticker')openStickerPicker();else{$('emojiSearch').value='';activeEmojiCategory='all';renderEmojiPicker();}}
  document.querySelectorAll('.picker-tab').forEach(b=>b.onclick=()=>{if(!b.disabled)switchCollectionTab(b.dataset.pickerTab);});
  $('emojiSearch').addEventListener('input',renderEmojiPicker);
  // Appearance preferences are local to this browser; no database changes needed.
  const THEME_KEY='melli-theme';
  const BG_KEY='melli-chat-backgrounds';
  function readChatBackgrounds(){try{return JSON.parse(localStorage.getItem(BG_KEY)||'{}');}catch{return {};}}
  function applyTheme(){
    const dark=localStorage.getItem(THEME_KEY)!=='light';
    document.body.dataset.theme=dark?'dark':'light';
    $('themeToggleBtn').textContent=dark?'☀':'☾';$('themeToggleBtn').title=dark?'Включить светлую тему':'Включить тёмную тему';
    const chat=activeChat();
    if(chat)applyChatBackground(chat.id);
  }
  function applyChatBackground(chatId){
    if(!chatId)return;
    const saved=readChatBackgrounds()[chatId];
    const color=typeof saved==='string'?saved:(saved?.color||'');
    const image=typeof saved==='object'&&saved?saved.image||'':'';
    const area=$('messagesArea');
    const dark=document.body.dataset.theme==='dark';
    area.style.backgroundColor=color||'';
    area.style.backgroundImage=image
      ? (dark
        ? 'linear-gradient(rgba(23,21,32,.78),rgba(23,21,32,.78)),url("'+image+'")'
        : 'linear-gradient(rgba(255,255,255,.62),rgba(255,255,255,.62)),url("'+image+'")')
      : '';
    area.style.backgroundSize=image?'cover':'';
    area.style.backgroundPosition=image?'center center':'';
    area.style.backgroundRepeat=image?'no-repeat':'';
  }
  function saveChatBackground(color,image){
    const c=activeChat();if(!c)return toast('Сначала открой чат.');
    const backgrounds=readChatBackgrounds();
    const previous=backgrounds[c.id];
    const oldImage=typeof previous==='object'&&previous?previous.image||'':'';
    const next={color:color??(typeof previous==='string'?previous:previous?.color||''),image:image===undefined?oldImage:image};
    if(!next.color&&!next.image)delete backgrounds[c.id];else backgrounds[c.id]=next;
    try{localStorage.setItem(BG_KEY,JSON.stringify(backgrounds));applyChatBackground(c.id);}
    catch{toast('Не удалось сохранить фон: изображение слишком большое. Попробуй другое.');}
  }
  $('chatBgImageInput').onchange=e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return toast('Выбери PNG, JPG или WebP.');
    if(file.size>8*1024*1024)return toast('Фон должен быть не больше 8 МБ.');
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        const scale=Math.min(1,1400/Math.max(img.width,img.height));
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        saveChatBackground('',canvas.toDataURL('image/jpeg',0.78));
        toast('Фон чата обновлён! 💜');
      };
      img.onerror=()=>toast('Не удалось открыть это изображение.');
      img.src=reader.result;
    };
    reader.onerror=()=>toast('Не удалось прочитать файл.');
    reader.readAsDataURL(file);
  };
  $('themeToggleBtn').onclick=()=>{const next=document.body.dataset.theme==='dark'?'light':'dark';localStorage.setItem(THEME_KEY,next);applyTheme();};
  $('appearanceBtn').onclick=()=>{if(!requireAuth())return;if(!activeChat())return toast('Сначала открой чат.');applyTheme();$('appearanceModal').classList.remove('hidden');};
  document.querySelectorAll('[data-chat-bg]').forEach(button=>button.onclick=()=>saveChatBackground(button.dataset.chatBg,''));
  $('customChatBg').oninput=e=>saveChatBackground(e.target.value,'');
  $('resetChatBg').onclick=()=>saveChatBackground('');
  applyTheme();
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).classList.add('hidden'));
  document.querySelectorAll('.modal-backdrop').forEach(b=>b.addEventListener('click',e=>{if(e.target===b)b.classList.add('hidden');}));
  db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT')return;if(session?.user&&!state.user)setTimeout(()=>{if(!state.user)openMessenger(session.user).catch(err=>toast(readableError(err)));},0);});
  (async()=>{renderAuthMode();applyTheme();const {data,error}=await db.auth.getSession();if(error){toast(error.message);return;}if(data.session)try{await openMessenger(data.session.user);}catch(err){toast(readableError(err));}else{$('messenger').classList.remove('hidden');$('welcomeScreen').classList.add('hidden');$('guestWelcome').classList.remove('hidden');$('messagesArea').classList.add('guest-empty');}})();
})();