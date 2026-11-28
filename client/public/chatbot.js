/*
 * Lifeline Hospital — website chat.
 *
 * Quick answers (services, departments, doctors, emergency, location, Ayushman) come from the built-in assistant.
 * Everything else, and every appointment request, becomes a live conversation with the hospital reception:
 * messages are stored on the server, appear instantly in Admin -> Live chat (with a sound), and the receptionist's
 * replies show up here. The conversation survives page changes and reloads (token kept in localStorage).
 * If live chat is switched off in Admin -> Site settings, enquiries fall back to WhatsApp.
 */
(function () {
  'use strict';
  var D = window.LL;
  if (!D) return;

  var API = '/api/public/chat';
  var STORE = 'll_chat';
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var telLink = function (n) { return 'tel:' + String(n || '').replace(/[^\d+]/g, ''); };
  var waLink = function (text) { return 'https://wa.me/' + D.wa + '?text=' + encodeURIComponent(text); };

  function loadStore() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
  function saveStore() { try { localStorage.setItem(STORE, JSON.stringify(me)); } catch (e) { /* private mode */ } }
  var me = loadStore();                 // { token, name, phone }

  function request(method, path, body) {
    return fetch(API + path, {
      method: method, credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var e = new Error(data.error || 'Something went wrong'); e.status = r.status; throw e; }
        return data;
      });
    });
  }

  // ---------------------------------------------------------------- UI
  var launcher = document.createElement('button');
  launcher.className = 'chat-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Open chat');
  launcher.setAttribute('aria-expanded', 'false');

  var win = document.createElement('div');
  win.className = 'chat-window';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Chat with Lifeline Hospital');
  win.innerHTML =
    '<div class="chat-head"><div class="av"><i class="bi bi-heart-pulse-fill"></i><span class="pres-dot"></span></div>' +
    '<div class="who"><strong>Lifeline Reception</strong><small class="presence">Connecting…</small></div>' +
    '<a class="head-btn" href="' + telLink(D.phone) + '" aria-label="Call reception" title="Call reception"><i class="bi bi-telephone-fill"></i></a>' +
    '<button type="button" class="head-btn chat-close" aria-label="Close chat" title="Close"><i class="bi bi-chevron-down"></i></button></div>' +
    '<div class="chat-body" aria-live="polite"></div>' +
    '<form class="chat-input"><textarea rows="1" placeholder="Type your message…" aria-label="Type your message" maxlength="1000"></textarea>' +
    '<button type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button></form>' +
    '<div class="chat-foot"><span class="em-dot"></span>Emergency 24x7: <a href="' + telLink(D.emergency) + '">' + esc(D.emergency || '') + '</a></div>';

  document.body.appendChild(launcher);
  document.body.appendChild(win);

  var body = win.querySelector('.chat-body');
  var form = win.querySelector('.chat-input');
  var input = form.querySelector('textarea');
  var presence = win.querySelector('.presence');

  var started = false;
  var state = null;            // current step of a guided flow
  var booking = {};
  var afterDetails = null;     // what to do once name + phone are known
  var unread = 0;

  var live = { enabled: true, online: false, welcome: '', lastId: 0, pending: [], timer: null, rendered: {}, status: null, loaded: false };

  function setLauncher() {
    var open = win.classList.contains('open');
    launcher.classList.toggle('open', open);
    launcher.classList.toggle('pulse', !open && (!!unread || !me.token));
    launcher.innerHTML = open
      ? '<span class="ico"><i class="bi bi-chevron-down"></i></span>'
      : '<span class="ico"><i class="bi bi-chat-heart-fill"></i>' + (unread ? '<span class="badge-count">' + unread + '</span>' : '') + '</span>' +
        '<span class="lbl">' + (unread ? 'New reply' : (me.token ? 'Continue chat' : 'Chat with us')) +
        '<small>' + (live.online ? 'Reception online' : 'We reply quickly') + '</small></span>';
  }
  function setPresence() {
    win.classList.toggle('is-away', live.enabled && !live.online);
    if (!win.classList.contains('open')) setLauncher();
    presence.textContent = !live.enabled ? 'Assistant · replies instantly'
      : live.online ? 'Online now · replies in minutes'
        : 'Away · we will reply soon';
  }
  function toggle(open) {
    win.classList.toggle('open', open);
    document.body.classList.toggle('chat-open', open);
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { unread = 0; }
    setLauncher();
    if (open && !started) { started = true; begin(); } else if (open) schedule(0);
    if (open && window.matchMedia('(min-width: 576px)').matches) setTimeout(function () { input.focus(); }, 250);
  }
  launcher.addEventListener('click', function () { unlockAudio(); toggle(!win.classList.contains('open')); });
  win.querySelector('.chat-close').addEventListener('click', function () { toggle(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && win.classList.contains('open')) toggle(false); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-open-chat]');
    if (b) { e.preventDefault(); toggle(true); }
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
  });
  input.addEventListener('input', function () {
    input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 110) + 'px';
    form.classList.toggle('ready', !!input.value.trim());
  });

  // ---------------------------------------------------------------- Sound (soft chime for staff replies)
  var audio = null;
  function unlockAudio() {
    try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
  }
  function chime() {
    if (!audio) return;
    try {
      var t = audio.currentTime;
      [[880, 0], [1320, 0.12]].forEach(function (n) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]);
        g.gain.exponentialRampToValueAtTime(0.12, t + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.35);
        o.connect(g); g.connect(audio.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.4);
      });
    } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- Rendering
  function scroll() { body.scrollTop = body.scrollHeight; }
  function time(at) {
    var d = at ? new Date(String(at).replace(' ', 'T')) : new Date();
    return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }
  // Each message sits in a row; consecutive messages from the same sender are grouped (one avatar, tighter spacing).
  var lastKey = '';
  function place(el, key, initial) {
    var right = key === 'user';
    var r = document.createElement('div');
    r.className = 'msg-row ' + (right ? 'right' : 'left') + (key === lastKey ? ' cont' : '');
    if (!right) {
      var a = document.createElement('div');
      a.className = 'mav' + (initial ? ' agent' : '');
      if (initial) a.textContent = initial; else a.innerHTML = '<i class="bi bi-heart-pulse-fill"></i>';
      r.appendChild(a);
    }
    r.appendChild(el);
    body.appendChild(r); lastKey = key; scroll();
    return r;
  }
  function bubble(cls, text, meta) {
    meta = meta || {};
    var m = document.createElement('div');
    m.className = 'msg ' + cls;
    if (meta.who) { var w = document.createElement('div'); w.className = 'who'; w.textContent = meta.who; m.appendChild(w); }
    var t = document.createElement('div'); t.className = 'txt'; t.textContent = text; m.appendChild(t);
    var s = document.createElement('div'); s.className = 'at'; s.textContent = time(meta.at); m.appendChild(s);
    var agent = cls === 'agent';
    place(m, agent ? 'agent:' + (meta.name || '') : cls, agent ? (meta.name || 'R').charAt(0).toUpperCase() : '');
    return m;
  }
  function userMsg(text, at) { return bubble('user', text, { at: at }); }
  function agentMsg(text, name, at) { return bubble('agent', text, { who: (name || 'Reception') + ' · Reception', name: name, at: at }); }
  function systemMsg(text) {
    var m = document.createElement('div');
    m.className = 'msg-system';
    m.textContent = text;
    body.appendChild(m); lastKey = ''; scroll();
  }
  // Assistant HTML is built only from trusted strings or escaped user input.
  function bot(html, chips, delay) {
    clearChips();
    var t = document.createElement('div');
    t.className = 'msg bot typing';
    t.innerHTML = '<span></span><span></span><span></span>';
    var before = lastKey;
    var typingRow = place(t, 'bot');
    setTimeout(function () {
      typingRow.remove(); lastKey = before;
      var m = document.createElement('div');
      m.className = 'msg bot';
      m.innerHTML = html;
      place(m, 'bot');
      if (chips && chips.length) renderChips(chips);
      scroll();
    }, delay == null ? 450 : delay);
  }
  function clearChips() { body.querySelectorAll('.chips').forEach(function (c) { c.remove(); }); }
  function renderChips(chips) {
    var wrap = document.createElement('div');
    wrap.className = 'chips';
    chips.forEach(function (c) {
      var el;
      if (c.href) {
        el = document.createElement('a');
        el.href = c.href;
        if (c.href.indexOf('http') === 0) { el.target = '_blank'; el.rel = 'noopener'; }
        el.style.textDecoration = 'none';
      } else {
        el = document.createElement('button');
        el.type = 'button';
        el.addEventListener('click', function () { clearChips(); if (!c.silent) userMsg(c.label); c.action(); });
      }
      el.className = 'chip' + (c.primary ? ' primary' : '');
      el.innerHTML = (c.icon ? '<i class="bi ' + c.icon + '"></i> ' : '') + esc(c.label);
      wrap.appendChild(el);
    });
    body.appendChild(wrap); lastKey = ''; scroll();
  }

  // ---------------------------------------------------------------- Live chat
  /** Chip that hands the visitor over to reception with a ready-made first message. */
  function liveChip(label, message, topic) {
    return { label: label, icon: 'bi-chat-heart', primary: true, silent: true, action: function () { connect(message, topic); } };
  }
  var talkChip = function () { return liveChip('Talk to reception', '', ''); };

  function renderServerMessage(m) {
    if (live.rendered[m.id]) return;
    live.rendered[m.id] = true;
    live.lastId = Math.max(live.lastId, m.id);
    if (m.sender === 'visitor') {
      var i = live.pending.indexOf(m.body);
      if (i > -1) { live.pending.splice(i, 1); return; }     // already shown when it was typed
      userMsg(m.body, m.at);
    } else if (m.sender === 'agent') {
      agentMsg(m.body, m.agent, m.at);
      if (!win.classList.contains('open') || document.hidden) { unread++; setLauncher(); chime(); }
    } else if (m.sender === 'system') {
      systemMsg(m.body);
    } else {
      bubble('bot', m.body, { at: m.at });
    }
  }

  /** Start (or continue) a conversation with reception. `rendered`: the message bubble is already on screen. */
  function connect(message, topic, opts) {
    opts = opts || {};
    message = (message || '').trim();
    if (!live.enabled) return whatsappFallback(message || (topic ? 'I would like to know about ' + topic : ''));
    if (message && !opts.rendered) userMsg(message);
    if (message) live.pending.push(message);
    if (me.token) {
      if (opts.appointment) request('POST', '/' + me.token + '/appointment', opts.appointment).then(function () { schedule(0); }).catch(showError);
      if (message) sendLive(message);
      else if (!opts.appointment) bot('You are connected with our reception team. Please type your message below.');
      return;
    }
    afterDetails = function () {
      clearChips();
      request('POST', '/start', {
        name: me.name, phone: me.phone, message: message, topic: topic || '', page: location.pathname, appointment: opts.appointment
      }).then(function (r) {
        me.token = r.token; saveStore();
        live.online = r.online; setPresence(); setLauncher();
        r.messages.forEach(renderServerMessage);
        input.placeholder = 'Type your message…';
        schedule(2500);
      }).catch(function (e) { live.pending = []; showError(e); });
    };
    askDetails();
  }

  function askDetails() {
    if (me.name && me.phone) { var go = afterDetails; afterDetails = null; return go(); }
    if (!me.name) {
      state = 'c-name';
      return bot('Sure! Before I connect you to our reception team, may I know your <strong>name</strong>?');
    }
    state = 'c-phone';
    bot('Thank you, ' + esc(me.name.split(' ')[0]) + '. Your <strong>mobile number</strong>, please? Our team will call you if the chat gets disconnected.');
  }
  function detailsStep(text) {
    if (state === 'c-name') {
      if (text.length < 2) return bot('Please enter your name.');
      me.name = text; saveStore();
      return askDetails();
    }
    if (state === 'c-phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return bot('That doesn\'t look like a valid mobile number. Please enter a 10-digit number.');
      me.phone = text; saveStore(); state = null;
      return askDetails();
    }
  }

  function sendLive(text) {
    request('POST', '/' + me.token + '/messages', { body: text }).then(function (r) {
      live.rendered[r.id] = true;
      var i = live.pending.indexOf(text);
      if (i > -1) live.pending.splice(i, 1);
      schedule(1200);
    }).catch(function (e) {
      if (e.status === 404) { forget(); return bot('That chat has expired. Let\'s start a new one.', [liveChip('Send my message again', text, '')]); }
      showError(e);
    });
  }
  function showError(e) {
    bot('Sorry, the message could not be sent (' + esc(e.message) + '). Please try again, or call us on <a href="' + telLink(D.phone) + '">' + esc(D.phone) + '</a>.');
  }
  function forget() {
    me.token = null; saveStore();
    live.lastId = 0; live.rendered = {}; live.pending = []; live.status = null;
    setLauncher();
  }

  function poll() {
    live.timer = null;
    if (!me.token) {
      if (win.classList.contains('open')) request('GET', '/status').then(applyStatus).catch(function () {}).then(function () { schedule(); });
      return;
    }
    request('GET', '/' + me.token + '?after=' + live.lastId).then(function (r) {
      live.online = r.online; setPresence();
      r.messages.forEach(renderServerMessage);
      if (r.status === 'closed' && live.status !== 'closed' && live.loaded) {
        renderChips([{ label: 'Start a new chat', icon: 'bi-plus-circle', silent: true, action: function () { forget(); body.innerHTML = ''; greet(); } }, menuChip]);
      }
      live.status = r.status; live.loaded = true;
    }).catch(function (e) { if (e.status === 404) forget(); }).then(function () { schedule(); });
  }
  /** Poll quickly while the window is open, slowly in the background. */
  function schedule(ms) {
    if (live.timer) clearTimeout(live.timer);
    if (ms == null) ms = !me.token ? 30000 : (win.classList.contains('open') && !document.hidden ? 3000 : 12000);
    if (!me.token && !win.classList.contains('open')) return;
    live.timer = setTimeout(poll, ms);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && me.token) schedule(0); });

  function applyStatus(r) {
    live.enabled = r.enabled !== false; live.online = !!r.online; live.welcome = r.welcome || '';
    setPresence();
  }

  function whatsappFallback(text) {
    bot('Our team will help you on WhatsApp.<br><a class="btn btn-wa btn-sm" href="' + waLink('Hello Lifeline Hospital, ' + (text || 'I need some help.')) +
      '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i>Open WhatsApp</a>', [menuChip]);
  }

  // ---------------------------------------------------------------- Start
  function begin() {
    setPresence();
    if (me.token) {
      // Restore the ongoing conversation
      request('GET', '/' + me.token + '?after=0').then(function (r) {
        live.online = r.online; live.status = r.status; setPresence();
        if (r.name && !me.name) { me.name = r.name; me.phone = r.phone; saveStore(); }
        r.messages.forEach(renderServerMessage);
        live.loaded = true;
        if (r.status === 'closed') renderChips([{ label: 'Start a new chat', icon: 'bi-plus-circle', silent: true, action: function () { forget(); body.innerHTML = ''; greet(); } }, menuChip]);
        schedule();
      }).catch(function () { forget(); greet(); });
      return;
    }
    request('GET', '/status').then(applyStatus).catch(function () { live.enabled = true; }).then(greet);
  }
  /** Welcome screen: greeting card with the four main actions as tiles, then the other topics as chips. */
  function greet() {
    clearChips(); lastKey = '';
    var text = (live.welcome || 'Welcome to Lifeline Superspeciality Hospital & Heart Centre, Jhansi. How can we help you today?')
      .replace(/^\s*namaste[!,.\s]*/i, '');
    var hero = document.createElement('div');
    hero.className = 'chat-hero';
    hero.innerHTML = '<div class="hello">Namaste &#128591;</div><p>' + esc(text) + ' Type your question below or pick an option.</p><div class="cw-grid"></div>';
    var cards = [
      { label: 'Talk to reception', sub: live.online ? 'Online now, chat live' : 'Leave us a message', icon: 'bi-chat-heart-fill', tone: 'primary', run: function () { connect('', ''); } },
      { label: 'Book appointment', sub: 'Pick department & day', icon: 'bi-calendar2-heart-fill', echo: true, run: startBooking },
      { label: 'Find a doctor', sub: D.doctors.length + ' specialists', icon: 'bi-person-badge-fill', echo: true, run: askDoctor },
      { label: 'Emergency', sub: '24x7 numbers & ambulance', icon: 'bi-telephone-plus-fill', tone: 'danger', echo: true, run: emergency }
    ];
    var grid = hero.querySelector('.cw-grid');
    cards.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cw-card' + (c.tone ? ' ' + c.tone : '');
      b.innerHTML = '<span class="cw-icon"><i class="bi ' + c.icon + '"></i></span><strong>' + esc(c.label) + '</strong><small>' + esc(c.sub) + '</small>';
      b.addEventListener('click', function () { clearChips(); if (c.echo) userMsg(c.label); c.run(); });
      grid.appendChild(b);
    });
    body.appendChild(hero);
    renderChips([
      { label: 'Our services', icon: 'bi-clipboard2-pulse', action: showServices },
      { label: 'Departments', icon: 'bi-diagram-3', action: showDepartments },
      { label: 'Ayushman & insurance', icon: 'bi-shield-check', action: ayushman },
      { label: 'Location & timings', icon: 'bi-geo-alt', action: location_ }
    ]);
    body.scrollTop = 0;
  }

  // ---------------------------------------------------------------- Assistant flows
  var menuChip = { label: 'Main menu', icon: 'bi-grid', action: function () { state = null; mainMenu(); } };
  function mainMenu() { bot('What would you like help with?', mainChips()); }
  function mainChips() {
    return [
      talkChip(),
      { label: 'Book appointment', icon: 'bi-calendar2-heart', action: startBooking },
      { label: 'Our services', icon: 'bi-clipboard2-pulse', action: showServices },
      { label: 'Departments', icon: 'bi-diagram-3', action: showDepartments },
      { label: 'Find a doctor', icon: 'bi-person-badge', action: askDoctor },
      { label: 'Emergency / Ambulance', icon: 'bi-telephone-plus', action: emergency },
      { label: 'Ayushman & insurance', icon: 'bi-shield-check', action: ayushman },
      { label: 'Location & timings', icon: 'bi-geo-alt', action: location_ }
    ];
  }

  function emergency() {
    state = null;
    bot('&#128680; <strong>For a medical emergency, please call immediately:</strong><br>' +
      '<a href="' + telLink(D.emergency) + '">Emergency: ' + esc(D.emergency) + '</a><br>' +
      '<a href="tel:+919151555179">Cardiac surgery emergency: +91 9151555179</a><br>' +
      '<a href="' + telLink(D.ambulance) + '">Ambulance: ' + esc(D.ambulance) + '</a><br><br>Our emergency department and ICU are open 24x7.',
      [{ label: 'Call emergency', href: telLink(D.emergency) }, { label: 'Call ambulance', href: telLink(D.ambulance) }, talkChip(), menuChip]);
  }

  function ayushman() {
    state = null;
    bot('Yes, we accept the <strong>Ayushman Bharat (PM-JAY) card</strong> for cashless treatment, as well as major health insurance and TPA cashless claims.<br><br>TPA / cashless desk: <a href="tel:+917518910666">+91 7518910666</a>',
      [liveChip('Check my eligibility', 'I would like to check if my treatment is covered under Ayushman Card / insurance.', 'Ayushman / insurance'), menuChip]);
  }

  function location_() {
    state = null;
    bot('&#128205; ' + esc(D.address) + '<br>&#128336; Open <strong>24 hours, 7 days a week</strong>.<br>Ample parking is available.<br>' +
      '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Lifeline Superspeciality Hospital Jhansi') + '" target="_blank" rel="noopener">Open in Google Maps</a>',
      [{ label: 'Call reception', href: telLink(D.phone) }, talkChip(), menuChip]);
  }

  function showServices() {
    state = null;
    var chips = D.services.map(function (s) { return { label: s.name, action: function () { serviceInfo(s); } }; });
    chips.push(menuChip);
    bot('We offer these services. Tap one to learn more:', chips);
  }
  function serviceInfo(s) {
    state = null;
    bot('<strong>' + esc(s.name) + '</strong><br>' + esc(s.desc),
      [liveChip('Ask reception about this', 'I would like to know more about ' + s.name + ' (cost, timing, preparation).', s.name),
        { label: 'Book appointment for this', action: function () { startBooking(s.name); } },
        { label: 'Read more', href: s.url }, { label: 'Other services', action: showServices }, menuChip]);
  }

  function showDepartments() {
    state = null;
    var chips = D.departments.map(function (d) { return { label: d.name, action: function () { deptInfo(d); } }; });
    chips.push(menuChip);
    bot('Our specialities. Tap one to know more:', chips);
  }
  function deptInfo(d) {
    state = null;
    bot('<strong>' + esc(d.name) + '</strong><br>' + esc(d.desc),
      [liveChip('Ask reception', 'I have a question about the ' + d.name + ' department.', d.name),
        { label: 'Book appointment', action: function () { startBooking(d.name); } }, { label: 'Find a doctor', action: askDoctor }, menuChip]);
  }

  function askDoctor() {
    state = 'doctor';
    bot('Please type the <strong>doctor\'s name</strong> or a <strong>speciality</strong> (e.g. "cardiology", "Praveen Jain", "ENT").', [{ label: 'See all doctors', href: '/doctors' }, menuChip]);
  }
  function findDoctors(q) {
    q = q.toLowerCase().replace(/^dr\.?\s*/, '').trim();
    var aliases = expand(q);
    return D.doctors.filter(function (d) {
      var hay = (d.name + ' ' + d.spec).toLowerCase().replace(/\./g, '');
      var qq = q.replace(/\./g, '');
      return hay.indexOf(qq) > -1 || aliases.some(function (a) { return hay.indexOf(a) > -1; }) ||
        qq.split(/\s+/).filter(function (w) { return w.length > 3; }).some(function (w) { return hay.indexOf(w) > -1; });
    });
  }
  function showDoctors(list) {
    state = null;
    var html = 'I found ' + list.length + ' doctor' + (list.length > 1 ? 's' : '') + ':';
    list.slice(0, 5).forEach(function (d) {
      html += '<div class="mt-2"><strong>' + esc(d.name) + '</strong><br><small class="text-muted">' + esc(d.spec) + ' &middot; ' + esc(d.qual) + '</small></div>';
    });
    if (list.length > 5) html += '<div class="mt-2"><a href="/doctors">See all ' + list.length + ' results</a></div>';
    var chips = list.slice(0, 3).map(function (d) {
      return { label: 'Book with ' + d.name, action: function () { startBooking(d.name + ' (' + d.spec + ')'); } };
    });
    bot(html, chips.concat([liveChip('Ask about timings', 'What are the OPD timings of ' + list[0].name + '?', list[0].name), { label: 'Search again', action: askDoctor }, menuChip]));
  }

  // Appointment: name -> phone -> department -> day -> sent to reception (appears in Admin -> Live chat + Appointments)
  function startBooking(topic) {
    booking = { topic: typeof topic === 'string' ? topic : '' };
    if (me.name && me.phone) {
      booking.name = me.name; booking.phone = me.phone;
      bot('Sure, let\'s book your appointment' + (booking.topic ? ' for <strong>' + esc(booking.topic) + '</strong>' : '') + '. &#128203;<br>Is it for <strong>' + esc(me.name) + '</strong>?',
        [{ label: 'Yes', action: function () { booking.topic ? askDay() : askDept(); } },
          { label: 'Someone else', action: function () { state = 'b-name'; bot('What is the <strong>patient\'s name</strong>?'); } }]);
      return;
    }
    state = 'b-name';
    bot('Sure, let\'s book your appointment' + (booking.topic ? ' for <strong>' + esc(booking.topic) + '</strong>' : '') + '. &#128203;<br>What is the <strong>patient\'s name</strong>?', [menuChip]);
  }
  function bookingStep(text) {
    if (state === 'b-name') {
      if (text.length < 2) return bot('Please enter the patient\'s full name.');
      booking.name = text;
      if (me.phone) { booking.phone = me.phone; return booking.topic ? askDay() : askDept(); }
      state = 'b-phone';
      return bot('Thank you. What is your <strong>mobile number</strong>?');
    }
    if (state === 'b-phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return bot('That doesn\'t look like a valid mobile number. Please enter a 10-digit number.');
      booking.phone = text;
      return booking.topic ? askDay() : askDept();
    }
    if (state === 'b-dept') { booking.topic = text; return askDay(); }
    if (state === 'b-day') { booking.day = text; return confirmBooking(); }
  }
  function askDept() {
    state = 'b-dept';
    var chips = D.departments.map(function (d) { return { label: d.name, action: function () { booking.topic = d.name; askDay(); } }; });
    chips.unshift({ label: 'Not sure / General', action: function () { booking.topic = 'General consultation'; askDay(); } });
    bot('Which <strong>department</strong> do you need? Tap one or type it.', chips);
  }
  function askDay() {
    state = 'b-day';
    var fmt = function (offset) {
      var d = new Date(); d.setDate(d.getDate() + offset);
      return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    };
    bot('When would you like to visit? Tap an option or type a date.', [
      { label: 'Today (' + fmt(0) + ')', action: function () { booking.day = 'Today, ' + fmt(0); confirmBooking(); } },
      { label: 'Tomorrow (' + fmt(1) + ')', action: function () { booking.day = 'Tomorrow, ' + fmt(1); confirmBooking(); } },
      { label: 'Earliest available', action: function () { booking.day = 'Earliest available'; confirmBooking(); } }
    ]);
  }
  function confirmBooking() {
    state = null;
    if (!me.name) me.name = booking.name;
    if (!me.phone) me.phone = booking.phone;
    saveStore();
    bot('&#9989; Thank you! Your appointment request has been sent to our reception:<br><strong>Patient:</strong> ' + esc(booking.name) +
      '<br><strong>Phone:</strong> ' + esc(booking.phone) + '<br><strong>For:</strong> ' + esc(booking.topic) + '<br><strong>When:</strong> ' + esc(booking.day) +
      '<br><br>They will confirm your slot here in this chat or call you.');
    var appt = { department: booking.topic, day: booking.day, patient: booking.name, phone: booking.phone };
    if (!live.enabled) {
      return whatsappFallback(['I would like to book an appointment.', 'Name: ' + booking.name, 'Phone: ' + booking.phone,
        'Department / Service: ' + booking.topic, 'Preferred day: ' + booking.day].join('\n'));
    }
    var note = booking.name !== me.name ? 'Appointment for ' + booking.name + ' (' + booking.phone + ')' : '';
    connect(note, booking.topic, { appointment: appt });
  }

  // ---------------------------------------------------------------- Free-text understanding (only before a chat starts)
  var ALIASES = [
    [/bypass|cabg|valve|avr|mvr|dvr|open heart/, 'Open Heart Bypass Surgery'],
    [/angioplast|stent|blockage/, 'Angioplasty'], [/angiograph/, 'Angiography'],
    [/pacemaker/, 'Pacemaker'], [/echo|doppler/, '2D Echo Color Doppler'], [/\btmt\b|treadmill|stress test/, 'Treadmill Test (TMT)'],
    [/holter/, 'Holter Monitoring'], [/\bct\b|ct scan|cat scan/, 'CT Scan'], [/\bmri\b/, 'MRI'], [/x-?ray/, 'X-Ray'],
    [/ultrasound|sonograph/, 'Ultrasound'], [/endoscop/, 'Endoscopy'], [/colonoscop/, 'Colonoscopy'], [/dialysis/, 'Dialysis'],
    [/pft|lung|breath|asthma/, 'Pulmonary Function Test'], [/lab|blood test|patholog|test report/, '24-Hour Pathology'],
    [/pharmac|medicine|chemist/, '24-Hour Pharmacy'], [/diet|nutrition|weight/, 'Dietitian'],
    [/heart|cardio|bp\b|blood pressure/, 'Cardiology'], [/child|baby|kid|infant|newborn|paediat|pediat/, 'Child Disease (Paediatrics)'],
    [/stomach|liver|gastro|acidity|digest/, 'Gastroenterology'], [/kidney|nephro/, 'Nephrology'], [/urine|urolog|prostate|stone/, 'Urology'],
    [/\bent\b|ear|nose|throat|sinus/, 'E.N.T.'], [/brain|stroke|paralysis|neuro|seizure|epilep|headache|migraine/, 'Neurology'],
    [/spine|neurosurg/, 'Neurosurgery'], [/bone|joint|fracture|knee|ortho|back pain/, 'Orthopaedics'],
    [/hernia|gall|appendix|laparo|piles|surgery/, 'General & Laparoscopic Surgery'], [/fever|diabetes|sugar|thyroid|physician/, 'General Medicine'],
    [/pregnan|gyn|women|delivery|period/, 'Gynaecology & Obstetrics'], [/physio|rehab/, 'Physiotherapy'],
    [/mental|stress|anxiety|depress|psych/, 'Psychology & Psychiatry'], [/icu|critical|anaesth|anesth/, 'Anaesthesia & Critical Care']
  ];
  var SPEC_WORDS = { cardio: ['cardio'], heart: ['cardio'], ent: ['e.n.t'], child: ['paediatric'], kid: ['paediatric'], bone: ['orthopaed'], ortho: ['orthopaed'],
    skin: ['dermatolog'], eye: ['ophthalm'], women: ['gynaec'], gyn: ['gynaec'], brain: ['neuro'], kidney: ['urolog'], stomach: ['gastro'], mental: ['psych'] };
  function expand(q) {
    var out = [];
    Object.keys(SPEC_WORDS).forEach(function (k) {
      if (new RegExp('\\b' + k + (k === 'ent' ? '\\b' : '')).test(q)) out = out.concat(SPEC_WORDS[k]);
    });
    return out;
  }
  function findTopic(t) {
    for (var i = 0; i < ALIASES.length; i++) {
      if (ALIASES[i][0].test(t)) {
        var name = ALIASES[i][1];
        var s = D.services.filter(function (x) { return x.name === name; })[0];
        if (s) return s.name;
        var d = D.departments.filter(function (x) { return x.name === name; })[0];
        if (d) return d.name;
      }
    }
    return '';
  }

  /** Before a chat exists: instant answers for clear intents, everything else goes to reception. */
  function understand(raw) {
    var t = raw.toLowerCase();
    if (/chest pain|heart attack|unconscious|accident|bleeding|emergency|ambulance|serious|urgent/.test(t)) {
      emergency();
      return;
    }
    if (/^(hi|hello|hey|namaste|namaskar|hii+|good (morning|evening|afternoon))\W*$/.test(t)) {
      return bot('Hello! &#128075; How can we help you? Type your question and our reception team will reply, or choose an option.', mainChips());
    }
    if (/^(thank|thanks|dhanyavad|shukriya)/.test(t)) return bot('You\'re welcome! Wishing you good health. &#128154;', [menuChip]);
    if (/appoint|book|opd|checkup|check-up/.test(t) && t.length < 60) return startBooking(findTopic(t));
    if (/^(address|location|where|map|directions?|timings?)\b/.test(t) && t.length < 40) return location_();
    connect(raw, findTopic(t), { rendered: true });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = ''; input.style.height = 'auto'; form.classList.remove('ready');
    unlockAudio();
    clearChips();
    if (state === 'c-name' || state === 'c-phone') { userMsg(text); return detailsStep(text); }
    if (state && state.indexOf('b-') === 0) { userMsg(text); return bookingStep(text); }
    if (state === 'doctor') {
      userMsg(text);
      var list = findDoctors(text);
      if (list.length) return showDoctors(list);
      state = null;
      return bot('Sorry, I couldn\'t find that doctor. Our reception can help you find the right specialist.', [liveChip('Ask reception', 'I am looking for a doctor: ' + text, ''), { label: 'Search again', action: askDoctor }, menuChip]);
    }
    userMsg(text);
    if (me.token) { live.pending.push(text); return sendLive(text); }
    understand(text);
  });

  setLauncher();
  if (me.token) schedule(1500);   // background check for replies while the window is closed
})();
