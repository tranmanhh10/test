export const business = {
  name: 'A Smiling Leash', trainer: 'June Lim', email: 'hello@asmilingleash.com',
  phone: '+65 9889 7761', tel: '+6598897761', area: ['Singapore', '新加坡']
};

export const nav = [
  ['/', 'Home', '首页'], ['/services/', 'Services', '训练服务'], ['/about/', 'About', '关于我们'],
  ['/pricing/', 'Pricing', '训练费用'], ['/resources/', 'Resources', '学习资源'], ['/faq/', 'FAQ', '常见问题']
];

export const pricingOptionSlugs = ['puppy-foundation','life-skills','behaviour-modification','special-requests'];

export const services = [
  {
    slug: 'puppy-foundation', icon: 'paw', fee: 'puppy', related: 'life-skills',
    name: ['Puppy Foundation', '幼犬基础训练'],
    title: ['Puppy Foundation (10 weeks)', '幼犬基础训练（10周）'],
    seo: ['Puppy Training in Singapore', '新加坡幼犬训练'],
    intro: ['Build confidence and everyday skills early.', '从小培养自信和日常生活技能。'],
    who: ['For puppies aged 2 to 5 months. Get in touch if your puppy is outside this age range.', '适合2至5个月大的幼犬。如果您的幼犬不在这个年龄范围内，欢迎联系我们。'],
    short: ['Socialisation, confidence and daily care for puppies aged 2 to 5 months.', '为2至5个月大的幼犬建立自信，练习社会化和日常护理。'],
    topics: [['Socialisation', 'Confidence building', 'Life skills', 'Handling and cooperative care', 'Toilet training', 'Chewing'], ['社会化', '建立自信', '日常生活技能', '身体接触与合作式护理', '如厕训练', '啃咬行为']],
    approach: ['June starts with an assessment, then guides you through reward-based exercises to practise between sessions. The programme is spread over ten consecutive weeks.', 'June 会先进行评估，再指导您进行奖励式练习，并在课间继续练习。课程安排在连续十周内进行。'],
    question: ['Is my puppy the right age?', '我的幼犬年龄合适吗？'],
    answer: ['The programme is designed for puppies aged 2 to 5 months. Ask June about other options if your puppy is outside that range.', '课程面向2至5个月大的幼犬。如果您的幼犬不在这个年龄范围内，可以向 June 咨询其他选择。'],
    faq: 'sessions'
  },
  {
    slug: 'life-skills', icon: 'leash', fee: 'session', related: 'behaviour-modification',
    name: ['Adolescent & Adults Life Skills', '青少年及成年犬日常生活技能训练'],
    seo: ['Life Skills Training for Adolescent and Adult Dogs', '青少年及成年犬日常生活技能训练'],
    intro: ['Make everyday life together easier.', '让您与狗狗的日常相处更轻松。'],
    who: ['For adolescent and adult dogs practising skills for life at home and on walks.', '适合需要练习居家和散步技能的青少年犬及成年犬。'],
    short: ['Practical skills for adolescent and adult dogs, including recall and loose-leash walking.', '帮助青少年犬和成年犬练习召回、松绳随行等实用技能。'],
    topics: [['Sit, down and wait', 'Recall', 'Leaving or dropping objects', 'Loose-leash walking', 'Focus and scent enrichment', 'Cooperative care'], ['坐下、趴下与等待', '召回', '不碰或放下物品', '松绳随行', '专注力与嗅闻丰容', '合作式护理']],
    approach: ['Practise in familiar settings. June helps you decide which skills to work on, shows you how to practise them and adapts the plan to your dog’s progress.', '从熟悉的环境开始练习。June 会和您确定优先训练的技能，示范练习方法，并根据狗狗的进展调整计划。'],
    question: ['Can my family join the training?', '家人可以一起参与训练吗？'],
    answer: ['Yes. The whole family is encouraged to take part so your dog can practise consistently with everyone.', '可以。欢迎全家一起参与，让狗狗和每位家人练习时都能得到一致的引导。'],
    faq: 'family'
  },
  {
    slug: 'behaviour-modification', icon: 'heart', fee: 'session', related: 'environment-management',
    name: ['Behaviour Analysis & Modification', '行为分析与调整'],
    seo: ['Dog Behaviour Support in Singapore', '新加坡犬只行为分析与调整'],
    intro: ['Understand behaviour and work towards change with kindness.', '以善意理解犬只行为，并逐步改善。'],
    who: ['For dogs experiencing fear, anxiety or strong reactions in everyday situations. Describe what you observe in your own words.', '适合在日常情境中表现出恐惧、焦虑或强烈反应的狗狗。您可以用自己的话描述观察到的情况。'],
    short: ['Individual support for fear, reactivity, barking and other behaviour concerns.', '为恐惧、反应性行为、吠叫等行为困扰提供个别支持。'],
    topics: [['Excessive barking', 'Fear and frustration', 'Reactivity', 'Resource guarding', 'Separation anxiety'], ['过度吠叫', '恐惧与挫败', '反应性行为', '资源护卫', '分离焦虑']],
    approach: ['June assesses the situations in which the behaviour occurs and helps you practise a plan based on positive reinforcement. Behaviour training is separate from veterinary care. If you suspect pain or illness, speak with your vet.', 'June 会评估行为发生的情境，并指导您按正向强化计划练习。行为训练与兽医诊疗各有不同的作用。如果您怀疑狗狗疼痛或生病，请咨询兽医。'],
    question: ['Do you use punishment?', '训练会使用惩罚吗？'],
    answer: ['A Smiling Leash uses positive reinforcement and avoids tools or techniques that cause discomfort or intimidation.', 'A Smiling Leash 采用正向强化，并避免使用会造成不适或恐惧的工具和手段。'],
    faq: 'punishment'
  },
  {
    slug: 'rescue-rehabilitation', icon: 'home-heart', fee: 'session', related: 'environment-management',
    name: ['Rescue Rehabilitation', '救助犬适应训练'],
    seo: ['Rescue Dog Rehabilitation in Singapore', '新加坡救助犬适应训练'],
    intro: ['Help your rescue dog settle in at their own pace.', '帮助救助犬按自己的节奏适应新生活。'],
    who: ['For families welcoming a rescue dog and carers helping a dog adjust to life in a home.', '适合刚迎接救助犬的家庭，以及帮助救助犬适应家庭生活的照护者。'],
    short: ['Help your rescue dog decompress, build trust and adjust to a new home.', '帮助救助犬减压、建立信任，并适应新家。'],
    topics: [['Decompression and adjustment', 'Communication', 'Building trust and a relationship', 'Life skills'], ['减压与适应', '沟通', '建立信任关系', '日常生活技能']],
    approach: ['June observes how your dog is settling in. Together you work on communication, predictable routines and life skills at a pace your dog can manage.', 'June 会观察狗狗适应新环境的情况，再和您一起按狗狗能承受的节奏练习沟通、建立稳定的日常安排和生活技能。'],
    question: ['How is training conducted?', '训练如何进行？'],
    answer: ['Training begins with an assessment and discussion. The plan and pace are tailored to the dog and home.', '训练从评估和沟通开始。计划和节奏会根据狗狗及家庭环境调整。'],
    faq: 'sessions'
  },
  {
    slug: 'environment-management', icon: 'home', fee: 'session', related: 'rescue-rehabilitation',
    name: ['Environmental Evaluation & Management', '环境评估与管理'],
    seo: ['Dog Home Environment Evaluation in Singapore', '新加坡犬只家庭环境评估'],
    intro: ['Prepare your home for changes in your dog’s life.', '为狗狗生活中的变化做好家庭环境准备。'],
    who: ['For households moving home or welcoming a new dog, baby, helper or long-term guest.', '适合准备搬家，或即将迎接新狗狗、新生儿、新帮佣或长住访客的家庭。'],
    short: ['Prepare your dog and household for a move or a new arrival.', '在搬家或迎接新成员前，为狗狗和家庭做好准备。'],
    topics: [['Moving to a new home', 'Welcoming another dog', 'Preparing for a new baby', 'Welcoming a long-term guest or helper'], ['搬入新居', '迎接另一只狗狗', '为新生儿到来做准备', '迎接长住访客或新帮佣']],
    approach: ['June reviews your dog’s environment and routines with you, then discusses practical ways to manage the change.', 'June 会和您一起了解狗狗的生活环境与日常习惯，再讨论应对变化的实际做法。'],
    question: ['Can training take place at home?', '可以上门训练吗？'],
    answer: ['A Smiling Leash offers one-to-one onsite training in Singapore. Describe the changes at home when you enquire.', 'A Smiling Leash 在新加坡提供一对一上门训练。咨询时，欢迎说明家中即将发生的变化。'],
    faq: 'sessions'
  },
  {
    slug: 'special-requests', icon: 'chat', fee: 'custom',
    name: ['Special Requests', '特殊需求'],
    seo: ['Special Dog Training Requests in Singapore', '新加坡犬只训练特殊需求'],
    intro: ['Let’s talk about your individual needs.', '一起聊聊您的个别需求。'],
    who: ['For people asking about an online consultation, a training package as a gift or other requests.', '适合想了解线上咨询、赠送训练课程或其他个别安排的人士。'],
    short: ['Discuss online consultations, training gifts or other individual requests.', '咨询线上训练、赠送训练课程或其他个别安排。'],
    topics: [['Online consultations', 'Training packages as gifts', 'Other individual requests'], ['线上咨询', '赠送训练课程', '其他个别需求']],
    approach: ['Tell June what you have in mind so you can discuss which arrangements might suit your needs.', '请告诉 June 您的想法，以便一起讨论适合您需求的安排。'],
    question: ['Can I arrange an online consultation?', '可以安排线上咨询吗？'],
    answer: ['You can enquire about online consultations. Ask June to confirm the format and availability for your request.', '您可以询问线上咨询。请向 June 确认适合您需求的形式和可安排的时间。'],
    faq: 'sessions'
  }
];

