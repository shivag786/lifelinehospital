/* Lifeline Hospital — page behaviour */
(function () {
  'use strict';

  var WA = (window.LL && window.LL.wa) || '917309055947';
  window.llWhatsApp = function (text) {
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
  };

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Animated counters
  var counters = document.querySelectorAll('[data-count]');
  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var start = null, dur = 1600;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = Math.floor(target * (1 - Math.pow(1 - p, 3))).toLocaleString('en-IN');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { runCounter(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (c) { io.observe(c); });
  } else {
    counters.forEach(function (c) { c.textContent = parseInt(c.getAttribute('data-count'), 10).toLocaleString('en-IN'); });
  }

  // Back to top
  var backTop = document.querySelector('.back-top');
  if (backTop) {
    window.addEventListener('scroll', function () { backTop.classList.toggle('show', window.scrollY > 500); }, { passive: true });
    backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // Gallery lightbox
  var gModal = document.getElementById('galleryModal');
  if (gModal && window.bootstrap) {
    var modal = new bootstrap.Modal(gModal);
    var gImg = document.getElementById('galleryModalImg');
    var gCap = document.getElementById('galleryModalCaption');
    document.querySelectorAll('.gallery-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gImg.src = btn.getAttribute('data-img');
        gImg.alt = btn.getAttribute('data-caption');
        gCap.textContent = btn.getAttribute('data-caption');
        modal.show();
      });
    });
  }

  // Doctor search / filter
  var docGrid = document.getElementById('docGrid');
  if (docGrid) {
    var search = document.getElementById('docSearch');
    var spec = document.getElementById('docSpec');
    var count = document.getElementById('docCount');
    var empty = document.getElementById('docEmpty');
    var cols = docGrid.querySelectorAll('.doc-col');
    var filter = function () {
      var q = search.value.trim().toLowerCase().replace(/^dr\.?\s*/, '');
      var s = spec.value, shown = 0;
      cols.forEach(function (c) {
        var ok = (!q || c.dataset.name.indexOf(q) > -1) && (!s || c.dataset.spec === s);
        c.classList.toggle('d-none', !ok);
        if (ok) shown++;
      });
      count.textContent = 'Showing ' + shown + ' of ' + cols.length + ' doctors';
      empty.classList.toggle('d-none', shown > 0);
    };
    search.addEventListener('input', filter);
    spec.addEventListener('change', filter);
    filter();
  }

  // Appointment form -> WhatsApp
  var form = document.getElementById('appointmentForm');
  if (form) {
    var dept = new URLSearchParams(location.search).get('dept');
    if (dept) {
      var sel = form.querySelector('#fDept');
      Array.prototype.forEach.call(sel.options, function (o) { if (o.text === dept) sel.value = o.value || o.text; });
    }
    var dateInput = form.querySelector('#fDate');
    if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
      var v = function (id) { return form.querySelector(id).value.trim(); };
      var lines = ['Hello Lifeline Hospital, I would like to book an appointment.', '',
        '*Name:* ' + v('#fName'), '*Phone:* ' + v('#fPhone')];
      if (v('#fDept')) lines.push('*Department:* ' + v('#fDept'));
      if (v('#fDate')) lines.push('*Preferred date:* ' + new Date(v('#fDate') + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));
      if (v('#fTime')) lines.push('*Preferred time:* ' + v('#fTime'));
      if (v('#fMsg')) lines.push('*Message:* ' + v('#fMsg'));
      window.llWhatsApp(lines.join('\n'));
    });
  }
})();
