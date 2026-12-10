/* SSS — Somebody, Somewhere, Something.
   A small, offline-first social feed: posts, photos, voice notes and DMs. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const POSTS_KEY = 'sss_posts_v3';
  const DMS_KEY = 'sss_dms_v3';
  const USER = { name: 'You', handle: 'you', initial: 'Y', place: 'President University' };

  const icon = {
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"></path><circle cx="12" cy="10" r="2.4"></circle></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-3.6A8 8 0 1 1 21 12Z"></path></svg>',
    repost: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4M7 22l-4-4 4-4M21 6H9a4 4 0 0 0-4 4v1M3 18h12a4 4 0 0 0 4-4v-1"></path></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z"></path></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4Z"></path></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.6"></circle><circle cx="6" cy="12" r="2.6"></circle><circle cx="18" cy="19" r="2.6"></circle><path d="M8.3 10.8 15.7 6.4M8.3 13.2l7.4 4.4"></path></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"></path></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M3.4 20.4 21.2 12.4 3.4 3.6 3.4 10.1 15.2 12 3.4 13.9Z"></path></svg>'
  };

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { toast('Storage is full — remove a photo or voice note.'); }
  }

  /* ---------------- seed data ---------------- */
  const seedPosts = [
    {
      id: 'p1', name: 'Ayu Prameswari', handle: 'ayu.p', initial: 'A', color: '#d00000',
      place: 'Canteen · 2nd floor · 120 m', time: '2m',
      text: 'The good iced tea is back at the 2nd floor canteen. If you were waiting for a sign, this is it.',
      visual: 'linear-gradient(135deg,#d00000,#ff8a5c)', visualLabel: 'Canteen, 2nd floor · just now',
      likes: 24, liked: false, reposts: 3, saved: false,
      comments: [
        { name: 'Rian', handle: 'rian', text: 'On my way.', time: '1m' },
        { name: 'Mira', handle: 'miraa', text: 'Finally.', time: '1m' }
      ]
    },
    {
      id: 'p2', name: 'Rian Saputra', handle: 'rian', initial: 'R', color: '#1f2937',
      place: 'Library · 3rd floor · 300 m', time: '12m',
      text: 'Quiet floor is actually quiet today. Third row by the window is free — bring your charger.',
      likes: 11, liked: false, reposts: 1, saved: false,
      comments: [{ name: 'Ayu', handle: 'ayu.p', text: 'Claiming that seat after class.', time: '8m' }]
    },
    {
      id: 'p3', name: 'Mira Larasati', handle: 'miraa', initial: 'M', color: '#b7791f',
      place: 'Dorm B · lobby · 450 m', time: '28m',
      text: 'Someone left a black umbrella in the lobby. It is on the bench near the lift — I gave it to security.',
      visual: 'linear-gradient(135deg,#1f2937,#6b7280)', visualLabel: 'Dorm B lobby · a few minutes ago',
      likes: 8, liked: false, reposts: 0, saved: false,
      comments: []
    },
    {
      id: 'p4', name: 'SSS', handle: 'sss', initial: 'S', color: '#d00000',
      place: 'Somewhere · right now', time: '1h',
      text: 'This is the point: somebody nearby knows something you need right now. Post what you know, tag where you are, and let the right person find it.',
      likes: 42, liked: false, reposts: 7, saved: false,
      comments: [{ name: 'You', handle: 'you', text: 'Got it.', time: '40m' }]
    }
  ];

  const seedDms = [
    {
      id: 'ayu', name: 'Ayu Prameswari', handle: '@ayu.p', initial: 'A', color: '#d00000', unread: 1,
      messages: [
        { from: 'them', type: 'text', text: 'Are you going to the canteen later?', time: '09:12' },
        { from: 'them', type: 'text', text: 'The iced tea is back.', time: '09:13' },
        { from: 'me', type: 'text', text: 'Yes — after this class.', time: '09:15' }
      ]
    },
    {
      id: 'rian', name: 'Rian Saputra', handle: '@rian', initial: 'R', color: '#1f2937', unread: 0,
      messages: [
        { from: 'me', type: 'text', text: 'Is the third row still free?', time: '08:44' },
        { from: 'them', type: 'text', text: 'Yep. I saved it with my bag.', time: '08:45' }
      ]
    },
    {
      id: 'mira', name: 'Mira Larasati', handle: '@miraa', initial: 'M', color: '#b7791f', unread: 0,
      messages: [
        { from: 'them', type: 'text', text: 'Thanks for the umbrella tip.', time: 'Yesterday' }
      ]
    }
  ];

  let posts = load(POSTS_KEY, null);
  if (!Array.isArray(posts)) { posts = seedPosts; save(POSTS_KEY, posts); }
  let dms = load(DMS_KEY, null);
  if (!Array.isArray(dms)) { dms = seedDms; save(DMS_KEY, dms); }

  const state = {
    view: 'home', tab: 'for', commentsPostId: null, chatId: null,
    pendingPhoto: null, pendingVoice: null,
    includeLocation: true
  };

  /* ---------------- helpers ---------------- */
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function postById(id) { return posts.find((p) => p.id === id); }
  function convoById(id) { return dms.find((c) => c.id === id); }
  function countLabel(n) { return n > 0 ? String(n) : ''; }

  function postHTML(post) {
    const media = post.image
      ? `<img class="post__photo" src="${esc(post.image)}" alt="Post photo">`
      : (post.visual
        ? `<div class="post__visual" style="background:${esc(post.visual)}"><span>${esc(post.visualLabel || '')}</span></div>`
        : '');
    const voice = post.voice
      ? `<div class="voice">${icon.mic}<audio controls src="${esc(post.voice)}"></audio></div>`
      : '';
    return `
      <article class="post" data-post-id="${esc(post.id)}">
        <div class="avatar" style="${post.color ? `background:${esc(post.color)};color:#fff;border-color:${esc(post.color)}` : ''}">${esc(post.initial || post.name.slice(0, 1))}</div>
        <div class="post__body">
          <div class="post__meta">
            <span class="post__name">${esc(post.name)}</span>
            <span class="post__handle">@${esc(post.handle)}</span>
            <span class="post__time">· ${esc(post.time)}</span>
          </div>
          <div class="post__place">${icon.pin}<span>${esc(post.place)}</span></div>
          <div class="post__text">${esc(post.text)}</div>
          ${media}${voice}
          <div class="post__actions">
            <button class="act" data-act="comment" data-id="${esc(post.id)}">${icon.comment}<span>${countLabel(post.comments.length)}</span></button>
            <button class="act" data-act="repost" data-id="${esc(post.id)}">${icon.repost}<span>${countLabel(post.reposts)}</span></button>
            <button class="act ${post.liked ? 'is-on' : ''}" data-act="like" data-id="${esc(post.id)}">${icon.heart}<span>${countLabel(post.likes)}</span></button>
            <button class="act" data-act="share" data-id="${esc(post.id)}">${icon.share}</button>
            <button class="act act--save ${post.saved ? 'is-on' : ''}" data-act="save" data-id="${esc(post.id)}">${icon.save}</button>
          </div>
        </div>
      </article>`;
  }

  function renderFeed() {
    const list = state.tab === 'near'
      ? posts.filter((p) => /University|Library|Canteen|Dorm|Faculty|m\b/.test(p.place))
      : posts;
    const target = $('#feedList');
    target.innerHTML = list.length ? list.map(postHTML).join('') : '<div class="empty">Nothing here yet. Be the first person to post what you know.</div>';
  }

  function renderProfile() {
    const mine = posts.filter((p) => p.handle === USER.handle);
    $('#statPosts').textContent = mine.length;
    $('#profileFeed').innerHTML = mine.length
      ? mine.map(postHTML).join('')
      : '<div class="empty">Your posts will appear here.</div>';
  }

  /* ---------------- post actions ---------------- */
  function sharePost(post) {
    const text = `${post.name} (@${post.handle}) on SSS:\n${post.text}\n${post.place}`;
    if (window.SssNative && typeof window.SssNative.share === 'function') {
      window.SssNative.share(text);
      return;
    }
    if (navigator.share) {
      navigator.share({ title: 'SSS', text }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard.')).catch(() => {});
    } else {
      toast('Sharing is not available here.');
    }
  }

  document.addEventListener('click', (event) => {
    const act = event.target.closest('[data-act]');
    if (act) {
      const post = postById(act.dataset.id);
      if (!post) return;
      const action = act.dataset.act;
      if (action === 'like') {
        post.liked = !post.liked;
        post.likes += post.liked ? 1 : -1;
        save(POSTS_KEY, posts);
        renderFeed(); renderProfile();
        return;
      }
      if (action === 'save') {
        post.saved = !post.saved;
        save(POSTS_KEY, posts);
        renderFeed(); renderProfile();
        toast(post.saved ? 'Saved.' : 'Removed from saved.');
        return;
      }
      if (action === 'repost') {
        post.reposts += 1;
        save(POSTS_KEY, posts);
        renderFeed(); renderProfile();
        toast('Reposted to your followers.');
        return;
      }
      if (action === 'comment') {
        openComments(post.id);
        return;
      }
      if (action === 'share') {
        sharePost(post);
        return;
      }
    }

    const convo = event.target.closest('[data-convo]');
    if (convo) openChat(convo.dataset.convo);
  });

  /* ---------------- comments ---------------- */
  function openComments(id) {
    state.commentsPostId = id;
    renderComments();
    $('#commentsModal').classList.remove('hidden');
  }

  function renderComments() {
    const post = postById(state.commentsPostId);
    if (!post) return;
    $('#commentsList').innerHTML = post.comments.length
      ? post.comments.map((c) => `
          <div class="comment">
            <div class="avatar avatar--sm">${esc(c.name.slice(0, 1))}</div>
            <div class="comment__copy">
              <div class="comment__name">${esc(c.name)} <span class="post__handle">@${esc(c.handle)}</span></div>
              <div class="comment__text">${esc(c.text)}</div>
              <div class="comment__time">${esc(c.time)}</div>
            </div>
          </div>`).join('')
      : '<div class="empty">No comments yet. Ask something.</div>';
  }

  function addComment() {
    const input = $('#commentInput');
    const text = input.value.trim();
    if (!text || !state.commentsPostId) return;
    const post = postById(state.commentsPostId);
    post.comments.push({ name: USER.name, handle: USER.handle, text, time: 'now' });
    input.value = '';
    save(POSTS_KEY, posts);
    renderComments(); renderFeed(); renderProfile();
  }

  /* ---------------- compose ---------------- */
  function openCompose() {
    state.pendingPhoto = null;
    state.pendingVoice = null;
    state.includeLocation = true;
    $('#composeText').value = '';
    $('#composePhotoPreview').classList.add('hidden');
    $('#composePhotoPreview').innerHTML = '';
    $('#composeVoicePreview').classList.add('hidden');
    $('#composeVoicePreview').innerHTML = '';
    $('#locationLabel').textContent = USER.place;
    $('#locationBtn').classList.add('is-on');
    updatePostButton();
    $('#composeModal').classList.remove('hidden');
    setTimeout(() => $('#composeText').focus(), 120);
  }

  function closeCompose() {
    $('#composeModal').classList.add('hidden');
    if (recorder && recorder.state === 'recording') stopRecording();
  }

  function updatePostButton() {
    const hasText = $('#composeText').value.trim().length > 0;
    $('#composePost').disabled = !(hasText || state.pendingPhoto || state.pendingVoice);
  }

  function createPost() {
    const text = $('#composeText').value.trim();
    if (!text && !state.pendingPhoto && !state.pendingVoice) return;
    const post = {
      id: uid(), name: USER.name, handle: USER.handle, initial: USER.initial, color: '#d00000',
      place: state.includeLocation ? `${USER.place} · right now` : 'Somewhere · right now',
      time: 'now', text: text || (state.pendingPhoto ? 'Photo' : 'Voice note'),
      image: state.pendingPhoto || null,
      voice: state.pendingVoice || null,
      likes: 0, liked: false, reposts: 0, saved: false, comments: []
    };
    posts.unshift(post);
    save(POSTS_KEY, posts);
    closeCompose();
    state.tab = 'for';
    showView('home');
    renderFeed(); renderProfile();
    toast('Posted to SSS.');
  }

  /* ---------------- photo ---------------- */
  function compressImage(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1000;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => toast('That image could not be read.');
      img.src = reader.result;
    };
    reader.onerror = () => toast('That image could not be read.');
    reader.readAsDataURL(file);
  }

  function handlePhotoFile(file, target) {
    if (!file) return;
    compressImage(file, (data) => {
      if (target === 'post') {
        state.pendingPhoto = data;
        const preview = $('#composePhotoPreview');
        preview.innerHTML = `<img src="${data}" alt="Selected photo"><button class="textbtn" id="removePhoto">Remove photo</button>`;
        preview.classList.remove('hidden');
        $('#removePhoto').onclick = () => {
          state.pendingPhoto = null;
          preview.classList.add('hidden');
          preview.innerHTML = '';
          updatePostButton();
        };
        updatePostButton();
      } else if (state.chatId) {
        sendChat({ type: 'image', image: data, text: 'Photo' });
      }
    });
  }

  /* ---------------- voice ---------------- */
  let recorder = null;
  let recChunks = [];
  let recStream = null;
  let recTarget = null;
  let recTimer = null;
  let recSeconds = 0;

  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function setRecUI(active, seconds) {
    const label = $('#voiceLabel');
    const btn = $('#voiceBtn');
    if (label) label.textContent = active ? `Stop ${seconds}s` : 'Voice';
    if (btn) btn.classList.toggle('is-recording', active);
    const mic = $('#chatMic');
    if (mic) mic.classList.toggle('is-recording', active);
  }

  async function toggleRecording(target) {
    if (recorder && recorder.state === 'recording') {
      stopRecording();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast('Voice recording is not available here.');
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      recorder = new MediaRecorder(recStream, mime ? { mimeType: mime } : undefined);
      recChunks = [];
      recTarget = target;
      recSeconds = 0;
      setRecUI(true, 0);
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) recChunks.push(e.data); };
      recorder.onstop = async () => {
        clearInterval(recTimer);
        setRecUI(false, 0);
        try {
          const blob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
          const data = await blobToDataURL(blob);
          if (recTarget === 'post') {
            state.pendingVoice = data;
            const preview = $('#composeVoicePreview');
            preview.innerHTML = `<audio controls src="${data}"></audio><button class="textbtn" id="removeVoice">Remove voice note</button>`;
            preview.classList.remove('hidden');
            $('#removeVoice').onclick = () => {
              state.pendingVoice = null;
              preview.classList.add('hidden');
              preview.innerHTML = '';
              updatePostButton();
            };
            updatePostButton();
          } else if (state.chatId) {
            sendChat({ type: 'voice', voice: data, text: 'Voice note' });
          }
        } catch (e) { toast('Could not save the voice note.'); }
        if (recStream) recStream.getTracks().forEach((t) => t.stop());
        recStream = null;
        recorder = null;
      };
      recorder.start();
      recTimer = setInterval(() => {
        recSeconds += 1;
        setRecUI(true, recSeconds);
        if (recSeconds >= 30) stopRecording();
      }, 1000);
    } catch (e) {
      toast('Allow microphone access to record a voice note.');
    }
  }

  function stopRecording() {
    if (recorder && recorder.state === 'recording') recorder.stop();
  }

  /* ---------------- chat ---------------- */
  function openChat(id) {
    const convo = convoById(id);
    if (!convo) return;
    state.chatId = id;
    convo.unread = 0;
    save(DMS_KEY, dms);
    $('#chatAvatar').textContent = convo.initial;
    $('#chatAvatar').style.background = convo.color;
    $('#chatAvatar').style.color = '#fff';
    $('#chatAvatar').style.borderColor = convo.color;
    $('#chatName').textContent = convo.name;
    renderChat();
    showView('chat');
  }

  function renderChat() {
    const convo = convoById(state.chatId);
    if (!convo) return;
    const body = $('#chatBody');
    body.innerHTML = convo.messages.map((m) => {
      const mine = m.from === 'me';
      let content = '';
      if (m.type === 'voice') content = `<audio controls src="${esc(m.voice)}"></audio>`;
      else if (m.type === 'image') content = `<img src="${esc(m.image)}" alt="Photo" style="max-width:100%;border-radius:12px;display:block">`;
      else content = `<span>${esc(m.text)}</span>`;
      return `<div class="msg msg--${mine ? 'me' : 'them'}"><div class="msg__bubble">${content}<div class="msg__time">${esc(m.time)}</div></div></div>`;
    }).join('');
    body.scrollTop = body.scrollHeight;
  }

  function sendChat(payload) {
    const convo = convoById(state.chatId);
    if (!convo) return;
    convo.messages.push({ from: 'me', ...payload, time: now() });
    save(DMS_KEY, dms);
    renderChat();
    renderConvos();
    if (payload.type === 'text') {
      setTimeout(() => {
        const reply = ['Got it.', 'Okay — see you there.', 'Thanks for the heads up.'][Math.floor(Math.random() * 3)];
        convo.messages.push({ from: 'them', type: 'text', text: reply, time: now() });
        save(DMS_KEY, dms);
        if (state.view === 'chat' && state.chatId === convo.id) renderChat();
      }, 900);
    }
  }

  function sendChatText() {
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendChat({ type: 'text', text });
  }

  function renderConvos() {
    $('#convoList').innerHTML = dms.map((c) => {
      const last = c.messages[c.messages.length - 1];
      const preview = !last ? 'Start a conversation'
        : last.type === 'voice' ? 'Voice note' : last.type === 'image' ? 'Photo' : last.text;
      return `<div class="convo" data-convo="${esc(c.id)}">
        <div class="avatar" style="background:${esc(c.color)};color:#fff;border-color:${esc(c.color)}">${esc(c.initial)}</div>
        <div class="convo__copy">
          <div class="convo__top"><span class="convo__name">${esc(c.name)}</span><span class="convo__time">${esc(last ? last.time : '')}</span></div>
          <div class="convo__preview">${esc(preview)}</div>
        </div>
        ${c.unread ? '<i class="convo__unread"></i>' : ''}
      </div>`;
    }).join('');
  }

  /* ---------------- explore ---------------- */
  const trends = [
    { tag: '#IcedTea', meta: 'Canteen · 24 posts' },
    { tag: '#LibrarySeat', meta: 'Library · 18 posts' },
    { tag: '#LostAndFound', meta: 'Dorm B · 12 posts' },
    { tag: '#FreeFood', meta: 'Faculty · 9 posts' }
  ];
  const people = [
    { name: 'Ayu Prameswari', handle: '@ayu.p', initial: 'A', color: '#d00000', note: 'Canteen correspondent' },
    { name: 'Rian Saputra', handle: '@rian', initial: 'R', color: '#1f2937', note: 'Library floor watcher' },
    { name: 'Mira Larasati', handle: '@miraa', initial: 'M', color: '#b7791f', note: 'Dorm B noticeboard' }
  ];

  function renderExplore(query = '') {
    const q = query.toLowerCase().trim();
    const list = trends.filter((t) => !q || t.tag.toLowerCase().includes(q) || t.meta.toLowerCase().includes(q));
    $('#trendList').innerHTML = list.length ? list.map((t) => `
      <button class="trend" data-trend="${esc(t.tag)}">
        <div class="trend__label">Trending near you</div>
        <div class="trend__tag">${esc(t.tag)}</div>
        <div class="trend__meta">${esc(t.meta)}</div>
      </button>`).join('') : '<div class="empty">No trends match that search.</div>';
    const ppl = people.filter((p) => !q || p.name.toLowerCase().includes(q) || p.handle.toLowerCase().includes(q));
    $('#peopleList').innerHTML = ppl.length ? ppl.map((p) => `
      <div class="person">
        <div class="avatar" style="background:${esc(p.color)};color:#fff;border-color:${esc(p.color)}">${esc(p.initial)}</div>
        <div class="person__copy"><div class="person__name">${esc(p.name)}</div><div class="person__handle">${esc(p.handle)} · ${esc(p.note)}</div></div>
        <button class="btn btn--outline" data-follow="${esc(p.handle)}">Follow</button>
      </div>`).join('') : '<div class="empty">No people match that search.</div>';
  }

  /* ---------------- navigation ---------------- */
  const views = { home: '#viewHome', explore: '#viewExplore', messages: '#viewMessages', chat: '#viewChat', profile: '#viewProfile' };

  function showView(name) {
    state.view = name;
    Object.entries(views).forEach(([key, sel]) => $(sel).classList.toggle('hidden', key !== name));
    $('#feedHead').classList.toggle('hidden', name !== 'home');
    $$('.navbtn[data-nav]').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.nav === name || (name === 'chat' && btn.dataset.nav === 'messages')));
    if (name === 'home') { renderFeed(); }
    if (name === 'messages') renderConvos();
    if (name === 'profile') renderProfile();
    if (name === 'explore') renderExplore($('#exploreSearch').value);
    window.scrollTo(0, 0);
  }

  /* ---------------- events ---------------- */
  $$('#tabs .tab').forEach((tab) => tab.addEventListener('click', () => {
    state.tab = tab.dataset.tab;
    $$('#tabs .tab').forEach((t) => t.classList.toggle('is-active', t === tab));
    renderFeed();
  }));

  $$('.navbtn[data-nav]').forEach((btn) => btn.addEventListener('click', () => {
    showView(btn.dataset.nav);
  }));

  $('#composeBtn').addEventListener('click', openCompose);
  $('#composeCancel').addEventListener('click', closeCompose);
  $('#composePost').addEventListener('click', createPost);
  $('#composeText').addEventListener('input', updatePostButton);

  $('#photoBtn').addEventListener('click', () => $('#photoInput').click());
  $('#photoInput').addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0], 'post');
    e.target.value = '';
  });

  $('#voiceBtn').addEventListener('click', () => toggleRecording('post'));
  $('#locationBtn').addEventListener('click', () => {
    state.includeLocation = !state.includeLocation;
    $('#locationBtn').classList.toggle('is-on', state.includeLocation);
    $('#locationLabel').textContent = state.includeLocation ? USER.place : 'Add location';
  });

  $('#commentsClose').addEventListener('click', () => $('#commentsModal').classList.add('hidden'));
  $('#commentSend').addEventListener('click', addComment);
  $('#commentInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addComment(); });

  [ '#composeModal', '#commentsModal' ].forEach((sel) => {
    $(sel).addEventListener('click', (e) => {
      if (e.target === $(sel)) {
        if (sel === '#commentsModal') $(sel).classList.add('hidden');
        else closeCompose();
      }
    });
  });

  $('#chatBack').addEventListener('click', () => { state.chatId = null; showView('messages'); });
  $('#chatSend').addEventListener('click', sendChatText);
  $('#chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatText(); });
  $('#chatMic').addEventListener('click', () => toggleRecording('chat'));
  $('#chatPhotoBtn').addEventListener('click', () => $('#chatPhotoInput').click());
  $('#chatPhotoInput').addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0], 'chat');
    e.target.value = '';
  });

  $('#newMessageBtn').addEventListener('click', () => { showView('explore'); toast('Pick someone who knows something nearby.'); });
  $('#editProfileBtn').addEventListener('click', () => toast('Profile editing is coming next.'));

  $('#searchBtn').addEventListener('click', () => { showView('explore'); setTimeout(() => $('#exploreSearch').focus(), 120); });
  $('#exploreSearch').addEventListener('input', (e) => renderExplore(e.target.value));
  $('#trendList').addEventListener('click', (e) => {
    const trend = e.target.closest('[data-trend]');
    if (!trend) return;
    $('#exploreSearch').value = trend.dataset.trend;
    renderExplore(trend.dataset.trend);
  });
  $('#peopleList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-follow]');
    if (!btn) return;
    btn.textContent = btn.textContent === 'Follow' ? 'Following' : 'Follow';
    btn.classList.toggle('is-following', btn.textContent === 'Following');
  });

  /* ---------------- native shortcuts ---------------- */
  window.SssRoute = function (route) {
    route = String(route || '').toLowerCase();
    if (route === 'compose') { openCompose(); return; }
    if (route === 'messages' || route === 'profile' || route === 'explore' || route === 'home') {
      showView(route);
    }
  };

  /* ---------------- boot ---------------- */
  renderFeed();
  renderConvos();
  renderExplore();
  renderProfile();
  showView('home');
})();