export const questions = [
  ['method', ['What is your training methodology?', '您采用什么训练方法？'], ['We use science-based training and positive reinforcement. We draw on learning theory to understand behaviour and reward useful skills, and give dogs room to take an active part in training.', '我们以学习理论为基础，采用正向强化。通过理解行为和奖励实用技能，让狗狗有机会主动参与训练。']],
  ['effectiveness', ['Why is it effective?', '为什么这种方法有效？'], ['Rewards make it easier for dogs to learn which behaviours to repeat. An individual plan can reduce stress, give a dog more chances to succeed and support communication with their family.', '奖励能帮助狗狗理解哪些行为值得重复。个别训练计划可以减轻压力，让狗狗有更多机会练习，并改善与家人的沟通。']],
  ['punishment', ['Will I spoil my dog without punishment?', '不惩罚会宠坏狗狗吗？'], ['You can teach everyday boundaries by showing your dog what you want them to do and rewarding that behaviour. Punishment may interrupt a behaviour without teaching an alternative and can increase fear or stress.', '您可以示范希望狗狗做出的行为，并给予奖励，从而建立日常规则。惩罚有时会暂时打断行为，却没有教会狗狗怎么做，并可能增加恐惧或压力。']],
  ['sessions', ['How is training conducted?', '如何开展训练？'], ['June starts with a one-to-one assessment and discussion, usually at home or in a familiar area. The plan combines explanations, guided practice and follow-up exercises. Practice can extend to other settings where appropriate.', 'June 会先在家中或狗狗熟悉的环境中进行一对一评估和沟通。计划结合原理讲解、指导练习和课后练习，并可按需要在其他场景中练习。']],
  ['rewards', ['What if my dog is not food motivated?', '狗狗对食物没有动力怎么办？'], ['Food is one possible reward. Games, toys or activities your dog enjoys can also reinforce a behaviour. What works depends on the dog and the setting.', '食物是奖励的一种选择。狗狗喜欢的游戏、玩具或活动也可以用来强化行为，具体取决于狗狗和当时的环境。']],
  ['family', ['Can you train my dog for me?', '可以代我训练狗狗吗？'], ['June teaches you how to practise and reward skills with your dog, so the learning carries into everyday life. Family members are encouraged to join.', 'June 会教您如何和狗狗一起练习并奖励目标行为，让所学技能用得上。欢迎家人一起参加。']],
  ['fees', ['How long is each session and what does it cost?', '每节课多久、费用多少？'], null]
];

