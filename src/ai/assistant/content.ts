import type { PageContent, SectionContent, SectionKind } from './actions';
import type { Mood } from './themes';

// Starter content written into the designer's site. It never invents facts such
// as customer quotes, prices or numbers; those are left as clear blanks.

export type SiteLocale = 'en' | 'ar';

const WORDS = {
  en: {
    navbar: 'Main navigation', footer: 'Footer', intro: 'Introduction', heroImage: 'Main image', choose: 'Choose', send: 'Send', sending: 'Sending…',
    sendError: 'Could not send. Try again.', nameField: 'Name', namePlaceholder: 'Your name', nameError: 'Enter your name.', emailField: 'Email',
    emailError: 'Enter a valid email address.', messageField: 'Message', messagePlaceholder: 'How can we help?', messageError: 'Write a short message.', home: 'Home',
  },
  ar: {
    navbar: 'القائمة الرئيسية', footer: 'التذييل', intro: 'مقدمة', heroImage: 'الصورة الرئيسية', choose: 'اختر', send: 'إرسال', sending: 'جارٍ الإرسال…',
    sendError: 'تعذّر الإرسال، حاول مرة أخرى.', nameField: 'الاسم', namePlaceholder: 'اسمك', nameError: 'اكتب اسمك.', emailField: 'البريد الإلكتروني',
    emailError: 'اكتب بريدًا إلكترونيًا صحيحًا.', messageField: 'الرسالة', messagePlaceholder: 'كيف نقدر نساعدك؟', messageError: 'اكتب رسالة قصيرة.', home: 'الرئيسية',
  },
};

export function siteWords(locale: SiteLocale) {
  return WORDS[locale];
}

type SectionDefaults = Required<Omit<SectionContent, 'kind'>>;
const section = (title: string, text = '', button = '', items: SectionDefaults['items'] = []): SectionDefaults => ({ title, text, button, items });

