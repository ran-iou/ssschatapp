/* SSS sync layer.
   One API for two modes:
   - local: localStorage only, used when config.js is empty.
   - live : Supabase database + realtime + storage.
   app.js keeps the UI optimistic; this file is the single network path. */
(function () {
  'use strict';

  const cfg = window.SSS_CONFIG || {};
  const LIVE = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const POSTS_KEY = 'sss_posts_v3';
  const ID_KEY = 'sss_client_id';
  const NAME_KEY = 'sss_display_name';
  const COLOR_KEY = 'sss_avatar_color';
  const OUTBOX_KEY = 'sss_outbox_v1';

  let client = null;
  let channel = null;
  let presenceChannel = null;
  let onChange = null;
  let onPresence = null;
  let onlineCount = 1;

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
  function clientId() {
    let id = localStorage.getItem(ID_KEY);
    if (!id) { id = uuid(); localStorage.setItem(ID_KEY, id); }
    return id;
  }
  function displayName() {
    return localStorage.getItem(NAME_KEY) || 'You';
  }
  function avatarColor() {
    return localStorage.getItem(COLOR_KEY) || '#d00000';
  }
  function setProfile(name, color) {
    if (name) localStorage.setItem(NAME_KEY, String(name).slice(0, 40));
    if (color) localStorage.setItem(COLOR_KEY, color);
    if (presenceChannel) {
      presenceChannel.track({ client_id: clientId(), name: displayName(), color: avatarColor() });
    }
  }

  function initial(name) { return String(name || '?').trim().charAt(0).toUpperCase() || '?'; }

  function relativeTime(iso) {
    if (!iso) return 'now';
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60000) return 'now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
    return Math.floor(diff / 86400000) + 'd';
  }

  function rowToPost(row, extras) {
    extras = extras || {};
    const likes = extras.likes || [];
    const comments = extras.comments || [];
    const views = extras.views || [];
    const reposts = extras.reposts || [];
    return {
      id: row.id,
      clientId: row.client_id,
      name: row.author_name || 'Someone',
      handle: 'nearby',
      initial: initial(row.author_name),
      color: row.avatar_color || '#d00000',
      place: row.place || 'Somewhere · right now',
      time: relativeTime(row.created_at),
      createdAt: row.created_at,
      text: row.body || '',
      category: row.category || 'Study',
      image: row.image_url || null,
      voice: row.audio_url || null,
      likes: likes.length,
      liked: likes.indexOf(clientId()) >= 0,
      reposts: reposts.length,
      reposted: reposts.indexOf(clientId()) >= 0,
      saved: false,
      comments: comments.map((c) => ({
        name: c.author_name || 'Someone',
        handle: 'nearby',
        text: c.body,
        time: relativeTime(c.created_at)
      })),
      views: views.map((v) => ({
        clientId: v.client_id,
        name: v.author_name || 'Someone',
        color: '#6f6f6f',
        time: relativeTime(v.viewed_at)
      })),
      expiresAt: row.valid_until ? new Date(row.valid_until).getTime() : null
    };
  }

  async function fetchFeed() {
    if (!LIVE) return read(POSTS_KEY, []);
    const { data: rows, error } = await client
      .from('posts').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    const ids = (rows || []).map((r) => r.id);
    if (!ids.length) return [];
    const [likes, comments, views, reposts] = await Promise.all([
      client.from('post_likes').select('post_id,client_id').in('post_id', ids),
      client.from('post_comments').select('*').in('post_id', ids).order('created_at', { ascending: true }),
      client.from('post_views').select('*').in('post_id', ids).order('viewed_at', { ascending: false }),
      client.from('post_reposts').select('post_id,client_id').in('post_id', ids)
    ]);
    const group = (list, key) => (list || []).reduce((acc, item) => {
      (acc[item[key]] = acc[item[key]] || []).push(item);
      return acc;
    }, {});
    const likeMap = group(likes.data, 'post_id');
    const commentMap = group(comments.data, 'post_id');
    const viewMap = group(views.data, 'post_id');
    const repostMap = group(reposts.data, 'post_id');
    return rows.map((r) => rowToPost(r, {
      likes: likeMap[r.id], comments: commentMap[r.id], views: viewMap[r.id], reposts: repostMap[r.id]
    }));
  }

  async function uploadMedia(dataUrl, kind) {
    if (!LIVE || !dataUrl || dataUrl.indexOf('data:') !== 0) return dataUrl;
    try {
      const blob = await (await fetch(dataUrl)).blob();
      if (blob.size > 6 * 1024 * 1024) throw new Error('Media is larger than 6 MB.');
      const ext = kind === 'voice' ? 'webm' : 'jpg';
      const path = clientId() + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
      const { error } = await client.storage.from('sss-media').upload(path, blob, {
        contentType: blob.type || (kind === 'voice' ? 'audio/webm' : 'image/jpeg'),
        upsert: false
      });
      if (error) throw error;
      const { data } = client.storage.from('sss-media').getPublicUrl(path);
      return data.publicUrl;
    } catch (e) {
      note('Upload failed, keeping media in the post: ' + e.message);
      return dataUrl;
    }
  }

  function note(message) {
    try { console.warn('[SSS sync]', message); } catch (e) {}
  }

  function queuePost(post) {
    const queue = read(OUTBOX_KEY, []);
    queue.push(post);
    write(OUTBOX_KEY, queue);
  }

  async function createPost(post) {
    if (!LIVE) return post;
    const image = post.image ? await uploadMedia(post.image, 'image') : null;
    const audio = post.voice ? await uploadMedia(post.voice, 'voice') : null;
    const payload = {
      client_id: clientId(),
      author_name: displayName(),
      avatar_color: avatarColor(),
      body: post.text || '',
      category: post.category || 'Study',
      place: post.place || '',
      lat: null,
      lng: null,
      valid_until: post.expiresAt ? new Date(post.expiresAt).toISOString() : null,
      image_url: image,
      audio_url: audio
    };
    const { data, error } = await client.from('posts').insert(payload).select().single();
    if (error) { queuePost(post); throw error; }
    return rowToPost(data);
  }

  async function toggleLike(postId, liked) {
    if (!LIVE) return;
    const id = clientId();
    if (liked) {
      await client.from('post_likes').insert({ post_id: postId, client_id: id });
    } else {
      await client.from('post_likes').delete().eq('post_id', postId).eq('client_id', id);
    }
  }

  async function addComment(postId, body) {
    if (!LIVE) return;
    await client.from('post_comments').insert({
      post_id: postId, client_id: clientId(), author_name: displayName(), body
    });
  }

  async function markViewed(postId) {
    if (!LIVE) return;
    await client.from('post_views').upsert({
      post_id: postId, client_id: clientId(), author_name: displayName()
    }, { onConflict: 'post_id,client_id', ignoreDuplicates: true });
  }

  async function repost(postId, on) {
    if (!LIVE) return;
    if (on) await client.from('post_reposts').insert({ post_id: postId, client_id: clientId() });
    else await client.from('post_reposts').delete().eq('post_id', postId).eq('client_id', clientId());
  }

  async function deletePost(postId) {
    if (!LIVE) return;
    await client.from('posts').delete().eq('id', postId).eq('client_id', clientId());
  }

  async function updatePost(postId, body) {
    if (!LIVE) return;
    await client.from('posts').update({ body }).eq('id', postId).eq('client_id', clientId());
  }

  async function fetchViewers(postId) {
    if (!LIVE) return [];
    const { data } = await client.from('post_views').select('*').eq('post_id', postId).order('viewed_at', { ascending: false });
    return (data || []).map((v) => ({
      clientId: v.client_id, name: v.author_name || 'Someone', color: '#6f6f6f', time: relativeTime(v.viewed_at)
    }));
  }

  function subscribe(callback, presenceCallback) {
    onChange = callback;
    onPresence = presenceCallback;
    if (!LIVE) {
      if (onPresence) onPresence(1);
      return;
    }
    channel = client.channel('sss-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => onChange && onChange())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, () => onChange && onChange())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_comments' }, () => onChange && onChange())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_views' }, () => onChange && onChange())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_reposts' }, () => onChange && onChange())
      .subscribe();

    presenceChannel = client.channel('sss-presence', { config: { presence: { key: clientId() } } });
    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        onlineCount = Object.keys(state).length || 1;
        if (onPresence) onPresence(onlineCount);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ client_id: clientId(), name: displayName(), color: avatarColor() });
        }
      });
  }

  async function flushOutbox() {
    if (!LIVE) return;
    const queue = read(OUTBOX_KEY, []);
    if (!queue.length) return;
    const rest = [];
    for (const post of queue) {
      try { await createPost(post); } catch (e) { rest.push(post); }
    }
    write(OUTBOX_KEY, rest);
  }

  function init() {
    if (LIVE) {
      client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        global: { headers: { 'x-client-id': clientId() } }
      });
      window.addEventListener('online', () => { flushOutbox().catch(() => {}); });
      flushOutbox().catch(() => {});
    }
    return LIVE;
  }

  window.SSSSync = {
    init,
    isLive: () => LIVE,
    clientId,
    displayName,
    avatarColor,
    setProfile,
    fetchFeed,
    createPost,
    toggleLike,
    addComment,
    markViewed,
    repost,
    deletePost,
    updatePost,
    fetchViewers,
    subscribe,
    uploadMedia,
    presence: () => onlineCount,
    mode: () => (LIVE ? 'live' : 'local')
  };
})();
