import { credentials, pricingOptionSlugs, services } from './content.js';
import { asset, button, crumbs, esc, icon, photo, row, servicePath, textLink } from './layout.js';
import { accordion, annotatedPhoto, checkList, cta, hero, iconBox, infoStrip, tileGrid, workflow } from './presentation.js';
import { contactPage } from './contact.js';
import { renderedImage } from './image-reference.js';

const canonicalSlugs = services.map(service => service.slug);
const approachPhotos = {
  'puppy-foundation': 'puppy-practice',
  'life-skills': 'guide-photo',
  'behaviour-modification': 'faq-photo',
  'rescue-rehabilitation': 'home-why',
  'environment-management': 'receipt-dog',
  'special-requests': 'about-portrait'
};
const page = (title, description, html, schema = []) => ({ title, description, html, schema });
const section = (heading, introduction, content, classes = '') => row(heading, (introduction ? `<p class="section-intro">${esc(introduction)}</p>` : '') + content, classes);
const primaryActions = (c, url = c.local('/services/'), label = c.explore, consultation = c.contactUrl()) =>
  button(consultation, c.consult) + button(url, label, 'secondary');

const feeNote = (c) => c.t('Previously listed rates. Confirm current fees before arranging training.', '以上为原网站所列费用，请在安排训练前确认现行收费。');
const brandEntity = (c) => ({
  '@type': 'Organization', '@id': c.origin + '/#organisation', name: c.content.business.name, url: c.origin + '/',
  areaServed: 'Singapore', contactPoint: { '@type': 'ContactPoint', email: c.content.business.email, telephone: c.content.business.tel, areaServed: 'SG' }
});

function fee(c, key) {
  const { t, prices: fees } = c;
  if (key === 'puppy') return [t(fees.currency + ' ' + fees.puppy, fees.puppy + '新元'), t(`for ${fees.sessions} sessions / ${fees.weeks} weeks`, `${fees.weeks}周共${fees.sessions}节课`)];
  if (key === 'session') return [t(fees.currency + ' ' + fees.session, fees.session + '新元'), t('per session', '每节课')];
  return [t('Ask about your request', '咨询您的具体需求'), t('June will discuss the scope and fees with you.', 'June 会和您讨论训练内容及费用。')];
}

function card(c, s, expanded = false) {
  const { local, t, pick } = c;
  const detail = local(servicePath(s.slug));
  return `<article class="service-card"><div class="service-thumb">${photo(c, renderedImage(c.images,s,'artwork'))}</div>
  <div class="service-card-body"><h3><a href="${detail}">${esc(pick(s.name))}</a></h3>
  ${expanded ? `<div class="service-audience">${iconBox(s.icon)}<p><strong>${t('Who it’s for:', '适合对象：')}</strong> ${esc(pick(s.who))}</p></div>` : ''}
  <p>${esc(pick(s.short))}</p>
  ${expanded ? checkList(pick(s.topics).slice(0, 3)) : ''}</div>
  <span class="card-action" aria-hidden="true">${expanded ? t('View service', '查看服务') : t('Learn more', '了解更多')}${icon('arrow')}</span></article>`;
}

function cards(c, list = c.content.services, expanded = false) {
  return `<div class="service-grid ${expanded ? 'expanded' : ''}">${list.map((service) => card(c, service, expanded)).join('')}</div>`;
}

function trainingSteps(c, forHub = false, forPricing = false) {
  const { t } = c;
  const steps = [
    ['clipboard', t(forHub ? 'Request a Consultation' : 'Consult', forHub ? '申请咨询' : '咨询'), t('Share your dog’s needs, daily routines and goals.', '分享狗狗的需求、日常习惯和训练目标。')],
    ['search', t(forHub ? 'Assessment & Plan' : 'Assess', forHub ? '评估与计划' : '评估'), t('Understand your dog’s behaviour, learning history and environment.', '了解狗狗的行为、学习经历与环境。')],
    ['calendar', t(forHub ? 'Begin Training' : forPricing ? 'Personalised Training Plan' : 'Train', forHub ? '开始训练' : forPricing ? '个性化训练计划' : '训练'), t('Practise with a tailored, positive training plan and guidance.', '在指导下，依据个性化的正向训练计划进行练习。')],
    ['sprout', t(forPricing ? 'Guidance Between Sessions' : 'Progress', forPricing ? '课间练习指导' : '跟进'), t('Review progress and adapt the exercises as your dog learns.', '回顾进展，并根据狗狗的学习情况调整练习。')]
  ];
  return workflow(forHub ? steps.slice(0, 3) : steps, forPricing ? 'workflow-panel vertical-steps' : '');
}

