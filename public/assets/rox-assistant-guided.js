/**
 * Rox Assistant — IT Consultant & Consultation Booking
 * Plain Vanilla JS, zero dependencies, accessible, session-aware.
 */
(function () {
  'use strict';

  if (window.RoxAssistantInitialized) return;
  window.RoxAssistantInitialized = true;

  const STORAGE_KEY = 'rox_chat_session';
  const TEASER_QUESTIONS = [
    'Need help choosing a service?',
    'Planning a website or mobile app?',
    'Want to automate your business?',
    'Need a project quotation?',
    'Ready to book a consultation?'
  ];

  const CONTACT_INTRO = 'You can reach a RoxTech consultant directly:';
  const CONTACT_REPLY =
    CONTACT_INTRO + '\n\n' +
    '• **Phone:** +91 8460162774\n' +
    '• **Email:** hello@roxtech.online\n' +
    '• **Hours:** Monday to Friday, 9:00 AM – 7:00 PM IST';

  // ---------------------------------------------------------------------------
  // STATE MANAGEMENT
  // ---------------------------------------------------------------------------
  const state = {
    isOpen: false,
    isTyping: false,
    unknownCount: 0,
    flow: null,
    context: { service: '', goal: '' },
    booking: null, // { step, service, name, email, phone, date, time, note, availableSlots }

    messages: [] // { id, sender: 'bot'|'user', text, link, pills }
  };

  function loadSession() {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          state.messages = parsed.messages;
          state.booking = parsed.booking || null;
          state.flow = parsed.flow || null;
          state.context = parsed.context || { service: '', goal: '' };
          if (parsed.version !== 3 && state.booking) {
            state.booking = null;
            state.messages.at(-1).pills = null;
          } else if (state.booking?.step === 'availability' || state.booking?.step === 'time') {
            state.booking.step = 'date';
            state.booking.slots = [];
            state.booking.time = '';
            state.messages.at(-1).pills = null;
          } else if (state.booking?.step === 'submitting') {
            state.booking.step = 'unconfirmed';
            state.messages.at(-1).pills = null;
          }
          if (parsed.version !== 2) {
            for (const message of state.messages) {
              if (message.sender !== 'bot') continue;
              message.text = message.text.replaceAll('hello@roxtech.io', 'hello@roxtech.online');
              if (message.link?.url?.match(/^(services|contact|careers)\.html/)) {
                message.link.url = '/' + message.link.url;
                if (message.link.text?.includes('Cloud & DevOps')) message.link = { text: 'View available services →', url: '/services' };
              }
            }
          }
          for (const message of state.messages) {
            if (message.sender === 'bot' && message.text.startsWith(CONTACT_INTRO)) {
              message.text = CONTACT_REPLY;
            }
          }

          state.unknownCount = parsed.unknownCount || 0;
          return true;
        }
      }
    } catch (e) {
      console.warn('Session load error:', e);
    }
    return false;
  }

  function saveSession() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 3,
        messages: state.messages,
        booking: state.booking,
        flow: state.flow,
        context: state.context,

        unknownCount: state.unknownCount
      }));
    } catch (e) {
      console.warn('Session save error:', e);
    }
  }

  // ---------------------------------------------------------------------------
  // DOM INJECTION & SETUP
  // ---------------------------------------------------------------------------
  function injectChatUI() {
    if (document.getElementById('rox-chat-root')) return;

    // Check if a WhatsApp button exists on page
    const wa = document.querySelector('[href*="whatsapp"], [href*="wa.me"], .whatsapp-float, .whatsapp-button');
    if (wa) {
      document.body.classList.add('has-whatsapp');
    }

    const root = document.createElement('div');
    root.id = 'rox-chat-root';
    root.innerHTML = `
      <!-- Floating launcher button with 3D Company Symbol -->
      <button class="rox-chat-launcher" id="rox-chat-launcher" aria-label="Open RoxTech Assistant" aria-expanded="false" aria-controls="rox-chat-window">
        <span class="rox-chat-launcher-symbol-box">
          <img src="/assets/roxtech-symbol-trans.webp" alt="RoxTech 3D Symbol" class="rox-chat-launcher-symbol" width="40" height="40" decoding="async">
        </span>
        <svg class="rox-chat-launcher-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/><path d="M12 12h.01"/>
        </svg>
      </button>

      <!-- Teaser Bubble (visible until closed with x) -->
      <div class="rox-chat-teaser show" id="rox-chat-teaser" role="group" aria-label="Assistant questions">
        <img src="/assets/roxtech-symbol-trans.webp" alt="" width="20" height="20" class="rox-chat-teaser-symbol">
        <span>Need help choosing a service?</span>
        <button class="rox-chat-teaser-close" id="rox-chat-teaser-close" aria-label="Dismiss teaser"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11"/></svg></button>
      </div>

      <!-- Chat window: 380px wide (full screen width minus 24px on phones), max-height 600px, border-radius 14px, 1px --line border, --surface background -->
      <div class="rox-chat-window" id="rox-chat-window" role="dialog" aria-modal="true" aria-labelledby="rox-chat-title">
        <!-- Header: --navy background, white text "Rox Assistant", subtitle "Usually replies instantly", close button, 3D avatar -->
        <div class="rox-chat-header">
          <div class="rox-chat-header-info">
            <div class="rox-chat-avatar-box">
              <img src="/assets/roxtech-symbol-trans.webp" alt="RoxTech" width="26" height="26" class="rox-chat-avatar" loading="lazy" decoding="async">
            </div>
            <div class="rox-chat-title-group">
              <h3 id="rox-chat-title">Rox Assistant</h3>
              <p>Usually replies instantly</p>
            </div>
          </div>
          <button class="rox-chat-close-btn" id="rox-chat-close-btn" aria-label="Close chat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/><path d="M12 12h.01"/>
            </svg>
          </button>
        </div>

        <!-- Messages list with aria-live="polite" -->
        <div class="rox-chat-messages" id="rox-chat-messages" aria-live="polite"></div>

        <!-- Input bar with text field and send button (--cyan). Enter key sends -->
        <form class="rox-chat-input-bar" id="rox-chat-form">
          <input type="text" class="rox-chat-input" id="rox-chat-input" placeholder="Type a message..." autocomplete="off" aria-label="Chat message">
          <button type="submit" class="rox-chat-send" id="rox-chat-send" aria-label="Send message">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 10 21 3l-6.5 18-3.8-7.7L3 10Z"/><path d="m10.7 13.3 6.7-6.7"/>
            </svg>
          </button>
        </form>
      </div>
    `;

    document.body.appendChild(root);

    // Event Listeners
    const launcher = document.getElementById('rox-chat-launcher');
    const closeBtn = document.getElementById('rox-chat-close-btn');
    const teaser = document.getElementById('rox-chat-teaser');
    const teaserClose = document.getElementById('rox-chat-teaser-close');
    const form = document.getElementById('rox-chat-form');
    const input = document.getElementById('rox-chat-input');
    const windowEl = document.getElementById('rox-chat-window');

    launcher.addEventListener('click', toggleChat);
    closeBtn.addEventListener('click', closeChat);

    teaser.addEventListener('click', (e) => {
      if (e.target !== teaserClose) {
        openChat();
      }
    });

    teaserClose.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissTeaser();
    });

    let questionIndex = 0;
    const question = teaser.querySelector('span');
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInterval(() => {
        if (document.hidden || state.isOpen || teaser.classList.contains('is-dismissed') ||
            teaser.matches(':hover') || teaser.contains(document.activeElement)) return;
        questionIndex = (questionIndex + 1) % TEASER_QUESTIONS.length;
        question.textContent = TEASER_QUESTIONS[questionIndex];
      }, 6500);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || state.isTyping) return;
      input.value = '';
      handleUserMessage(text);
    });

    // Keyboard accessibility: Escape closes, Focus Trap
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.isOpen) {
        closeChat();
        launcher.focus();
      }
      if (e.key === 'Tab' && state.isOpen) {
        trapFocus(e, windowEl);
      }
    });
  }

  function dismissTeaser() {
    const teaser = document.getElementById('rox-chat-teaser');
    if (teaser) {
      teaser.classList.remove('show');
      teaser.classList.add('is-dismissed');
    }
  }

  function trapFocus(e, container) {
    const focusable = container.querySelectorAll('button:not([disabled]):not(.hidden), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function openChat() {
    state.isOpen = true;
    const win = document.getElementById('rox-chat-window');
    const launcher = document.getElementById('rox-chat-launcher');
    const input = document.getElementById('rox-chat-input');
    if (win) win.classList.add('open');
    if (launcher) launcher.setAttribute('aria-expanded', 'true');
    renderMessages();
    setTimeout(() => {
      if (input) input.focus();
    }, 120);
  }

  function closeChat() {
    state.isOpen = false;
    const win = document.getElementById('rox-chat-window');
    const launcher = document.getElementById('rox-chat-launcher');
    if (win) win.classList.remove('open');
    if (launcher) launcher.setAttribute('aria-expanded', 'false');
  }

  function toggleChat() {
    if (state.isOpen) closeChat();
    else openChat();
  }

  // ---------------------------------------------------------------------------
  // MESSAGE RENDERING
  // ---------------------------------------------------------------------------
  function renderMessages() {
    const container = document.getElementById('rox-chat-messages');
    if (!container) return;

    container.innerHTML = '';
    state.messages.forEach((msg, idx) => {
      const msgEl = document.createElement('div');
      msgEl.className = `rox-chat-msg ${msg.sender}`;

      if (msg.sender === 'bot') {
        const botAvatar = document.createElement('img');
        botAvatar.src = '/assets/roxtech-symbol-trans.webp';
        botAvatar.alt = 'Rox';
        botAvatar.className = 'rox-chat-msg-avatar';
        msgEl.appendChild(botAvatar);
      }

      const bubbleWrap = document.createElement('div');
      bubbleWrap.className = 'rox-chat-bubble-wrap';

      const bubble = document.createElement('div');
      bubble.className = 'rox-chat-bubble';

      const safeText = escapeHtml(msg.text)
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');

      bubble.innerHTML = safeText;

      if (msg.link && typeof msg.link.url === 'string') {
        const urlStr = msg.link.url.trim();
        const isSafe = ['tel:+918460162774','mailto:hello@roxtech.online'].includes(urlStr) || (urlStr.startsWith('/') && !urlStr.startsWith('//') && !urlStr.startsWith('/\\')) || /^https?:\/\//i.test(urlStr);
        if (isSafe) {
          const linkEl = document.createElement('a');
          linkEl.className = 'rox-chat-link';
          linkEl.href = urlStr;
          if (urlStr.startsWith('http')) {
            linkEl.target = '_blank';
            linkEl.rel = 'noopener noreferrer';
          }
          linkEl.textContent = msg.link.text;
          bubble.appendChild(document.createElement('br'));
          bubble.appendChild(linkEl);
        }
      }

      bubbleWrap.appendChild(bubble);

      // Only show pills on the latest bot message with pills
      const isLatestBotWithPills = msg.sender === 'bot' && msg.pills && idx === state.messages.length - 1 && !state.isTyping;
      if (isLatestBotWithPills) {
        const pillsContainer = document.createElement('div');
        pillsContainer.className = 'rox-chat-pills';

        msg.pills.forEach(pill => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rox-chat-pill';
          btn.textContent = pill.label || pill;
          if (pill.booked) {
            btn.classList.add('rox-chat-pill-booked');
            btn.disabled = true;
          }
          const val = pill.value || pill.label || pill;
          btn.addEventListener('click', () => {
            // Hide pills immediately once chosen
            pillsContainer.classList.add('hidden');
            msg.pills = null;
            saveSession();
            handleUserMessage(val, pill.label || pill);
          });
          pillsContainer.appendChild(btn);
        });

        bubbleWrap.appendChild(pillsContainer);
      }

      msgEl.appendChild(bubbleWrap);
      container.appendChild(msgEl);
    });

    if (state.isTyping) {
      const typingEl = document.createElement('div');
      typingEl.className = 'rox-chat-msg bot';
      const typingAvatar = document.createElement('img');
      typingAvatar.src = '/assets/roxtech-symbol-trans.webp';
      typingAvatar.alt = 'Rox';
      typingAvatar.className = 'rox-chat-msg-avatar';
      typingEl.appendChild(typingAvatar);

      const dots = document.createElement('div');
      dots.className = 'rox-chat-typing';
      dots.setAttribute('aria-label', 'Rox Assistant is typing');
      dots.innerHTML = '<span></span><span></span><span></span>';
      typingEl.appendChild(dots);

      container.appendChild(typingEl);
    }

    container.scrollTop = container.scrollHeight;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ---------------------------------------------------------------------------
  // BOT DISPATCHER WITH 600MS TYPING INDICATOR
  // ---------------------------------------------------------------------------
  function botReply(text, options = {}) {
    state.isTyping = true;
    renderMessages();

    setTimeout(() => {
      state.isTyping = false;
      state.messages.push({
        id: Date.now(),
        sender: 'bot',
        text,
        link: options.link || null,
        pills: options.pills || null
      });
      saveSession();
      renderMessages();
    }, 600);
  }

  // ---------------------------------------------------------------------------
  // MAIN CONVERSATION FLOWS
  // ---------------------------------------------------------------------------
  const MAIN_PILLS = [
    { label: 'Find a service', value: 'Find a service' },
    { label: 'Book a consultation', value: 'Book a consultation' },
    { label: 'Request a quote', value: 'Request a quote' },
    { label: 'Careers', value: 'Careers' },
    { label: 'Talk to a person', value: 'Talk to a person' }
  ];

  function showGreeting() {
    botReply("Hi, I'm Rox Assistant. What brings you to RoxTech today? I can help with your project, a consultation, or career enquiries.", {
      pills: MAIN_PILLS
    });
  }

  // 1) Find a service
  function askServiceNeeds() {
    state.booking = null;
    state.flow = { kind: 'service', step: 'choose' };

    botReply("What do you want to achieve?", {
      pills: [
        { label: 'Build a website', value: 'Build a website' },
        { label: 'Manage my business with software', value: 'Manage my business with software' },
        { label: 'Create a mobile app', value: 'Create a mobile app' },
        { label: 'Automate with AI', value: 'Automate with AI' },
        { label: 'Data and reporting', value: 'Data services' },
        { label: 'Not sure yet', value: 'Not sure yet' }
      ]
    });
  }

  function handleServiceRecommendation(type) {
    const t = type.toLowerCase();
    let text = '';
    let link = null;

    if (t.includes('website') || t.includes('web') || t.includes('portal') || t.includes('storefront')) {
      text = "We build fast, secure company websites and customer portals with responsive design, appropriate security controls and content editing suited to your requirements.";
      link = { text: 'Explore Web Development →', url: '/services/web-development' };
    } else if (t.includes('manage') || t.includes('software') || t.includes('erp') || t.includes('inventory')) {
      text = "We replace spreadsheets and disconnected tools with tailored systems for inventory, orders, billing, and reporting in one place. We can scope role-based access, integrations and team training according to your requirements.";
      link = { text: 'Explore ERP & Custom Software →', url: '/services/erp-custom-software' };
    } else if (t.includes('mobile') || t.includes('app') || t.includes('ios') || t.includes('android')) {
      text = "We build mobile apps for iOS and Android, with offline sync, notifications and publishing support where required.";
      link = { text: 'Explore Mobile Apps →', url: '/services/mobile-app-development' };
    } else if (t.includes('cloud') || t.includes('aws') || t.includes('azure') || t.includes('devops')) {
      text = "Sorry, we do not offer that service. Please explore our current services.";
      link = { text: 'View available services →', url: '/services' };
    } else if (t.includes('ai') || t.includes('automate') || t.includes('bot') || t.includes('chatbot')) {
      text = "We can help with chatbots, document processing and workflow automation. We scope integrations, human review and security around your existing systems.";
      link = { text: 'Explore AI & Automation →', url: '/services/ai-automation' };
    } else if (t.includes('data') || t.includes('clean') || t.includes('catalog') || t.includes('digitiz')) {
      text = "We provide catalog digitization, database cleanup, and bulk data processing with validation and quality checks. We also configure interactive dashboards for sales, stock, and operations so decisions rest on accurate numbers.";
      link = { text: 'Explore Data Services →', url: '/services/data-services' };
    } else {
      text = "We build tailored software, websites, mobile apps, AI automation and data workflows designed around your business. We agree on scope, timelines, pricing and ownership before work begins.";
      link = { text: 'View All Services →', url: '/services' };
    }

    if (state.context.goal && SERVICE_INFO[state.context.service] && type === state.context.service) {
      text = 'Based on your goal (' + state.context.goal + '), here is how RoxTech can help.\n\n' + text;
    }
    botReply(text, {
      link,
      pills: [
        { label: 'Book a consultation', value: 'Book a consultation' },
        { label: 'Request a quote', value: 'Request a quote' },
        { label: 'Ask something else', value: 'Ask something else' }
      ]
    });
  }


  // Guided discovery and quotation. The quote draft is local to this tab;
  // the existing contact form remains the only place that submits the enquiry.
  const QUOTE_DRAFT_KEY = 'rox_chat_quote_draft';
  const SERVICE_INFO = {
    website: { booking: 'Web development', form: 'Web development', question: 'What kind of website do you need?', choices: ['New business website', 'Redesign an existing website', 'Online store', 'Customer portal'] },
    erp: { booking: 'ERP & custom software', form: 'ERP and custom software', question: 'Which business process would you like to improve?', choices: ['Inventory and orders', 'Billing and reporting', 'Internal workflow', 'Custom business application'] },
    mobile: { booking: 'Mobile apps', form: 'Mobile app', question: 'What kind of app are you planning?', choices: ['Customer-facing app', 'Internal team app', 'iOS and Android', 'Improve an existing app'] },
    ai: { booking: 'AI and automation', form: 'AI and automation', question: 'Which task would you like to automate?', choices: ['Customer enquiries', 'Document processing', 'Repetitive workflows', 'Data extraction'] },
    data: { booking: 'Data services', form: 'Data services', question: 'What would you like to do with your data?', choices: ['Dashboards and reporting', 'Data cleanup', 'Data migration', 'Data entry and digitization'] }
  };
  function identifyService(value) {
    const s = String(value).toLowerCase();
    if (/\b(?:cloud|aws|azure|devops)\b/.test(s)) return 'cloud';
    if (/\b(?:ai|chatbots?|automat\w*|ocr|machine learning|manual work|repetitive tasks)\b/.test(s)) return 'ai';
    if (/\b(?:data|analytics|dashboards?|catalog\w*|digitiz\w*|reporting)\b/.test(s)) return 'data';
    if (/\b(?:erp|inventory|billing|tally|software|manage my business)\b/.test(s)) return 'erp';
    if (/\b(?:websites?|web|portals?|storefronts?|e-commerce|ecommerce|online store|sell(?:ing)? online)\b/.test(s)) return 'website';
    if (/\b(?:apps?|mobile|ios|android|flutter)\b/.test(s)) return 'mobile';
    return '';
  }
  function chooseService(raw) {
    const service = (Object.hasOwn(SERVICE_INFO, raw) || raw === 'cloud') ? raw : identifyService(raw);
    if (service === 'cloud') {
      state.flow = null;
      state.context.service = '';
      state.context.goal = '';
      handleServiceRecommendation('cloud');
      return;
    }
    if (!service || !SERVICE_INFO[service]) {
      if (/^(?:not sure yet|not sure|other)$/i.test(raw)) {
        state.flow = { kind: 'service', step: 'clarify' };
        botReply('No problem. Tell me what your business needs to improve, such as selling online, managing stock or reducing manual work.');
      } else {
        askServiceNeeds();
      }
      return;
    }
    state.context = { service, goal: '' };
    state.flow = { kind: 'service', step: 'goal', service };
    const info = SERVICE_INFO[service];
    botReply(info.question, { pills: [...info.choices.map(x => ({ label: x, value: x })), { label: 'Not sure yet', value: 'Not sure yet' }] });
  }
  function beginQuote() {
    state.booking = null;
    const known = SERVICE_INFO[state.context.service] ? state.context.service : '';
    state.flow = { kind: 'quote', step: known ? 'requirements' : 'service', service: known, requirements: state.context.goal || '', timeline: '', budget: '' };
    if (known) {
      botReply('Tell me a little more about your project requirements. What should the solution do?', {
        pills: state.context.goal ? [{ label: 'Use previous requirements', value: 'Use previous requirements' }] : null
      });
    } else {
      botReply('Which service would you like a quote for?', { pills: Object.values(SERVICE_INFO).map(x => ({ label: x.booking, value: x.booking })) });
    }
  }
  function quoteSummary() {
    const f = state.flow;
    const info = SERVICE_INFO[f.service];
    const message = 'Project requirements: ' + f.requirements + '\nPreferred timeline: ' + f.timeline + '\nBudget: ' + f.budget;
    try { sessionStorage.setItem(QUOTE_DRAFT_KEY, JSON.stringify({ service: info.form, message, createdAt: Date.now() })); }
    catch (_) { /* Visitor can still use the form manually. */ }
    state.context = { service: f.service, goal: f.requirements };
    state.flow = null;
    botReply('Your project brief is ready.\n\n**Service:** ' + info.booking + '\n**Requirements:** ' + f.requirements + '\n**Timeline:** ' + f.timeline + '\n**Budget:** ' + f.budget + '\n\nOpen the quote form to review the brief, enter your contact details and submit. Nothing has been sent yet.', {
      link: { text: 'Review and request a quote →', url: '/contact?roxquote=1#contact-form' },
      pills: [{ label: 'Book a consultation', value: 'Book a consultation' }, { label: 'Main menu', value: 'Menu' }]
    });
  }
  function applyQuoteDraft() {
    if (!/^(?:\/contact(?:\.html)?\/?$)/.test(window.location.pathname) || new URLSearchParams(window.location.search).get('roxquote') !== '1') return;
    try {
      const raw = sessionStorage.getItem(QUOTE_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      const form = document.getElementById('contact-form');
      if (!form || !draft || Date.now() - draft.createdAt > 3600000 || typeof draft.message !== 'string' ||
          draft.message.length > 1800 || !Object.values(SERVICE_INFO).some(x => x.form === draft.service)) return;
      const service = form.elements.namedItem('service');
      const message = form.elements.namedItem('message');
      if (message && !message.value.trim()) {
        if (service && [...service.options].some(o => o.value === draft.service)) service.value = draft.service;
        message.value = draft.message;
        sessionStorage.removeItem(QUOTE_DRAFT_KEY);
      }
    } catch (_) { /* Do not interfere with the existing quote form. */ }
  }
  function handleGuidedFlow(raw, command) {
    const f = state.flow;
    if (!f) return false;
    if (f.kind === 'service') {
      if (f.step === 'choose') { chooseService(raw); return true; }
      if (f.step === 'clarify') {
        const service = identifyService(raw);
        if (service) chooseService(raw);
        else {
          state.flow = null;
          botReply('I recommend discussing your requirements with a RoxTech consultant so we can identify the best service.', { pills: MAIN_PILLS, link: { text: 'Explore services →', url: '/services' } });
        }
        return true;
      }
      if (f.step === 'goal') {
        if (raw.length > 1000) { botReply('Please describe your goal in 1,000 characters or fewer.'); return true; }
        state.context.goal = command === 'not sure yet' ? '' : raw;
        state.flow = null;
        handleServiceRecommendation(f.service);
        return true;
      }
    }
    if (f.kind === 'quote') {
      if (f.step === 'service') {
        const s = identifyService(raw);
        if (!SERVICE_INFO[s]) {
          botReply('Please choose one of the listed services so I can prepare the right brief.', { pills: Object.values(SERVICE_INFO).map(x => ({ label: x.booking, value: x.booking })) });
          return true;
        }
        f.service = s; f.step = 'requirements';
        botReply('What should the solution do? Tell me about your main requirements.');
      } else if (f.step === 'requirements') {
        const req = command === 'use previous requirements' ? f.requirements : raw;
        if (req.length < 5 || req.length > 1000) { botReply('Please describe your requirements in 5–1,000 characters.'); return true; }
        f.requirements = req; f.step = 'timeline';
        botReply('When would you like to get started?', { pills: ['As soon as possible', 'Within a month', 'In 1–3 months', 'Flexible / not decided'].map(x => ({ label: x, value: x })) });
      } else if (f.step === 'timeline') {
        if (raw.length > 150) { botReply('Please enter a short timeframe (150 characters or fewer).'); return true; }
        f.timeline = raw; f.step = 'budget';
        botReply('Do you have an estimated project budget? You can enter a range in your currency or choose Not sure yet.', { pills: [{ label: 'Not sure yet', value: 'Not sure yet' }] });
      } else if (f.step === 'budget') {
        if (raw.length > 150) { botReply('Please enter a short budget range or Not sure yet.'); return true; }
        f.budget = raw; quoteSummary();
      }
      return true;
    }
    return false;
  }

  // 2) Book a consultation
  const BOOKING_SERVICES = [
    'Web development', 'ERP & custom software', 'Mobile apps',
    'AI and automation', 'Data services'
  ];

  function startBookingFlow() {

    state.flow = null;
    const prior = SERVICE_INFO[state.context.service];
    state.booking = { date: '', time: '', service: prior?.booking || '', name: '', email: '', phone: '', note: '', slots: [] };
    if (prior) askBookingDate();
    else askBookingService();
  }

  function askBookingService() {
    state.booking.step = 'service';
    botReply("Which service would you like to discuss?", {
      pills: BOOKING_SERVICES.map(service => ({ label: service, value: service }))
    });
  }

  function askBookingName() {
    state.booking.step = 'name';
    botReply("Great! What is your full name?");
  }

  function askBookingEmail() {
    state.booking.step = 'email';
    botReply("What is your work email address?");
  }

  function askBookingPhone() {
    state.booking.step = 'phone';
    botReply("What is your phone number? (Optional – click Skip if you prefer email only)", {
      pills: [{ label: 'Skip', value: 'skip' }]
    });
  }

  // Preferred date: next 14 days, weekdays only
  function generateNextWeekdays(maxDays = 14) {
    const dates = [];
    const indiaDate = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const midnight = Date.parse(indiaDate + 'T00:00:00Z');
    for (let i = 1; i <= maxDays; i++) {
      const nextD = new Date(midnight + i * 86_400_000);
      const day = nextD.getUTCDay();
      if (day !== 0 && day !== 6) {
        const value = nextD.toISOString().slice(0, 10);
        const label = nextD.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
        dates.push({ label, value });
      }
    }
    return dates;
  }

  function askBookingDate() {
    state.booking.step = 'date';
    const weekdays = generateNextWeekdays(14);
    botReply("Please choose a preferred consultation date (weekdays only):", {
      pills: [...weekdays, { label: 'Change service', value: 'Change service' }, { label: 'Cancel', value: 'Cancel booking' }]
    });
  }

  async function checkAvailabilityAndAskTime(selectedDate) {
    const booking = state.booking;
    booking.date = selectedDate;
    booking.step = 'availability';
    booking.slots = [];
    booking.time = '';
    saveSession();

    const dateFormatted = new Date(selectedDate + 'T00:00:00Z').toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
    });

    try {
      const res = await fetch(`/api/bookings/availability?date=${encodeURIComponent(selectedDate)}`, {
        signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) throw new Error('Availability request failed');
      const data = await res.json();
      const slots = data.slots;
      if (data.success !== true || !Array.isArray(slots) || !slots.length ||
          !slots.every(slot => slot && typeof slot.booked === 'boolean' && /^(?:1[0-7]):00$/.test(slot.time))) {
        throw new Error('Invalid availability response');
      }
      if (state.booking !== booking || booking.step !== 'availability') return;

      booking.slots = slots;
      booking.step = 'time';
      const allBooked = slots.every(slot => slot.booked);
      const message = allBooked
        ? `All times on **${dateFormatted}** are booked. Please choose another date.`
        : `Choose a one-hour slot on **${dateFormatted}**. Times are in IST.`;
      botReply(message, { pills: bookingTimeOptions(slots) });
    } catch (error) {
      if (state.booking !== booking || booking.step !== 'availability') return;
      booking.step = 'date';
      botReply("I couldn't verify consultation times. Please try another date or email **hello@roxtech.online** to arrange a call.", {
        link: { text: 'Contact RoxTech →', url: '/contact' },
        pills: [
          { label: 'Retry availability', value: selectedDate },
          { label: 'Choose another date', value: 'Choose another date' },
          { label: 'Talk to a person', value: 'Talk to a person' }
        ]
      });
    }
  }

  function bookingTimeOptions(slots) {
    return [
      ...slots.map(({ time, booked }) => ({
        label: `${time} IST · ${booked ? 'Booked' : 'Available'}`, value: time, booked
      })),
      { label: 'Choose another date', value: 'Choose another date' }
    ];
  }

  function askBookingNote() {
    state.booking.step = 'note';
    botReply("Would you like to add a short project note before our consultation? (Optional)", {
      pills: [{ label: 'Skip', value: 'skip' }]
    });
  }

  function showBookingSummary() {
    state.booking.step = 'confirm';
    const b = state.booking;
    const summaryText =
      `Please review your consultation details:\n\n` +
      `• **Service:** ${b.service}\n` +
      `• **Name:** ${b.name}\n` +
      `• **Email:** ${b.email}\n` +
      `• **Phone:** ${b.phone || 'Not provided'}\n` +
      `• **Date:** ${b.date}\n` +
      `• **Time:** ${b.time} IST\n` +
      `• **Note:** ${b.note || 'None'}`;

    botReply(summaryText, {
      pills: [
        { label: 'Confirm booking', value: 'Confirm booking' },
        { label: 'Edit details', value: 'Edit details' },
        { label: 'Cancel', value: 'Cancel booking' }
      ]
    });
  }

  async function submitBooking() {
    const b = state.booking;
    b.step = 'submitting';
    saveSession();
    state.isTyping = true;
    renderMessages();

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: b.name,
          email: b.email,
          phone: b.phone === 'Not provided' ? '' : b.phone,
          service: b.service,
          booking_date: b.date,
          booking_time: b.time,
          note: b.note
        })
      });

      const data = await res.json();
      if (res.status === 409) {
        b.step = 'date';
        state.isTyping = false;
        await checkAvailabilityAndAskTime(b.date);
        return;
      }
      if (res.status === 400) {
        b.step = 'date';
        askBookingDate();
        return;
      }
      if (!res.ok || data.success !== true || !data.id) {
        throw new Error('Booking submission failed');
      }

      state.booking = null;
      saveSession();

      botReply(`Your consultation booking has been received! Reference ID: **#BKG-${data.id}**.\n\nYour selected consultation time is **${b.date}** at **${b.time} IST**.`, {
        pills: [
          { label: 'Ask something else', value: 'Ask something else' },
          { label: 'Close chat', value: 'Close chat' }
        ]
      });
    } catch (err) {
      b.step = 'unconfirmed';
      botReply("I couldn't verify whether your booking was saved. Please email **hello@roxtech.online** before trying again so we can check for an existing booking.", {
        link: { text: 'Contact RoxTech →', url: '/contact' },
        pills: [
          { label: 'Talk to a person', value: 'Talk to a person' },
          { label: 'Main menu', value: 'Menu' }
        ]
      });
    }
  }

  // 4) Talk to a person
  function showContactInfo() {
    state.booking = null;
    state.flow = null;

    botReply(
      CONTACT_REPLY,
      {
        link: { text: 'Go to Contact Page →', url: '/contact' },
        pills: [
          { label: 'Book a consultation', value: 'Book a consultation' },
          { label: 'Ask something else', value: 'Ask something else' }
        ]
      }
    );
  }

  // ---------------------------------------------------------------------------
  // USER INPUT & INTENT MATCHING
  // ---------------------------------------------------------------------------
  function handleUserMessage(text, displayLabel) {
    if (state.isTyping || typeof text !== 'string') return;
    if (text.length > 2000) { botReply('Please use 2,000 characters or fewer.'); return; }
    state.messages.push({
      id: Date.now(),
      sender: 'user',
      text: displayLabel || text
    });
    saveSession();
    renderMessages();

    const q = text.trim();
    const lower = q.toLowerCase();

    const command = lower.replace(/[.!?]+$/, '').trim();


    if (!state.booking && !state.flow) {
      if (/\b(?:cancel|reschedule|change|postpone)\b/.test(command) && /\b(?:booking|appointment|consultation|meeting)\b/.test(command)) {
        botReply('To change an existing booking, email your booking reference and preferred time to our team. Your booking has not been changed.', { link: {text:'Email RoxTech',url:'mailto:hello@roxtech.online'},pills:MAIN_PILLS });
        return;
      }
      if (/\b(?:call now|call directly|phone number|contact number|mobile number|talk now|dial)\b/.test(command)) {
        botReply('You can call RoxTech at +91 8460162774 or book an online consultation.', {link:{text:'Call RoxTech',url:'tel:+918460162774'},pills:MAIN_PILLS});
        return;
      }
      if (/^(?:email|email address|mail id|mail address|e-mail)$/.test(command)) {
        botReply('Send your project details to hello@roxtech.online.', {link:{text:'Email RoxTech',url:'mailto:hello@roxtech.online'},pills:MAIN_PILLS});
        return;
      }
      if (/\b(?:booking system|appointment app|booking website|booking app)\b/.test(command)) {
        chooseService(command.includes('app') ? 'mobile' : command.includes('website') ? 'website' : 'erp'); return;
      }
      if (/\b(?:don't|do not|no need to|not ready to)\b/.test(command) && /\b(?:book|schedule|consultation)\b/.test(command)) {
        botReply('No booking has been made. How else can I help?', {pills:MAIN_PILLS}); return;
      }
    }

    if (command === 'close chat') {
      closeChat();
      return;
    }

    if (/^(?:ask something else|(?:main )?menu|start over|restart)$/.test(command)) {
      state.unknownCount = 0;
      state.booking = null;
      state.flow = null;
      if (/^(?:start over|restart)$/.test(command)) state.context = { service: '', goal: '' };
      showGreeting();
      return;
    }

    if (/^(?:talk to (?:a )?(?:person|human)|speak to (?:a )?human)$/.test(command)) {
      state.unknownCount = 0;
      showContactInfo();
      return;
    }

    if (state.booking?.step) {
      handleBookingStep(q, lower);
      return;
    }
    if (command === 'cancel') {
      state.flow = null;
      showGreeting();
      return;
    }
    if (command === 'request a quote') { beginQuote(); return; }
    if (command === 'book a consultation' ||
        /\b(?:consultations?|appointments?|(?:book|schedule|arrange) (?:a )?(?:call|meeting|demo))\b/.test(lower)) {
      state.flow = null;
      state.unknownCount = 0;
      const detected = identifyService(q);
      if (SERVICE_INFO[detected] && state.context.service !== detected) state.context = { service: detected, goal: '' };
      startBookingFlow();
      return;
    }
    if (command === 'find a service') { askServiceNeeds(); return; }
    if (/\b(?:careers?|jobs?|hiring|internships?|vacanc(?:y|ies)|openings|apply)\b/.test(lower) && state.flow?.kind !== 'quote') { state.flow = null; }
    else if (state.flow?.kind === 'service' && /\b(?:prices?|estimates?|costs?|pricing|quot(?:e|es|ation|ations)|budget)\b|how much/.test(lower)) { beginQuote(); return; }
    else if (handleGuidedFlow(q, command)) return;

    if (/^(?:hi|hello|hey|good (?:morning|afternoon|evening))(?: there| rox| roxtech)?$/.test(command)) {
      state.unknownCount = 0;
      showGreeting();
      return;
    }

    if (/^(?:thank you|thanks|thank you very much|thanks a lot|thx)$/.test(command)) {
      state.unknownCount = 0;
      botReply("You're welcome! How else can I help?", { pills: MAIN_PILLS });
      return;
    }

    if (/^(?:find (?:a )?service|show (?:me )?(?:your )?services|what (?:do|can) you do|what services (?:do you offer|are available))$/.test(command)) {
      state.unknownCount = 0;
      askServiceNeeds();
      return;
    }

    // Find a service button options
    if (lower === 'build a website') {
      state.unknownCount = 0;
      chooseService('website');
      return;
    }
    if (lower === 'manage my business with software') {
      state.unknownCount = 0;
      chooseService('erp');
      return;
    }
    if (lower === 'create a mobile app') {
      state.unknownCount = 0;
      chooseService('mobile');
      return;
    }
    if (lower === 'automate with ai') {
      state.unknownCount = 0;
      chooseService('ai');
      return;
    }
    if (lower === 'clean or enter data') {
      state.unknownCount = 0;
      chooseService('data');
      return;
    }

    if (/\b(?:careers?|jobs?|hiring|internships?|vacanc(?:y|ies)|openings|apply)\b/.test(lower)) {
      state.unknownCount = 0;
      botReply("RoxTech accepts general career applications for future opportunities. Use the application form to provide your details and attach your résumé.", {
        link: { text: 'View Careers →', url: '/careers#career-application' },
        pills: MAIN_PILLS
      });
      return;
    }

    if (/\b(?:contact|support|phone|e-?mail|reach|human|person|whatsapp)\b/.test(lower)) {
      state.unknownCount = 0;
      showContactInfo();
      return;
    }

    if (/\b(?:consultations?|appointments?|(?:book|schedule|arrange) (?:a )?(?:call|meeting|demo))\b/.test(lower)) {
      state.unknownCount = 0;
      const detected = identifyService(q);
      if (SERVICE_INFO[detected] && state.context.service !== detected) state.context = { service: detected, goal: '' };
      startBookingFlow();
      return;
    }

    if (/\b(?:prices?|estimates?|costs?|pricing|quot(?:e|es|ation|ations)|budget)\b|how much/.test(lower)) {
      state.unknownCount = 0;
      const detected = identifyService(q);
      if (SERVICE_INFO[detected] && state.context.service !== detected) state.context = { service: detected, goal: '' };
      beginQuote();
      return;
    }

    if (/\b(?:how long|timeline|duration|time take|delivery time)\b/.test(lower)) {
      const info = SERVICE_INFO[state.context.service];
      botReply('Project timelines depend on scope, integrations and review cycles' + (info ? ' for ' + info.booking : '') + '. We agree milestones before work begins.', { pills: MAIN_PILLS });
      return;
    }
    const naturalService = identifyService(q);
    if (naturalService) { state.unknownCount = 0; chooseService(naturalService); return; }
    if (/\b(?:ahmedabad|gujarat|office|location|address|headquarters|india)\b|where are you/.test(lower)) {
      state.unknownCount = 0;
      botReply('RoxTech operates entirely online, with no public walk-in office. We work with businesses remotely.', { link: { text: 'Contact RoxTech →', url: '/contact' }, pills: MAIN_PILLS });
      return;
    }

    // Ask for clarification before offering direct support.
    state.unknownCount++;
    if (state.unknownCount === 1) {
      botReply("Could you clarify what you want to achieve? If you are planning a project, tell me the business problem or choose an option below.", {
        pills: MAIN_PILLS
      });
    } else {
      botReply("I'm sorry, I'm still having trouble understanding your request. Please choose one of the options below or contact our team directly:", {
        link: { text: 'Contact RoxTech Team →', url: '/contact' },
        pills: MAIN_PILLS
      });
      state.unknownCount = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // STEP-BY-STEP BOOKING HANDLER
  // ---------------------------------------------------------------------------

  function parseTime(raw) {
    const m = raw.toLowerCase().match(/^(?:at\s*)?(\d{1,2})(?::00)?\s*(am|pm)?(?:\s*ist)?$/);
    if (!m) return '';
    let n = Number(m[1]);
    if (m[2]) { if (n < 1 || n > 12) return ''; n = n%12 + (m[2] === 'pm' ? 12 : 0); }
    return n + ':00';
  }
  function dayMatch(option, lower) {
    const d = new Date(option.value + 'T00:00:00Z');
    const weekday = d.toLocaleDateString('en-US', { weekday:'long', timeZone:'UTC' }).toLowerCase();
    const tomorrow = new Date(Date.now() + 86400000 + 19800000).toISOString().slice(0,10);
    const month = d.toLocaleDateString('en-US', { month:'long', timeZone:'UTC' }).toLowerCase();
    const n = d.getUTCDate();
    return lower === 'tomorrow' ? option.value === tomorrow : [weekday, weekday.slice(0,3), n+' '+month, n+' '+month.slice(0,3), month.slice(0,3)+' '+n].includes(lower);
  }

  function handleBookingStep(raw, lower) {
    const b = state.booking;

    if (lower === 'cancel booking' || lower === 'cancel') {
      state.booking = null;
      saveSession();
      botReply("Consultation booking cancelled. How else can I help you today?", {
        pills: MAIN_PILLS
      });
      return;
    }

    if (b.step === 'confirm' && lower === 'edit details') {
      b.step = 'name';
      botReply("Let's revise your details. What is your full name?");
      return;
    }

    // 1. Service
    if (b.step === 'service') {
      const service = BOOKING_SERVICES.find(option => option.toLowerCase() === lower || option === SERVICE_INFO[identifyService(raw)]?.booking);
      if (!service) {
        askBookingService();
        return;
      }
      b.service = service;
      if (!b.date || !b.time) askBookingDate();
      else askBookingName();
      return;
    }

    // 2. Name
    if (b.step === 'name') {
      if (!/\p{L}/u.test(raw) || raw.includes('@') || raw.length < 2 || raw.length > 100) {
        botReply("Please enter your full name (at least 2 letters):");
        return;
      }
      b.name = raw.trim();
      askBookingEmail();
      return;
    }

    // 3. Email
    if (b.step === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (raw.length > 254 || !emailRegex.test(raw)) {
        botReply("Please enter a valid email address (e.g., name@company.com):");
        return;
      }
      b.email = raw.trim().toLowerCase();
      askBookingPhone();
      return;
    }

    // 4. Phone (optional)
    if (b.step === 'phone') {
      const skipped = /^(?:skip|no)$/.test(lower);
      if (!skipped && (raw.length > 40 || !/^[\d+().\s-]+$/.test(raw) || raw.replace(/\D/g, '').length < 10 || raw.replace(/\D/g, '').length > 15)) {
        botReply('Enter a valid phone number with 10–15 digits, or skip.', { pills: [{ label: 'Skip', value: 'skip' }] });
        return;
      }
      b.phone = skipped ? '' : raw;
      askBookingNote();
      return;
    }

    if (b.step === 'availability') {
      if (lower === 'choose another date') askBookingDate();
      return;
    }

    if (b.step === 'unconfirmed') {
      botReply("Please email **hello@roxtech.online** so we can check your booking.", {
        link: { text: 'Contact RoxTech →', url: '/contact' },
        pills: [{ label: 'Main menu', value: 'Menu' }]
      });
      return;
    }

    if (b.step === 'date') {
      if (lower === 'change service') { b.date = ''; b.time = ''; b.slots = []; askBookingService(); return; }
      const dates = generateNextWeekdays();
      const date = dates.find(option => option.value === raw || option.label.toLowerCase() === lower || dayMatch(option,lower));
      if (date) {
        checkAvailabilityAndAskTime(date.value);
      } else {
        askBookingDate();
      }
      return;
    }

    if (b.step === 'time') {
      if (lower === 'choose another date') {
        askBookingDate();
        return;
      }
      const time = parseTime(raw) || raw.replace(/\s*IST$/i, '').trim();
      if (!b.slots.some(slot => slot.time === time && !slot.booked)) {
        botReply("Please select an available time:", { pills: bookingTimeOptions(b.slots) });
        return;
      }
      b.time = time;
      if (!b.service) askBookingService();
      else if (!b.name) askBookingName();
      else showBookingSummary();
      return;
    }

    // 7. Short project note (optional)
    if (b.step === 'note') {
      if (raw.length > 1000) {
        botReply("Please use 1,000 characters or fewer, or skip the note.", { pills: [{ label: 'Skip', value: 'skip' }] });
        return;
      }
      b.note = (lower === 'skip' || lower === 'no') ? '' : raw.trim();
      showBookingSummary();
      return;
    }

    // 8. Confirmation summary
    if (b.step === 'confirm') {
      if (lower === 'confirm booking' || lower === 'confirm' || lower === 'yes') {
        submitBooking();
      } else {
        botReply("Please confirm your booking, edit your details, or cancel:", {
          pills: [
            { label: 'Confirm booking', value: 'Confirm booking' },
            { label: 'Edit details', value: 'Edit details' },
            { label: 'Cancel', value: 'Cancel booking' }
          ]
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // INITIALIZATION ON PAGE LOAD
  // ---------------------------------------------------------------------------
  function observeCardModels() {
    if (typeof document.querySelectorAll !== 'function') return;
    const models = document.querySelectorAll('.card-model');
    if (!models.length) return;
    let loaded = false;
    const loadViewer = () => {
      if (loaded) return;
      loaded = true;
      import('/card-model-viewer.js')
        .then(({ mountCardModels }) => mountCardModels(models))
        .catch(() => {});
    };
    if (!('IntersectionObserver' in window)) {
      loadViewer();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        loadViewer();
      }
    }, { rootMargin: '300px 0px' });
    models.forEach((el) => observer.observe(el));
  }

  function bootChatWidget() {
    if (document.getElementById('rox-chat-root')) return;
    injectChatUI();
    const hadSession = loadSession();
    if (!hadSession) {
      showGreeting();
    } else if (state.booking?.step === 'date') {
      askBookingDate();
    } else if (!state.booking && !state.flow && !state.messages.at(-1).pills) {
      showGreeting();
    } else {
      renderMessages();
    }
  }

  function initAssistant() {
    applyQuoteDraft();
    observeCardModels();
    bootChatWidget();
  }

  if (document.readyState === 'loading' || !document.readyState) {
    document.addEventListener('DOMContentLoaded', initAssistant, { once: true });
  } else {
    initAssistant();
  }

  // Ensure the launcher is always present on bfcache restore (back/forward navigation)
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pageshow', bootChatWidget);
  }

})();
