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

  // Hindi website: texts are looked up in the dictionary passed by the site (client/src/hi.json). {0}, {1}… are filled in.
  var HI = D.lang === 'hi';
  function T(text) {
    var args = arguments, out = (D.dict && D.dict[text]) || text;
    return out.replace(/\{(\d)\}/g, function (m, n) { return args[+n + 1] == null ? '' : args[+n + 1]; });
  }
  // Appointment requests reach reception with the English department / service / doctor name.
  var toEnglish = {};
  [D.departments, D.services].forEach(function (list) { list.forEach(function (x) { if (x.en) toEnglish[x.name] = x.en; }); });
  D.doctors.forEach(function (d) { toEnglish[d.name + ' (' + d.spec + ')'] = (d.en || d.name) + ' (' + (d.specEn || d.spec) + ')'; toEnglish[d.name] = d.en || d.name; });
  function EN(name) { return toEnglish[name] || name; }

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
        if (!r.ok) { var e = new Error(T(data.error || 'Something went wrong')); e.status = r.status; throw e; }
        return data;
      });
    });
  }

  // ---------------------------------------------------------------- UI
  var launcher = document.createElement('button');
  launcher.className = 'chat-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', T('Open chat'));
  launcher.setAttribute('aria-expanded', 'false');

  var win = document.createElement('div');
  win.className = 'chat-window';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', T('Chat with Lifeline Hospital'));
  win.innerHTML =
    '<div class="chat-head"><div class="av"><i class="bi bi-heart-pulse-fill"></i><span class="pres-dot"></span></div>' +
    '<div class="who"><strong>' + T('Lifeline Reception') + '</strong><small class="presence">' + T('Connecting…') + '</small></div>' +
    '<a class="head-btn" href="' + telLink(D.phone) + '" aria-label="' + T('Call reception') + '" title="' + T('Call reception') + '"><i class="bi bi-telephone-fill"></i></a>' +
    '<button type="button" class="head-btn chat-close" aria-label="Close chat" title="Close"><i class="bi bi-chevron-down"></i></button></div>' +
    '<div class="chat-body" aria-live="polite"></div>' +
    '<form class="chat-input"><textarea rows="1" placeholder="' + T('Type your message…') + '" aria-label="' + T('Type your message…') + '" maxlength="1000"></textarea>' +
    '<button type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button></form>' +
    '<div class="chat-foot"><span class="em-dot"></span>' + T('Emergency 24x7:') + ' <a href="' + telLink(D.emergency) + '">' + esc(D.emergency || '') + '</a></div>';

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
        '<span class="lbl">' + T(unread ? 'New reply' : (me.token ? 'Continue chat' : 'Chat with us')) +
        '<small>' + T(live.online ? 'Reception online' : 'We reply quickly') + '</small></span>';
  }
  function setPresence() {
    win.classList.toggle('is-away', live.enabled && !live.online);
    if (!win.classList.contains('open')) setLauncher();
    presence.textContent = T(!live.enabled ? 'Assistant · replies instantly'
      : live.online ? 'Online now · replies in minutes'
        : 'Away · we will reply soon');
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
    return isNaN(d) ? '' : d.toLocaleTimeString(HI ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' });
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
  function agentMsg(text, name, at) { return bubble('agent', text, { who: (name || T('Reception')) + ' · ' + T('Reception'), name: name, at: at }); }
  function systemMsg(text) {
    var m = document.createElement('div');
    m.className = 'msg-system';
    m.textContent = T(text);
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
  var talkChip = function () { return liveChip(T('Talk to reception'), '', ''); };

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
      bubble('bot', T(m.body), { at: m.at });
    }
  }

  /** Start (or continue) a conversation with reception. `rendered`: the message bubble is already on screen. */
  function connect(message, topic, opts) {
    opts = opts || {};
    message = (message || '').trim();
    if (!live.enabled) return whatsappFallback(message || (topic ? T('I would like to know about {0}', topic) : ''));
    if (message && !opts.rendered) userMsg(message);
    if (message) live.pending.push(message);
    if (me.token) {
      if (opts.appointment) request('POST', '/' + me.token + '/appointment', opts.appointment).then(function () { schedule(0); }).catch(showError);
      if (message) sendLive(message);
      else if (!opts.appointment) bot(T('You are connected with our reception team. Please type your message below.'));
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
        input.placeholder = T('Type your message…');
        schedule(2500);
      }).catch(function (e) { live.pending = []; showError(e); });
    };
    askDetails();
  }

  function askDetails() {
    if (me.name && me.phone) { var go = afterDetails; afterDetails = null; return go(); }
    if (!me.name) {
      state = 'c-name';
      return bot(T('Sure! Before I connect you to our reception team, may I know your <strong>name</strong>?'));
    }
    state = 'c-phone';
    bot(T('Thank you, {0}. Your <strong>mobile number</strong>, please? Our team will call you if the chat gets disconnected.', esc(me.name.split(' ')[0])));
  }
  function detailsStep(text) {
    if (state === 'c-name') {
      if (text.length < 2) return bot(T('Please enter your name.'));
      me.name = text; saveStore();
      return askDetails();
    }
    if (state === 'c-phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return bot(T('That doesn\'t look like a valid mobile number. Please enter a 10-digit number.'));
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
      if (e.status === 404) { forget(); return bot(T('That chat has expired. Let\'s start a new one.'), [liveChip(T('Send my message again'), text, '')]); }
      showError(e);
    });
  }
  function showError(e) {
    bot(T('Sorry, the message could not be sent ({0}). Please try again, or call us on {1}.', esc(e.message), '<a href="' + telLink(D.phone) + '">' + esc(D.phone) + '</a>'));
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
        renderChips([{ label: T('Start a new chat'), icon: 'bi-plus-circle', silent: true, action: function () { forget(); body.innerHTML = ''; greet(); } }, menuChip]);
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
    bot(T('Our team will help you on WhatsApp.') + '<br><a class="btn btn-wa btn-sm" href="' + waLink(T('Hello Lifeline Hospital') + ', ' + (text || T('I need some help.'))) +
      '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i>' + T('Open WhatsApp') + '</a>', [menuChip]);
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
        if (r.status === 'closed') renderChips([{ label: T('Start a new chat'), icon: 'bi-plus-circle', silent: true, action: function () { forget(); body.innerHTML = ''; greet(); } }, menuChip]);
        schedule();
      }).catch(function () { forget(); greet(); });
      return;
    }
    request('GET', '/status').then(applyStatus).catch(function () { live.enabled = true; }).then(greet);
  }
  /** Welcome screen: greeting card with the four main actions as tiles, then the other topics as chips. */
  function greet() {
    clearChips(); lastKey = '';
    var text = T((live.welcome || 'Welcome to Lifeline Superspeciality Hospital & Heart Centre, Jhansi. How can we help you today?')
      .replace(/^\s*namaste[!,.\s]*/i, ''));
    var hero = document.createElement('div');
    hero.className = 'chat-hero';
    hero.innerHTML = '<div class="hello">' + T('Namaste') + ' &#128591;</div><p>' + esc(text) + ' ' + T('Type your question below or pick an option.') + '</p><div class="cw-grid"></div>';
    var cards = [
      { label: T('Talk to reception'), sub: T(live.online ? 'Online now, chat live' : 'Leave us a message'), icon: 'bi-chat-heart-fill', tone: 'primary', run: function () { connect('', ''); } },
      { label: T('Book appointment'), sub: T('Pick department & day'), icon: 'bi-calendar2-heart-fill', echo: true, run: startBooking },
      { label: T('Find a doctor'), sub: T('{0} specialists', D.doctors.length), icon: 'bi-person-badge-fill', echo: true, run: askDoctor },
      { label: T('Emergency'), sub: T('24x7 numbers & ambulance'), icon: 'bi-telephone-plus-fill', tone: 'danger', echo: true, run: emergency }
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
      { label: T('Our services'), icon: 'bi-clipboard2-pulse', action: showServices },
      { label: T('Departments'), icon: 'bi-diagram-3', action: showDepartments },
      { label: T('Ayushman & insurance'), icon: 'bi-shield-check', action: ayushman },
      { label: T('Location & timings'), icon: 'bi-geo-alt', action: location_ }
    ]);
    body.scrollTop = 0;
  }

  // ---------------------------------------------------------------- Assistant flows
  var menuChip = { label: T('Main menu'), icon: 'bi-grid', action: function () { state = null; mainMenu(); } };
  function mainMenu() { bot(T('What would you like help with?'), mainChips()); }
  function mainChips() {
    return [
      talkChip(),
      { label: T('Book appointment'), icon: 'bi-calendar2-heart', action: startBooking },
      { label: T('Our services'), icon: 'bi-clipboard2-pulse', action: showServices },
      { label: T('Departments'), icon: 'bi-diagram-3', action: showDepartments },
      { label: T('Find a doctor'), icon: 'bi-person-badge', action: askDoctor },
      { label: T('Emergency / Ambulance'), icon: 'bi-telephone-plus', action: emergency },
      { label: T('Ayushman & insurance'), icon: 'bi-shield-check', action: ayushman },
      { label: T('Location & timings'), icon: 'bi-geo-alt', action: location_ }
    ];
  }

  function emergency() {
    state = null;
    bot('&#128680; <strong>' + T('For a medical emergency, please call immediately:') + '</strong><br>' +
      '<a href="' + telLink(D.emergency) + '">' + T('Emergency') + ': ' + esc(D.emergency) + '</a><br>' +
      '<a href="tel:+919151555179">' + T('Cardiac surgery emergency') + ': +91 9151555179</a><br>' +
      '<a href="' + telLink(D.ambulance) + '">' + T('Ambulance') + ': ' + esc(D.ambulance) + '</a><br><br>' + T('Our emergency department and ICU are open 24x7.'),
      [{ label: T('Call emergency'), href: telLink(D.emergency) }, { label: T('Call ambulance'), href: telLink(D.ambulance) }, talkChip(), menuChip]);
  }

  function ayushman() {
    state = null;
    bot(T('Yes, we accept the <strong>Ayushman Bharat (PM-JAY) card</strong> for cashless treatment, as well as major health insurance and TPA cashless claims.') + '<br><br>' + T('TPA / cashless desk:') + ' <a href="tel:+917518910666">+91 7518910666</a>',
      [liveChip(T('Check my eligibility'), T('I would like to check if my treatment is covered under Ayushman Card / insurance.'), 'Ayushman / insurance'), menuChip]);
  }

  function location_() {
    state = null;
    bot('&#128205; ' + esc(D.address) + '<br>&#128336; ' + T('Open <strong>24 hours, 7 days a week</strong>.') + '<br>' + T('Ample parking is available.') + '<br>' +
      '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Lifeline Superspeciality Hospital Jhansi') + '" target="_blank" rel="noopener">' + T('Open in Google Maps') + '</a>',
      [{ label: T('Call reception'), href: telLink(D.phone) }, talkChip(), menuChip]);
  }

  function showServices() {
    state = null;
    var chips = D.services.map(function (s) { return { label: s.name, action: function () { serviceInfo(s); } }; });
    chips.push(menuChip);
    bot(T('We offer these services. Tap one to learn more:'), chips);
  }
  function serviceInfo(s) {
    state = null;
    bot('<strong>' + esc(s.name) + '</strong><br>' + esc(s.desc),
      [liveChip(T('Ask reception about this'), T('I would like to know more about {0} (cost, timing, preparation).', s.name), EN(s.name)),
        { label: T('Book appointment for this'), action: function () { startBooking(s.name); } },
        { label: T('Read more'), href: s.url }, { label: T('Other services'), action: showServices }, menuChip]);
  }

  function showDepartments() {
    state = null;
    var chips = D.departments.map(function (d) { return { label: d.name, action: function () { deptInfo(d); } }; });
    chips.push(menuChip);
    bot(T('Our specialities. Tap one to know more:'), chips);
  }
  function deptInfo(d) {
    state = null;
    bot('<strong>' + esc(d.name) + '</strong><br>' + esc(d.desc),
      [liveChip(T('Ask reception'), T('I have a question about the {0} department.', d.name), EN(d.name)),
        { label: T('Book appointment'), action: function () { startBooking(d.name); } }, { label: T('Find a doctor'), action: askDoctor }, menuChip]);
  }

  function askDoctor() {
    state = 'doctor';
    bot(T('Please type the <strong>doctor\'s name</strong> or a <strong>speciality</strong> (e.g. "cardiology", "Praveen Jain", "ENT").'), [{ label: T('See all doctors'), href: '/doctors' }, menuChip]);
  }
  function findDoctors(q) {
    q = q.toLowerCase().replace(/^(dr|डॉ)\.?\s*/, '').trim();
    var aliases = expand(q);
    return D.doctors.filter(function (d) {
      var hay = (d.name + ' ' + d.spec + ' ' + (d.en || '') + ' ' + (d.specEn || '')).toLowerCase().replace(/\./g, '');
      var qq = q.replace(/\./g, '');
      return hay.indexOf(qq) > -1 || aliases.some(function (a) { return hay.indexOf(a) > -1; }) ||
        qq.split(/\s+/).filter(function (w) { return w.length > 3; }).some(function (w) { return hay.indexOf(w) > -1; });
    });
  }
  function showDoctors(list) {
    state = null;
    var html = list.length > 1 ? T('I found {0} doctors:', list.length) : T('I found 1 doctor:');
    list.slice(0, 5).forEach(function (d) {
      html += '<div class="mt-2"><strong>' + esc(d.name) + '</strong><br><small class="text-muted">' + esc(d.spec) + ' &middot; ' + esc(d.qual) + '</small></div>';
    });
    if (list.length > 5) html += '<div class="mt-2"><a href="/doctors">' + T('See all {0} results', list.length) + '</a></div>';
    var chips = list.slice(0, 3).map(function (d) {
      return { label: T('Book with {0}', d.name), action: function () { startBooking(d.name + ' (' + d.spec + ')'); } };
    });
    bot(html, chips.concat([liveChip(T('Ask about timings'), T('What are the OPD timings of {0}?', list[0].name), EN(list[0].name)), { label: T('Search again'), action: askDoctor }, menuChip]));
  }

  // Appointment: name -> phone -> department -> day -> sent to reception (appears in Admin -> Live chat + Appointments)
  function bookIntro() {
    return (booking.topic ? T('Sure, let\'s book your appointment for <strong>{0}</strong>.', esc(booking.topic)) : T('Sure, let\'s book your appointment.')) + ' &#128203;';
  }
  function startBooking(topic) {
    booking = { topic: typeof topic === 'string' ? topic : '' };
    if (me.name && me.phone) {
      booking.name = me.name; booking.phone = me.phone;
      bot(bookIntro() + '<br>' + T('Is it for <strong>{0}</strong>?', esc(me.name)),
        [{ label: T('Yes'), action: function () { booking.topic ? askDay() : askDept(); } },
          { label: T('Someone else'), action: function () { state = 'b-name'; bot(T('What is the <strong>patient\'s name</strong>?')); } }]);
      return;
    }
    state = 'b-name';
    bot(bookIntro() + '<br>' + T('What is the <strong>patient\'s name</strong>?'), [menuChip]);
  }
  function bookingStep(text) {
    if (state === 'b-name') {
      if (text.length < 2) return bot(T('Please enter the patient\'s full name.'));
      booking.name = text;
      if (me.phone) { booking.phone = me.phone; return booking.topic ? askDay() : askDept(); }
      state = 'b-phone';
      return bot(T('Thank you. What is your <strong>mobile number</strong>?'));
    }
    if (state === 'b-phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return bot(T('That doesn\'t look like a valid mobile number. Please enter a 10-digit number.'));
      booking.phone = text;
      return booking.topic ? askDay() : askDept();
    }
    if (state === 'b-dept') { booking.topic = text; return askDay(); }
    if (state === 'b-day') { booking.day = text; return confirmBooking(); }
  }
  function askDept() {
    state = 'b-dept';
    var chips = D.departments.map(function (d) { return { label: d.name, action: function () { booking.topic = d.name; askDay(); } }; });
    chips.unshift({ label: T('Not sure / General'), action: function () { booking.topic = T('General consultation'); askDay(); } });
    bot(T('Which <strong>department</strong> do you need? Tap one or type it.'), chips);
  }
  function askDay() {
    state = 'b-day';
    var fmt = function (offset) {
      var d = new Date(); d.setDate(d.getDate() + offset);
      return d.toLocaleDateString(HI ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    };
    bot(T('When would you like to visit? Tap an option or type a date.'), [
      { label: T('Today ({0})', fmt(0)), action: function () { booking.day = T('Today, {0}', fmt(0)); confirmBooking(); } },
      { label: T('Tomorrow ({0})', fmt(1)), action: function () { booking.day = T('Tomorrow, {0}', fmt(1)); confirmBooking(); } },
      { label: T('Earliest available'), action: function () { booking.day = T('Earliest available'); confirmBooking(); } }
    ]);
  }
  function confirmBooking() {
    state = null;
    if (!me.name) me.name = booking.name;
    if (!me.phone) me.phone = booking.phone;
    saveStore();
    bot('&#9989; ' + T('Thank you! Your appointment request has been sent to our reception:') + '<br><strong>' + T('Patient') + ':</strong> ' + esc(booking.name) +
      '<br><strong>' + T('Phone') + ':</strong> ' + esc(booking.phone) + '<br><strong>' + T('For') + ':</strong> ' + esc(booking.topic) + '<br><strong>' + T('When') + ':</strong> ' + esc(booking.day) +
      '<br><br>' + T('They will confirm your slot here in this chat or call you.'));
    var appt = { department: EN(booking.topic), day: booking.day, patient: booking.name, phone: booking.phone };
    if (!live.enabled) {
      return whatsappFallback([T('I would like to book an appointment.'), T('Name') + ': ' + booking.name, T('Phone') + ': ' + booking.phone,
        T('Department / Service') + ': ' + booking.topic, T('Preferred day') + ': ' + booking.day].join('\n'));
    }
    var note = booking.name !== me.name ? T('Appointment for {0} ({1})', booking.name, booking.phone) : '';
    connect(note, EN(booking.topic), { appointment: appt });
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
    [/mental|stress|anxiety|depress|psych/, 'Psychology & Psychiatry'], [/icu|critical|anaesth|anesth/, 'Anaesthesia & Critical Care'],
    // Hindi
    [/बाईपास|बायपास|वाल्व/, 'Open Heart Bypass Surgery'], [/एंजियोप्लास्टी|स्टेंट|ब्लॉकेज/, 'Angioplasty'], [/एंजियोग्राफी/, 'Angiography'],
    [/पेसमेकर/, 'Pacemaker'], [/ईको|इको/, '2D Echo Color Doppler'], [/सीटी/, 'CT Scan'], [/एमआरआई/, 'MRI'], [/एक्स-?\s?रे/, 'X-Ray'],
    [/अल्ट्रासाउंड|सोनोग्राफी/, 'Ultrasound'], [/एंडोस्कोपी/, 'Endoscopy'], [/कोलोनोस्कोपी/, 'Colonoscopy'], [/डायलिसिस/, 'Dialysis'],
    [/फेफड़|साँस|सांस|दमा|अस्थमा/, 'Pulmonary Function Test'], [/दिल|हृदय|हार्ट|ब्लड प्रेशर|बीपी/, 'Cardiology'], [/बच्च|शिशु/, 'Child Disease (Paediatrics)'],
    [/पेशाब|पथरी|प्रोस्टेट/, 'Urology'], [/किडनी|गुर्द/, 'Nephrology'], [/पेट|लिवर|गैस|एसिडिटी/, 'Gastroenterology'], [/कान|नाक|गला|गले/, 'E.N.T.'],
    [/दिमाग|मस्तिष्क|लकवा|मिर्गी|सिर ?दर्द|माइग्रेन/, 'Neurology'], [/हड्डी|जोड़|घुटन|फ्रैक्चर|कमर/, 'Orthopaedics'], [/हर्निया|अपेंडिक्स|बवासीर/, 'General & Laparoscopic Surgery'],
    [/बुखार|शुगर|डायबिटीज|मधुमेह|थायरॉ?इड/, 'General Medicine'], [/गर्भ|महिला|डिलीवरी|प्रसव|माहवारी/, 'Gynaecology & Obstetrics'], [/तनाव|अवसाद|डिप्रेशन|मानसिक/, 'Psychology & Psychiatry']
  ];
  var SPEC_WORDS = { cardio: ['cardio'], heart: ['cardio'], ent: ['e.n.t'], child: ['paediatric'], kid: ['paediatric'], bone: ['orthopaed'], ortho: ['orthopaed'],
    skin: ['dermatolog'], eye: ['ophthalm'], women: ['gynaec'], gyn: ['gynaec'], brain: ['neuro'], kidney: ['urolog'], stomach: ['gastro'], mental: ['psych'],
    'हृदय': ['cardio'], 'दिल': ['cardio'], 'हार्ट': ['cardio'], 'बच्च': ['paediatric'], 'हड्डी': ['orthopaed'], 'त्वचा': ['dermatolog'], 'आँख': ['ophthalm'], 'आंख': ['ophthalm'],
    'महिला': ['gynaec'], 'दिमाग': ['neuro'], 'किडनी': ['urolog'], 'पेट': ['gastro'], 'कान': ['e.n.t'], 'नाक': ['e.n.t'] };
  function expand(q) {
    var out = [];
    Object.keys(SPEC_WORDS).forEach(function (k) {
      if (/^[a-z]/.test(k) ? new RegExp('\\b' + k + (k === 'ent' ? '\\b' : '')).test(q) : q.indexOf(k) > -1) out = out.concat(SPEC_WORDS[k]);
    });
    return out;
  }
  function findTopic(t) {
    for (var i = 0; i < ALIASES.length; i++) {
      if (ALIASES[i][0].test(t)) {
        var name = ALIASES[i][1];
        var s = D.services.filter(function (x) { return (x.en || x.name) === name; })[0];
        if (s) return s.name;
        var d = D.departments.filter(function (x) { return (x.en || x.name) === name; })[0];
        if (d) return d.name;
      }
    }
    return '';
  }

  /** Before a chat exists: instant answers for clear intents, everything else goes to reception. */
  function understand(raw) {
    var t = raw.toLowerCase();
    if (/chest pain|heart attack|unconscious|accident|bleeding|emergency|ambulance|serious|urgent/.test(t) ||
      /(सीने|छाती|सीना).{0,12}दर्द|हार्ट ?अटैक|दिल का दौरा|बेहोश|दुर्घटना|एक्सी?डेंट|खून (बह|निकल)|रक्तस्राव|इमरजेंसी|इमर्जेंसी|आपात|एम्बुलेंस|एंबुलेंस|गंभीर/.test(t)) {
      emergency();
      return;
    }
    if (/^(hi|hello|hey|namaste|namaskar|hii+|good (morning|evening|afternoon)|नमस्ते|नमस्कार|हेलो|हैलो|हाय)[\s!.,।]*$/.test(t)) {
      return bot(T('Hello! &#128075; How can we help you? Type your question and our reception team will reply, or choose an option.'), mainChips());
    }
    if (/^(thank|thanks|dhanyavad|shukriya|धन्यवाद|शुक्रिया)/.test(t)) return bot(T('You\'re welcome! Wishing you good health. &#128154;'), [menuChip]);
    if (/appoint|book|opd|checkup|check-up|अपॉइंटमेंट|अपॉइन्टमेंट|अपाइंटमेंट|बुक|ओपीडी/.test(t) && t.length < 60) return startBooking(findTopic(t));
    if ((/^(address|location|where|map|directions?|timings?)\b/.test(t) || /^(पता|लोकेशन|कहाँ|कहां)(\s|\?|$)/.test(t)) && t.length < 40) return location_();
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
      return bot(T('Sorry, I couldn\'t find that doctor. Our reception can help you find the right specialist.'), [liveChip(T('Ask reception'), T('I am looking for a doctor: {0}', text), ''), { label: T('Search again'), action: askDoctor }, menuChip]);
    }
    userMsg(text);
    if (me.token) { live.pending.push(text); return sendLive(text); }
    understand(text);
  });

  setLauncher();
  if (me.token) schedule(1500);   // background check for replies while the window is closed
})();