function shortFaq(c, kind, service) {
  const { t } = c;
  if (kind === 'home') return [
    { question: t('Do you use positive reinforcement?', '您采用正向强化吗？'), answer: t('Yes. Training uses rewards to help dogs learn and practise useful skills.', '是的。训练通过奖励帮助狗狗学习并练习实用技能。') },
    { question: t('How do I know which programme is right for my dog?', '如何选择适合狗狗的课程？'), answer: t('The services page sorts training by life stage and need. You can also tell June about your dog and ask which option fits.', '训练服务页面按成长阶段和需求介绍课程。您也可以向 June 说明情况并询问适合的方案。') },
    { question: t('Do you offer in-home training in Singapore?', '您在新加坡提供上门训练吗？'), answer: t('June offers one-to-one training at home or in another familiar place in Singapore.', 'June 在新加坡提供一对一训练，可在家中或其他熟悉的环境进行。') }
  ];
  if (kind === 'pricing') return [
    { question: t('How long is each training session?', '每节课多久？'), answer: t(`The previous site listed individual sessions of around ${c.prices.duration.join('–')} minutes. Confirm timing when arranging training.`, `原网站所列单节训练时长约为${c.prices.duration.join('至')}分钟。请在安排训练时确认。`) },
    { question: t('What is included in the price?', '费用包含什么？'), answer: t(`The listed puppy package covers ${c.prices.sessions} lessons over ${c.prices.weeks} weeks. Other programmes were priced per session. Ask June about the scope of your plan.`, `原网站所列幼犬套餐为${c.prices.weeks}周${c.prices.sessions}节课，其他课程按节收费。请向 June 确认您的计划包含哪些内容。`) },
    { question: t('How do I get started?', '如何开始？'), answer: t('Contact June with your dog’s age, routines and what you hope to work on.', '请联系 June，说明狗狗的年龄、日常习惯和希望练习的内容。') }
  ];
  const puppy = service.slug === 'puppy-foundation';
  return [
    { question: c.pick(service.question), answer: c.pick(service.answer) },
    { question: puppy ? t(`What will my puppy practise over ${c.prices.weeks} weeks?`, `幼犬在${c.prices.weeks}周内会练习什么？`) : t('How is the plan personalised?', '如何制定个性化计划？'), answer: c.pick(service.approach) },
    { question: t('What should I share before we start?', '开始前应该提供哪些信息？'), answer: t('Share your dog’s routines, the situations you want help with and any goals you have.', '请说明狗狗的日常习惯、您需要帮助的情境与期望目标。') }
  ];
}

function splitFaq(c, items, copy) {
  return `<div class="split-faq"><div><h2>${c.t('Frequently Asked Questions', '常见问题')}</h2><p>${esc(copy)}</p></div>${accordion(items)}</div>`;
}

function homePricing(c) {
  const { t, local } = c;
  const [puppy, puppyUnit] = fee(c, 'puppy');
  const [session, sessionUnit] = fee(c, 'session');
  return `<div class="home-pricing">${photo(c, 'pricing-puppy', { className: 'home-price-photo' })}
    <article class="mini-price featured"><h3>${t('Puppy Foundation', '幼犬基础训练')}</h3>
      <div class="mini-price-body"><strong>${puppy}</strong><p>${puppyUnit}</p>${checkList([t('Foundational life skills', '基础生活技能'), t('Socialisation and confidence', '社会化与自信培养'), t('Guided practice', '练习指导')])}</div></article>
    <article class="mini-price"><h3>${t('Other Programmes', '其他课程')}</h3>
      <div class="mini-price-body"><strong>${session}</strong><p>${sessionUnit}</p>${checkList([t('Everyday skills and behaviour support', '日常技能与行为支持'), t('Training in familiar settings', '在熟悉的环境训练'), t('Individualised plans', '个性化计划')])}</div></article>
    <div class="home-price-link">${button(local('/pricing/'), c.pricing, 'gold')}<p class="fine">${feeNote(c)}</p></div>
  </div>`;
}

function home(c) {
  const { t, local } = c;
  const lead = t('Positive reinforcement, science-led and tailored to your dog’s unique needs. Helping dogs and their people build a calmer, happier life together in Singapore.', '以科学和正向强化为基础，按狗狗的个别需要调整训练，帮助新加坡的狗狗与家人建立更轻松、快乐的共同生活。');
  const trust = [
    ['paw', t('Positive Reinforcement', '正向强化'), t('Reward-based, humane training.', '以奖励为基础的温和训练。')],
    ['flask', t('Science-Based Approach', '以科学为基础'), t('Informed by contemporary canine behaviour and learning science.', '参考现代犬只行为与学习科学。')],
    ['medal', t('Professional Background', '专业背景'), t('Explore the trainer’s education and accreditation.', '查看训练师的教育与资质背景。')]
  ];
  const benefits = [
    ['heart', t('Humane Methods', '温和的训练方式'), t('Positive reinforcement helps build trust and skills.', '以正向强化建立信任与技能。')],
    ['sliders', t('Personalised Training Plans', '个性化训练计划'), t('Adapted to your dog’s history and daily life.', '根据狗狗过往经历及日常生活调整。')],
    ['chart', t('Builds Confidence', '培养自信'), t('Practise at a pace your dog is comfortable with.', '按狗狗能适应的节奏练习。')],
    ['users', t('A True Partnership', '与家人共同练习'), t('Learn how to practise and reinforce skills together.', '学习如何一起练习、巩固所学技能。')]
  ];
  const html = hero(c, {
    image: 'hero-home', className: 'home-hero', eyebrow: t('Dog training in Singapore', '新加坡犬只训练'),
    title: t('Science-based dog training with kindness', '以科学和善意为基础的犬只'), emphasis: t('at the core', '训练'),
    copy: lead, actions: primaryActions(c)
  })
    + row('', `<div class="trust-strip">${trust.map(([symbol, label, copy], index) => `<div>${icon(symbol)}<div><strong>${index === 2 ? `<a href="${local('/about/')}#accreditation">${esc(label)}</a>` : esc(label)}</strong><p>${esc(copy)}</p></div></div>`).join('')}</div>`, 'trust-section')
    + section(t('Our Training Services', '我们的训练服务'), t('From puppies to rescue dogs, find science-based training for everyday life in Singapore.', '从幼犬到救助犬，为新加坡狗狗的日常生活提供科学训练。'), cards(c))
    + section(t('How Training Works', '训练如何进行'), t('A clear, supportive process for you and your dog.', '为您和狗狗提供清楚、有指导的训练流程。'), trainingSteps(c))
    + row('', `<div class="why-panel"><div><h2>${t('Why Pet Owners Choose Us', '宠物主人选择我们的原因')}</h2>${tileGrid(benefits, 2, 'why-tiles')}</div>${annotatedPhoto(c, 'home-why')}</div>`)
    + section(t('Training Programme Pricing', '训练课程费用'), t('Compare the puppy package with the previously listed per-session rate.', '比较幼犬基础课程套餐与原网站所列单节训练费用。'), homePricing(c))
    + row('', splitFaq(c, shortFaq(c, 'home'), t('Quick answers about our training, approach and programmes.', '快速了解我们的训练方法和课程。')))
    + cta(c, t('Ready to help your dog thrive?', '准备好帮助狗狗建立新技能了吗？'), t('Tell us about your dog, your goals and what you’d like help with.', '请告诉我们狗狗的情况、您的目标与需要的帮助。'));
  return page(t('Dog Training in Singapore', '新加坡犬只训练'), lead, html, [
    brandEntity(c), { '@type': 'WebSite', name: c.content.business.name, url: c.origin + local('/'), inLanguage: t('en-SG', 'zh-Hans-SG'), publisher: { '@id': c.origin + '/#organisation' } }
  ]);
}

