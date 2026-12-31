(function () {
  var TRACES = {
    redirect: {
      sev: 'CRITICAL · CONFIRMED',
      sevClass: 'sev-crit',
      url: 'acme-saas.example/request-demo',
      tags: ['AW-999000111', 'Meta Pixel', 'GTM-DEMO123'],
      clean: [
        ['200', 'Final page rendered cleanly'],
        ['OK', 'GTM, Google Ads & Meta Pixel loaded'],
        ['G111', 'Consent updated on accept'],
      ],
      paid: [
        ['301', 'Trailing-slash redirect stripped query string'],
        ['MISS', '_gcl_aw & _fbc cookies never written'],
        ['0/6', 'UTMs & click IDs lost before tags fired'],
      ],
      logs: [
        ['HOP 1', '301 https://acme-saas.example/request-demo?utm_source=cpc&gclid=Cj0KC...&fbclid=IwAR...'],
        ['LOC', 'https://acme-saas.example/request-demo/  (query string dropped)'],
        ['CHECK', 'Retry 2/2 reproduced identically · Proof PNG saved'],
      ],
      impact: 'Every paid click hitting the non-trailing-slash URL drops its gclid, fbclid, and UTMs before GTM or Meta Pixel initialize. Your ad platforms attribute those demos to direct traffic and under-bid your best campaigns — forward this Proof PNG straight to the web dev to end the debate.',
    },
    hubspot: {
      sev: 'CRITICAL · CONFIRMED',
      sevClass: 'sev-crit',
      url: 'northstar-crm.example/book-a-demo',
      tags: ['AW-777222111', 'HubSpot v4'],
      clean: [
        ['200', 'Landing page shell returned OK'],
        ['OK', 'Nav, hero & footer visible'],
        ['PING', 'Uptime monitor reports UP'],
      ],
      paid: [
        ['404', 'forms.hsforms.com/embed/v4/render-definition/ssr/...'],
        ['0', 'Demo form fields rendered on page'],
        ['100%', 'Paid visitors bounce with no way to submit'],
      ],
      logs: [
        ['GET', 'https://forms.hsforms.com/embed/v4/render-definition/ssr/5500111/abc-123...'],
        ['RESP', 'HTTP 404 Form not found · container empty'],
        ['CHECK', 'Retry 2/2 reproduced identically · Proof PNG saved'],
      ],
      impact: 'The page itself returns HTTP 200 so uptime alerts stay green, while every paid visitor lands on an empty box where your demo form used to live.',
    },
    gclid: {
      sev: 'CRITICAL · CONFIRMED',
      sevClass: 'sev-crit',
      url: 'acme-saas.example/contact-sales',
      tags: ['AW-999000111', 'Marketo'],
      clean: [
        ['200', 'Visible demo form rendered'],
        ['OK', 'All 5 utm_*__c hidden inputs filled'],
        ['OK', '_gcl_aw cookie set on landing'],
      ],
      paid: [
        ['""', 'Hidden CRM click-ID field stayed blank'],
        ['0', 'Page or GTM scripts populating GCLID__c'],
        ['DROP', 'Offline conversion upload lacks click ID'],
      ],
      logs: [
        ['DOM', 'input[name="UTM_Source__c"].value === "apg_audit"'],
        ['DOM', 'input[name="GCLID__c"].value === ""  (expected Cj0KCQjw...)'],
        ['CHECK', 'Retry 2/2 reproduced identically · 0 submit listeners found'],
      ],
      impact: 'Forms submit normally and UTMs look fine inside your CRM — so nobody notices that Google Ads offline conversions are missing every click ID from this page until ROAS drops.',
    },
    consent: {
      sev: 'CRITICAL · CONFIRMED',
      sevClass: 'sev-crit',
      url: 'beacon-agency.example/en-gb/demo',
      tags: ['AW-444555666', 'OneTrust', 'EU/UK'],
      clean: [
        ['200', 'CMP banner rendered and clickable'],
        ['CLICK', 'Clicked "Accept All" button'],
        ['EXP', 'Expected gcs=G111 (all granted)'],
      ],
      paid: [
        ['G100', 'Consent stayed denied (G100) after Accept All'],
        ['DENY', 'ad_user_data & ad_personalization blocked'],
        ['LOST', 'Paid conversions stop attributing in Google Ads'],
      ],
      logs: [
        ['PRE', 'collect?tid=AW-444555666&gcs=G100&gcd=13p3p3p3p5l1'],
        ['POST', 'collect?tid=AW-444555666&gcs=G100&gcd=13p3p3p3p5l1 (unchanged!)'],
        ['CHECK', 'Retry 2/2 reproduced post-click · Proof PNG saved'],
      ],
      impact: 'After a cookie banner or GTM change, consenting visitors stay flagged as denied. Reported conversions plummet and Smart Bidding enters an under-delivery spiral.',
    },
    csp: {
      sev: 'HIGH · CONFIRMED',
      sevClass: 'sev-high',
      url: 'northstar-crm.example/contact',
      tags: ['AW-777222111', 'GA4', 'Strict CSP'],
      clean: [
        ['200', 'Contact page rendered cleanly'],
        ['OK', 'GTM-DEMO123 fetched successfully'],
        ['OK', 'No user interaction performed yet'],
      ],
      paid: [
        ['CSP', 'googleadservices.com/pagead/conversion/ blocked'],
        ['0', 'Working fallback beacon detected'],
        ['FAKE', 'GA4 generate_lead fired on initial load'],
      ],
      logs: [
        ['BLOCK', 'Refused to load https://www.googleadservices.com/pagead/conversion/777222111/'],
        ['PIXEL', 'PRE analytics.google.com/g/collect?en=generate_lead (0 submits!)'],
        ['CHECK', 'Retry 2/2 reproduced identically · Proof PNG saved'],
      ],
      impact: 'Strict security headers block real Google Ads beacons while a misconfigured GTM trigger fires generate_lead on every visit — poisoning bidding with fake conversions.',
    },
  };

  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.tab-btn'));
  var panel = document.getElementById('trace-panel');
  var elSev = document.getElementById('trace-sev');
  var elUrl = document.getElementById('trace-url');
  var elTags = document.getElementById('trace-tags');
  var elClean = document.getElementById('trace-clean');
  var elPaid = document.getElementById('trace-paid');
  var elLog = document.getElementById('trace-log');
  var elImpact = document.getElementById('trace-impact');

  function setListItems(el, items, pillClass) {
    el.textContent = '';
    items.forEach(function (pair) {
      var li = document.createElement('li');
      var badge = document.createElement('span');
      badge.className = pillClass;
      badge.textContent = pair[0];
      li.appendChild(badge);
      li.appendChild(document.createTextNode(pair[1]));
      el.appendChild(li);
    });
  }

  function renderTrace(key) {
    var t = TRACES[key];
    if (!t) return;
    tabButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-trace') === key;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) panel.setAttribute('aria-labelledby', btn.id);
    });

    elSev.className = 'sev-pill ' + t.sevClass;
    elSev.textContent = t.sev;
    elUrl.textContent = t.url;

    elTags.textContent = '';
    t.tags.forEach(function (tag) {
      var span = document.createElement('span');
      span.textContent = tag;
      elTags.appendChild(span);
    });

    setListItems(elClean, t.clean, 'pill-ok');
    setListItems(elPaid, t.paid, 'pill-err');

    elLog.textContent = '';
    t.logs.forEach(function (row) {
      var div = document.createElement('div');
      div.className = 'log-row';
      var k = document.createElement('span');
      k.className = 'log-k';
      k.textContent = row[0];
      var c = document.createElement('code');
      c.textContent = row[1];
      div.appendChild(k);
      div.appendChild(c);
      elLog.appendChild(div);
    });

    elImpact.textContent = t.impact;
  }

  function trackEvent(path, title) {
    if (window.goatcounter && typeof window.goatcounter.count === 'function') {
      window.goatcounter.count({ path: path, title: title, event: true });
    }
  }

  tabButtons.forEach(function (btn, idx) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-trace');
      renderTrace(key);
      trackEvent('event/trace-' + key, 'Inspect trace: ' + key);
    });
    btn.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        var next = ev.key === 'ArrowRight'
          ? (idx + 1) % tabButtons.length
          : (idx - 1 + tabButtons.length) % tabButtons.length;
        tabButtons[next].focus();
        var nextKey = tabButtons[next].getAttribute('data-trace');
        renderTrace(nextKey);
        trackEvent('event/trace-' + nextKey, 'Inspect trace: ' + nextKey);
      }
    });
  });

  function wireCopy(btnId, getText, defaultLabel, doneLabel, onCopy) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (onCopy) onCopy();
      var text = getText();
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        var copied = false;
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (e) {}
        btn.textContent = copied ? doneLabel : 'Copy manually';
        setTimeout(function () { btn.textContent = defaultLabel; }, 2000);
        return;
      }
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = doneLabel;
        setTimeout(function () { btn.textContent = defaultLabel; }, 2000);
      }).catch(function () {
        btn.textContent = 'Copy manually';
        setTimeout(function () { btn.textContent = defaultLabel; }, 2000);
      });
    });
  }

  wireCopy(
    'copy-mcc-btn',
    function () { return (document.getElementById('mcc-code') || {}).textContent || ''; },
    'Copy script',
    'Copied!',
    function () { trackEvent('event/copy-mcc-script', 'Copy MCC script'); }
  );
  wireCopy(
    'copy-email-btn',
    function () { return 'atul@adpageguard.com'; },
    'Copy email',
    'Copied!',
    function () { trackEvent('event/copy-email', 'Copy email'); }
  );
  wireCopy(
    'copy-email-inline',
    function () { return 'atul@adpageguard.com'; },
    'atul@adpageguard.com',
    'Copied email!',
    function () { trackEvent('event/copy-email', 'Copy email'); }
  );

  var openGmailBtn = document.getElementById('open-gmail-btn');
  if (openGmailBtn) {
    openGmailBtn.addEventListener('click', function () {
      trackEvent('event/open-gmail-web', 'Open Gmail Web');
    });
  }

  document.querySelectorAll('[data-track-sample]').forEach(function (link) {
    link.addEventListener('click', function () {
      var loc = link.getAttribute('data-track-sample') || 'link';
      trackEvent('event/preview-sample-report', 'Preview sample report (' + loc + ')');
    });
  });

  // Prefill plan interest when clicking pricing CTA and display visible pill
  var planInput = document.getElementById('plan-interest');
  var planBanner = document.getElementById('selected-plan-banner');
  var planText = document.getElementById('selected-plan-text');
  var clearPlanBtn = document.getElementById('clear-plan-btn');

  function setPlan(plan) {
    var chosen = plan || 'Free 10-URL Audit';
    if (planInput) planInput.value = chosen;
    if (planBanner && planText) {
      if (chosen === 'Free 10-URL Audit') {
        planBanner.hidden = true;
        planText.textContent = '';
      } else {
        planText.textContent = 'Interested in: ' + chosen + ' — starting with your free 10-URL audit';
        planBanner.hidden = false;
      }
    }
  }

  document.querySelectorAll('[data-prefill-plan]').forEach(function (link) {
    link.addEventListener('click', function () {
      setPlan(link.getAttribute('data-prefill-plan'));
    });
  });

  if (clearPlanBtn) {
    clearPlanBtn.addEventListener('click', function () {
      setPlan('Free 10-URL Audit');
    });
  }

  // Progressive-enhancement AJAX submit for Web3Forms
  var form = document.getElementById('audit-form');
  var statusEl = document.getElementById('form-status');
  var submitBtn = document.getElementById('audit-submit');
  if (form && statusEl && submitBtn) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var origLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      statusEl.className = 'form-status';
      statusEl.textContent = 'Submitting your request...';

      var payload = new FormData(form);
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timeoutId = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
      var fetchOpts = {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: payload,
      };
      if (controller) fetchOpts.signal = controller.signal;

      fetch(form.action, fetchOpts)
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (data) {
          if (!data || (data.success !== true && data.success !== 'true')) {
            throw new Error((data && data.message) || 'Submission rejected');
          }
          form.reset();
          setPlan('Free 10-URL Audit');
          trackEvent('event/audit-form-submit', 'Audit form submitted');
          statusEl.className = 'form-status is-ok';
          statusEl.textContent = 'Received! I will test your pages in a real browser and email your report back within 24 hours.';
        })
        .catch(function () {
          statusEl.className = 'form-status is-err';
          statusEl.textContent = 'Could not submit automatically — click "Open in Gmail Web" on the left or email atul@adpageguard.com.';
        })
        .finally(function () {
          if (timeoutId) clearTimeout(timeoutId);
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        });
    });
  }
})();
