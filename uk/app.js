(() => {
  'use strict';

  const data = window.CTAKAH_UK;
  const content = document.querySelector('#uk-content');
  const tocList = document.querySelector('#uk-toc-list');
  const searchInput = document.querySelector('#uk-search');
  const clearButton = document.querySelector('#uk-search-clear');
  const resultCount = document.querySelector('#uk-result-count');
  const emptyState = document.querySelector('#uk-empty');

  if (!data || !content || !tocList) return;

  /* ---------------------------------------------------------
   * Утилиты
   * --------------------------------------------------------- */
  const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[ch]);

  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const highlight = (value, query) => {
    const safe = escapeHtml(value);
    if (!query) return safe;
    const re = new RegExp(`(${escapeRegExp(escapeHtml(query))})`, 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  };

  const plural = (n, one, few, many) => {
    const d10 = n % 10;
    const d100 = n % 100;
    if (d10 === 1 && d100 !== 11) return one;
    if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return few;
    return many;
  };

  const flattenArticles = () =>
    data.categories.flatMap((cat) =>
      cat.chapters.flatMap((chapter) =>
        chapter.articles.map((article) => ({ category: cat, chapter, article }))
      )
    );

  const articleHaystack = (article) =>
    [
      article.number,
      article.title,
      article.description,
      ...(article.proof || []),
      ...(article.aggravating || []),
      ...(article.parts || []).flatMap((part) => [
        part.label,
        part.punishment,
        ...(part.points || []).flatMap((point) => [
          point.text,
          ...(point.subpoints || []),
        ]),
      ]),
    ]
      .join(' ')
      .toLocaleLowerCase('ru');

  /* ---------------------------------------------------------
   * Метаданные документа
   * --------------------------------------------------------- */
  const setText = (selector, value) => {
    const el = document.querySelector(selector);
    if (el && value) el.textContent = value;
  };

  setText('[data-uk-title]', data.meta?.title);
  setText('[data-uk-subtitle]', data.meta?.subtitle);
  setText('[data-uk-status]', data.meta?.status);
  setText('[data-uk-notice]', data.meta?.note);
  setText('[data-uk-edition]', data.meta?.edition);

  const allArticles = flattenArticles();
  const totalChapters = data.categories.reduce((sum, cat) => sum + cat.chapters.length, 0);
  setText(
    '[data-uk-count]',
    `${allArticles.length} ${plural(allArticles.length, 'статья', 'статьи', 'статей')} · ` +
    `${data.categories.length} ${plural(data.categories.length, 'раздел', 'раздела', 'разделов')} · ` +
    `${totalChapters} ${plural(totalChapters, 'глава', 'главы', 'глав')}`
  );

  /* ---------------------------------------------------------
   * Содержание (компактная боковая навигация по разделам)
   * --------------------------------------------------------- */
  const renderToc = () => {
    const tiers = data.territoryTiers;
    const tiersGroup = tiers ? `
          <div class="uk-toc__group" data-toc-group="uk-tiers">
            <a class="uk-toc__link" href="#uk-tiers" data-toc="uk-tiers">
              <span class="uk-toc__num">Положение</span>
              <span class="uk-toc__label">${escapeHtml(tiers.title)}</span>
            </a>
            <div class="uk-toc__chapters" aria-label="Тиры территории">
              ${(tiers.tiers || []).map((tier) => `<a class="uk-toc__chapter" href="#${escapeHtml(tier.id)}" data-toc-chapter="${escapeHtml(tier.id)}" title="${escapeHtml(tier.name)}">${escapeHtml(tier.name.replace('ТИР ', ''))}</a>`).join('')}
            </div>
          </div>` : '';

    tocList.innerHTML = tiersGroup + data.categories
      .map((cat) => {
        const chapterRefs = cat.chapters
          .map((chapter) =>
            `<a class="uk-toc__chapter" href="#${escapeHtml(chapter.id)}" ` +
            `data-toc-chapter="${escapeHtml(chapter.id)}" ` +
            `title="Глава ${escapeHtml(chapter.number)}. ${escapeHtml(chapter.title)}">${escapeHtml(chapter.number)}</a>`
          )
          .join('');

        return `
          <div class="uk-toc__group" data-toc-group="${escapeHtml(cat.id)}">
            <a class="uk-toc__link" href="#${escapeHtml(cat.id)}" data-toc="${escapeHtml(cat.id)}">
              <span class="uk-toc__num">Раздел ${escapeHtml(cat.number)}</span>
              <span class="uk-toc__label">${escapeHtml(cat.title)}</span>
            </a>
            <div class="uk-toc__chapters" aria-label="Главы раздела ${escapeHtml(cat.number)}">${chapterRefs}</div>
          </div>`;
      })
      .join('');
  };

  /* ---------------------------------------------------------
   * Рендер документа
   * --------------------------------------------------------- */
  const renderBulletList = (items, query) =>
    `<ul class="uk-inline-list">${items
      .map((item) => `<li>${highlight(item, query)}</li>`)
      .join('')}</ul>`;

  const renderPreamble = (query) => {
    if (!data.preamble?.items?.length) return '';
    return `
      <section class="uk-preamble" id="uk-preamble" aria-label="Общие положения">
        <div class="uk-preamble__head">
          <span class="uk-kicker">Вводная часть</span>
          <h2>${highlight(data.preamble.title, query)}</h2>
        </div>
        <ol class="uk-preamble__list">
          ${data.preamble.items
            .map((item) => `
              <li>
                <span class="uk-preamble__num">${escapeHtml(item.number)}</span>
                <div>
                  <strong>${highlight(item.title, query)}.</strong> ${highlight(item.text, query)}
                </div>
              </li>`)
            .join('')}
        </ol>
      </section>`;
  };

  const renderSanctions = (query) => {
    if (!data.sanctions?.length) return '';
    return `
      <section class="uk-sanctions" id="uk-sanctions" aria-label="Меры ответственности">
        <span class="uk-kicker">Применяемые меры</span>
        <dl class="uk-sanctions__list">
          ${data.sanctions
            .map((s) => `
              <div>
                <dt>${highlight(s.name, query)}</dt>
                <dd>${highlight(s.text, query)}</dd>
              </div>`)
            .join('')}
        </dl>
      </section>`;
  };

  const tierHaystack = (tiers) => {
    if (!tiers) return '';
    const pp = tiers.penaltyPrinciple || {};
    return [
      tiers.title, tiers.intro,
      ...(tiers.purpose || []),
      ...(tiers.howToIdentify || []),
      ...(tiers.signRules || []).flatMap((r) => [r.label, r.text]),
      ...(tiers.tiers || []).flatMap((t) => [t.name, t.short, t.summary, t.canEnter, t.needPermission, ...(t.allowed||[]), ...(t.needConsent||[]), ...(t.forbidden||[]), t.disputes, t.penaltyNote || '']),
      pp.title, pp.text, ...(pp.factors || []), ...(pp.scale || []).flatMap((s) => [s.tier, s.label, s.rule]),
      ...(tiers.examples || []).flatMap((e) => [e.title, e.text]),
      tiers.note,
    ].join(' ').toLocaleLowerCase('ru');
  };

  const renderTerritoryTiers = (query) => {
    const tiers = data.territoryTiers;
    if (!tiers) return '';
    return `
      <section class="uk-category uk-tiers" id="uk-tiers" data-tiers data-category data-search="${escapeHtml(tierHaystack(tiers))}">
        <header class="uk-category__head">
          <span class="uk-category__num">Положение</span>
          <h2>${highlight(tiers.title, query)}</h2>
        </header>

        <div class="uk-tiers__intro">
          <p>${highlight(tiers.intro, query)}</p>
          <ul class="uk-inline-list uk-tiers__purpose">
            ${(tiers.purpose || []).map((item) => `<li>${highlight(item, query)}</li>`).join('')}
          </ul>
          ${(tiers.howToIdentify && tiers.howToIdentify.length) ? `
          <div class="uk-tiers__how">
            <p class="uk-tiers__how-title">Как определить тир территории</p>
            <ul class="uk-inline-list">
              ${(tiers.howToIdentify || []).map((item) => `<li>${highlight(item, query)}</li>`).join('')}
            </ul>
          </div>` : ''}
        </div>

        <div class="uk-tiers__grid">
          ${(tiers.tiers || []).map((tier) => `
            <article class="uk-tier" id="${escapeHtml(tier.id)}" data-tier>
              <div class="uk-tier__head">
                <span class="uk-tier__badge">${highlight(tier.name, query)}</span>
                <div>
                  <h3>${highlight(tier.short, query)}</h3>
                  <p>${highlight(tier.summary, query)}</p>
                </div>
              </div>
              <dl class="uk-tier__rows">
                <div><dt>Кто может находиться</dt><dd>${highlight(tier.canEnter, query)}</dd></div>
                <div><dt>Разрешение владельца</dt><dd>${highlight(tier.needPermission, query)}</dd></div>
                <div><dt>Допускается без разрешения</dt><dd>${renderBulletList(tier.allowed || [], query)}</dd></div>
                <div><dt>Требуется согласие</dt><dd>${renderBulletList(tier.needConsent || [], query)}</dd></div>
                <div><dt>Запрещено</dt><dd>${renderBulletList(tier.forbidden || [], query)}</dd></div>
                <div><dt>Спорные ситуации</dt><dd>${highlight(tier.disputes, query)}</dd></div>
                ${tier.penaltyNote ? `<div><dt>Ответственность</dt><dd>${highlight(tier.penaltyNote, query)}</dd></div>` : ''}
              </dl>
            </article>`).join('')}
        </div>

        <section class="uk-tiers__subsection" id="uk-tiers-penalty">
          <div class="uk-section-head">
            <span class="uk-kicker">Наказание</span>
            <h3>${highlight((tiers.penaltyPrinciple || {}).title || 'Влияние тира на наказание', query)}</h3>
          </div>
          <p class="uk-tiers__intro-text">${highlight((tiers.penaltyPrinciple || {}).text || '', query)}</p>
          <ul class="uk-inline-list uk-tiers__factors">
            ${(((tiers.penaltyPrinciple || {}).factors) || []).map((item) => `<li>${highlight(item, query)}</li>`).join('')}
          </ul>
          <div class="uk-tier-scale" aria-label="Сравнение ответственности по тирам">
            ${(((tiers.penaltyPrinciple || {}).scale) || []).map((row) => `
              <div class="uk-tier-scale__row">
                <span class="uk-tier-scale__tier">${highlight(row.tier, query)}</span>
                <span class="uk-tier-scale__label">${highlight(row.label, query)}</span>
                <span class="uk-tier-scale__rule">${highlight(row.rule, query)}</span>
              </div>`).join('')}
          </div>
        </section>

        <section class="uk-tiers__subsection" id="uk-tiers-signs">
          <div class="uk-section-head">
            <span class="uk-kicker">Таблички</span>
            <h3>Как работают обозначения</h3>
          </div>
          <dl class="uk-tiers__signs">
            ${(tiers.signRules || []).map((r) => `<div><dt>${highlight(r.label, query)}</dt><dd>${highlight(r.text, query)}</dd></div>`).join('')}
          </dl>
        </section>

        <section class="uk-tiers__subsection" id="uk-tiers-examples">
          <div class="uk-section-head">
            <span class="uk-kicker">Примеры</span>
            <h3>Практические ситуации</h3>
          </div>
          <div class="uk-tiers__examples">
            ${(tiers.examples || []).map((ex) => `<article class="uk-tier-example"><h4>${highlight(ex.title, query)}</h4><p>${highlight(ex.text, query)}</p></article>`).join('')}
          </div>
        </section>

        <p class="uk-tiers__note"><strong>Примечание.</strong> ${highlight(tiers.note, query)}</p>
      </section>`;
  };

  const renderArticle = (article, query) => {
    const letters = ['а', 'б', 'в', 'г', 'д', 'е'];

    const partsHtml = (article.parts || [])
      .map((part) => {
        const points = (part.points || [])
          .map((point, index) => {
            const subpoints = (point.subpoints || [])
              .map((sub, i) =>
                `<li>${highlight(sub, query)} <span class="uk-subpoints__marker">(${letters[i] || i + 1})</span></li>`
              )
              .join('');
            return `
              <li>
                <span class="uk-points__num">${index + 1}.</span>
                <span class="uk-points__text">${highlight(point.text, query)}</span>
                ${subpoints ? `<ul class="uk-subpoints">${subpoints}</ul>` : ''}
              </li>`;
          })
          .join('');

        const tierPunishments = (part.tierPunishments && part.tierPunishments.length)
          ? `
              <div class="uk-part__tiers">
                <p class="uk-part__punishment"><span class="uk-part__punishment-label">Наказание по тирам</span> ${part.punishment ? highlight(part.punishment, query) : ''}</p>
                <dl class="uk-tier-punishments">
                  ${part.tierPunishments.map((tp) => `<div><dt>${highlight(tp.tier, query)}</dt><dd>${highlight(tp.text, query)}</dd></div>`).join('')}
                </dl>
              </div>`
          : (part.punishment ? `
              <p class="uk-part__punishment">
                <span class="uk-part__punishment-label">Наказание</span>
                ${highlight(part.punishment, query)}
              </p>` : '');

        return `
          <div class="uk-part">
            <span class="uk-part__label">${highlight(part.label, query)}</span>
            <ol class="uk-points">${points}</ol>
            ${tierPunishments}
          </div>`;
      })
      .join('');

    const details = [];
    if (article.proof?.length) {
      details.push(`
        <div class="uk-detail">
          <dt>Условия доказанности</dt>
          <dd>${renderBulletList(article.proof, query)}</dd>
        </div>`);
    }
    if (article.aggravating?.length) {
      details.push(`
        <div class="uk-detail">
          <dt>Отягчающие обстоятельства</dt>
          <dd>${renderBulletList(article.aggravating, query)}</dd>
        </div>`);
    }

    return `
      <article class="uk-article" id="${escapeHtml(article.id)}" data-article data-search="${escapeHtml(articleHaystack(article))}">
        <div class="uk-article__num">
          <span class="uk-article__num-prefix">Статья</span>
          <span class="uk-article__num-value">${highlight(article.number, query)}</span>
        </div>
        <div class="uk-article__main">
          <h4 class="uk-article__title">${highlight(article.title, query)}</h4>
          <p class="uk-article__desc">${highlight(article.description, query)}</p>
          ${partsHtml ? `<div class="uk-article__parts">${partsHtml}</div>` : ''}
          ${details.length ? `<dl class="uk-article__details">${details.join('')}</dl>` : ''}
        </div>
      </article>`;
  };

  const collapsedChapters = new Set();

  const renderContent = (query = '') => {
    const intro = query ? '' : renderPreamble(query) + renderSanctions(query);
    const tiersHtml = renderTerritoryTiers(query);

    const sectionsHtml = data.categories
      .map((cat) => {
        const chapters = cat.chapters
          .map((chapter) => {
            const articles = (chapter.articles || [])
              .map((article) => renderArticle(article, query))
              .join('');
            const n = chapter.articles.length;
            const bodyId = `body-${chapter.id}`;
            const isCollapsed = collapsedChapters.has(chapter.id);

            return `
              <section class="uk-chapter${isCollapsed ? ' is-collapsed' : ''}" id="${escapeHtml(chapter.id)}" data-chapter>
                <div class="uk-chapter__head">
                  <div class="uk-chapter__heading">
                    <span class="uk-chapter__num">Глава ${escapeHtml(chapter.number)}</span>
                    <h3>${highlight(chapter.title, query)}</h3>
                    <span class="uk-chapter__count">${n} ${plural(n, 'статья', 'статьи', 'статей')}</span>
                  </div>
                  <button class="uk-chapter__toggle" type="button" data-toggle="${escapeHtml(chapter.id)}"
                          aria-expanded="${!isCollapsed}" aria-controls="${bodyId}"
                          aria-label="${isCollapsed ? 'Развернуть' : 'Свернуть'} главу ${escapeHtml(chapter.number)}">
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
                ${chapter.description ? `<p class="uk-chapter__desc">${highlight(chapter.description, query)}</p>` : ''}
                <div class="uk-chapter__body" id="${bodyId}" data-chapter-body${isCollapsed ? ' hidden' : ''}>
                  ${articles}
                </div>
              </section>`;
          })
          .join('');

        return `
          <section class="uk-category" id="${escapeHtml(cat.id)}" data-category>
            <header class="uk-category__head">
              <span class="uk-category__num">Раздел ${escapeHtml(cat.number)}</span>
              <h2>${highlight(cat.title, query)}</h2>
            </header>
            ${chapters}
          </section>`;
      })
      .join('');

    content.innerHTML = intro + tiersHtml + `<div class="uk-sections">${sectionsHtml}</div>`;

    content.querySelectorAll('[data-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.toggle;
        const chapter = button.closest('[data-chapter]');
        const body = chapter.querySelector('[data-chapter-body]');
        const collapsed = collapsedChapters.has(id);
        if (collapsed) collapsedChapters.delete(id);
        else collapsedChapters.add(id);
        chapter.classList.toggle('is-collapsed', !collapsed);
        body.hidden = !collapsed;
        button.setAttribute('aria-expanded', String(collapsed));
        button.setAttribute(
          'aria-label',
          `${collapsed ? 'Свернуть' : 'Развернуть'} главу ${chapter.querySelector('.uk-chapter__num').textContent.replace('Глава ', '')}`
        );
      });
    });
  };

  renderToc();

  /* ---------------------------------------------------------
   * Поиск по названиям, содержанию, условиям и наказаниям
   * --------------------------------------------------------- */
  let observer = null;

  const applySearch = () => {
    const rawQuery = searchInput.value.trim();
    const query = rawQuery.toLocaleLowerCase('ru');
    const hasQuery = query.length > 0;
    let visibleArticles = 0;

    renderContent(rawQuery);

    content.querySelectorAll('[data-article]').forEach((article) => {
      const match = !hasQuery || article.dataset.search.includes(query);
      article.hidden = !match;
      if (match) visibleArticles += 1;
    });

    content.querySelectorAll('[data-chapter]').forEach((chapter) => {
      const hasVisible = chapter.querySelector('[data-article]:not([hidden])') !== null;
      chapter.hidden = !hasVisible;
      if (hasQuery && hasVisible) {
        // При активном поиске найденные главы всегда раскрыты
        collapsedChapters.delete(chapter.id);
        chapter.classList.remove('is-collapsed');
        chapter.querySelector('[data-chapter-body]').hidden = false;
        const toggle = chapter.querySelector('[data-toggle]');
        toggle.setAttribute('aria-expanded', 'true');
        toggle.setAttribute('aria-label', 'Свернуть главу');
      }
      const chapterLink = tocList.querySelector(`[data-toc-chapter="${chapter.id}"]`);
      if (chapterLink) chapterLink.classList.toggle('is-dimmed', !hasVisible);
    });

    content.querySelectorAll('[data-category]').forEach((category) => {
      if (category.hasAttribute('data-tiers')) {
        const hay = (category.dataset.search || '').toLocaleLowerCase('ru');
        const match = !hasQuery || hay.includes(query);
        category.hidden = !match;
        return;
      }
      category.hidden = category.querySelector('[data-chapter]:not([hidden])') === null;
    });

    const tiersSection = content.querySelector('[data-tiers]');
    const tiersHidden = !tiersSection || tiersSection.hidden;
    tocList.querySelectorAll('[data-toc-chapter^="tir-"]').forEach((link) => {
      link.classList.toggle('is-dimmed', tiersHidden);
    });
    const tiersGroup = tocList.querySelector('[data-toc-group="uk-tiers"]');
    if (tiersGroup) tiersGroup.hidden = tiersHidden && hasQuery;

    tocList.querySelectorAll('.uk-toc__group').forEach((group) => {
      if (group.dataset.tocGroup === 'uk-tiers') return;
      group.hidden = group.querySelector('.uk-toc__chapter:not(.is-dimmed)') === null;
    });

    resultCount.textContent = hasQuery
      ? `Найдено: ${visibleArticles} ${plural(visibleArticles, 'статья', 'статьи', 'статей')}`
      : `${allArticles.length} ${plural(allArticles.length, 'статья', 'статьи', 'статей')}`;
    resultCount.hidden = false;
    emptyState.hidden = visibleArticles !== 0;
    clearButton.hidden = !hasQuery;

    observeSections();
  };

  if (searchInput) {
    searchInput.addEventListener('input', applySearch);
    clearButton?.addEventListener('click', () => {
      searchInput.value = '';
      applySearch();
      searchInput.focus();
    });
  }

  /* ---------------------------------------------------------
   * Подсветка активного раздела в содержании
   * --------------------------------------------------------- */
  const tocLinks = new Map(
    [...tocList.querySelectorAll('[data-toc]')].map((link) => [link.dataset.toc, link])
  );

  const setActiveSection = (id) => {
    tocLinks.forEach((link, key) => link.classList.toggle('is-active', key === id));
  };

  const observeSections = () => {
    if (!('IntersectionObserver' in window)) return;
    observer?.disconnect();
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-110px 0px -65% 0px', threshold: 0 }
    );
    content.querySelectorAll('[data-category]:not([hidden])').forEach((section) => observer.observe(section));
  };

  tocLinks.forEach((link) => {
    link.addEventListener('click', () => setActiveSection(link.dataset.toc));
  });

  applySearch();
})();