function hub(c) {
  const { t, local, pick } = c;
  const { services } = c.content;
  const label = t('Services', '训练服务');
  const trail = crumbs(c, label);
  const lead = t('Science-based, compassionate training tailored to your dog’s age, background and needs, from early learning to behaviour support.', '根据狗狗的年龄、经历和需要，提供以科学与善意为本的训练，涵盖早期学习和行为支持。');
  const guide = [
    t('Puppy', '幼犬'), t('Adolescent / Adult', '青少年犬／成年犬'), t('Behaviour Concerns', '行为困扰'),
    t('Rescue Dog', '救助犬'), t('Environmental Transition', '环境变化'), t('Custom Needs', '个别需求')
  ];
  const html = hero(c, {
    image: 'hero-services', title: t('Training support for every stage of your dog’s', '陪伴狗狗每一个成长阶段的'), emphasis: t('journey', '训练支持'),
    eyebrow: t('Our Services', '我们的服务'), copy: lead, trail: trail.html,
    actions: primaryActions(c, '#core-services', t('Explore all services', '查看所有服务'))
  })
    + `<section class="section" id="core-services"><div class="wrap"><h2>${t('Our 6 Core Services', '六项主要训练服务')}</h2><p class="section-intro">${t('Training for dogs at different life stages and with different needs.', '适合不同成长阶段和需要的训练。')}</p>${cards(c, services, true)}</div></section>`
    + row('', `<div class="service-guide"><div class="guide-intro"><h2>${t('Which Service Is Right for You?', '哪项服务适合您？')}</h2><p>${t('Use this guide to find the service that best matches your dog’s stage and needs.', '根据狗狗的成长阶段与需要选择训练服务。')}</p>${annotatedPhoto(c, 'guide-photo')}</div>
      <div class="guide-grid">${services.map((s) => `<article>${icon(s.icon)}<h3>${esc(guide[canonicalSlugs.indexOf(s.slug)])}</h3><p>${esc(pick(s.short))}</p><a href="${local(servicePath(s.slug))}">${icon('arrow')}${esc(pick(s.name))}</a></article>`).join('')}</div></div>`)
    + section(t('How to Get Started', '如何开始'), t('Start by sharing your goals, then discuss a personalised training plan.', '先分享您的目标，再讨论适合狗狗的个性化训练计划。'), trainingSteps(c, true))
    + cta(c, t('Ready to take the next step?', '准备好踏出下一步了吗？'), t('Talk to June about your dog, your goals and what support would suit you.', '和 June 聊聊狗狗的情况、您的目标以及合适的训练支持。'));
  return page(t('Dog Training Services in Singapore', '新加坡犬只训练服务'), lead, html, [
    trail.schema, { '@type': 'CollectionPage', name: label, mainEntity: { '@type': 'ItemList', itemListElement: services.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: pick(s.name), url: c.origin + local(servicePath(s.slug)) })) } }
  ]);
}

