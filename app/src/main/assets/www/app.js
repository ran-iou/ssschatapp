/* SSS — Somebody, Somewhere, Something.
   Hyperlocal social feed: posts tagged with where you are and how long
   the information stays useful. Works local-first; goes live when
   config.js holds Supabase keys. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const POSTS_KEY = 'sss_posts_v3';
  const DMS_KEY = 'sss_dms_v3';
  const NOTIF_KEY = 'sss_notifs_v1';
  const SEEN_KEY = 'sss_seen_v1';
  const THEME_KEY = 'sss_theme';
  const ACCENT_KEY = 'sss_accent';
  const USER_KEY = 'sss_display_name';
  const COLOR_KEY = 'sss_avatar_color';
  const LANG_KEY = 'sss_dictation_lang';

  const sync = window.SSSSync || null;
  const LIVE = sync ? sync.isLive() : false;

  const ACCENTS = ['red', 'teal', 'indigo', 'amber', 'forest', 'graphite'];
  const SEED_CLIENT = 'seed';
  // Campus centre — used for the map and for new posts until device GPS is wired.
  const ME = { lat: -6.2861, lng: 107.1712 };

  const user = {
    get name() { return localStorage.getItem(USER_KEY) || 'You'; },
    set name(v) { localStorage.setItem(USER_KEY, String(v || 'You').slice(0, 40)); },
    get color() { return localStorage.getItem(COLOR_KEY) || '#d00000'; },
    set color(v) { localStorage.setItem(COLOR_KEY, v); },
    get handle() { return (this.name || 'you').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'you'; },
    get initial() { return (this.name || 'Y').trim().charAt(0).toUpperCase(); },
    get place() { return 'President University'; }
  };

  const icon = {
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"></path><circle cx="12" cy="10" r="2.4"></circle></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-3.6A8 8 0 1 1 21 12Z"></path></svg>',
    repost: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4M7 22l-4-4 4-4M21 6H9a4 4 0 0 0-4 4v1M3 18h12a4 4 0 0 0 4-4v-1"></path></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z"></path></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4Z"></path></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.6"></circle><circle cx="6" cy="12" r="2.6"></circle><circle cx="18" cy="19" r="2.6"></circle><path d="M8.3 10.8 15.7 6.4M8.3 13.2l7.4 4.4"></path></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"></path></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M3.4 20.4 21.2 12.4 3.4 3.6 3.4 10.1 15.2 12 3.4 13.9Z"></path></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>'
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
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) { toast('Storage is full — remove a photo or voice note.'); }
  }

  /* ---------------- theme ---------------- */
  function applyTheme(theme) {
    const dark = theme === 'dark' || (theme === 'system' &&
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#121212' : '#ffffff');
    if (window.SssNative && window.SssNative.setBarStyle) {
      try { window.SssNative.setBarStyle(dark); } catch (e) {}
    }
  }
  function currentTheme() { return localStorage.getItem(THEME_KEY) || 'system'; }
  function currentAccent() { return localStorage.getItem(ACCENT_KEY) || 'red'; }
  function setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
    syncSettingsUI();
  }
  function setAccent(accent) {
    if (ACCENTS.indexOf(accent) < 0) accent = 'red';
    localStorage.setItem(ACCENT_KEY, accent);
    document.documentElement.setAttribute('data-accent', accent);
    syncSettingsUI();
  }

  /* ---------------- seed data ---------------- */
  const seedPosts = [
    {
      id: 'p1', clientId: SEED_CLIENT, name: 'Ayu Prameswari', handle: 'ayu.p', initial: 'A', color: '#d00000',
      place: 'Canteen · 2nd floor · 120 m', time: '2m', createdAt: Date.now() - 120000,
      category: 'Food', expiresAt: Date.now() + 7200000,
      text: 'The good iced tea is back at the 2nd floor canteen. If you were waiting for a sign, this is it.',
      image: 'media/tea.jpg', voice: 'media/voice-tea.mp3',
      lat: -6.2856, lng: 107.1706,
      visual: 'linear-gradient(135deg,#d00000,#ff8a5c)', visualLabel: 'Canteen, 2nd floor · just now',
      likes: 24, liked: false, reposts: 3, saved: false, views: [],
      comments: [
        { name: 'Rian', handle: 'rian', text: 'On my way.', time: '1m' },
        { name: 'Mira', handle: 'miraa', text: 'Finally.', time: '1m' }
      ]
    },
    {
      id: 'p2', clientId: SEED_CLIENT, name: 'Rian Saputra', handle: 'rian', initial: 'R', color: '#1f2937',
      place: 'Library · 3rd floor · 300 m', time: '12m', createdAt: Date.now() - 720000,
      category: 'Study', expiresAt: Date.now() + 14400000,
      text: 'Quiet floor is actually quiet today. Third row by the window is free — bring your charger.',
      image: 'media/desk.jpg',
      lat: -6.2863, lng: 107.1715,
      likes: 11, liked: false, reposts: 1, saved: false, views: [],
      comments: [{ name: 'Ayu', handle: 'ayu.p', text: 'Claiming that seat after class.', time: '8m' }]
    },
    {
      id: 'p3', clientId: SEED_CLIENT, name: 'Mira Larasati', handle: 'miraa', initial: 'M', color: '#b7791f',
      place: 'Dorm B · lobby · 450 m', time: '28m', createdAt: Date.now() - 1680000,
      category: 'Lost and found', expiresAt: Date.now() + 86400000,
      text: 'Someone left a black umbrella in the lobby. It is on the bench near the lift — I gave it to security.',
      lat: -6.2870, lng: 107.1722,
      visual: 'linear-gradient(135deg,#1f2937,#6b7280)', visualLabel: 'Dorm B lobby · a few minutes ago',
      likes: 8, liked: false, reposts: 0, saved: false, views: [],
      comments: []
    },
    {
      id: 'p4', clientId: SEED_CLIENT, name: 'SSS', handle: 'sss', initial: 'S', color: '#d00000',
      place: 'Somewhere · right now', time: '1h', createdAt: Date.now() - 3600000,
      category: 'Campus', expiresAt: null,
      text: 'This is the point: somebody nearby knows something you need right now. Post what you know, tag where you are, and let the right person find it.',
      image: 'media/campus.jpg',
      lat: -6.2859, lng: 107.1719,
      likes: 42, liked: false, reposts: 7, saved: false, views: [],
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
  if (!Array.isArray(posts)) { posts = seedPosts.slice(); save(POSTS_KEY, posts); }
  else {
    // Older builds saved the sample posts without their category, photo, voice
    // note or coordinates. Restore anything the seed has and the stored copy
    // lost, so an upgraded install looks like a fresh one.
    let repaired = false;
    posts = posts.map((p) => {
      const seed = seedPosts.find((s) => s.id === p.id);
      if (!seed) return p;
      const patch = {};
      ['category', 'expiresAt', 'image', 'voice', 'lat', 'lng'].forEach((k) => {
        if (p[k] == null && seed[k] != null) patch[k] = seed[k];
      });
      // Sample posts keep a rolling useful-for window so a demo tomorrow still
      // shows badges instead of an empty, expired feed.
      if (p.clientId === SEED_CLIENT && seed.expiresAt) patch.expiresAt = seed.expiresAt;
      if (!Object.keys(patch).length) return p;
      repaired = true;
      return Object.assign({}, p, patch);
    });
    if (repaired) save(POSTS_KEY, posts);
  }
  let dms = load(DMS_KEY, null);
  if (!Array.isArray(dms)) { dms = seedDms; save(DMS_KEY, dms); }
  let notifications = load(NOTIF_KEY, []);
  let seen = load(SEEN_KEY, {});

  const state = {
    view: 'home', tab: 'for', commentsPostId: null, chatId: null, viewersPostId: null,
    pendingPhoto: null, pendingVoice: null, includeLocation: true,
    category: 'Study', expiry: '120', filter: 'All', showExpired: false,
    query: '', loading: true, editingPostId: null,
    dictationTarget: null, dictationBase: '', dictationLang: localStorage.getItem(LANG_KEY) || 'EN'
  };

  /* ---------------- helpers ---------------- */
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function postById(id) { return posts.find((p) => p.id === id); }
  function convoById(id) { return dms.find((c) => c.id === id); }
  function countLabel(n) { return n > 0 ? String(n) : ''; }
  function isMine(post) {
    if (post.clientId && sync) return post.clientId === sync.clientId();
    return post.handle === user.handle;
  }
  function expired(post) { return Boolean(post.expiresAt && Date.now() > post.expiresAt); }

  function usefulFor(post) {
    if (!post.expiresAt) return '';
    const left = post.expiresAt - Date.now();
    if (left <= 0) return 'expired';
    const min = Math.round(left / 60000);
    if (min < 60) return 'useful for ' + min + ' min';
    const hrs = Math.round(min / 60);
    if (hrs < 24) return 'useful for ' + hrs + ' h';
    return 'useful for ' + Math.round(hrs / 24) + ' d';
  }

  function timeAgo(post) {
    if (!post.createdAt) return post.time || 'now';
    const diff = Date.now() - post.createdAt;
    if (diff < 60000) return 'now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
    return Math.floor(diff / 86400000) + 'd';
  }

  function richText(text) {
    let out = esc(text);
    out = out.replace(/(^|\s)(#[a-zA-Z0-9_]+)/g, '$1<span class="tag">$2</span>');
    out = out.replace(/(^|\s)(@[a-zA-Z0-9_.]+)/g, '$1<span class="tag">$2</span>');
    return out;
  }

  function postHTML(post) {
    const media = post.image
      ? `<img class="post__photo" src="${esc(post.image)}" alt="Post photo">`
      : (post.visual
        ? `<div class="post__visual" style="background:${esc(post.visual)}"><span>${esc(post.visualLabel || '')}</span></div>`
        : '');
    const voice = post.voice
      ? `<div class="voice">${icon.mic}<audio controls src="${esc(post.voice)}"></audio></div>`
      : '';
    const views = Array.isArray(post.views) ? post.views.length : 0;
    const expiry = usefulFor(post);
    const badges = [
      post.category ? `<span class="post__badge">${esc(post.category)}</span>` : '',
      expiry ? `<span class="post__badge post__badge--time ${expiry === 'expired' ? 'post__badge--expired' : ''}">${esc(expiry)}</span>` : ''
    ].join('');
    const own = isMine(post)
      ? `<div class="post__own">
           <button data-act="edit" data-id="${esc(post.id)}">Edit</button>
           <button class="is-danger" data-act="delete" data-id="${esc(post.id)}">Delete</button>
         </div>`
      : '';
    return `
      <article class="post ${expired(post) ? 'is-expired' : ''}" data-post-id="${esc(post.id)}">
        <div class="avatar" style="${post.color ? `background:${esc(post.color)};color:#fff;border-color:${esc(post.color)}` : ''}">${esc(post.initial || post.name.slice(0, 1))}</div>
        <div class="post__body">
          <div class="post__meta">
            <span class="post__name">${esc(post.name)}</span>
            <span class="post__handle">@${esc(post.handle)}</span>
            <span class="post__time">· ${esc(timeAgo(post))}</span>
          </div>
          <div class="post__place">${icon.pin}<span>${esc(post.place)}</span></div>
          <div class="post__text">${richText(post.text)}</div>
          ${badges ? `<div class="post__badges">${badges}</div>` : ''}
          ${media}${voice}
          <div class="post__actions">
            <button class="act" data-act="comment" data-id="${esc(post.id)}">${icon.comment}<span>${countLabel(post.comments.length)}</span></button>
            <button class="act ${post.reposted ? 'is-on' : ''}" data-act="repost" data-id="${esc(post.id)}">${icon.repost}<span>${countLabel(post.reposts)}</span></button>
            <button class="act ${post.liked ? 'is-on' : ''}" data-act="like" data-id="${esc(post.id)}">${icon.heart}<span>${countLabel(post.likes)}</span></button>
            <button class="act" data-act="share" data-id="${esc(post.id)}">${icon.share}</button>
            <button class="act act--save ${post.saved ? 'is-on' : ''}" data-act="save" data-id="${esc(post.id)}">${icon.save}</button>
          </div>
          <button class="post__viewed" data-act="viewers" data-id="${esc(post.id)}">${icon.eye}<span>Viewed by ${views}</span></button>
          ${own}
        </div>
      </article>`;
  }

  function filteredPosts() {
    let list = posts.slice();
    if (state.tab === 'near') {
      list = list.filter((p) => /University|Library|Canteen|Dorm|Faculty|Lab|Atrium|m\b/.test(p.place));
    }
    if (state.filter !== 'All' && state.filter !== '__expired') {
      list = list.filter((p) => p.category === state.filter);
    }
    if (!state.showExpired) list = list.filter((p) => !expired(p));
    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((p) =>
        String(p.text).toLowerCase().indexOf(q) >= 0 ||
        String(p.place).toLowerCase().indexOf(q) >= 0 ||
        String(p.name).toLowerCase().indexOf(q) >= 0 ||
        String(p.category || '').toLowerCase().indexOf(q) >= 0);
    }
    return list;
  }

  function renderFeed() {
    const list = filteredPosts();
    const target = $('#feedList');
    if (!target) return;
    if (state.loading) {
      target.innerHTML = '<div class="skeleton"><div class="skeleton__line skeleton__line--short"></div>' +
        '<div class="skeleton__line"></div><div class="skeleton__line"></div></div>' +
        '<div class="skeleton"><div class="skeleton__line skeleton__line--short"></div>' +
        '<div class="skeleton__line"></div></div>';
      return;
    }
    target.innerHTML = list.length
      ? list.map(postHTML).join('')
      : '<div class="empty">Nothing here yet. Be the first person to post what you know.</div>';
  }

  function renderProfile() {
    const mine = posts.filter(isMine);
    const stat = $('#statPosts');
    if (stat) stat.textContent = mine.length;
    const feed = $('#profileFeed');
    if (feed) {
      feed.innerHTML = mine.length
        ? mine.map(postHTML).join('')
        : '<div class="empty">Your posts will appear here.</div>';
    }
    const nameEl = $('.profilecard__name');
    if (nameEl) nameEl.textContent = user.name;
    const handleEl = $('.profilecard__handle');
    if (handleEl) handleEl.textContent = '@' + user.handle + ' · President University';
    const avatar = $('.profilecard .avatar--lg');
    if (avatar) { avatar.textContent = user.initial; avatar.style.background = user.color; }
  }

  /* ---------------- status chip ---------------- */
  function renderStatus() {
    const chip = $('#statusChip');
    const text = $('#statusText');
    if (!chip || !text) return;
    if (LIVE) {
      chip.classList.add('is-live');
      const n = sync.presence ? sync.presence() : 1;
      text.textContent = 'Live · ' + n;
    } else {
      chip.classList.remove('is-live');
      text.textContent = 'Local';
    }
    const hint = $('#connectionHint');
    if (hint) {
      hint.textContent = LIVE
        ? 'Live mode. Posts, likes, comments, views and media are shared through Supabase. Bookmarks and messages stay on this device.'
        : 'Local mode. Add Supabase keys in config.js to share the feed between devices. Bookmarks and messages stay on this device.';
    }
  }

  /* ---------------- notifications ---------------- */
  function unreadCount() {
    return notifications.filter((n) => !n.read).length;
  }
  function renderNotifBadge() {
    const badge = $('#notifBadge');
    if (!badge) return;
    const n = unreadCount();
    badge.textContent = n > 9 ? '9+' : String(n);
    badge.classList.toggle('hidden', n === 0);
  }
  function pushNotification(kind, text) {
    notifications.unshift({ id: uid(), kind: kind, text: text, time: Date.now(), read: false });
    notifications = notifications.slice(0, 60);
    save(NOTIF_KEY, notifications);
    renderNotifBadge();
  }
  function renderNotifications() {
    const list = $('#notifList');
    if (!list) return;
    list.innerHTML = notifications.length
      ? notifications.map((n) => `
        <div class="notif ${n.read ? '' : 'is-unread'}">
          <div class="avatar avatar--sm">${esc(n.kind === 'like' ? 'H' : n.kind === 'comment' ? 'C' : 'E')}</div>
          <div class="notif__copy">
            <div class="notif__text">${esc(n.text)}</div>
            <div class="notif__time">${esc(new Date(n.time).toLocaleString())}</div>
          </div>
        </div>`).join('')
      : '<div class="empty">No notifications yet. Likes, comments and views on your posts appear here.</div>';
  }

  /* ---------------- post actions ---------------- */
  function sharePost(post) {
    const text = `${post.name} (@${post.handle}) on SSS:\n${post.text}\n${post.place}`;
    if (window.SssNative && typeof window.SssNative.share === 'function') {
      window.SssNative.share(text);
      return;
    }
    if (navigator.share) {
      navigator.share({ title: 'SSS', text: text }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard.')).catch(() => {});
    } else {
      toast('Sharing is not available here.');
    }
  }

  function persist() {
    save(POSTS_KEY, posts);
    renderFeed(); renderProfile();
  }

  function renderViewers(post) {
    const list = Array.isArray(post.views) ? post.views : [];
    const el = $('#viewersList');
    el.innerHTML = list.length
      ? list.map((v) => `
        <div class="viewer">
          <div class="avatar avatar--sm" style="background:${esc(v.color || '#6f6f6f')};color:#fff;border-color:${esc(v.color || '#6f6f6f')}">${esc((v.name || '?').charAt(0).toUpperCase())}</div>
          <div class="viewer__copy">
            <div class="viewer__name">${esc(v.name || 'Someone')}</div>
            <div class="viewer__time">${esc(v.time || 'just now')}</div>
          </div>
        </div>`).join('')
      : '<div class="empty">No views yet. A post counts as viewed after one second on screen.</div>';
  }

  function openViewers(id) {
    const post = postById(id);
    if (!post) return;
    state.viewersPostId = id;
    renderViewers(post);
    $('#viewersModal').classList.remove('hidden');
  }

  /* ---------------- nearby map ---------------- */
  let mapInstance = null;
  let mapMarkers = [];

  function openMap() {
    $('#mapModal').classList.remove('hidden');
    renderMapList();
    setTimeout(initMap, 80);
  }

  function initMap() {
    if (!window.L) {
      $('#mapHint').textContent = 'The map library did not load.';
      return;
    }
    if (!mapInstance) {
      mapInstance = L.map('mapCanvas', { zoomControl: true, attributionControl: true })
        .setView([ME.lat, ME.lng], 16);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(mapInstance);
      L.circleMarker([ME.lat, ME.lng], { radius: 7, color: accentHex(), weight: 3, fillColor: accentHex(), fillOpacity: 0.9 })
        .addTo(mapInstance).bindPopup('You are here');
    }
    mapInstance.invalidateSize();
    drawMapPins();
  }

  function accentHex() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    return v || '#d00000';
  }

  function drawMapPins() {
    if (!mapInstance) return;
    mapMarkers.forEach((m) => mapInstance.removeLayer(m));
    mapMarkers = posts.filter((p) => p.lat && p.lng).map((p) => {
      const marker = L.marker([p.lat, p.lng]).addTo(mapInstance);
      marker.bindPopup(
        '<b>' + esc(p.name) + '</b><br>' + esc(p.place) + '<br>' + esc(String(p.text || '').slice(0, 90)) +
        '<br><a href="#" data-jump="' + esc(p.id) + '">Show post</a>'
      );
      return marker;
    });
  }

  function renderMapList() {
    const list = posts.filter((p) => p.lat && p.lng);
    const el = $('#mapList');
    el.innerHTML = list.length
      ? list.map((p) => `
        <button class="maplist__row" data-jump="${esc(p.id)}">
          <span class="avatar avatar--sm" style="background:${esc(p.color || '#6f6f6f')};color:#fff;border-color:${esc(p.color || '#6f6f6f')}">${esc((p.name || '?').charAt(0).toUpperCase())}</span>
          <span class="maplist__copy">
            <span class="maplist__name">${esc(p.name)}</span>
            <span class="maplist__place">${esc(p.place)}</span>
          </span>
        </button>`).join('')
      : '<div class="empty">No posts carry a place yet.</div>';
  }

  function jumpToPost(id) {
    $('#mapModal').classList.add('hidden');
    const card = document.querySelector('.post[data-post-id="' + id + '"]');
    if (card) {
      card.scrollIntoView({ block: 'center' });
      card.classList.add('post--flash');
      setTimeout(() => card.classList.remove('post--flash'), 1400);
    } else {
      showView('home');
      setTimeout(() => {
        const again = document.querySelector('.post[data-post-id="' + id + '"]');
        if (again) { again.scrollIntoView({ block: 'center' }); again.classList.add('post--flash'); }
      }, 120);
    }
  }

  function editPost(id) {
    const post = postById(id);
    if (!post) return;
    state.editingPostId = id;
    $('#composeText').value = post.text || '';
    $('#composeCategory').value = post.category || 'Study';
    $('#composeModal').classList.remove('hidden');
    $('#composePost').textContent = 'Save';
    updatePostButton();
    setTimeout(() => $('#composeText').focus(), 120);
  }

  function deletePost(id) {
    const post = postById(id);
    if (!post) return;
    askConfirm('Delete post', 'This post will be removed from your feed. You cannot undo it.', 'Delete', () => {
      posts = posts.filter((p) => p.id !== id);
      save(POSTS_KEY, posts);
      renderFeed(); renderProfile();
      if (LIVE && sync) sync.deletePost(id).catch(() => {});
      toast('Post deleted.');
    });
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
        persist();
        if (LIVE && sync) sync.toggleLike(post.id, post.liked).catch(() => toast('Could not reach the server.'));
        if (!isMine(post)) pushNotification('like', post.name + ' liked your post.');
        return;
      }
      if (action === 'save') {
        post.saved = !post.saved;
        persist();
        toast(post.saved ? 'Saved.' : 'Removed from saved.');
        return;
      }
      if (action === 'repost') {
        post.reposted = !post.reposted;
        post.reposts += post.reposted ? 1 : -1;
        persist();
        if (LIVE && sync) sync.repost(post.id, post.reposted).catch(() => {});
        toast(post.reposted ? 'Reposted to your followers.' : 'Repost removed.');
        return;
      }
      if (action === 'comment') { openComments(post.id); return; }
      if (action === 'share') { sharePost(post); return; }
      if (action === 'viewers') { openViewers(post.id); return; }
      if (action === 'edit') { editPost(post.id); return; }
      if (action === 'delete') { deletePost(post.id); return; }
    }

    const convo = event.target.closest('[data-convo]');
    if (convo) openChat(convo.dataset.convo);

    const jump = event.target.closest('[data-jump]');
    if (jump) { event.preventDefault(); jumpToPost(jump.dataset.jump); }
  });

  /* ---------------- confirm sheet ---------------- */
  // window.confirm never returns in a plain WebView (no WebChromeClient
  // handler), so every destructive action asks through this sheet instead.
  let confirmHandler = null;
  function askConfirm(title, body, okLabel, handler) {
    const modal = $('#confirmModal');
    if (!modal) { handler(); return; }
    $('#confirmTitle').textContent = title;
    $('#confirmBody').textContent = body;
    $('#confirmOk').textContent = okLabel;
    confirmHandler = handler;
    modal.classList.remove('hidden');
  }
  function closeConfirm() {
    $('#confirmModal').classList.add('hidden');
    confirmHandler = null;
  }

  /* ---------------- viewed-by (IntersectionObserver) ---------------- */
  let viewObserver = null;
  function markViewed(post) {
    if (!post || !post.id) return;
    if (isMine(post)) return;
    const key = post.id;
    if (seen[key]) return;
    seen[key] = Date.now();
    save(SEEN_KEY, seen);
    const me = sync ? sync.clientId() : 'local';
    post.views = Array.isArray(post.views) ? post.views : [];
    if (!post.views.some((v) => v.clientId === me)) {
      post.views.push({ clientId: me, name: user.name, color: user.color, time: 'just now' });
      save(POSTS_KEY, posts);
      const label = document.querySelector('.post[data-post-id="' + post.id + '"] .post__viewed span');
      if (label) label.textContent = 'Viewed by ' + post.views.length;
      if (state.viewersPostId === post.id) renderViewers(post);
    }
    if (LIVE && sync) sync.markViewed(post.id).catch(() => {});
  }

  function observeViews() {
    if (!('IntersectionObserver' in window)) return;
    if (viewObserver) viewObserver.disconnect();
    viewObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.intersectionRatio >= 0.6) {
          const id = entry.target.getAttribute('data-post-id');
          const post = postById(id);
          setTimeout(() => markViewed(post), 900);
        }
      });
    }, { threshold: [0.6] });
    $$('.post[data-post-id]').forEach((el) => viewObserver.observe(el));
  }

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
    post.comments.push({ name: user.name, handle: user.handle, text: text, time: 'now' });
    input.value = '';
    save(POSTS_KEY, posts);
    renderComments(); renderFeed(); renderProfile();
    if (LIVE && sync) sync.addComment(post.id, text).catch(() => toast('Could not reach the server.'));
    if (!isMine(post)) pushNotification('comment', post.name + ' commented on your post.');
  }

  /* ---------------- compose ---------------- */
  function openCompose() {
    state.pendingPhoto = null;
    state.pendingVoice = null;
    state.editingPostId = null;
    state.includeLocation = true;
    $('#composeText').value = '';
    $('#composePost').textContent = 'Post';
    $('#composePhotoPreview').classList.add('hidden');
    $('#composePhotoPreview').innerHTML = '';
    $('#composeVoicePreview').classList.add('hidden');
    $('#composeVoicePreview').innerHTML = '';
    $('#locationLabel').textContent = user.place;
    $('#locationBtn').classList.add('is-on');
    updatePostButton();
    $('#composeModal').classList.remove('hidden');
    setTimeout(() => $('#composeText').focus(), 120);
  }

  function closeCompose() {
    $('#composeModal').classList.add('hidden');
    state.editingPostId = null;
    $('#composePost').textContent = 'Post';
    if (recorder && recorder.state === 'recording') stopRecording();
    stopDictation();
  }

  function updatePostButton() {
    const hasText = $('#composeText').value.trim().length > 0;
    $('#composePost').disabled = !(hasText || state.pendingPhoto || state.pendingVoice);
  }

  function expiryFromSelection(value) {
    if (!value || value === '0') return null;
    if (value === 'today') {
      const end = new Date();
      end.setHours(23, 59, 0, 0);
      return end.getTime();
    }
    return Date.now() + Number(value) * 60000;
  }

  function createPost() {
    const text = $('#composeText').value.trim();
    if (!text && !state.pendingPhoto && !state.pendingVoice) return;

    if (state.editingPostId) {
      const post = postById(state.editingPostId);
      if (post) {
        post.text = text;
        post.category = $('#composeCategory').value;
        save(POSTS_KEY, posts);
        if (LIVE && sync) sync.updatePost(post.id, text).catch(() => {});
      }
      closeCompose();
      renderFeed(); renderProfile();
      toast('Post updated.');
      return;
    }

    const post = {
      id: uid(),
      clientId: sync ? sync.clientId() : 'local',
      name: user.name, handle: user.handle, initial: user.initial, color: user.color,
      place: state.includeLocation ? user.place + ' · right now' : 'Somewhere · right now',
      time: 'now', createdAt: Date.now(),
      category: $('#composeCategory').value || 'Study',
      expiresAt: expiryFromSelection($('#composeExpiry').value),
      text: text || (state.pendingPhoto ? 'Photo' : 'Voice note'),
      image: state.pendingPhoto || null,
      voice: state.pendingVoice || null,
      lat: ME.lat + (Math.random() - 0.5) * 0.0006,
      lng: ME.lng + (Math.random() - 0.5) * 0.0006,
      likes: 0, liked: false, reposts: 0, reposted: false, saved: false, views: [], comments: []
    };
    posts.unshift(post);
    save(POSTS_KEY, posts);
    closeCompose();
    state.tab = 'for';
    showView('home');
    renderFeed(); renderProfile();
    toast('Posted to SSS.');
    if (LIVE && sync) {
      sync.createPost(post).then((row) => {
        if (row && row.id) {
          const i = posts.findIndex((p) => p.id === post.id);
          if (i >= 0) posts[i].id = row.id;
          save(POSTS_KEY, posts);
        }
      }).catch(() => toast('Saved on this device. It will sync when the server is reachable.'));
    }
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
    if (state.dictationTarget) stopDictation();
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

  /* ---------------- speech to text ---------------- */
  function dictationInput(target) {
    if (target === 'compose') return $('#composeText');
    if (target === 'comment') return $('#commentInput');
    if (target === 'chat') return $('#chatInput');
    return null;
  }
  function dictationButton(target) {
    if (target === 'compose') return $('#composeDictate');
    if (target === 'comment') return $('#commentDictate');
    if (target === 'chat') return $('#chatDictate');
    return null;
  }

  function setDictationUI(target, listening) {
    const btn = dictationButton(target);
    if (!btn) return;
    btn.classList.toggle('is-listening', listening);
    const label = btn.lastChild;
    if (label && label.nodeType === 3) label.textContent = listening ? ' Listening…' : ' Dictate';
  }

  function startDictation(target) {
    if (recorder && recorder.state === 'recording') stopRecording();
    if (!window.SssNative || typeof window.SssNative.startSpeech !== 'function') {
      toast('Dictation needs the Android app. In a browser, type instead.');
      return;
    }
    const input = dictationInput(target);
    state.dictationTarget = target;
    state.dictationBase = input ? input.value : '';
    setDictationUI(target, true);
    const tag = state.dictationLang === 'ID' ? 'id-ID' : 'en-US';
    try { window.SssNative.startSpeech(tag); }
    catch (e) {
      toast('Speech recognition is not available.');
      setDictationUI(target, false);
      state.dictationTarget = null;
    }
  }

  function stopDictation() {
    if (!state.dictationTarget) return;
    const target = state.dictationTarget;
    state.dictationTarget = null;
    setDictationUI(target, false);
    if (window.SssNative && typeof window.SssNative.stopSpeech === 'function') {
      try { window.SssNative.stopSpeech(); } catch (e) {}
    }
  }

  function applyDictation(text, isFinal) {
    if (!state.dictationTarget) return;
    const input = dictationInput(state.dictationTarget);
    if (!input) return;
    const base = state.dictationBase || '';
    input.value = (base ? base + ' ' : '') + text;
    input.dispatchEvent(new Event('input'));
    if (isFinal) {
      state.dictationBase = input.value;
      if (state.dictationTarget === 'compose') updatePostButton();
    }
  }

  window.SssSpeech = {
    onPartial(text) { applyDictation(text, false); },
    onResult(text) { applyDictation(text, true); },
    onError(code, message) {
      const target = state.dictationTarget;
      state.dictationTarget = null;
      if (target) setDictationUI(target, false);
      toast(message || ('Speech error ' + code));
    },
    onEnd() {
      const target = state.dictationTarget;
      state.dictationTarget = null;
      if (target) setDictationUI(target, false);
    }
  };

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
    convo.messages.push(Object.assign({ from: 'me', time: now() }, payload));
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
    sendChat({ type: 'text', text: text });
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

  function renderExplore(query) {
    const q = String(query || '').toLowerCase().trim();
    const list = trends.filter((t) => !q || t.tag.toLowerCase().indexOf(q) >= 0 || t.meta.toLowerCase().indexOf(q) >= 0);
    $('#trendList').innerHTML = list.length ? list.map((t) => `
      <button class="trend" data-trend="${esc(t.tag)}">
        <div class="trend__label">Trending near you</div>
        <div class="trend__tag">${esc(t.tag)}</div>
        <div class="trend__meta">${esc(t.meta)}</div>
      </button>`).join('') : '<div class="empty">No trends match that search.</div>';
    const ppl = people.filter((p) => !q || p.name.toLowerCase().indexOf(q) >= 0 || p.handle.toLowerCase().indexOf(q) >= 0);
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
    if (name === 'home') { renderFeed(); observeViews(); }
    if (name === 'messages') renderConvos();
    if (name === 'profile') renderProfile();
    if (name === 'explore') renderExplore($('#exploreSearch').value);
    window.scrollTo(0, 0);
  }

  /* ---------------- settings UI ---------------- */
  function syncSettingsUI() {
    const theme = currentTheme();
    const accent = currentAccent();
    $$('#themeSeg button').forEach((b) => b.classList.toggle('is-on', b.dataset.theme === theme));
    $$('#accentSwatches .swatch').forEach((b) => b.classList.toggle('is-on', b.dataset.accent === accent));
    const nameInput = $('#settingsName');
    if (nameInput && document.activeElement !== nameInput) nameInput.value = user.name;
    renderStatus();
  }

  /* ---------------- realtime wiring ---------------- */
  function refreshFromSync() {
    if (!LIVE || !sync) return;
    sync.fetchFeed().then((rows) => {
      if (Array.isArray(rows) && rows.length) {
        posts = rows.map((row) => {
          const local = posts.find((p) => p.id === row.id);
          return local ? Object.assign({}, row, { saved: local.saved }) : row;
        });
        save(POSTS_KEY, posts);
        renderFeed(); renderProfile(); observeViews();
        if (state.view === 'home' && window.scrollY > 220) {
          $('#newPill').classList.remove('hidden');
        }
      }
    }).catch(() => {});
  }

  /* ---------------- events ---------------- */
  $$('#tabs .tab').forEach((tab) => tab.addEventListener('click', () => {
    state.tab = tab.dataset.tab;
    $$('#tabs .tab').forEach((t) => t.classList.toggle('is-active', t === tab));
    renderFeed(); observeViews();
  }));

  $$('.navbtn[data-nav]').forEach((btn) => btn.addEventListener('click', () => {
    showView(btn.dataset.nav);
  }));

  $('#composeBtn').addEventListener('click', openCompose);
  $('#composeCancel').addEventListener('click', closeCompose);
  $('#composePost').addEventListener('click', createPost);
  $('#composeText').addEventListener('input', updatePostButton);

  $('#feedFilters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (!chip) return;
    const value = chip.dataset.filter;
    if (value === '__expired') {
      state.showExpired = !state.showExpired;
      chip.classList.toggle('is-on', state.showExpired);
    } else {
      state.filter = value;
      $$('#feedFilters .filterchip').forEach((c) => {
        if (c.dataset.filter !== '__expired') c.classList.toggle('is-on', c === chip);
      });
    }
    renderFeed(); observeViews();
  });

  $('#photoBtn').addEventListener('click', () => $('#photoInput').click());
  $('#photoInput').addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0], 'post');
    e.target.value = '';
  });

  $('#voiceBtn').addEventListener('click', () => toggleRecording('post'));
  $('#locationBtn').addEventListener('click', () => {
    state.includeLocation = !state.includeLocation;
    $('#locationBtn').classList.toggle('is-on', state.includeLocation);
    $('#locationLabel').textContent = state.includeLocation ? user.place : 'Add location';
  });

  $('#composeDictate').addEventListener('click', () => {
    if (state.dictationTarget === 'compose') stopDictation();
    else startDictation('compose');
  });
  $('#composeLang').addEventListener('click', () => {
    state.dictationLang = state.dictationLang === 'EN' ? 'ID' : 'EN';
    localStorage.setItem(LANG_KEY, state.dictationLang);
    $('#composeLang').textContent = state.dictationLang;
    toast(state.dictationLang === 'ID' ? 'Dictation: Bahasa Indonesia' : 'Dictation: English');
  });
  $('#composeLang').textContent = state.dictationLang;

  $('#commentsClose').addEventListener('click', () => $('#commentsModal').classList.add('hidden'));
  $('#commentSend').addEventListener('click', addComment);
  $('#commentInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addComment(); });
  $('#commentDictate').addEventListener('click', () => {
    if (state.dictationTarget === 'comment') stopDictation();
    else startDictation('comment');
  });

  [ '#composeModal', '#commentsModal', '#settingsModal', '#viewersModal', '#notifModal' ].forEach((sel) => {
    $(sel).addEventListener('click', (e) => {
      if (e.target !== $(sel)) return;
      if (sel === '#composeModal') closeCompose();
      else $(sel).classList.add('hidden');
    });
  });

  $('#chatBack').addEventListener('click', () => { state.chatId = null; showView('messages'); });
  $('#chatSend').addEventListener('click', sendChatText);
  $('#chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatText(); });
  $('#chatMic').addEventListener('click', () => toggleRecording('chat'));
  $('#chatDictate').addEventListener('click', () => {
    if (state.dictationTarget === 'chat') stopDictation();
    else startDictation('chat');
  });
  $('#chatPhotoBtn').addEventListener('click', () => $('#chatPhotoInput').click());
  $('#chatPhotoInput').addEventListener('change', (e) => {
    handlePhotoFile(e.target.files[0], 'chat');
    e.target.value = '';
  });

  $('#newMessageBtn').addEventListener('click', () => { showView('explore'); toast('Pick someone who knows something nearby.'); });
  $('#editProfileBtn').addEventListener('click', () => { syncSettingsUI(); $('#settingsModal').classList.remove('hidden'); });

  $('#settingsBtn').addEventListener('click', () => { syncSettingsUI(); $('#settingsModal').classList.remove('hidden'); });
  $('#settingsClose').addEventListener('click', () => $('#settingsModal').classList.add('hidden'));
  $('#themeSeg').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme]');
    if (btn) setTheme(btn.dataset.theme);
  });
  $('#accentSwatches').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-accent]');
    if (btn) setAccent(btn.dataset.accent);
  });
  $('#settingsName').addEventListener('change', (e) => {
    user.name = e.target.value.trim() || 'You';
    if (sync) sync.setProfile(user.name, user.color);
    renderProfile();
    toast('Name saved.');
  });

  $('#viewersClose').addEventListener('click', () => $('#viewersModal').classList.add('hidden'));
  $('#mapBtn').addEventListener('click', openMap);
  $('#mapClose').addEventListener('click', () => $('#mapModal').classList.add('hidden'));
  $('#mapModal').addEventListener('click', (e) => {
    if (e.target === $('#mapModal')) $('#mapModal').classList.add('hidden');
  });
  $('#confirmCancel').addEventListener('click', closeConfirm);
  $('#confirmOk').addEventListener('click', () => {
    const run = confirmHandler;
    closeConfirm();
    if (run) run();
  });
  $('#confirmModal').addEventListener('click', (e) => {
    if (e.target === $('#confirmModal')) closeConfirm();
  });
  $('#notifBtn').addEventListener('click', () => {
    notifications = notifications.map((n) => Object.assign({}, n, { read: true }));
    save(NOTIF_KEY, notifications);
    renderNotifBadge();
    renderNotifications();
    $('#notifModal').classList.remove('hidden');
  });
  $('#notifClose').addEventListener('click', () => $('#notifModal').classList.add('hidden'));
  $('#notifClear').addEventListener('click', () => {
    notifications = [];
    save(NOTIF_KEY, notifications);
    renderNotifBadge(); renderNotifications();
  });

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

  $('#newPill').addEventListener('click', () => {
    $('#newPill').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
  applyTheme(currentTheme());
  document.documentElement.setAttribute('data-accent', currentAccent());
  if (sync) {
    try { sync.init(); } catch (e) {}
    if (LIVE) sync.subscribe(() => refreshFromSync(), () => renderStatus());
  }
  renderFeed();
  renderConvos();
  renderExplore('');
  renderProfile();
  renderStatus();
  renderNotifBadge();
  showView('home');

  setTimeout(() => {
    state.loading = false;
    renderFeed();
    observeViews();
  }, 260);

  if (LIVE) refreshFromSync();
  else if (window.SSS_CONFIG && window.SSS_CONFIG.SUPABASE_URL && !window.supabase) {
    setTimeout(() => toast('Live mode needs a newer Android System WebView.'), 1400);
  }

  setInterval(() => { if (state.view === 'home') renderFeed(); }, 60000);

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => { if (currentTheme() === 'system') applyTheme('system'); };
    if (mq.addEventListener) mq.addEventListener('change', listener);
    else if (mq.addListener) mq.addListener(listener);
  }
})();
