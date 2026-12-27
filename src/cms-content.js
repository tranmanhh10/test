import { records } from './cms-seed.js';

export const catalogue = records.filter(item => ['service','resource','faq','page','utility'].includes(item.kind) || ['business','menu'].includes(item.id));
export const byId = new Map(catalogue.map(entry => [entry.id, entry]));
const serviceRecords = catalogue.filter(entry => entry.kind === 'service');
const baselineFaq = catalogue.filter(entry => entry.kind === 'faq');
const baselineResources = catalogue.filter(entry => entry.kind === 'resource');
const locales = ['en', 'zh'];
const sorted = entries => entries.sort((a,b) => a.order - b.order || a.id.localeCompare(b.id));

function patch(items, entry, scope) {
  return { ...entry.values[scope], ...items[entry.id + '/' + scope]?.value };
}

function bilingual(items, entry, names) {
  const copy = locales.map(locale => patch(items, entry, locale));
  return Object.fromEntries(names.map(key => [key, copy.map(values => values[key])]));
}

function collection(items, originals, kind, keys) {
  const entries = new Map(originals.map(entry => [entry.id, entry]));
  const prefix = kind + '-extra-';
  for (const key of Object.keys(items)) {
    if (!key.startsWith(prefix) || !key.endsWith('/shared')) continue;
    const id = key.split('/')[0];
    entries.set(id, { id, kind, slug: id, values: {} });
  }
  return sorted([...entries.values()].filter(entry => !patch(items, entry, 'shared').archived).map(entry => ({
    id: entry.id, slug: entry.slug, ...patch(items, entry, 'shared'), ...bilingual(items, entry, keys)
  })));
}

export function siteContent(snapshot, path, lang) {
  const items = snapshot.items ?? {};
  const currentPage = catalogue.find(entry => entry.values.shared?.enPath === path)?.id ??
    (path === '/404/' ? 'page-not-found' : null);
  const page = currentPage ? {
    ...items[currentPage + '/shared']?.value,
    ...items[currentPage + '/' + locales[lang]]?.value
  } : {};
  const businessRecord = byId.get('business');
  const business = { ...patch(items, businessRecord, 'shared'), ...bilingual(items, businessRecord, ['area']) };
  const menu = byId.get('menu');
  const menuLabels = locales.map(locale => patch(items, menu, locale));
  return {
    page: page || {},
    business,
    nav: patch(items, menu, 'shared').order.map(route => [route, ...menuLabels.map(labels => labels[route])]),
    services: sorted(serviceRecords.map(entry => ({
      id: entry.id,
      slug: entry.slug,
      ...patch(items, entry, 'shared'),
      ...bilingual(items, entry, ['name','seo','intro','who','short','topics','approach','question','answer','formLabel'])
    }))),
    faq: collection(items, baselineFaq, 'faq', ['question','answer','bullets']),
    resources: collection(items, baselineResources, 'resource', ['title','summary','alt'])
  };
}