function detail(c, s) {
  const { t, pick, local } = c;
  const title = pick(s.name);
  const trail = crumbs(c, title, true);
  const consultation = c.contactUrl(s.slug);
  const puppy = s.slug === 'puppy-foundation';
  const lead = puppy ? t('A positive start for puppies aged 2–5 months.', '为2至5个月大的幼犬建立积极的起点。') : pick(s.intro);
  const [amount, unit] = fee(c, s.fee);
  const topics = pick(s.topics);
  const topicSymbols = ['shield', 'users', 'book', 'heart', 'home', 'bone'];
  const focusTopics = puppy ? [
    ['shield', t('Confidence', '建立自信'), t('Introduce new places and situations at a pace your puppy can manage.', '按幼犬能适应的节奏接触新地点与情境。')],
    ['users', t('Socialisation', '社会化'), t('Practise positive experiences around people, dogs and familiar environments.', '练习与人、犬只及日常环境的积极接触。')],
    ['book', t('Life Skills', '生活技能'), t('Lay the groundwork for everyday habits at home.', '为居家日常习惯打下基础。')],
    ['heart', t('Handling & Grooming', '身体接触与梳理'), t('Practise gentle handling for everyday care.', '练习日常护理所需的温和身体接触。')],
    ['home', t('Toileting', '如厕'), t('Build a consistent toilet routine.', '建立一致的如厕习惯。')],
    ['bone', t('Biting & Chewing Habits', '啃咬习惯'), t('Help your puppy practise appropriate chewing habits.', '帮助幼犬练习合适的啃咬习惯。')]
  ] : topics.map((topic, index) => [topicSymbols[index], topic]);
  const audience = puppy ? [
    ['paw', t('New puppy owners', '新手幼犬主人'), t('For families who want to build good habits early.', '适合希望尽早建立良好习惯的家庭。')],
    ['sprout', t('Puppies aged 2–5 months', '2至5个月大的幼犬'), t('Age range listed for Puppy Foundation.', '幼犬基础训练所列年龄范围。')],
    ['home', t('Everyday life at home', '日常家庭生活'), t('Practise routines and basic skills together.', '一起练习日常习惯和基础技能。')],
    ['users', t('Growing confidence', '培养自信'), t('Support socialisation at a pace your dog can manage.', '按幼犬能承受的节奏进行社会化练习。')]
  ] : [[s.icon, title, pick(s.who)], ['target', t('Training goals', '训练目标'), topics.slice(0, 2).join(t(', ', '、'))], ['users', t('Owner participation', '主人参与'), t('Learn exercises you can practise together.', '学习您可以和狗狗一起做的练习。')]];
  const approach = [
    ['flask', t('Positive Reinforcement', '正向强化'), t('Build skills through rewards and guided practice.', '通过奖励和指导练习建立技能。')],
    ['user', t('Personalised Support', '个性化支持'), t('Adapt exercises to your dog’s needs and pace.', '按狗狗的需要和学习节奏调整练习。')],
    ['users', t('Owner Coaching', '主人指导'), t('Learn what to practise at home and in familiar settings.', '了解如何在家中和熟悉的环境练习。')]
  ];
  const related = s.relatedIds.map(id => c.content.services.find(service => service.slug === id)).filter(Boolean);
  const html = hero(c, {
    title, image: puppy ? 'hero-puppy' : renderedImage(c.images,s,'artwork'), className: puppy ? 'puppy-hero' : 'service-hero', eyebrow: t('Dog training in Singapore', '新加坡犬只训练'),
    copy: lead, trail: trail.html, actions: primaryActions(c, local('/pricing/'), c.pricing, consultation)
  })
    + section(t('Who this is for', '适合对象'), pick(s.who), tileGrid(audience, puppy ? 4 : 3, 'stack-tiles'))
    + section(t('What we focus on', '训练重点'), pick(s.short), tileGrid(focusTopics, 3))
    + row('', `<div class="approach-layout"><div><h2>${t('Our approach', '我们的训练方法')}</h2><p>${esc(pick(s.approach))}</p>${tileGrid(approach, 3, 'stack-tiles')}</div>${annotatedPhoto(c, approachPhotos[s.slug])}</div>`)
    + section(t('How the programme works', '课程如何进行'), t('A structured process with skills you can practise between sessions.', '循序渐进地训练，并在课间练习所学技能。'), trainingSteps(c))
    + row('', `<div class="detail-price">${photo(c, puppy ? 'puppy-portrait' : 'pricing-life', { size: 'fee' })}<div class="detail-price-panel">
       <div><h2>${puppy ? t('Puppy Foundation Programme', '幼犬基础训练课程') : t('Training fees', '训练费用')}</h2><strong class="price-amount">${amount}</strong><p>${unit}</p>${s.fee !== 'custom' ? `<p class="fine">${feeNote(c)}</p>` : ''}</div>
       <div class="price-includes"><h3>${t('Training focus', '训练重点')}</h3>${checkList(topics.slice(0, 4))}</div>${button(local('/pricing/'), c.pricing, 'gold')}</div></div>`)
    + row('', splitFaq(c, shortFaq(c, 'detail', s), t('Quick answers about the training programme.', '快速了解这项训练课程。')))
    + section(t('Related Services', '相关服务'), t('Explore training for different stages and needs.', '查看适合不同阶段与需要的训练。'), cards(c, related))
    + cta(c, puppy ? t('Ready to give your puppy a positive start?', '准备好帮助幼犬建立积极的起点了吗？') : t('Ready to talk about training?', '准备好聊聊训练了吗？'), t('Tell us about your dog and what you’d like to work on together.', '告诉我们狗狗的情况以及您想一起练习的内容。'), { url: consultation });
  return page(pick(s.seo), pick(s.short), html, [trail.schema, brandEntity(c), {
    '@type': 'Service', name: title, description: pick(s.short), areaServed: 'Singapore',
    provider: { '@id': c.origin + '/#organisation' }, url: c.origin + local(servicePath(s.slug))
  }]);
}