export const resources = [
  ['https://www.dogminded.training/blog/2019/5/27/the-life-changing-power-of-decompression-walks', ['Decompression Walk', '减压散步'], ['An introduction to walks that give dogs space to sniff and explore.', '介绍如何在散步时让狗狗自由嗅闻和探索。']],
  ['https://www.preventivevet.com/dogs/dog-enrichment-toys-games-and-more', ['Dog Enrichment', '犬只丰容'], ['Ideas for toys, games and enrichment at home.', '提供居家玩具、游戏和丰容活动的点子。']],
  ['https://www.dogfieldstudy.com/en', ['Dog Field Study', '犬只户外观察研究'], ['Observations on what dogs do during walks.', '了解对犬只散步行为的观察。']],
  ['https://silentcanineconversations.com/', ['Silent Canine Conversations', '无声犬只沟通'], ['Learning material about canine body language and communication.', '关于犬只肢体语言和沟通的学习资料。']],
  ['https://youtu.be/aEDsJEQz2YA', ['How to stop pulling on leash', '如何减少牵绳拉扯'], ['A loose-leash walking demonstration using scent rewards.', '示范如何利用嗅闻奖励练习松绳随行。']],
  ['https://youtu.be/EBWFVPY9Q3o', ['Leash handling tips from the Smiling Leash project', 'Smiling Leash 项目的牵绳操作技巧'], ['Tips on how to handle the leash during a walk.', '介绍散步时操作牵绳的技巧。']],
  ['https://youtu.be/Vmzi7kw5RhE', ['Loose Leash Walking', '松绳随行'], ['A video of practical loose-leash walking tips.', '分享松绳随行实用技巧的视频。']],
  ['https://fb.watch/cTOs_zpMuY/', ['Puppy socialisation', '幼犬社会化'], ['The original Facebook video link. Facebook may require sign-in to view it.', 'Facebook 原视频链接。观看时可能需要登录。']]
];

export const credentials = [
  [['AVS and IAABC', 'AVS 与 IAABC'], ['The previous About page lists June as an AVS-accredited dog trainer under AVS-ACDT and an IAABC Accredited Dog Trainer.', '原「关于我们」页面列出 June 的 AVS-ACDT 及 IAABC 犬只训练师资质。']],
  [['Living & Learning with Animals', '与动物共同生活与学习'], ['The certificate records June’s completion of the Behavior Works course on 27 September 2021.', '这份证书记录了 June 于 2021 年 9 月 27 日完成 Behavior Works 的这门课程。']]
];
