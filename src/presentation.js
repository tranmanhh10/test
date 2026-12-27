import { button, esc, icon, photo } from './layout.js';
import { renderedImage } from './image-reference.js';

export function hero(c, { image, title, copy, trail = '', eyebrow = '', emphasis = '', actions = '', className = '' }) {
  const settings = c.content.page;
  if (settings.heroTitle) {
    title = settings.heroTitle;
    emphasis = '';
  }
  copy = settings.heroSummary || copy;
  const selected = renderedImage(c.images,settings,'heroImage');
  if (selected && selected !== 'Original image') image = selected;
  const heading = emphasis ? `${esc(title)}${title && !c.lang ? ' ' : ''}<span class="swoosh">${esc(emphasis)}</span>` : esc(title);
  return `<section class="mock-hero ${className}">
    <figure class="hero-art">${photo(c, image, { priority: true, size: 'hero', alt: settings.heroAlt || undefined })}<figcaption>${c.t('Illustrative image', '示意图')}</figcaption></figure>
    <div class="wrap hero-inner">${trail}<div class="hero-copy">
    ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}
    <h1>${heading}</h1><p class="hero-lede">${esc(copy)}</p>
    ${actions ? `<div class="actions">${actions}</div>` : ''}</div></div>
  </section>`;
}

export function cta(c, heading, copy, { url = c.contactUrl(), label = c.consult } = {}) {
  return `<section class="section cta-section"><div class="wide-wrap cta"><div class="cta-copy"><h2>${esc(heading)}</h2><p>${esc(copy)}</p></div>
  ${button(url, label, 'light')}<div class="cta-dog" aria-hidden="true">${photo(c, 'consult-dog')}</div></div></section>`;
}

export const iconBox = (name) => `<span class="icon-box">${icon(name)}</span>`;
export const annotatedPhoto = (c, name, options = { size: 'panel' }) => `<figure class="annotated-photo">${photo(c, name, options)}<figcaption>${c.t('Illustrative image', '示意图')}</figcaption></figure>`;

export function tileGrid(items, columns = 4, className = '') {
  return `<div class="tile-grid cols-${columns} ${className}">${items.map(([symbol, title, copy]) => `<article class="tile">${iconBox(symbol)}<div><h3>${esc(title)}</h3>${copy ? `<p>${esc(copy)}</p>` : ''}</div></article>`).join('')}</div>`;
}

export function checkList(items) {
  return `<ul class="check-list">${items.map((item) => `<li>${icon('check')}<span>${esc(item)}</span></li>`).join('')}</ul>`;
}

export function accordion(items, { numbered = false } = {}) {
  return `<div class="accordion ${numbered ? 'numbered' : 'compact-accordion'}">${items.map(({ id, question, answer, symbol, open, bullets }, index) => `<details${id ? ` id="${id}"` : ''}${open ? ' open' : ''}><summary>${symbol ? iconBox(symbol) : ''}<span>${numbered ? (index + 1) + '. ' : ''}${esc(question)}</span>${icon('chevron')}</summary><div class="accordion-body"><p>${esc(answer)}</p>${bullets ? checkList(bullets) : ''}</div></details>`).join('')}</div>`;
}

export function infoStrip(symbol, title, copy, action = '') {
  return `<aside class="info-strip">${iconBox(symbol)}<div><h2>${esc(title)}</h2><p>${esc(copy)}</p></div>${action}</aside>`;
}

export function workflow(items, className = '') {
  return `<ol class="workflow ${className}">${items.map(([symbol, title, copy], index) => `<li>${iconBox(symbol)}<div><h3><span aria-hidden="true">${index + 1}. </span>${esc(title)}</h3><p>${esc(copy)}</p></div></li>`).join('')}</ol>`;
}