function about(c) {
  const { business } = c.content;
  const { t, local, pick } = c;
  const label = t('About', '关于我们');
  const trail = crumbs(c, label);
  const description = t('Science-based, compassionate dog training in Singapore, helping dogs and their people build skills and confidence together.', '在新加坡提供以科学和善意为本的犬只训练，帮助狗狗与家人一起培养技能和自信。');
  const philosophy = [
    ['paw', t('Positive Reinforcement', '正向强化'), t('Reward desired behaviours to build learning and trust.', '奖励期望行为，促进学习并建立信任。')],
    ['clipboard', t('Individualised Plans', '个性化计划'), t('Tailor training to your dog’s temperament, history and daily life.', '根据狗狗的性格、经历与日常生活调整训练。')],
    ['shield', t('Humane Methods', '温和的训练方式'), t('Use learning principles with attention to your dog’s welfare.', '应用学习原理，同时关注狗狗的福祉。')],
    ['users', t('Owner Partnership', '与主人合作'), t('Build the knowledge and skills to practise with your dog at home.', '建立与狗狗在家练习所需的知识与技能。')]
  ];
  const values = [
    ['heart', t('Kindness & Respect', '善意与尊重'), t('Work with each dog’s individual needs and pace.', '尊重每只狗狗的需要和节奏。')],
    ['sprout', t('Confidence-Building', '建立自信'), t('Build practical skills through achievable steps.', '通过可实现的小步骤建立实用技能。')],
    ['flask', t('Science-Led Methods', '以科学为基础'), t('Draw on behaviour and learning science.', '借鉴犬只行为与学习科学。')],
    ['calendar', t('Practical Support', '实用训练支持'), t('Practise skills that fit your everyday life.', '练习适合日常生活的技能。')]
  ];
  const credentialCards = [
    ['AVS', t('Accredited Dog Trainer', '认可犬只训练师'), 'AVS-ACDT'],
    ['IAABC', t('Accredited Dog Trainer', '认可犬只训练师'), 'IAABC',
      'iaabc-certificate.webp', t('IAABC Certificate of Membership for June Lim', 'June Lim 的 IAABC 会员证书')],
    ['Behavior Works', t('Living & Learning with Animals', '与动物共同生活与学习'), 'LLA',
      'lla-certificate.webp', t('Living & Learning with Animals certificate of completion for June Lim', 'June Lim 的 Living & Learning with Animals 课程结业证书')]
  ];
  const cards = credentialCards.map(([name, label, caption, file, alt]) => {
    const url = file && asset('accreditation/' + file);
    const certificate = url ? `<a class="certificate-link" href="${url}"><img src="${url}" width="768" height="593" alt="${esc(alt)}" loading="lazy" decoding="async">${t('View full certificate', '查看完整证书')}</a>` : '';
    return `<article class="credential-card">${icon('medal')}<h3>${name}</h3><p>${esc(label)}</p><span>${caption}</span>${certificate}</article>`;
  }).join('');
  const accreditation = `<section class="section" id="accreditation"><div class="wrap"><h2>${t('Professional Accreditation', '专业资质')}</h2><p class="section-intro">${t('Training and education details listed on the former website. Current status is pending confirmation.', '以下为原网站所列训练与教育资料，目前状态有待确认。')}</p>
    <div class="accreditation"><div class="credential-cards">${cards}</div><div class="credential-notes">${credentials.map(([name, note]) => `<div>${icon('shield')}<div><h3>${pick(name)}</h3><p>${pick(note)}</p></div></div>`).join('')}</div></div></div></section>`;
  const html = hero(c, {
    title: label, emphasis: business.name, image: 'hero-about', className: 'about-hero', copy: description,
    trail: trail.html, actions: primaryActions(c, local('/services/'), t('Our services', '我们的服务'))
  })
    + row('', `<div class="profile-layout">${annotatedPhoto(c, 'about-portrait')}<div><h2>${t('Meet June Lim', '认识 June Lim')}</h2><div class="profile-copy">
      <p><strong>${t('June Lim leads one-to-one training at A Smiling Leash in Singapore. Her work with dogs includes rescue, fostering and rehabilitation.', 'June Lim 在新加坡的 A Smiling Leash 提供一对一训练。她有救助、寄养和康复犬只的经验。')}</strong></p>
      <p>${t('June uses positive reinforcement and has a particular interest in puppies and dogs who are anxious, fearful, reactive or have special needs. She adapts training to each dog and household.', 'June 采用正向强化，尤其关注幼犬以及有焦虑、恐惧、反应性行为或特殊需要的犬只。她根据狗狗及家庭的情况调整训练。')}</p>
      </div></div></div>`)
    + section(t('Our Training Philosophy', '我们的训练理念'), t('A science-based, dog-centred approach that is kind and practical.', '以科学为基础、以犬只为中心，兼顾善意与实用的训练方法。'), tileGrid(philosophy, 4, 'philosophy-tiles'))
    + accreditation
    + section(t('Our Values', '我们的价值观'), t('We support dogs and people with empathy, knowledge and practical skills.', '我们以同理心、专业知识和实用技能支持狗狗与家人。'), `<div class="values-layout">${tileGrid(values, 2, 'values-tiles')}${annotatedPhoto(c, 'about-values')}</div>`)
    + row('', `<div class="editorial-band"><div><span class="editorial-mark" aria-hidden="true">“</span><div><h2>${t('Training built on understanding and kindness', '以理解和善意为基础的训练')}</h2><p>${t('Practise skills you and your dog can use in everyday life.', '一起练习可以用于日常生活的实用技能。')}</p></div></div>${photo(c, 'about-dog')}</div>`)
    + cta(c, t('Ready to start your dog’s journey with us?', '准备好和我们一起开启训练了吗？'), t('Share your dog’s needs, goals and challenges with June.', '和 June 分享狗狗的需要、目标及遇到的困难。'));
  return page(t('About June Lim and Our Training Approach', '关于 June Lim 与训练方式'), description, html, [
    trail.schema, brandEntity(c),
    { '@type': 'AboutPage', name: label, mainEntity: { '@type': 'Person', name: business.trainer, worksFor: { '@id': c.origin + '/#organisation' } } }
  ]);
}

