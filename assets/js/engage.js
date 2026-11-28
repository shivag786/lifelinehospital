/* Lifeline Hospital — share, like, comments and blog filtering (static, stored in this browser only) */
(function () {
  'use strict';

  var store = {
    get: function (k, fallback) {
      try { var v = localStorage.getItem('ll-' + k); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (k, v) { try { localStorage.setItem('ll-' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  var toastEl;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'll-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  // ---- Like buttons (all buttons with the same key stay in sync) ----
  function paintLikes(key) {
    var liked = !!store.get('like-' + key, false);
    document.querySelectorAll('.like-btn[data-like="' + key + '"]').forEach(function (b) {
      var base = parseInt(b.getAttribute('data-base') || '0', 10);
      var count = base + (liked ? 1 : 0);
      b.classList.toggle('liked', liked);
      b.setAttribute('aria-pressed', liked ? 'true' : 'false');
      b.querySelector('i').className = 'bi ' + (liked ? 'bi-heart-fill' : 'bi-heart');
      b.querySelector('.like-label').textContent = liked ? 'Liked' : 'Like';
      b.querySelector('.like-count').textContent = count > 0 ? count : '';
    });
  }
  var likeKeys = {};
  document.querySelectorAll('.like-btn[data-like]').forEach(function (b) {
    var key = b.getAttribute('data-like');
    likeKeys[key] = true;
    b.addEventListener('click', function () {
      var now = !store.get('like-' + key, false);
      store.set('like-' + key, now);
      paintLikes(key);
      if (now) toast('Thanks! Glad you found this helpful.');
    });
  });
  Object.keys(likeKeys).forEach(paintLikes);

  // ---- Share buttons ----
  function shareUrl(kind, url, title) {
    var u = encodeURIComponent(url), t = encodeURIComponent(title);
    switch (kind) {
      case 'whatsapp': return 'https://wa.me/?text=' + encodeURIComponent(title + ' ' + url);
      case 'facebook': return 'https://www.facebook.com/sharer/sharer.php?u=' + u;
      case 'x': return 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u;
      case 'linkedin': return 'https://www.linkedin.com/sharing/share-offsite/?url=' + u;
      case 'telegram': return 'https://t.me/share/url?url=' + u + '&text=' + t;
    }
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  document.querySelectorAll('.share-bar').forEach(function (bar) {
    var title = bar.getAttribute('data-share-title') || document.title;
    if (navigator.share) bar.querySelector('.share-native').classList.remove('d-none');
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-share]');
      if (!btn) return;
      var kind = btn.getAttribute('data-share');
      var url = location.href.split('#')[0];
      if (kind === 'copy') {
        copyText(url).then(function () { toast('Link copied to clipboard'); }, function () { toast('Could not copy the link'); });
      } else if (kind === 'native') {
        navigator.share({ title: title, url: url }).catch(function () {});
      } else {
        window.open(shareUrl(kind, url, title), '_blank', 'noopener,width=640,height=560');
      }
    });
  });

  // ---- Comments (interface only: saved in this browser, marked as awaiting moderation) ----
  var section = document.querySelector('[data-comments]');
  if (section) {
    var key = 'comments-' + section.getAttribute('data-comments');
    var list = section.querySelector('.comment-list');
    var empty = section.querySelector('.comment-empty');
    var form = section.querySelector('.comment-form');
    var replyBox = section.querySelector('.reply-to');
    var replyTo = null;

    var saved = store.get('commenter', null);
    if (saved) {
      form.name.value = saved.name || '';
      form.email.value = saved.email || '';
      form.querySelector('#cSave').checked = true;
    }

    var initials = function (n) { return n.trim().split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); };
    var when = function (ts) {
      var d = new Date(ts);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' +
        d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    };

    function commentEl(c) {
      var wrap = document.createElement('div');
      wrap.className = 'comment' + (c.parent ? ' reply' : '');
      wrap.innerHTML = '<div class="av"></div><div class="bubble"><div class="head"><strong></strong><small></small>' +
        '<span class="pending">Awaiting moderation</span></div><p></p><div class="c-actions">' +
        '<button type="button" class="c-like"><i class="bi bi-hand-thumbs-up"></i> Helpful</button>' +
        (c.parent ? '' : '<button type="button" class="c-reply"><i class="bi bi-reply"></i> Reply</button>') + '</div></div>';
      wrap.querySelector('.av').textContent = initials(c.name);
      wrap.querySelector('strong').textContent = c.name;
      wrap.querySelector('small').textContent = when(c.ts);
      wrap.querySelector('p').textContent = c.text;
      var likeBtn = wrap.querySelector('.c-like');
      likeBtn.classList.toggle('liked', !!c.liked);
      likeBtn.addEventListener('click', function () {
        var all = store.get(key, []);
        all.forEach(function (x) { if (x.id === c.id) x.liked = !x.liked; });
        store.set(key, all);
        render();
      });
      var rb = wrap.querySelector('.c-reply');
      if (rb) rb.addEventListener('click', function () {
        replyTo = c;
        replyBox.classList.remove('d-none');
        replyBox.querySelector('strong').textContent = c.name;
        section.querySelector('#replyTitle').textContent = 'Reply to comment';
        form.comment.focus();
      });
      return wrap;
    }

    function render() {
      var all = store.get(key, []);
      list.innerHTML = '';
      all.filter(function (c) { return !c.parent; }).forEach(function (c) {
        list.appendChild(commentEl(c));
        all.filter(function (r) { return r.parent === c.id; }).forEach(function (r) { list.appendChild(commentEl(r)); });
      });
      empty.classList.toggle('d-none', all.length > 0);
      document.querySelectorAll('[data-comment-count]').forEach(function (el) { el.textContent = all.length; });
    }

    function cancelReply() {
      replyTo = null;
      replyBox.classList.add('d-none');
      section.querySelector('#replyTitle').textContent = 'Leave a comment';
    }
    section.querySelector('.cancel-reply').addEventListener('click', cancelReply);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.name.value = form.name.value.trim();
      form.comment.value = form.comment.value.trim();
      if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
      var all = store.get(key, []);
      all.push({ id: Date.now().toString(36), name: form.name.value, text: form.comment.value, ts: Date.now(), parent: replyTo ? replyTo.id : null });
      store.set(key, all);
      store.set('commenter', form.querySelector('#cSave').checked ? { name: form.name.value, email: form.email.value } : null);
      form.comment.value = '';
      form.classList.remove('was-validated');
      cancelReply();
      render();
      toast('Thank you! Your comment is awaiting moderation.');
    });
    render();
  }

  // ---- Blog listing: search + category filter ----
  var postSearch = document.getElementById('postSearch');
  if (postSearch) {
    var cats = document.getElementById('postCats');
    var cols = document.querySelectorAll('.post-col');
    var emptyMsg = document.getElementById('postEmpty');
    var current = decodeURIComponent(location.hash.slice(1));
    var apply = function () {
      var q = postSearch.value.trim().toLowerCase(), shown = 0;
      cols.forEach(function (c) {
        var ok = (!current || c.dataset.cat === current) && (!q || c.dataset.search.indexOf(q) > -1);
        c.classList.toggle('d-none', !ok);
        if (ok) shown++;
      });
      cats.querySelectorAll('[data-cat]').forEach(function (b) { b.classList.toggle('active', b.dataset.cat === current); });
      emptyMsg.classList.toggle('d-none', shown > 0);
    };
    if (!cats.querySelector('[data-cat="' + current + '"]')) current = '';
    cats.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      current = b.dataset.cat;
      history.replaceState(null, '', current ? '#' + encodeURIComponent(current) : location.pathname);
      apply();
    });
    postSearch.addEventListener('input', apply);
    apply();
  }

  // ---- Highlight the current section in the article's table of contents ----
  var tocLinks = document.querySelectorAll('.toc a');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.remove('active'); });
          byId[en.target.id].classList.add('active');
        }
      });
    }, { rootMargin: '-100px 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) { var h = document.getElementById(id); if (h) obs.observe(h); });
  }
})();
