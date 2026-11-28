/* Lifeline Hospital — chat assistant that routes enquiries to WhatsApp */
(function () {
  'use strict';
  var D = window.LL;
  if (!D) return;

  var waLink = function (text) { return 'https://wa.me/' + D.wa + '?text=' + encodeURIComponent(text); };
  var telLink = function (n) { return 'tel:' + n.replace(/[^\d+]/g, ''); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // ---- Build UI ----
  var launcher = document.createElement('button');
  launcher.className = 'chat-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Open chat assistant');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.innerHTML = '<i class="bi bi-chat-dots-fill"></i><span class="lbl">Need help?</span><span class="dot"></span>';

  var win = document.createElement('div');
  win.className = 'chat-window';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Lifeline Hospital chat assistant');
  win.innerHTML =
    '<div class="chat-head"><div class="av"><i class="bi bi-heart-pulse-fill"></i></div>' +
    '<div><strong>Lifeline Assistant</strong><small>Online &middot; replies instantly</small></div>' +
    '<button type="button" class="btn-close btn-close-white" aria-label="Close chat"></button></div>' +
    '<div class="chat-body" aria-live="polite"></div>' +
    '<form class="chat-input"><input type="text" placeholder="Type your question..." aria-label="Type your message" maxlength="300">' +
    '<button type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button></form>' +
    '<div class="chat-foot"><i class="bi bi-whatsapp"></i> Your request is sent to our team on WhatsApp</div>';

  document.body.appendChild(launcher);
  document.body.appendChild(win);

  var body = win.querySelector('.chat-body');
  var form = win.querySelector('.chat-input');
  var input = form.querySelector('input');
  var started = false;
  var state = null;       // current multi-step flow
  var booking = {};

  function toggle(open) {
    win.classList.toggle('open', open);
    launcher.classList.toggle('open', open);
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    launcher.innerHTML = open ? '<i class="bi bi-x-lg"></i><span class="lbl">Close</span>'
      : '<i class="bi bi-chat-dots-fill"></i><span class="lbl">Need help?</span>';
    if (open && !started) { started = true; greet(); }
    if (open && window.matchMedia('(min-width: 576px)').matches) setTimeout(function () { input.focus(); }, 250);
  }
  launcher.addEventListener('click', function () { toggle(!win.classList.contains('open')); });
  win.querySelector('.btn-close').addEventListener('click', function () { toggle(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && win.classList.contains('open')) toggle(false); });
  document.querySelectorAll('[data-open-chat]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); toggle(true); }); });

  // ---- Rendering helpers ----
  function scroll() { body.scrollTop = body.scrollHeight; }
  function userMsg(text) {
    var m = document.createElement('div');
    m.className = 'msg user';
    m.textContent = text;
    body.appendChild(m); scroll();
  }
  // Bot HTML is built only from trusted strings or escaped user input.
  function bot(html, chips, delay) {
    clearChips();
    var t = document.createElement('div');
    t.className = 'msg bot typing';
    t.innerHTML = '<span></span><span></span><span></span>';
    body.appendChild(t); scroll();
    setTimeout(function () {
      t.remove();
      var m = document.createElement('div');
      m.className = 'msg bot';
      m.innerHTML = html;
      body.appendChild(m);
      if (chips && chips.length) renderChips(chips);
      scroll();
    }, delay == null ? 550 : delay);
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
        el.addEventListener('click', function () { userMsg(c.label); c.action(); });
      }
      el.className = 'chip' + (c.wa ? ' wa' : '');
      el.innerHTML = (c.wa ? '<i class="bi bi-whatsapp"></i> ' : '') + esc(c.label);
      wrap.appendChild(el);
    });
    body.appendChild(wrap);
  }
  function waChip(label, text) { return { label: label, href: waLink(text), wa: true }; }
  function waButton(label, text) {
    return '<a class="btn btn-wa btn-sm" href="' + waLink(text) + '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i>' + esc(label) + '</a>';
  }
  var menuChip = { label: 'Main menu', action: function () { state = null; mainMenu(); } };

  // ---- Flows ----
  function greet() {
    bot('Namaste! &#128591; Welcome to <strong>Lifeline Superspeciality Hospital &amp; Heart Centre</strong>, Jhansi.<br>How can I help you today?', mainChips(), 300);
  }
  function mainMenu() { bot('What would you like help with?', mainChips()); }
  function mainChips() {
    return [
      { label: 'Book appointment', action: startBooking },
      { label: 'Our services', action: showServices },
      { label: 'Departments', action: showDepartments },
      { label: 'Find a doctor', action: askDoctor },
      { label: 'Emergency / Ambulance', action: emergency },
      { label: 'Ayushman & insurance', action: ayushman },
      { label: 'Location & timings', action: location },
      waChip('Chat with our team', 'Hello Lifeline Hospital, I need some help.')
    ];
  }

  function emergency() {
    state = null;
    bot('&#128680; <strong>For a medical emergency, please call immediately:</strong><br>' +
      '<a href="' + telLink(D.emergency) + '">Emergency: ' + D.emergency + '</a><br>' +
      '<a href="tel:+919151555179">Cardiac surgery emergency: +91 9151555179</a><br>' +
      '<a href="' + telLink(D.ambulance) + '">Ambulance: ' + D.ambulance + '</a><br><br>Our emergency department and ICU are open 24x7.',
      [{ label: 'Call emergency', href: telLink(D.emergency) }, { label: 'Call ambulance', href: telLink(D.ambulance) }, menuChip]);
  }

  function ayushman() {
    state = null;
    bot('Yes, we accept the <strong>Ayushman Bharat (PM-JAY) card</strong> for cashless treatment, as well as major health insurance and TPA cashless claims.<br><br>TPA / cashless desk: <a href="tel:+917518910666">+91 7518910666</a>',
      [waChip('Check my eligibility', 'Hello Lifeline Hospital, I would like to check if my treatment is covered under Ayushman Card / insurance.'), menuChip]);
  }

  function location() {
    state = null;
    bot('&#128205; ' + esc(D.address) + '<br>&#128336; Open <strong>24 hours, 7 days a week</strong>.<br>Ample parking is available.<br>' +
      '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Lifeline Superspeciality Hospital Jhansi') + '" target="_blank" rel="noopener">Open in Google Maps</a>',
      [{ label: 'Call reception', href: telLink(D.phone) }, waChip('Share location on WhatsApp', 'Hello Lifeline Hospital, please share your location.'), menuChip]);
  }

  function showServices() {
    state = null;
    var chips = D.services.map(function (s) { return { label: s.name, action: function () { serviceInfo(s); } }; });
    chips.push(menuChip);
    bot('We offer these services. Tap one to learn more or enquire:', chips);
  }
  function serviceInfo(s) {
    state = null;
    bot('<strong>' + esc(s.name) + '</strong><br>' + esc(s.desc) + '<br>' +
      waButton('Enquire on WhatsApp', 'Hello Lifeline Hospital, I would like to enquire about *' + s.name + '*. Please share the details.'),
      [{ label: 'Read more', href: s.url }, { label: 'Book appointment for this', action: function () { startBooking(s.name); } }, { label: 'Other services', action: showServices }, menuChip]);
  }

  function showDepartments() {
    state = null;
    var chips = D.departments.map(function (d) { return { label: d.name, action: function () { deptInfo(d); } }; });
    chips.push(menuChip);
    bot('Our specialities. Tap one to know more:', chips);
  }
  function deptInfo(d) {
    state = null;
    bot('<strong>' + esc(d.name) + '</strong><br>' + esc(d.desc) + '<br>' +
      waButton('Enquire on WhatsApp', 'Hello Lifeline Hospital, I would like to enquire about the *' + d.name + '* department.'),
      [{ label: 'Book appointment', action: function () { startBooking(d.name); } }, { label: 'Find a doctor', action: askDoctor }, menuChip]);
  }

  function askDoctor() {
    state = 'doctor';
    bot('Please type the <strong>doctor\'s name</strong> or a <strong>speciality</strong> (e.g. "cardiology", "Praveen Jain", "ENT").', [{ label: 'See all doctors', href: 'doctors.html' }, menuChip]);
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
    var html = 'I found ' + list.length + ' doctor' + (list.length > 1 ? 's' : '') + ':<br>';
    list.slice(0, 5).forEach(function (d) {
      html += '<div class="mt-2"><strong>' + esc(d.name) + '</strong><br><small class="text-muted">' + esc(d.spec) + ' &middot; ' + esc(d.qual) + '</small><br>' +
        waButton('Book with ' + d.name.replace(/^Dr\.?\s*/, 'Dr. '), 'Hello Lifeline Hospital, I would like to book an appointment with *' + d.name + '* (' + d.spec + ').') + '</div>';
    });
    if (list.length > 5) html += '<div class="mt-2"><a href="doctors.html">See all ' + list.length + ' results</a></div>';
    bot(html, [{ label: 'Search again', action: askDoctor }, menuChip]);
  }

  // Appointment booking: name -> phone -> department -> day -> confirm
  function startBooking(topic) {
    booking = { topic: typeof topic === 'string' ? topic : '' };
    state = 'b-name';
    bot('Sure, let\'s book your appointment' + (booking.topic ? ' for <strong>' + esc(booking.topic) + '</strong>' : '') + '. &#128203;<br>What is the <strong>patient\'s name</strong>?', [menuChip]);
  }
  function bookingStep(text) {
    if (state === 'b-name') {
      if (text.length < 2) return bot('Please enter the patient\'s full name.');
      booking.name = text;
      state = 'b-phone';
      return bot('Thank you, ' + esc(text.split(' ')[0]) + '. What is your <strong>mobile number</strong>?');
    }
    if (state === 'b-phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return bot('That doesn\'t look like a valid mobile number. Please enter a 10-digit number.');
      booking.phone = text;
      if (booking.topic) return askDay();
      state = 'b-dept';
      var chips = D.departments.map(function (d) { return { label: d.name, action: function () { booking.topic = d.name; askDay(); } }; });
      chips.unshift({ label: 'Not sure / General', action: function () { booking.topic = 'General consultation'; askDay(); } });
      return bot('Which <strong>department</strong> do you need? Tap one or type it.', chips);
    }
    if (state === 'b-dept') { booking.topic = text; return askDay(); }
    if (state === 'b-day') { booking.day = text; return confirmBooking(); }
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
    var msg = ['Hello Lifeline Hospital, I would like to book an appointment.', '',
      '*Name:* ' + booking.name, '*Phone:* ' + booking.phone,
      '*Department / Service:* ' + booking.topic, '*Preferred day:* ' + booking.day].join('\n');
    bot('Here are your details:<br><strong>Name:</strong> ' + esc(booking.name) + '<br><strong>Phone:</strong> ' + esc(booking.phone) +
      '<br><strong>For:</strong> ' + esc(booking.topic) + '<br><strong>When:</strong> ' + esc(booking.day) +
      '<br><br>Tap below to send it on WhatsApp. Our team will confirm your slot shortly.<br>' + waButton('Send on WhatsApp', msg),
      [{ label: 'Start over', action: startBooking }, menuChip]);
  }

  // ---- Free-text understanding ----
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
  // Doctors whose first or last name appears as a whole word in the text
  function findDoctorsByName(t) {
    var words = t.replace(/[^a-z\s]/g, ' ').split(/\s+/);
    return D.doctors.filter(function (d) {
      return d.name.toLowerCase().replace(/^dr\.?\s*/, '').replace(/\./g, ' ').split(/\s+/)
        .some(function (n) { return n.length > 3 && words.indexOf(n) > -1; });
    });
  }
  function findTopic(t) {
    for (var i = 0; i < ALIASES.length; i++) {
      if (ALIASES[i][0].test(t)) {
        var name = ALIASES[i][1];
        return D.services.filter(function (s) { return s.name === name; })[0] ? { type: 's', item: D.services.filter(function (s) { return s.name === name; })[0] }
          : { type: 'd', item: D.departments.filter(function (d) { return d.name === name; })[0] };
      }
    }
    return null;
  }

  function understand(raw) {
    var t = raw.toLowerCase();
    if (/chest pain|heart attack|unconscious|accident|bleeding|emergency|ambulance|serious|urgent/.test(t)) return emergency();
    if (/^(hi|hello|hey|namaste|namaskar|hii+|good (morning|evening|afternoon))\b/.test(t) && t.length < 25) return bot('Hello! &#128075; How can I help you?', mainChips());
    if (/thank|thanks|dhanyavad|shukriya/.test(t)) return bot('You\'re welcome! Wishing you good health. &#128154;', [menuChip, waChip('Chat with our team', 'Hello Lifeline Hospital')]);
    if (/appoint|book|consult|opd|checkup|check-up|milna/.test(t)) {
      var tp = findTopic(t);
      return startBooking(tp ? tp.item.name : '');
    }
    if (/ayushman|pmjay|pm-jay|insurance|cashless|tpa|mediclaim|golden card/.test(t)) return ayushman();
    if (/address|location|where|map|direction|kaha|reach|timing|open|hours|visiting|parking/.test(t)) {
      if (/visiting/.test(t)) return bot('The hospital is open 24x7. Please check with the nursing station for ward-specific visiting guidelines.', [menuChip]);
      return location();
    }
    if (/payment|card|cash|\bpay|cost|price|charge|\bfees?\b|kitna|\brates?\b|package|how much|kharcha/.test(t)) {
      var topic = findTopic(t);
      var what = topic ? topic.item.name : 'treatment cost';
      return bot('Costs depend on the patient\'s condition and the doctor\'s advice. We accept cash, credit/debit cards and health insurance. Our team can share an estimate on WhatsApp.<br>' +
        waButton('Get an estimate', 'Hello Lifeline Hospital, please share the cost / package details for *' + what + '*.'), [menuChip]);
    }
    if (/phone|contact|number|call|email|hr|job|career/.test(t)) {
      var html = 'Here are our contact numbers:<br>' + D.directory.map(function (d) {
        return esc(d.name) + ': <a href="' + telLink(d.phone) + '">' + d.phone + '</a>';
      }).join('<br>') + '<br>Email: <a href="mailto:' + D.email + '">' + esc(D.email) + '</a>';
      return bot(html, [menuChip]);
    }
    if (/\bdr\b|doctor|dr\./.test(t)) {
      var q = t.replace(/.*\b(dr\.?|doctor)\s*/, '');
      var docs = q.length > 1 ? findDoctors(q) : [];
      if (docs.length) return showDoctors(docs);
      return askDoctor();
    }
    var docsByName = findDoctorsByName(t);
    if (docsByName.length) return showDoctors(docsByName);
    var found = findTopic(t);
    if (found) return found.type === 's' ? serviceInfo(found.item) : deptInfo(found.item);
    bot('I\'m not sure I understood that, but our team can help. Tap below to send your question to us on WhatsApp.<br>' +
      waButton('Send my question', 'Hello Lifeline Hospital, ' + raw), mainChips());
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    userMsg(text);
    if (state && state.indexOf('b-') === 0) return bookingStep(text);
    if (state === 'doctor') {
      var list = findDoctors(text);
      if (list.length) return showDoctors(list);
      state = null;
      return bot('Sorry, I couldn\'t find that doctor. Our team can help you find the right specialist.<br>' +
        waButton('Ask on WhatsApp', 'Hello Lifeline Hospital, I am looking for a doctor: ' + text), [{ label: 'Search again', action: askDoctor }, menuChip]);
    }
    understand(text);
  });
})();