function pricing(c) {
  const { t, local, pick } = c;
  const services = canonicalSlugs.map(slug => c.content.services.find(service => service.slug === slug));
  const label = t('Pricing', '训练费用');
  const trail = crumbs(c, label);
  const description = t('Compare the previously listed puppy package and one-to-one session rates for A Smiling Leash in Singapore.', '比较新加坡 A Smiling Leash 原网站所列的幼犬课程套餐与一对一单节训练费用。');
  const priceCard = (key, name, image, symbols, list, audience, audienceCopy) => {
    const [amount, unit] = fee(c, key);
    return `<article class="full-price ${key === 'puppy' ? 'featured' : ''}"><h2>${name}</h2><div class="full-price-details">
    ${photo(c, image, { size: 'fee' })}<div><div class="price-title"><div><strong class="price-amount">${amount}</strong><p>${unit}</p></div>${key === 'session' ? `<span class="price-duration">${icon('clock')}${t(`${c.prices.duration.join('–')} minutes per session`, `每节课${c.prices.duration.join('至')}分钟`)}</span>` : ''}</div>${checkList(list)}</div></div>
    <div class="full-price-audience">${iconBox(symbols)}<div><h3>${audience}</h3><p>${audienceCopy}</p></div></div></article>`;
  };
  const priceCards = priceCard('puppy', t('Puppy Foundation', '幼犬基础训练'), 'pricing-puppy', 'calendar', pick(services[0].topics).slice(0, 3), t('Best for puppies', '适合幼犬'), t('The programme is listed for puppies aged 2–5 months.', '原网站列明课程适合2至5个月大的幼犬。'))
    + priceCard('session', t('Other Programmes', '其他课程'), 'pricing-life', 'target', [t('For adolescent and adult dogs', '适合青少年犬与成年犬'), t('Skills and behaviour support', '技能与行为支持'), t('Training tailored to your dog’s needs', '按狗狗的需求调整训练'), t('One-to-one sessions', '一对一课程')], t('For a wide range of training goals', '适合多种训练目标'), t('Contact June about special requests and the scope of individual sessions.', '特殊需求或单节课的具体内容，请联系 June。'));
  const options = [
    [services.find(service => service.slug === pricingOptionSlugs[0]), 'paw', t('I have a new puppy', '我刚养了幼犬')],
    [services.find(service => service.slug === pricingOptionSlugs[1]), 'book', t('I want to build key life skills', '我想培养基本生活技能')],
    [services.find(service => service.slug === pricingOptionSlugs[2]), 'target', t('I’m facing specific behaviour challenges', '我需要解决特定行为困扰')],
    [services.find(service => service.slug === pricingOptionSlugs[3]), 'users', t('I want tailored support for my dog', '我希望获得个性化支持')]
  ];
  const html = hero(c, { title: '', emphasis: label, image: 'hero-pricing', className: 'pricing-hero', copy: description, trail: trail.html, actions: primaryActions(c) })
    + row('', `<div class="pricing-grid">${priceCards}</div><p class="fine pricing-note">${feeNote(c)}</p>`, 'pricing-cards-section')
    + section(t('What to Expect', '您可以期待什么'), t('A clear, supportive process shaped around your dog’s needs.', '围绕狗狗需要设计清楚、有指导的训练流程。'), trainingSteps(c, false, true))
    + section(t('Which Option Is Right for You?', '哪种训练适合您？'), t('Find a programme based on the goals you want to work on.', '根据您希望练习的目标选择课程。'), `<div class="pricing-options">${options.map(([s, symbol, need]) => `<article><div class="option-image">${photo(c, renderedImage(c.images,s,'artwork'))}</div><div><h3>${iconBox(symbol)}${esc(need)}</h3><p>${esc(pick(s.short))}</p>${button(local(servicePath(s.slug)), pick(s.name), 'sage')}</div></article>`).join('')}</div>`)
    + section(t('Pricing FAQ', '费用常见问题'), t('Answers about fees, sessions and getting started.', '了解费用、课程与如何开始。'), accordion(shortFaq(c, 'pricing')))
    + cta(c, t('Ready to take the next step?', '准备好踏出下一步了吗？'), t('Discuss your dog’s needs and which programme fits your training goals.', '一起讨论狗狗的需要和适合您目标的课程。'));
  return page(t('Dog Training Fees in Singapore', '新加坡犬只训练费用'), description, html, [trail.schema]);
}

function contactDetails(c) {
  const { business } = c.content;
  const { t, pick } = c;
  return `<ul class="contact-details"><li>${iconBox('phone')}<div><a href="tel:${esc(business.tel)}">${esc(business.phone)}</a><p>${t('Call A Smiling Leash', '致电 A Smiling Leash')}</p></div></li>
    <li>${iconBox('mail')}<div><a href="mailto:${esc(business.email)}">${esc(business.email)}</a><p>${t('Email your question', '通过电子邮箱咨询')}</p></div></li>
    <li>${iconBox('pin')}<div><strong>${esc(pick(business.area))}</strong><p>${t('One-to-one training in familiar settings.', '在熟悉的环境进行一对一训练。')}</p></div></li></ul>`;
}

function faq(c) {
  const { t, local, pick, prices: fees } = c;
  const label = t('FAQ', '常见问题');
  const trail = crumbs(c, label);
  const title = t('Frequently Asked Questions', '常见问题');
  const description = t('Find clear answers about our science-based, positive training approach, programmes and services at A Smiling Leash.', '了解 A Smiling Leash 以科学为基础的正向训练方法、课程与服务。');
  const items = c.content.faq.map(entry => {
    const { slug: id, question, answer, icon: symbol, open, anchor, usesPrice } = entry;
    const puppy = fee(c, 'puppy');
    const session = fee(c, 'session');
    const bullets = {
      method: [t('Reward and reinforce behaviours you want to see.', '奖励和强化期望行为。'), t('Understand the circumstances around a behaviour.', '了解行为出现时的情境。'), t('Build skills through guided practice.', '通过指导练习建立技能。')],
      effectiveness: [t('Make useful skills easier to repeat.', '让狗狗更容易重复实用技能。'), t('Make room for the dog to learn at its own pace.', '让狗狗按自己的节奏学习。'), t('Practise skills in familiar situations.', '在熟悉的场景练习技能。')],
      punishment: [t('Show your dog which behaviour works.', '让狗狗知道哪些行为有效。'), t('Reward the desired behaviour.', '奖励期望行为。'), t('Build consistent routines.', '建立一致的日常习惯。')]
    };
    return {
      id: anchor, question: pick(question), answer: !usesPrice ? pick(answer) : t(
        `The previous rates were ${puppy[0]} ${puppy[1]} and ${session[0]} per individual session of around ${fees.duration.join('–')} minutes. Confirm current fees with June.`,
        `原网站所列费用为幼犬基础训练${puppy[0]}，${puppy[1]}；其他课程每节${session[0]}，约${fees.duration.join('至')}分钟。请向 June 确认现行收费。`),
      symbol, open, bullets: pick(entry.bullets) ?? bullets[id]
    };
  });
  const help = `<aside class="faq-sidebar"><div class="side-panel"><h2>${t('Talk to Our Training Team', '与训练师交流')}</h2><p>${t('Have a question about your dog or which programme may suit you? Contact June to discuss your needs.', '想了解狗狗适合哪项课程？请联系 June 讨论您的需要。')}</p>${contactDetails(c)}${button(c.contactUrl(), c.consult)}</div>
  <div class="side-panel"><h2>${t('Our Approach to Training', '我们的训练方法')}</h2>${tileGrid([['medal', t('Science-Based & Humane', '科学与善意')], ['users', t('Owner Participation', '主人参与')], ['sliders', t('Personalised Support', '个性化支持')], ['heart', t('Positive Reinforcement', '正向强化')]], 1, 'faq-trust')}${textLink(local('/about/'), t('About our training', '了解训练方法'))}</div>${annotatedPhoto(c, 'faq-photo')}</aside>`;
  return page(t('Dog Training Frequently Asked Questions', '犬只训练常见问题'), description,
    hero(c, { title, image: 'hero-faq', copy: description, trail: trail.html, className: 'faq-hero' })
    + row('', `<div class="faq-layout">${accordion(items, { numbered: true })}${help}</div>`, 'faq-content')
    + cta(c, t('Still have questions?', '还有疑问吗？'), t('Tell us about your dog, your goals and any concerns.', '请告诉我们狗狗的情况、您的目标与顾虑。')), [trail.schema]);
}

