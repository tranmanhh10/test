import { button, crumbs, esc, icon, photo } from './layout.js';
import { cta, hero, iconBox, workflow } from './presentation.js';

export const fieldLimits = { name: 100, email: 254, phone: 40, service: 60, message: 3000 };

export function contactPage(c, state) {
  const { t, local, pick, content: { business, services } } = c;
  const title = t('Contact Us', '联系我们');
  const description = t('Have a question about training, or ready to help your dog build new skills? Talk to June about one-to-one training in Singapore.', '想了解训练课程，或帮助狗狗建立新技能？欢迎向 June 咨询新加坡一对一训练。');
  const words = {
    required: t('Required', '必填'), optional: t('Optional', '选填'),
    check: t('Check the highlighted fields.', '请检查标出的字段。'),
    unavailable: t('Online submission is unavailable in this preview. Your inquiry has not been sent. Please use email or phone.', '预览版暂不接受在线提交，您的咨询未发送。请通过电子邮箱或电话联系。'),
    failure: t('We couldn’t send your inquiry. Please try again or contact us by email or phone.', '咨询未能提交。请重试，或通过电子邮箱或电话联系。'),
    sending: t('Sending…', '正在提交…'),
    unsaved: t('Your browser could not carry your entries to the other language. Continue and clear the draft?', '浏览器无法在切换语言时保留已填内容。是否继续并清除草稿？')
  };
  const fieldIcons = { name: 'user', email: 'mail', phone: 'phone', service: 'book', message: 'chat' };
  const placeholders = {
    name: t('e.g. Michelle Tan', '例如：陈小明'),
    email: t('e.g. hello@example.com', '例如：hello@example.com'),
    phone: t('e.g. +65 9123 4567', '例如：+65 9123 4567'),
    message: t('Tell us about your dog, your goals or any challenges.', '请告诉我们狗狗的情况、您的目标或遇到的困难。')
  };
  const field = (name, type, label, required, error, autocomplete = '', hint = '') => {
    const options = name === 'service' ? services.map((s) => `<option value="${s.slug}"${s.slug === c.selected ? ' selected' : ''}>${esc(pick(s.formLabel || s.name))}</option>`).join('') : '';
    const describedBy = `${name}-error${hint ? ' ' + name + '-hint' : ''}`;
    const attrs = `name="${name}" id="${name}" aria-describedby="${describedBy}"${required ? ' required' : ''}`;
    const control = type === 'select'
      ? `<span class="select-wrap"><select ${attrs}><option value="">${t('Select a training interest', '请选择感兴趣的训练')}</option>${options}</select>${icon('chevron')}</span>`
      : type === 'textarea' ? `<textarea ${attrs} maxlength="${fieldLimits[name]}" placeholder="${esc(placeholders[name])}" rows="5"></textarea>`
      : `<input ${attrs} type="${type}" maxlength="${fieldLimits[name]}" autocomplete="${autocomplete}" placeholder="${esc(placeholders[name])}">`;
    return `<div class="field"><label for="${name}">${label} ${required ? '<b aria-hidden="true">*</b><span class="sr-only">' + words.required + '</span>' : '<span>' + words.optional + '</span>'}</label>
      <div class="field-control"><span class="field-icon">${icon(fieldIcons[name])}</span>${control}</div>${hint ? `<div class="hint" id="${name}-hint">${hint}</div>` : ''}<p class="field-error" id="${name}-error" hidden>${error}</p></div>`;
  };
  const form = `<div class="form-panel" id="inquiry"><h2>${t('Send Us an Inquiry', '发送咨询')}</h2>
    <p class="form-intro">${t('Tell us a little about you and your dog.', '请简单介绍您和狗狗的情况。')}</p>
    ${!state.enabled ? `<p class="notice">${t('Online sending is off in this private preview. To contact A Smiling Leash, use the email or phone details shown here.', '私有预览版未开启在线发送。如需联系 A Smiling Leash，请使用此页所列的电子邮箱或电话。')}</p>` : ''}
    ${state.testMode ? `<p class="notice">${t('Staging test. Use fictional details and a .test email address.', '暂存测试。请使用虚构资料和 .test 邮箱。')}</p>` : ''}<noscript><p class="notice">${t('Use email or phone to enquire with JavaScript off.', '在浏览器停用 JavaScript 时，请通过电子邮箱或电话咨询。')}</p></noscript>
    <form method="post" action="${c.contactUrl()}" data-inquiry data-enabled="${state.enabled}" ${Object.entries(words).map(([key, value]) => `data-${key}="${esc(value)}"`).join(' ')}>
    <div class="form-error" tabindex="-1" aria-live="assertive" hidden></div>
    ${field('name', 'text', t('Your name', '姓名'), true, t('Enter your name.', '请输入您的姓名。'), 'name', t('Let us know how we can address you.', '请告诉我们如何称呼您。'))}
    ${field('email', 'email', t('Email address', '电子邮箱'), true, t('Enter a valid email address.', '请输入有效的电子邮箱地址。'), 'email', t('Provide an address where we can reach you.', '请提供方便联系您的邮箱。'))}
    ${field('phone', 'tel', t('Phone number', '电话'), false, t('Enter a phone number using digits and common phone punctuation.', '请输入由数字和常用电话符号组成的电话号码。'), 'tel')}
    ${field('service', 'select', t('Training interest', '感兴趣的训练'), false, t('Choose an available training option.', '请选择列表中的训练项目。'))}
    ${field('message', 'textarea', t('Your message', '您的留言'), true, t('Enter a message about what you need help with.', '请留言说明您需要的帮助。'), '', t('Include your dog’s age and what you’d like help with.', '请说明狗狗的年龄和您需要的帮助。'))}
    <div class="privacy-note">${icon('info')}<div><h3>${t('A quick note', '温馨提示')}</h3><p>${state.enabled ? t('Your details are used to respond to your inquiry.', '您提供的信息将用于回复咨询。') : t('The preview keeps form entries in your browser.', '预览版的表单内容保留在您的浏览器中。')} <a href="${local('/privacy/')}">${t('Privacy policy', '隐私政策')}</a></p></div></div>
    <button class="button primary" type="submit" disabled><span>${t('Send inquiry', '提交咨询')}</span>${icon('arrow')}</button><span class="sr-only" role="status"></span></form></div>`;
  const channels = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['whatsapp', 'WhatsApp']];
  const social = `<section class="contact-social"><h3>${t('Social media and messaging', '社交媒体与即时通讯')}</h3>
    <ul>${channels.map(([key, name]) => `<li><a href="${esc(business[key])}" rel="external noreferrer">${icon(key)}<span lang="en">${name}</span></a></li>`).join('')}</ul></section>`;
  const fallback = `<aside class="contact-sidebar"><h2>${t('Get in Touch', '联系我们')}</h2><p>${t('Reach A Smiling Leash directly by email or phone.', '通过电子邮件或电话直接联系 A Smiling Leash。')}</p>
    <div class="contact-methods">
    <article>${iconBox('mail')}<div><h3>${t('Email Us', '发送邮件')}</h3><a href="mailto:${esc(business.email)}">${esc(business.email)}</a></div></article>
    <article>${iconBox('phone')}<div><h3>${t('Call Us', '致电我们')}</h3><a href="tel:${esc(business.tel)}">${esc(business.phone)}</a></div></article>
    <article>${iconBox('pin')}<div><h3>${t('Our Service Area', '服务地区')}</h3><strong>${esc(pick(business.area))}</strong><p>${t('One-to-one training at home or in familiar settings.', '在家中或熟悉的环境进行一对一训练。')}</p></div></article>
    </div>${social}${photo(c, 'contact-dog')}</aside>`;
  const trail = crumbs(c, c.contact);
  const next = workflow([
    ['calendar', t('Get in Touch', '与我们联系'), t('Share your situation using the contact methods on this page.', '通过本页的联系方式告诉我们您的情况。')],
    ['chat', t('Consultation', '讨论需求'), t('Discuss your dog, your goals and what may help.', '讨论狗狗的情况、您的目标和可提供的帮助。')],
    ['sprout', t('Personalised Next Steps', '个性化下一步'), t('Talk through which kind of training could suit your needs.', '一起了解适合您需求的训练方式。')]
  ], 'contact-workflow');
  return {
    title: t('Contact A Smiling Leash for Dog Training', '联系 A Smiling Leash 咨询犬只训练'),
    description,
    html: hero(c, { title: t('Contact', '联系'), emphasis: t('Us', '我们'), copy: description, trail: trail.html,
      image: 'hero-contact', className: 'contact-hero', actions: button('#inquiry', c.consult) + button(local('/faq/'), t('View FAQ', '查看常见问题'), 'secondary') })
      + `<section class="section contact-section"><div class="wrap contact-grid">${fallback}${form}</div></section>
      <section class="section"><div class="wrap"><h2>${t('What Happens Next?', '接下来会怎样？')}</h2><p class="section-intro">${t('Here’s how you can get started with personalised training.', '了解如何开始个性化训练。')}</p>${next}</div></section>`
      + cta(c, t('Have a Question?', '有疑问吗？'), t('Find answers about training, programme choices and pricing.', '查找有关训练、课程选择及费用的解答。'), { url: local('/faq/'), label: t('View FAQ', '查看常见问题') }),
    schema: [trail.schema, { '@type': 'ContactPage', name: title, description }]
  };
}
