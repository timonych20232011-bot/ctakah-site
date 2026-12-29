(() => {
  'use strict';

  const config = window.CTAKAH_CONFIG || {};

  /* ---------------------------------------------------------
   * Подстановка данных из config.js
   * --------------------------------------------------------- */
  const textBindings = {
    '[data-server-ip]': config.ip,
    '[data-version]': config.version,
    '[data-mode]': config.mode,
    '[data-beta-status]': config.beta?.status,
    '[data-beta-status-short]': config.beta?.statusShort,
    '[data-beta-badge]': config.beta?.badge,
    '[data-beta-title]': config.beta?.title,
    '[data-beta-text]': config.beta?.description,
    '[data-beta-join]': config.beta?.howToJoin,
    '[data-beta-stage]': config.beta?.stage,
    '[data-beta-how]': config.beta?.how,
    '[data-beta-seats]': config.beta?.seats,
    '[data-year]': String(new Date().getFullYear()),
  };

  Object.entries(textBindings).forEach(([selector, value]) => {
    if (!value) return;
    document.querySelectorAll(selector).forEach((el) => {
      el.textContent = value;
    });
  });

  if (config.discordUrl) {
    document.querySelectorAll('[data-discord-link]').forEach((link) => {
      link.href = config.discordUrl;
    });
  }

  // Ссылки на внутренние страницы: относительные пути работают и локально, и на GitHub Pages.
  const isWebServer = location.protocol === 'http:' || location.protocol === 'https:';
  const isOnUkPage = /(^|\/)uk\/[^/]*$/.test(location.pathname);
  const isOnWikiPage = /(^|\/)wiki\/[^/]*$/.test(location.pathname);
  const isOnSubPage = isOnUkPage || isOnWikiPage;

  document.querySelectorAll('[data-uk-link]').forEach((link) => {
    if (link.hasAttribute('data-single-uk')) return;
    if (isOnUkPage) link.href = './';
    else if (isOnSubPage) link.href = '../uk/';
    else link.href = isWebServer ? 'uk/' : 'uk/index.html';
  });

  document.querySelectorAll('[data-wiki-link]').forEach((link) => {
    if (isOnWikiPage) link.href = './';
    else if (isOnSubPage) link.href = '../wiki/';
    else link.href = isWebServer ? 'wiki/' : 'wiki/index.html';
  });

  /* ---------------------------------------------------------
   * Тема оформления (светлая / тёмная)
   * --------------------------------------------------------- */
  const themeToggles = document.querySelectorAll('[data-theme-toggle]');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  const getPreferredTheme = () => {
    try {
      const saved = localStorage.getItem('ctakah-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };

  const applyTheme = (theme, persist = false) => {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    themeToggles.forEach((btn) => {
      const isDark = next === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
      btn.title = isDark ? 'Светлая тема' : 'Тёмная тема';
    });
    if (themeMeta) themeMeta.setAttribute('content', next === 'dark' ? '#0e141b' : '#f7f9fb');
    if (persist) {
      try { localStorage.setItem('ctakah-theme', next); } catch {}
    }
  };

  applyTheme(document.documentElement.dataset.theme || getPreferredTheme());

  themeToggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });
  });

  /* ---------------------------------------------------------
   * Копирование IP-адреса
   * --------------------------------------------------------- */
  const copyButtons = document.querySelectorAll('[data-copy-ip]');
  const feedback = document.querySelector('[data-copy-feedback]');
  const ipValue = config.ip || document.querySelector('[data-server-ip]')?.textContent?.trim() || '';
  let feedbackTimer;

  const showFeedback = (message, isError = false) => {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.toggle('is-error', isError);
    feedback.classList.add('is-visible');
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => feedback.classList.remove('is-visible'), 2600);
  };

  const fallbackCopy = async (text) => {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    temp.remove();
    return ok;
  };

  copyButtons.forEach((button) => {
    if (!ipValue) return;
    const label = button.querySelector('.copy-btn__text, .btn__label');
    const originalLabel = label?.textContent;
    let resetTimer;

    button.addEventListener('click', async () => {
      let copied = false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(ipValue);
          copied = true;
        } else {
          copied = fallbackCopy(ipValue);
        }
      } catch {
        copied = fallbackCopy(ipValue);
      }

      if (copied) {
        copyButtons.forEach((btn) => {
          btn.classList.add('is-copied');
          const btnLabel = btn.querySelector('.copy-btn__text, .btn__label');
          if (btnLabel) btnLabel.textContent = btn.classList.contains('btn') ? 'IP скопирован' : 'Скопировано';
        });
        showFeedback(`IP ${ipValue} скопирован — подключайся в Java Edition ${config.version || ''}`.trim());
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          copyButtons.forEach((btn) => {
            btn.classList.remove('is-copied');
            const btnLabel = btn.querySelector('.copy-btn__text, .btn__label');
            if (btnLabel) btnLabel.textContent = btn.classList.contains('btn') ? originalLabel || 'Начать играть' : 'Копировать';
          });
        }, 2200);
      } else {
        showFeedback('Не удалось скопировать — выделите адрес вручную', true);
      }
    });
  });

  /* ---------------------------------------------------------
   * Мобильное меню
   * --------------------------------------------------------- */
  const header = document.querySelector('.header');
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');

  const closeMenu = () => {
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuToggle?.setAttribute('aria-label', 'Открыть меню');
    header?.classList.remove('is-menu-open');
    nav?.classList.remove('is-open');
    document.body.classList.remove('is-locked');
  };

  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      const willOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(willOpen));
      menuToggle.setAttribute('aria-label', willOpen ? 'Закрыть меню' : 'Открыть меню');
      header.classList.toggle('is-menu-open', willOpen);
      nav.classList.toggle('is-open', willOpen);
      document.body.classList.toggle('is-locked', willOpen);
    });

    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 860) closeMenu();
    });
  }

  /* ---------------------------------------------------------
   * Тень у шапки при прокрутке
   * --------------------------------------------------------- */
  if (header) {
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }

  /* ---------------------------------------------------------
   * Появление секций при прокрутке
   * --------------------------------------------------------- */
  const revealItems = document.querySelectorAll('.reveal');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealItems.forEach((el, index) => {
      el.style.transitionDelay = `${Math.min(index % 6, 5) * 65}ms`;
      observer.observe(el);
    });
  }
})();