function resourcePage(c) {
  const { t, pick } = c;
  const title = t('Resources', '学习资源');
  const trail = crumbs(c, title);
  const description = t('Curated websites and practical videos to help you understand your dog and build a kinder, more confident partnership.', '浏览精选网站和实用视频，更好地了解狗狗，建立友善且互信的关系。');
  const group = (name, copy, kind) => {
    const video = kind === 'videos';
    return `<section class="resource-group" id="${kind}"><div class="resource-heading">${iconBox(video ? 'play' : 'monitor')}<div><h2>${name}</h2><p>${copy}</p></div></div>
    <ul>${c.content.resources.filter(item => item.group === kind).map(item => {
      const { url, title:label, summary, externalOnly, alt } = item;
      const artwork = renderedImage(c.images,item,'artwork');
      const lastVideo = video && externalOnly;
      return `<li class="resource-row"><div class="resource-thumb">${photo(c, artwork, { size: 'resource', alt: pick(alt) || undefined })}${video ? iconBox('play') : ''}</div><div class="resource-copy"><h3>${esc(pick(label))}</h3><p>${esc(pick(summary))}</p></div>
      <span class="resource-pill ${lastVideo ? 'external-only' : ''}">${lastVideo ? t('External only', '仅限外部观看') : video ? t('Video', '视频') : t('Website', '网站')}</span>
      <a class="resource-open" rel="external noreferrer" href="${esc(url)}" aria-label="${esc(t('Open external resource', '打开外部资源') + ' · ' + pick(label))}">${icon('external')}</a></li>`;
    }).join('')}</ul></section>`;
  };
  return page(t('Dog Training Websites and Videos', '犬只训练网站与视频'), description,
    hero(c, { title, image: 'hero-resources', copy: description, trail: trail.html, className: 'resources-hero' })
    + row('', group(t('Websites', '网站'), t('Science-informed reading about dog behaviour, wellbeing and training.', '关于犬只行为、福祉与训练的科学阅读资料。'), 'websites'), 'resource-section')
    + row('', group(t('Videos', '视频'), t('Practical demonstrations of kind, science-based training approaches.', '以善意和科学为基础的实用训练示范。'), 'videos'), 'resource-section')
    + row('', infoStrip('info', t('A note about these resources', '关于这些资源'), t('These third-party materials are for further learning. For advice specific to your dog, speak with June.', '第三方资料适合进一步学习。若需要针对您家狗狗的建议，请咨询 June。')))
    + cta(c, t('Ready to get personalised support?', '需要个性化训练支持吗？'), t('Talk with June about your dog, your goals and the support you’re looking for.', '和 June 聊聊狗狗的情况、您的目标以及所需的支持。')),
    [trail.schema, { '@type': 'CollectionPage', name: title, description }]);
}