export const DEFAULT_SECTIONS: Record<SiteLocale, Record<SectionKind, SectionDefaults>> = {
  en: {
    navbar: section('Main navigation'),
    hero: section('Say what you do in one clear line', 'Add a sentence about who it is for and why it matters.', 'Get started'),
    features: section('Why choose us', '', '', [
      { title: 'First benefit', text: 'Describe the result the visitor gets.' },
      { title: 'Second benefit', text: 'Keep it short and concrete.' },
      { title: 'Third benefit', text: 'Answer a common doubt.' },
    ]),
    steps: section('How it works', '', '', [
      { title: '1. Start', text: 'What the visitor does first.' },
      { title: '2. Continue', text: 'What happens next.' },
      { title: '3. Finish', text: 'What they get at the end.' },
    ]),
    products: section('Our products', '', 'View', [
      { title: 'Product one', text: 'A short description.', price: 'Price' },
      { title: 'Product two', text: 'A short description.', price: 'Price' },
      { title: 'Product three', text: 'A short description.', price: 'Price' },
    ]),
    pricing: section('Plans', 'Pick what fits. You can change it later.', 'Choose', [
      { title: 'Basic', price: 'Price', text: 'What this plan includes.' },
      { title: 'Pro', price: 'Price', text: 'What this plan adds.' },
      { title: 'Team', price: 'Price', text: 'Who this plan is for.' },
    ]),
    gallery: section('Gallery', '', '', ['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ({ title: `Gallery image ${n}` }))),
    testimonials: section('What customers say', '', '', [
      { title: 'Customer name', text: 'Add a real quote from a customer here.' },
      { title: 'Customer name', text: 'Add a real quote from a customer here.' },
    ]),
    team: section('Our team', '', '', [
      { title: 'Full name', text: 'Role' },
      { title: 'Full name', text: 'Role' },
      { title: 'Full name', text: 'Role' },
    ]),
    faq: section('Common questions', '', '', [
      { title: 'How do I get started?', text: 'Write the answer here.' },
      { title: 'How long does it take?', text: 'Write the answer here.' },
      { title: 'Can I change my mind?', text: 'Write the answer here.' },
      { title: 'How do I reach you?', text: 'Write the answer here.' },
    ]),
    contact: section('Get in touch', 'Send a message and we will reply.', 'Send'),
    cta: section('Ready to start?', 'One simple step is all it takes.', 'Contact us'),
    footer: section('Footer'),
  },
  ar: {
    navbar: section('القائمة الرئيسية'),
    hero: section('قل ما تقدمه في سطر واحد واضح', 'أضف جملة توضّح لمن هذا الموقع ولماذا يهمه.', 'ابدأ الآن'),
    features: section('لماذا نحن', '', '', [
      { title: 'الميزة الأولى', text: 'صف النتيجة التي يحصل عليها الزائر.' },
      { title: 'الميزة الثانية', text: 'اجعلها قصيرة ومحددة.' },
      { title: 'الميزة الثالثة', text: 'أجب عن تردد شائع.' },
    ]),
    steps: section('كيف تعمل الخدمة', '', '', [
      { title: '1. ابدأ', text: 'أول ما يفعله الزائر.' },
      { title: '2. تابع', text: 'ما يحدث بعد ذلك.' },
      { title: '3. استلم', text: 'ما يحصل عليه في النهاية.' },
    ]),
    products: section('منتجاتنا', '', 'عرض', [
      { title: 'المنتج الأول', text: 'وصف قصير.', price: 'السعر' },
      { title: 'المنتج الثاني', text: 'وصف قصير.', price: 'السعر' },
      { title: 'المنتج الثالث', text: 'وصف قصير.', price: 'السعر' },
    ]),
    pricing: section('الباقات', 'اختر ما يناسبك، ويمكنك التغيير لاحقًا.', 'اختر', [
      { title: 'الأساسية', price: 'السعر', text: 'ما تشمله هذه الباقة.' },
      { title: 'الاحترافية', price: 'السعر', text: 'ما تضيفه هذه الباقة.' },
      { title: 'الفِرق', price: 'السعر', text: 'لمن تناسب هذه الباقة.' },
    ]),
    gallery: section('معرض الصور', '', '', ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة'].map((n) => ({ title: `صورة المعرض ${n}` }))),
    testimonials: section('آراء العملاء', '', '', [
      { title: 'اسم العميل', text: 'ضع هنا رأيًا حقيقيًا من عميل.' },
      { title: 'اسم العميل', text: 'ضع هنا رأيًا حقيقيًا من عميل.' },
    ]),
    team: section('فريقنا', '', '', [
      { title: 'الاسم الكامل', text: 'الدور' },
      { title: 'الاسم الكامل', text: 'الدور' },
      { title: 'الاسم الكامل', text: 'الدور' },
    ]),
    faq: section('أسئلة شائعة', '', '', [
      { title: 'كيف أبدأ؟', text: 'اكتب الإجابة هنا.' },
      { title: 'كم يستغرق الأمر؟', text: 'اكتب الإجابة هنا.' },
      { title: 'هل أقدر أغيّر رأيي؟', text: 'اكتب الإجابة هنا.' },
      { title: 'كيف أتواصل معكم؟', text: 'اكتب الإجابة هنا.' },
    ]),
    contact: section('تواصل معنا', 'أرسل رسالتك وسنرد عليك.', 'إرسال'),
    cta: section('جاهز للبدء؟', 'خطوة واحدة بسيطة تكفي.', 'تواصل معنا'),
    footer: section('التذييل'),
  },
};

export const BUSINESS_TYPES = ['restaurant', 'store', 'portfolio', 'app', 'clinic', 'event', 'course', 'company'] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

// Keywords are written in the normalized form produced by normalizeName.
export const BUSINESS_WORDS: Record<BusinessType, string[]> = {
  restaurant: ['restaurant', 'cafe', 'coffee', 'bakery', 'food', 'مطعم', 'مقهي', 'كافيه', 'كوفي', 'قهوه', 'مخبز', 'حلويات', 'برجر', 'بيتزا'],
  store: ['store', 'shop', 'ecommerce', 'boutique', 'متجر', 'محل', 'بوتيك', 'ملابس', 'عطور', 'منتجات'],
  portfolio: ['portfolio', 'photographer', 'designer', 'freelancer', 'artist', 'معرض اعمال', 'اعمالي', 'مصور', 'مصمم', 'سيره', 'بورتفوليو', 'بورتفليو'],
  app: ['app', 'saas', 'software', 'startup', 'platform', 'game', 'تطبيق', 'منصه', 'برنامج', 'نظام', 'لعبه'],
  clinic: ['clinic', 'doctor', 'dentist', 'medical', 'gym', 'salon', 'spa', 'عياده', 'طبيب', 'دكتور', 'اسنان', 'نادي', 'صالون', 'حلاق'],
  event: ['event', 'conference', 'wedding', 'festival', 'فعاليه', 'مؤتمر', 'زواج', 'حفل', 'مهرجان', 'بطوله'],
  course: ['course', 'academy', 'school', 'training', 'دوره', 'اكاديميه', 'مدرسه', 'تدريب', 'تعليم'],
  company: ['company', 'agency', 'business', 'studio', 'organization', 'landing', 'شركه', 'وكاله', 'مؤسسه', 'منظمه', 'فريق', 'خدمات', 'هبوط', 'تعريفي'],
};

interface Blueprint {
  mood: Mood;
  name: string;
  hero: [title: string, text: string, button: string];
  second: { name: string; purpose: string; kind: SectionKind; title: string; items: [title: string, text: string][] };
  highlights: [title: string, text: string][];
  highlightsTitle: string;
}

const BLUEPRINTS: Record<SiteLocale, Record<BusinessType, Blueprint>> = {
  en: {
    restaurant: { mood: 'warm', name: 'Our Kitchen', hero: ['Fresh food, made with care', 'See the menu, pick your favorites and book a table.', 'Book a table'], highlightsTitle: 'What makes us different', highlights: [['Fresh every day', 'Ingredients picked each morning.'], ['A calm place', 'Quiet corners for friends and family.'], ['Easy booking', 'Reserve your table in a minute.']], second: { name: 'Menu', purpose: 'Let visitors compare dishes quickly.', kind: 'products', title: 'Our menu', items: [['Starter', 'What is in it.'], ['Main dish', 'What is in it.'], ['Dessert', 'What is in it.']] } },
    store: { mood: 'minimal', name: 'My Store', hero: ['Things you will love to use', 'A small, carefully chosen collection with simple ordering.', 'Shop now'], highlightsTitle: 'Shopping made simple', highlights: [['Clear delivery', 'Know when your order arrives.'], ['Easy returns', 'Changed your mind? Send it back.'], ['Real support', 'A person answers your questions.']], second: { name: 'Products', purpose: 'Help visitors find and compare products.', kind: 'products', title: 'All products', items: [['Product one', 'A short description.'], ['Product two', 'A short description.'], ['Product three', 'A short description.'], ['Product four', 'A short description.'], ['Product five', 'A short description.'], ['Product six', 'A short description.']] } },
    portfolio: { mood: 'midnight', name: 'My Portfolio', hero: ['I design work people remember', 'Selected projects, how I work and how to reach me.', 'Work with me'], highlightsTitle: 'What I do', highlights: [['Direction', 'Turning a vague idea into a clear plan.'], ['Design', 'Interfaces and visuals with purpose.'], ['Delivery', 'Files and details ready to use.']], second: { name: 'Work', purpose: 'Show selected projects.', kind: 'gallery', title: 'Selected work', items: [['Project one', ''], ['Project two', ''], ['Project three', ''], ['Project four', ''], ['Project five', ''], ['Project six', '']] } },
    app: { mood: 'holographic', name: 'My App', hero: ['The simplest way to get it done', 'Explain the problem your app solves and who it helps.', 'Try it now'], highlightsTitle: 'Built for the way you work', highlights: [['Fast to learn', 'Useful from the first minute.'], ['Works everywhere', 'Phone and computer, always in sync.'], ['Private by design', 'Your data stays yours.']], second: { name: 'Pricing', purpose: 'Help visitors pick a plan.', kind: 'pricing', title: 'Plans', items: [['Basic', 'What this plan includes.'], ['Pro', 'What this plan adds.'], ['Team', 'Who this plan is for.']] } },
    clinic: { mood: 'calm', name: 'Care Center', hero: ['Care you can feel comfortable with', 'See our services and request a visit that suits you.', 'Request a visit'], highlightsTitle: 'What to expect', highlights: [['Clear steps', 'You know what happens at every visit.'], ['Your time matters', 'Appointments that start on time.'], ['Follow-up', 'We stay in touch after your visit.']], second: { name: 'Services', purpose: 'Explain each service simply.', kind: 'features', title: 'Our services', items: [['Service one', 'Who it is for.'], ['Service two', 'Who it is for.'], ['Service three', 'Who it is for.']] } },
    event: { mood: 'energetic', name: 'The Event', hero: ['A day worth remembering', 'Add the date, the place and one reason to come.', 'Save my seat'], highlightsTitle: 'Why attend', highlights: [['Meet people', 'Time set aside for conversations.'], ['Learn something', 'Sessions you can use the next day.'], ['Enjoy it', 'Food, music and good company.']], second: { name: 'Schedule', purpose: 'Show what happens and when.', kind: 'steps', title: 'Schedule', items: [['Opening', 'Add the time.'], ['Main session', 'Add the time.'], ['Closing', 'Add the time.']] } },
    course: { mood: 'nature', name: 'The Academy', hero: ['Learn it step by step', 'Say what learners will be able to do at the end.', 'Join the course'], highlightsTitle: 'How you will learn', highlights: [['Short lessons', 'Fits into a busy day.'], ['Practice first', 'Every lesson ends with something you make.'], ['Feedback', 'Know what to improve.']], second: { name: 'Curriculum', purpose: 'Show the course content in order.', kind: 'steps', title: 'Curriculum', items: [['Part one', 'What you will learn.'], ['Part two', 'What you will learn.'], ['Part three', 'What you will learn.']] } },
    company: { mood: 'midnight', name: 'Our Company', hero: ['We take care of the hard part', 'Say what you do, for whom and what changes for them.', 'Talk to us'], highlightsTitle: 'How we help', highlights: [['We listen', 'Start from what you really need.'], ['We build', 'Clear steps with no surprises.'], ['We stay', 'Support after delivery.']], second: { name: 'Services', purpose: 'Explain each service simply.', kind: 'features', title: 'Our services', items: [['Service one', 'The result it gives.'], ['Service two', 'The result it gives.'], ['Service three', 'The result it gives.']] } },
  },
  ar: {
    restaurant: { mood: 'warm', name: 'مطبخنا', hero: ['طعام طازج نحضّره بعناية', 'تصفّح القائمة واختر ما تحب واحجز طاولتك.', 'احجز طاولة'], highlightsTitle: 'ما يميزنا', highlights: [['طازج كل يوم', 'مكونات نختارها كل صباح.'], ['مكان هادئ', 'جلسات مريحة للأصدقاء والعائلة.'], ['حجز سهل', 'احجز طاولتك في دقيقة.']], second: { name: 'قائمة الطعام', purpose: 'مساعدة الزائر على مقارنة الأطباق بسرعة.', kind: 'products', title: 'قائمة الطعام', items: [['المقبلات', 'اكتب المكونات.'], ['الطبق الرئيسي', 'اكتب المكونات.'], ['الحلى', 'اكتب المكونات.']] } },
    store: { mood: 'minimal', name: 'متجري', hero: ['أشياء ستحب استخدامها', 'مجموعة مختارة بعناية وطلب سهل.', 'تسوّق الآن'], highlightsTitle: 'تسوّق بلا تعقيد', highlights: [['توصيل واضح', 'تعرف متى يصل طلبك.'], ['إرجاع سهل', 'غيّرت رأيك؟ أعده ببساطة.'], ['دعم حقيقي', 'شخص يجيب عن أسئلتك.']], second: { name: 'المنتجات', purpose: 'مساعدة الزائر على إيجاد المنتجات ومقارنتها.', kind: 'products', title: 'كل المنتجات', items: [['المنتج الأول', 'وصف قصير.'], ['المنتج الثاني', 'وصف قصير.'], ['المنتج الثالث', 'وصف قصير.'], ['المنتج الرابع', 'وصف قصير.'], ['المنتج الخامس', 'وصف قصير.'], ['المنتج السادس', 'وصف قصير.']] } },
    portfolio: { mood: 'midnight', name: 'أعمالي', hero: ['أصمم أعمالًا تبقى في الذاكرة', 'مشاريع مختارة وطريقة عملي وكيف تتواصل معي.', 'اعمل معي'], highlightsTitle: 'ماذا أقدم', highlights: [['التوجيه', 'أحوّل الفكرة الغامضة إلى خطة واضحة.'], ['التصميم', 'واجهات وصور لها هدف.'], ['التسليم', 'ملفات وتفاصيل جاهزة للاستخدام.']], second: { name: 'الأعمال', purpose: 'عرض المشاريع المختارة.', kind: 'gallery', title: 'أعمال مختارة', items: [['المشروع الأول', ''], ['المشروع الثاني', ''], ['المشروع الثالث', ''], ['المشروع الرابع', ''], ['المشروع الخامس', ''], ['المشروع السادس', '']] } },
    app: { mood: 'holographic', name: 'تطبيقي', hero: ['أبسط طريقة لإنجاز المهمة', 'اشرح المشكلة التي يحلها تطبيقك ومن يستفيد منه.', 'جرّبه الآن'], highlightsTitle: 'مصمم ليناسب عملك', highlights: [['سهل التعلّم', 'مفيد من أول دقيقة.'], ['يعمل في كل مكان', 'على الجوال والكمبيوتر.'], ['الخصوصية أولًا', 'بياناتك تبقى لك.']], second: { name: 'الباقات', purpose: 'مساعدة الزائر على اختيار الباقة.', kind: 'pricing', title: 'الباقات', items: [['الأساسية', 'ما تشمله هذه الباقة.'], ['الاحترافية', 'ما تضيفه هذه الباقة.'], ['الفِرق', 'لمن تناسب هذه الباقة.']] } },
    clinic: { mood: 'calm', name: 'مركز العناية', hero: ['عناية تشعر معها بالراحة', 'تعرّف على خدماتنا واطلب موعدًا يناسبك.', 'اطلب موعدًا'], highlightsTitle: 'ماذا تتوقع', highlights: [['خطوات واضحة', 'تعرف ما يحدث في كل زيارة.'], ['وقتك مهم', 'مواعيد تبدأ في وقتها.'], ['متابعة', 'نبقى على تواصل بعد زيارتك.']], second: { name: 'الخدمات', purpose: 'شرح كل خدمة ببساطة.', kind: 'features', title: 'خدماتنا', items: [['الخدمة الأولى', 'لمن تناسب.'], ['الخدمة الثانية', 'لمن تناسب.'], ['الخدمة الثالثة', 'لمن تناسب.']] } },
    event: { mood: 'energetic', name: 'الفعالية', hero: ['يوم يستحق أن تتذكره', 'أضف التاريخ والمكان وسببًا واحدًا للحضور.', 'احجز مقعدك'], highlightsTitle: 'لماذا تحضر', highlights: [['قابل أشخاصًا جددًا', 'وقت مخصص للحوار.'], ['تعلّم شيئًا', 'جلسات تطبقها في اليوم التالي.'], ['استمتع', 'ضيافة وأجواء جميلة.']], second: { name: 'الجدول', purpose: 'توضيح ما يحدث ومتى.', kind: 'steps', title: 'جدول الفعالية', items: [['الافتتاح', 'أضف الوقت.'], ['الجلسة الرئيسية', 'أضف الوقت.'], ['الختام', 'أضف الوقت.']] } },
    course: { mood: 'nature', name: 'الأكاديمية', hero: ['تعلّم خطوة بخطوة', 'قل ما الذي سيتقنه المتعلم في النهاية.', 'انضم للدورة'], highlightsTitle: 'كيف ستتعلم', highlights: [['دروس قصيرة', 'تناسب يومك المزدحم.'], ['التطبيق أولًا', 'كل درس ينتهي بشيء تصنعه.'], ['ملاحظات', 'تعرف ما الذي تحسّنه.']], second: { name: 'المنهج', purpose: 'عرض محتوى الدورة بالترتيب.', kind: 'steps', title: 'محتوى الدورة', items: [['الجزء الأول', 'ماذا ستتعلم.'], ['الجزء الثاني', 'ماذا ستتعلم.'], ['الجزء الثالث', 'ماذا ستتعلم.']] } },
    company: { mood: 'midnight', name: 'شركتنا', hero: ['نتولى الجزء الصعب عنك', 'قل ماذا تقدم ولمن وما الذي يتغير لديهم.', 'تحدث معنا'], highlightsTitle: 'كيف نساعدك', highlights: [['نستمع', 'نبدأ مما تحتاجه فعلًا.'], ['ننفذ', 'خطوات واضحة بلا مفاجآت.'], ['نستمر', 'دعم بعد التسليم.']], second: { name: 'الخدمات', purpose: 'شرح كل خدمة ببساطة.', kind: 'features', title: 'خدماتنا', items: [['الخدمة الأولى', 'النتيجة التي تقدمها.'], ['الخدمة الثانية', 'النتيجة التي تقدمها.'], ['الخدمة الثالثة', 'النتيجة التي تقدمها.']] } },
  },
};

export interface SitePlan {
  name: string;
  mood: Mood;
  pages: PageContent[];
}

export function planSite(type: BusinessType, locale: SiteLocale): SitePlan {
  const plan = BLUEPRINTS[locale][type];
  const { second } = plan;
  const contact = DEFAULT_SECTIONS[locale].contact;
  const price = DEFAULT_SECTIONS[locale].pricing.items[0]?.price;
  const priced = second.kind === 'products' || second.kind === 'pricing';
  const frame = (sections: SectionContent[]): SectionContent[] => [{ kind: 'navbar' }, ...sections, { kind: 'footer' }];
  return {
    name: plan.name,
    mood: plan.mood,
    pages: [
      {
        name: siteWords(locale).home,
        purpose: plan.hero[1],
        sections: frame([
          { kind: 'hero', title: plan.hero[0], text: plan.hero[1], button: plan.hero[2] },
          { kind: 'features', title: plan.highlightsTitle, items: plan.highlights.map(([title, text]) => ({ title, text })) },
          { kind: 'faq' },
          { kind: 'cta' },
        ]),
      },
      {
        name: second.name,
        purpose: second.purpose,
        sections: frame([{ kind: second.kind, title: second.title, items: second.items.map(([title, text]) => ({ title, text, ...(priced && price ? { price } : {}) })) }, { kind: 'cta' }]),
      },
      { name: contact.title, purpose: contact.text, sections: frame([{ kind: 'contact' }]) },
    ],
  };
}