function privacy(c) {
  const { business } = c.content;
  const { t, local, pick } = c;
  const title = t('Privacy Policy', '隐私政策');
  const trail = crumbs(c, title);
  const description = t('Learn how information entered in the private A Smiling Leash preview is handled. The public privacy policy is pending review.', '了解 A Smiling Leash 私有预览版如何处理输入的信息。面向公众的隐私政策尚待审阅。');
  const sections = [
    ['information', 'database', t('Information We Collect', '我们收集的信息'), t('The preview form has fields for a name, email address, optional phone number, training interest and a message. Your entries stay in your browser. The website code does not send them to the inquiry receiver in this preview.', '预览表单包括姓名、电子邮箱、选填电话、训练兴趣和留言字段。输入内容保留在浏览器中。本预览的网站代码不会将这些内容发送给咨询接收端。')],
    ['use', 'monitor', t('How We Use Information', '信息使用方式'), t('The form uses your entries to check formatting and required fields. The preview website does not run its own analytics.', '表单使用您输入的内容检查格式和必填字段。预览网站本身未运行网站分析。')],
    ['forms', 'mail', t('Contact Forms', '联系表单'), t('Online sending is disabled in the private preview. You can use the email or phone link to contact A Smiling Leash through an app on your device.', '私有预览版未开启在线提交。您可以使用邮件或电话链接，通过设备上的应用联系 A Smiling Leash。')],
    ['retention', 'calendar', t('Data Retention', '信息保留'), t('If you change language while editing a draft, the tab temporarily holds it to fill the other language version. The temporary copy is cleared when the destination form opens. Public retention terms are pending review.', '如果填写途中切换语言，当前标签页会临时保存内容，用于填写另一语言版本。打开目标表单时会清除临时副本。面向公众的信息保留条款尚待审阅。')],
    ['third-party', 'external', t('Third-Party Links', '第三方链接'), t('The Resources page includes links to independent websites and video hosts. Those sites provide their own privacy information.', '学习资源页面包含独立网站和视频平台的链接。这些网站各自提供隐私信息。')],
    ['choices', 'shield', t('Your Rights and Choices', '您的权利与选择'), t('You can edit or abandon a draft, choose email or phone instead, or contact A Smiling Leash with a question about your information. The public policy is still in review.', '您可以修改或退出草稿、改用邮件或电话联系，也可以向 A Smiling Leash 咨询信息处理问题。面向公众的政策仍在审阅中。')],
    ['privacy-contact', 'phone', t('Contact Us', '联系我们'), t('If you have a privacy question about this preview, use the contact details below.', '如对本预览有隐私相关疑问，请使用下方联系方式。')]
  ];
  return page(t('Privacy Policy and Preview Data Handling', '隐私政策与预览数据处理'), description,
    hero(c, { title, image: 'hero-privacy', copy: description, trail: trail.html, className: 'privacy-hero' })
    + row('', `<div class="privacy-layout"><aside><nav aria-label="${t('On this page', '本页目录')}" class="contents-nav"><h2>${t('On this page', '本页目录')}</h2><ul>${sections.map(([id, , label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></nav></aside><div>
      <p class="policy-status">${t('Private preview · Public policy pending review', '私有预览 · 公开政策待审阅')}</p>
      ${sections.map(([id, symbol, label, copy], i) => `<section class="policy-section" id="${id}">${iconBox(symbol)}<div><h2>${label}</h2><p>${copy}</p>
      ${i === 0 ? infoStrip('info', t('Preview data', '预览数据'), t('You can explore the form without submitting an inquiry.', '您可以浏览和试用表单，不会提交咨询。')) : ''}
      ${i === 5 ? tileGrid([['file', t('Review your draft', '查看草稿')], ['clipboard', t('Correct your entries', '修改输入')], ['close', t('Leave the form', '退出表单')], ['mail', t('Ask a question', '提出疑问')]], 4, 'privacy-choices') : ''}
      ${i === 6 ? `<div class="policy-contacts"><a href="mailto:${esc(business.email)}">${icon('mail')}${esc(business.email)}</a><a href="tel:${esc(business.tel)}">${icon('phone')}${esc(business.phone)}</a><span>${icon('pin')}${esc(pick(business.area))}</span></div>` : ''}</div></section>`).join('')}
    </div></div>`, 'privacy-section')
    + row('', infoStrip('chat', t('Have a privacy question?', '有隐私相关问题吗？'), t('Contact A Smiling Leash about information handling in this preview.', '联系 A Smiling Leash，了解本预览的信息处理。'), button(local('/contact-us/'), c.contact))),
    [trail.schema]);
}

function utility(c, success, missing) {
  const { business, page: settings } = c.content;
  const { t, local } = c;
  const title = missing ? t('Page not found', '页面未找到') : success ? t('Thank you for your inquiry', '感谢您的咨询') : t('Consultation inquiries', '咨询申请');
  const description = missing ? t('Sorry, we couldn’t find the page you’re looking for. It may have been moved or removed.', '抱歉，找不到您要访问的页面。该页面可能已迁移或移除。') : success ? t('We have received your inquiry. We’ll use the contact details you shared to follow up.', '我们已收到您的咨询，并将通过您提供的联系方式跟进。') : t('To start an inquiry, visit the contact page.', '请前往联系页面发起咨询。');
  const top = `<section class="utility-copy wrap">${missing ? '' : `<div class="utility-status">${icon(success ? 'check' : 'chat')}</div>`}
    <h1 id="status-heading"${success ? ' tabindex="-1" data-receipt' : ''}><span class="swoosh">${esc((missing && settings.heroTitle) || title)}</span></h1><p>${esc((missing && settings.heroSummary) || description)}</p>
    <div class="actions">${button(success || missing ? local('/') : c.contactUrl(), success ? t('Back to Home', '返回首页') : missing ? t('Return to Home', '返回首页') : c.contact)}${button(local('/services/'), missing ? t('View services', '查看训练服务') : c.explore, 'secondary')}</div></section>`;
  const media = missing ? `<div class="utility-photo error-photo">${photo(c, 'not-found-dog', { priority: true, alt: settings.heroAlt || undefined })}</div>` : `<div class="utility-photo receipt-photo">${annotatedPhoto(c, 'receipt-dog', { size: 'utility', priority: true })}</div>`;
  return page(title, description,
    (missing ? media + top : top + media + row('', infoStrip('mail', t('Need to reach us sooner?', '需要联系我们吗？'), t('Contact A Smiling Leash directly by email or phone.', '通过电子邮箱或电话直接联系 A Smiling Leash。'), button('mailto:' + business.email, t('Email us', '发送邮件'))), 'utility-note'))
    + cta(c, t('Ready to help your dog thrive?', '准备好帮助狗狗建立新技能了吗？'), t('Tell us about your dog and what you’d like to work on together.', '告诉我们狗狗的情况，以及您想一起练习的内容。')));
}

export const templates = new Map([
  ['/', home], ['/services/', hub], ['/about/', about], ['/pricing/', pricing], ['/faq/', faq],
  ['/resources/', resourcePage], ['/contact-us/', contactPage], ['/privacy/', privacy],
  ['/thank-you/', (c, state) => utility(c, state.received, false)]
]);

for (const slug of canonicalSlugs) templates.set(servicePath(slug), c => detail(c, c.content.services.find(service => service.slug === slug)));
export const notFound = (c) => utility(c, false, true);
