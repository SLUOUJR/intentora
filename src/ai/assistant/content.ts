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

// Offered as starting points in the interface.
export const FEATURED_TYPES = ['cafe', 'restaurant', 'store', 'portfolio', 'app', 'clinic', 'event', 'course', 'company'] as const;
export type FeaturedType = (typeof FEATURED_TYPES)[number];

// Checked in order, so specific trades come before the general kind they belong to.
export const BUSINESS_TYPES = ['cafe', 'bakery', 'perfume', 'fashion', 'flowers', 'photographer', 'gym', 'salon', 'realEstate', 'restaurant', 'store', 'game', 'portfolio', 'app', 'clinic', 'event', 'course', 'company'] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

// Keywords are written in the normalized form produced by normalizeName.
export const BUSINESS_WORDS: Record<BusinessType, string[]> = {
  cafe: ['cafe', 'café', 'coffee', 'espresso', 'roastery', 'roaster', 'مقهي', 'مقاهي', 'كافيه', 'كوفي', 'كوفيهات', 'قهوه', 'محمصه', 'محمص', 'اسبريسو'],
  bakery: ['bakery', 'cake', 'cakes', 'pastry', 'sweets', 'dessert', 'desserts', 'مخبز', 'مخابز', 'حلويات', 'كيك', 'معجنات'],
  perfume: ['perfume', 'perfumes', 'fragrance', 'oud', 'عطور', 'عطر', 'عود', 'بخور'],
  fashion: ['fashion', 'clothes', 'clothing', 'boutique', 'abaya', 'ملابس', 'ازياء', 'بوتيك', 'عبايات', 'عبايه', 'فساتين'],
  flowers: ['flowers', 'flower', 'florist', 'ورد', 'ورود', 'زهور'],
  photographer: ['photographer', 'photography', 'مصور', 'مصوره', 'تصوير'],
  gym: ['gym', 'fitness', 'trainer', 'نادي رياضي', 'جيم', 'لياقه', 'مدرب'],
  salon: ['salon', 'spa', 'barber', 'barbershop', 'صالون', 'سبا', 'حلاق', 'حلاقه', 'مركز تجميل'],
  realEstate: ['real estate', 'property', 'properties', 'عقار', 'عقارات', 'عقاري', 'عقاريه', 'شقق', 'فلل'],
  game: ['game', 'games', 'gaming', 'esports', 'لعبه', 'العاب', 'قيمنق', 'جيمنج'],
  restaurant: ['restaurant', 'food', 'burger', 'pizza', 'grill', 'مطعم', 'مطاعم', 'اكل', 'برجر', 'بيتزا', 'مشويات', 'مطبخ'],
  store: ['store', 'shop', 'ecommerce', 'متجر', 'محل', 'منتجات'],
  portfolio: ['portfolio', 'designer', 'freelancer', 'artist', 'معرض اعمال', 'اعمالي', 'مصمم', 'سيره', 'بورتفوليو', 'بورتفليو'],
  app: ['app', 'saas', 'software', 'startup', 'platform', 'تطبيق', 'منصه', 'برنامج', 'نظام'],
  clinic: ['clinic', 'doctor', 'dentist', 'medical', 'عياده', 'طبيب', 'دكتور', 'اسنان'],
  event: ['event', 'conference', 'wedding', 'festival', 'فعاليه', 'مؤتمر', 'زواج', 'حفل', 'مهرجان', 'بطوله'],
  course: ['course', 'academy', 'school', 'training', 'دوره', 'اكاديميه', 'مدرسه', 'تدريب', 'تعليم'],
  company: ['company', 'agency', 'business', 'studio', 'organization', 'landing', 'club', 'شركه', 'وكاله', 'مؤسسه', 'منظمه', 'فريق', 'خدمات', 'هبوط', 'تعريفي', 'نادي'],
};

interface Blueprint {
  mood: Mood;
  name: string;
  hero: [title: string, text: string, button: string];
  second: { name: string; purpose: string; kind: SectionKind; title: string; items: [title: string, text: string][] };
  highlights: [title: string, text: string][];
  highlightsTitle: string;
  // Questions this kind of visitor really asks. The answers are left for the designer.
  questions: string[];
}

const BLUEPRINTS: Record<SiteLocale, Record<BusinessType, Blueprint>> = {
  en: {
    cafe: { mood: 'warm', name: 'The Coffee House', hero: ['Specialty coffee, brewed with care', 'Explore our drinks and beans, then come by for a cup.', 'Visit us'], highlightsTitle: 'Why our coffee', highlights: [['Fresh roast', 'Beans roasted in small batches.'], ['Brewed your way', 'Espresso, filter or cold brew.'], ['A place to stay', 'Quiet corners to work or meet.']], second: { name: 'Coffee menu', purpose: 'Help visitors choose a drink or beans.', kind: 'products', title: 'Our coffee', items: [['Espresso', 'Describe the taste.'], ['Filter coffee', 'Describe the taste.'], ['Cold brew', 'Describe the taste.'], ['Latte', 'Describe the taste.'], ['Coffee beans', 'Origin and tasting notes.'], ['Something sweet', 'What goes well with coffee.']] }, questions: ['Which beans do you use?', 'Do you sell beans to take home?', 'Do you have plant-based milk?', 'When are you open?'] },
    bakery: { mood: 'warm', name: 'The Bakery', hero: ['Baked fresh, ready to share', 'Bread, cakes and pastries for every day and every occasion.', 'Order a cake'], highlightsTitle: 'From our oven', highlights: [['Baked daily', 'Fresh from the oven each morning.'], ['Made to order', 'Cakes designed for your occasion.'], ['Simple ingredients', 'You know what is inside.']], second: { name: 'Our bakes', purpose: 'Help visitors choose and order.', kind: 'products', title: 'What we bake', items: [['Bread', 'What is in it.'], ['Cakes', 'What is in it.'], ['Pastries', 'What is in it.']] }, questions: ['How early should I order a cake?', 'Can I choose the design?', 'Do you deliver?', 'What about allergies?'] },
    perfume: { mood: 'luxury', name: 'The Perfume House', hero: ['A scent people remember you by', 'Discover our perfumes by mood, notes and occasion.', 'Find your scent'], highlightsTitle: 'Why our perfumes', highlights: [['Lasting notes', 'A scent that stays with you.'], ['Made to gift', 'Packaging worth keeping.'], ['Help choosing', 'We help you find the right one.']], second: { name: 'Perfumes', purpose: 'Help visitors choose a scent.', kind: 'products', title: 'Our perfumes', items: [['Oud', 'Top, heart and base notes.'], ['Floral', 'Top, heart and base notes.'], ['Musk', 'Top, heart and base notes.']] }, questions: ['How do I choose the right scent?', 'How long does it last?', 'Are samples available?', 'Do you wrap gifts?'] },
    fashion: { mood: 'minimal', name: 'The Boutique', hero: ['Pieces you will wear again and again', 'See the new collection and find your size.', 'See the collection'], highlightsTitle: 'Made to be worn', highlights: [['Careful fabric', 'Comfortable all day.'], ['Clear sizing', 'A size guide for every piece.'], ['Easy exchange', 'Swap the size if it does not fit.']], second: { name: 'Collection', purpose: 'Help visitors browse by piece.', kind: 'products', title: 'The collection', items: [['Piece one', 'Fabric and fit.'], ['Piece two', 'Fabric and fit.'], ['Piece three', 'Fabric and fit.']] }, questions: ['How do I find my size?', 'Can I exchange a piece?', 'How do I care for the fabric?', 'How long is delivery?'] },
    flowers: { mood: 'nature', name: 'The Flower Shop', hero: ['Flowers that say it for you', 'Choose a bouquet, add a card and pick a delivery day.', 'Send flowers'], highlightsTitle: 'Every bouquet', highlights: [['Fresh stems', 'Picked and arranged the same day.'], ['Your words', 'A handwritten card with your message.'], ['On time', 'Delivered on the day you choose.']], second: { name: 'Bouquets', purpose: 'Help visitors choose a bouquet.', kind: 'products', title: 'Our bouquets', items: [['Roses', 'Colors and size.'], ['Seasonal flowers', 'Colors and size.'], ['Gift bouquet', 'Colors and size.']] }, questions: ['Do you deliver the same day?', 'Can I add a card?', 'How do I keep flowers fresh?', 'Can I choose the colors?'] },
    photographer: { mood: 'midnight', name: 'My Lens', hero: ['Photos that keep the moment', 'See my work, choose a session and book a date.', 'Book a session'], highlightsTitle: 'What I shoot', highlights: [['People', 'Portraits that feel like you.'], ['Occasions', 'The day as it happened.'], ['Products', 'Images that help you sell.']], second: { name: 'Gallery', purpose: 'Show selected photos.', kind: 'gallery', title: 'Selected photos', items: [['Portrait', ''], ['Wedding', ''], ['Product', ''], ['Landscape', ''], ['Event', ''], ['Street', '']] }, questions: ['How do I book a session?', 'When will I get the photos?', 'Do you travel?', 'How many photos will I get?'] },
    gym: { mood: 'energetic', name: 'The Gym', hero: ['Stronger, one session at a time', 'Pick a plan, meet your coach and start this week.', 'Start training'], highlightsTitle: 'Train with us', highlights: [['Clear plan', 'Know what to do each session.'], ['Real coaching', 'Someone to correct your form.'], ['Your pace', 'For beginners and athletes.']], second: { name: 'Memberships', purpose: 'Help visitors pick a membership.', kind: 'pricing', title: 'Memberships', items: [['Monthly', 'What this membership includes.'], ['Quarterly', 'What this membership adds.'], ['Personal training', 'Who it is for.']] }, questions: ['Can I try a session first?', 'Is it good for beginners?', 'Can I pause my membership?', 'When are you open?'] },
    salon: { mood: 'calm', name: 'The Salon', hero: ['Leave feeling like yourself', 'See our services, choose a time and relax.', 'Book a visit'], highlightsTitle: 'What to expect', highlights: [['Skilled hands', 'Specialists for each service.'], ['Clean and calm', 'Tools sterilized after every visit.'], ['Your time', 'Appointments that start on time.']], second: { name: 'Services', purpose: 'Explain each service simply.', kind: 'features', title: 'Our services', items: [['Haircut', 'What it includes.'], ['Color', 'What it includes.'], ['Skin care', 'What it includes.']] }, questions: ['Do I need to book?', 'Can I choose the specialist?', 'Can I change my appointment?', 'Which products do you use?'] },
    realEstate: { mood: 'minimal', name: 'Home Finder', hero: ['Find a place you will call home', 'Browse homes by area and arrange a viewing.', 'Arrange a viewing'], highlightsTitle: 'How we help', highlights: [['Clear details', 'Area, rooms and photos for each home.'], ['Viewings that suit you', 'Pick the day and time.'], ['By your side', 'From first visit to signing.']], second: { name: 'Properties', purpose: 'Help visitors compare homes.', kind: 'products', title: 'Available homes', items: [['Apartment', 'Area, rooms and district.'], ['Villa', 'Area, rooms and district.'], ['Office', 'Area and district.']] }, questions: ['How do I arrange a viewing?', 'Can you list my property?', 'Which areas do you cover?', 'What papers do I need?'] },
    game: { mood: 'energetic', name: 'The Game', hero: ['Jump in. Your next match is waiting', 'Meet the world, learn the modes and join the players.', 'Join now'], highlightsTitle: 'Why you will stay', highlights: [['Easy to start', 'Learn it in one round.'], ['Better with friends', 'Team up and compete.'], ['Always something new', 'Challenges that keep changing.']], second: { name: 'Game modes', purpose: 'Explain each way to play.', kind: 'features', title: 'Ways to play', items: [['Solo', 'How this mode works.'], ['Team', 'How this mode works.'], ['Tournament', 'How this mode works.']] }, questions: ['Which devices does it run on?', 'Is it free to play?', 'Can I play with friends?', 'How do I report a problem?'] },
    restaurant: { mood: 'warm', name: 'Our Kitchen', hero: ['Fresh food, made with care', 'See the menu, pick your favorites and book a table.', 'Book a table'], highlightsTitle: 'What makes us different', highlights: [['Fresh every day', 'Ingredients picked each morning.'], ['A calm place', 'Quiet corners for friends and family.'], ['Easy booking', 'Reserve your table in a minute.']], second: { name: 'Menu', purpose: 'Let visitors compare dishes quickly.', kind: 'products', title: 'Our menu', items: [['Starter', 'What is in it.'], ['Main dish', 'What is in it.'], ['Dessert', 'What is in it.']] }, questions: ['Do I need to book?', 'Do you have vegetarian dishes?', 'Do you deliver?', 'When are you open?'] },
    store: { mood: 'minimal', name: 'My Store', hero: ['Things you will love to use', 'A small, carefully chosen collection with simple ordering.', 'Shop now'], highlightsTitle: 'Shopping made simple', highlights: [['Clear delivery', 'Know when your order arrives.'], ['Easy returns', 'Changed your mind? Send it back.'], ['Real support', 'A person answers your questions.']], second: { name: 'Products', purpose: 'Help visitors find and compare products.', kind: 'products', title: 'All products', items: [['Product one', 'A short description.'], ['Product two', 'A short description.'], ['Product three', 'A short description.'], ['Product four', 'A short description.'], ['Product five', 'A short description.'], ['Product six', 'A short description.']] }, questions: ['How long is delivery?', 'How do I return an item?', 'How can I pay?', 'How do I track my order?'] },
    portfolio: { mood: 'midnight', name: 'My Portfolio', hero: ['I design work people remember', 'Selected projects, how I work and how to reach me.', 'Work with me'], highlightsTitle: 'What I do', highlights: [['Direction', 'Turning a vague idea into a clear plan.'], ['Design', 'Interfaces and visuals with purpose.'], ['Delivery', 'Files and details ready to use.']], second: { name: 'Work', purpose: 'Show selected projects.', kind: 'gallery', title: 'Selected work', items: [['Project one', ''], ['Project two', ''], ['Project three', ''], ['Project four', ''], ['Project five', ''], ['Project six', '']] }, questions: ['How do we start?', 'How long does a project take?', 'What do I need to prepare?', 'Can I ask for changes?'] },
    app: { mood: 'holographic', name: 'My App', hero: ['The simplest way to get it done', 'Explain the problem your app solves and who it helps.', 'Try it now'], highlightsTitle: 'Built for the way you work', highlights: [['Fast to learn', 'Useful from the first minute.'], ['Works everywhere', 'Phone and computer, always in sync.'], ['Private by design', 'Your data stays yours.']], second: { name: 'Pricing', purpose: 'Help visitors pick a plan.', kind: 'pricing', title: 'Plans', items: [['Basic', 'What this plan includes.'], ['Pro', 'What this plan adds.'], ['Team', 'Who this plan is for.']] }, questions: ['Which devices does it work on?', 'Can I try it first?', 'How is my data protected?', 'Can I cancel?'] },
    clinic: { mood: 'calm', name: 'Care Center', hero: ['Care you can feel comfortable with', 'See our services and request a visit that suits you.', 'Request a visit'], highlightsTitle: 'What to expect', highlights: [['Clear steps', 'You know what happens at every visit.'], ['Your time matters', 'Appointments that start on time.'], ['Follow-up', 'We stay in touch after your visit.']], second: { name: 'Services', purpose: 'Explain each service simply.', kind: 'features', title: 'Our services', items: [['Service one', 'Who it is for.'], ['Service two', 'Who it is for.'], ['Service three', 'Who it is for.']] }, questions: ['How do I request a visit?', 'What should I bring?', 'Can I change my appointment?', 'Which insurance do you accept?'] },
    event: { mood: 'energetic', name: 'The Event', hero: ['A day worth remembering', 'Add the date, the place and one reason to come.', 'Save my seat'], highlightsTitle: 'Why attend', highlights: [['Meet people', 'Time set aside for conversations.'], ['Learn something', 'Sessions you can use the next day.'], ['Enjoy it', 'Food, music and good company.']], second: { name: 'Schedule', purpose: 'Show what happens and when.', kind: 'steps', title: 'Schedule', items: [['Opening', 'Add the time.'], ['Main session', 'Add the time.'], ['Closing', 'Add the time.']] }, questions: ['Where is it?', 'How do I get a seat?', 'Can I bring someone?', 'Is there parking?'] },
    course: { mood: 'nature', name: 'The Academy', hero: ['Learn it step by step', 'Say what learners will be able to do at the end.', 'Join the course'], highlightsTitle: 'How you will learn', highlights: [['Short lessons', 'Fits into a busy day.'], ['Practice first', 'Every lesson ends with something you make.'], ['Feedback', 'Know what to improve.']], second: { name: 'Curriculum', purpose: 'Show the course content in order.', kind: 'steps', title: 'Curriculum', items: [['Part one', 'What you will learn.'], ['Part two', 'What you will learn.'], ['Part three', 'What you will learn.']] }, questions: ['Do I need experience?', 'How long is the course?', 'Will I get a certificate?', 'Can I learn at my own pace?'] },
    company: { mood: 'midnight', name: 'Our Company', hero: ['We take care of the hard part', 'Say what you do, for whom and what changes for them.', 'Talk to us'], highlightsTitle: 'How we help', highlights: [['We listen', 'Start from what you really need.'], ['We build', 'Clear steps with no surprises.'], ['We stay', 'Support after delivery.']], second: { name: 'Services', purpose: 'Explain each service simply.', kind: 'features', title: 'Our services', items: [['Service one', 'The result it gives.'], ['Service two', 'The result it gives.'], ['Service three', 'The result it gives.']] }, questions: ['How do we start?', 'How long does it take?', 'How do you price the work?', 'What happens after delivery?'] },
  },
  ar: {
    cafe: { mood: 'warm', name: 'بيت القهوة', hero: ['قهوة مختصة نحضّرها بعناية', 'تعرّف على مشروباتنا وحبوبنا، ثم زرنا لتتذوقها.', 'زرنا'], highlightsTitle: 'لماذا قهوتنا', highlights: [['تحميص طازج', 'حبوب نحمّصها بكميات صغيرة.'], ['كما تحبها', 'إسبريسو أو مقطّرة أو باردة.'], ['مكان يريحك', 'زوايا هادئة للعمل واللقاء.']], second: { name: 'قائمة القهوة', purpose: 'مساعدة الزائر على اختيار مشروبه أو حبوبه.', kind: 'products', title: 'قهوتنا', items: [['إسبريسو', 'صف المذاق.'], ['قهوة مقطّرة', 'صف المذاق.'], ['قهوة باردة', 'صف المذاق.'], ['لاتيه', 'صف المذاق.'], ['حبوب القهوة', 'المصدر والإيحاءات.'], ['شيء حلو', 'ما يناسب القهوة.']] }, questions: ['ما الحبوب التي تستخدمونها؟', 'هل تبيعون الحبوب للمنزل؟', 'هل يتوفر حليب نباتي؟', 'ما أوقات العمل؟'] },
    bakery: { mood: 'warm', name: 'المخبز', hero: ['مخبوزات طازجة تستحق المشاركة', 'خبز وكيك ومعجنات ليومك ولمناسباتك.', 'اطلب كيكة'], highlightsTitle: 'من فرننا', highlights: [['طازج يوميًا', 'يخرج من الفرن كل صباح.'], ['حسب الطلب', 'كيك نصممه لمناسبتك.'], ['مكونات بسيطة', 'تعرف ما بداخلها.']], second: { name: 'مخبوزاتنا', purpose: 'مساعدة الزائر على الاختيار والطلب.', kind: 'products', title: 'ماذا نخبز', items: [['الخبز', 'اكتب المكونات.'], ['الكيك', 'اكتب المكونات.'], ['المعجنات', 'اكتب المكونات.']] }, questions: ['متى أطلب الكيكة؟', 'هل أختار التصميم؟', 'هل يوجد توصيل؟', 'ماذا عن الحساسية الغذائية؟'] },
    perfume: { mood: 'luxury', name: 'دار العطور', hero: ['عطر يتذكرك الناس به', 'اكتشف عطورنا حسب المزاج والمكونات والمناسبة.', 'اختر عطرك'], highlightsTitle: 'لماذا عطورنا', highlights: [['ثبات يدوم', 'رائحة تبقى معك.'], ['جاهز للإهداء', 'تغليف يستحق الاحتفاظ به.'], ['نساعدك تختار', 'نرشدك إلى ما يناسبك.']], second: { name: 'العطور', purpose: 'مساعدة الزائر على اختيار عطره.', kind: 'products', title: 'عطورنا', items: [['عود', 'المقدمة والقلب والقاعدة.'], ['زهري', 'المقدمة والقلب والقاعدة.'], ['مسك', 'المقدمة والقلب والقاعدة.']] }, questions: ['كيف أختار العطر المناسب؟', 'كم يدوم الثبات؟', 'هل تتوفر عينات؟', 'هل يوجد تغليف هدايا؟'] },
    fashion: { mood: 'minimal', name: 'البوتيك', hero: ['قطع سترتديها مرة بعد مرة', 'شاهد التشكيلة الجديدة واعثر على مقاسك.', 'شاهد التشكيلة'], highlightsTitle: 'صُممت لتُلبس', highlights: [['قماش مختار', 'مريح طوال اليوم.'], ['مقاسات واضحة', 'دليل مقاسات لكل قطعة.'], ['استبدال سهل', 'بدّل المقاس إن لم يناسبك.']], second: { name: 'التشكيلة', purpose: 'مساعدة الزائر على تصفح القطع.', kind: 'products', title: 'التشكيلة', items: [['القطعة الأولى', 'القماش والقَصّة.'], ['القطعة الثانية', 'القماش والقَصّة.'], ['القطعة الثالثة', 'القماش والقَصّة.']] }, questions: ['كيف أعرف مقاسي؟', 'هل أقدر أستبدل القطعة؟', 'كيف أعتني بالقماش؟', 'كم يستغرق التوصيل؟'] },
    flowers: { mood: 'nature', name: 'محل الورد', hero: ['ورد يقولها عنك', 'اختر الباقة وأضف بطاقة وحدد يوم التوصيل.', 'أرسل وردًا'], highlightsTitle: 'في كل باقة', highlights: [['ورد طازج', 'ننسّقه في يومه.'], ['بكلماتك', 'بطاقة مكتوبة برسالتك.'], ['في الموعد', 'تصل في اليوم الذي تختاره.']], second: { name: 'الباقات', purpose: 'مساعدة الزائر على اختيار باقته.', kind: 'products', title: 'باقاتنا', items: [['جوري', 'الألوان والحجم.'], ['ورد الموسم', 'الألوان والحجم.'], ['باقة هدية', 'الألوان والحجم.']] }, questions: ['هل التوصيل في نفس اليوم؟', 'هل أضيف بطاقة؟', 'كيف أحافظ على الورد؟', 'هل أختار الألوان؟'] },
    photographer: { mood: 'midnight', name: 'عدستي', hero: ['صور تحفظ اللحظة', 'شاهد أعمالي واختر جلستك واحجز موعدك.', 'احجز جلسة'], highlightsTitle: 'ماذا أصوّر', highlights: [['الأشخاص', 'صور تشبهك فعلًا.'], ['المناسبات', 'اليوم كما عشته.'], ['المنتجات', 'صور تساعدك على البيع.']], second: { name: 'معرض الصور', purpose: 'عرض الصور المختارة.', kind: 'gallery', title: 'صور مختارة', items: [['بورتريه', ''], ['زواج', ''], ['منتجات', ''], ['طبيعة', ''], ['فعالية', ''], ['شارع', '']] }, questions: ['كيف أحجز جلسة؟', 'متى أستلم الصور؟', 'هل تصوّر خارج المدينة؟', 'كم صورة سأستلم؟'] },
    gym: { mood: 'energetic', name: 'النادي الرياضي', hero: ['أقوى مع كل تمرين', 'اختر اشتراكك وقابل مدربك وابدأ هذا الأسبوع.', 'ابدأ التمرين'], highlightsTitle: 'تدرّب معنا', highlights: [['خطة واضحة', 'تعرف ماذا تفعل في كل حصة.'], ['تدريب حقيقي', 'من يصحح أداءك.'], ['على وتيرتك', 'للمبتدئ والمحترف.']], second: { name: 'الاشتراكات', purpose: 'مساعدة الزائر على اختيار الاشتراك.', kind: 'pricing', title: 'الاشتراكات', items: [['شهري', 'ما يشمله هذا الاشتراك.'], ['ربع سنوي', 'ما يضيفه هذا الاشتراك.'], ['تدريب شخصي', 'لمن يناسب.']] }, questions: ['هل أقدر أجرّب حصة أولًا؟', 'هل يناسب المبتدئين؟', 'هل أقدر أوقف اشتراكي مؤقتًا؟', 'ما أوقات العمل؟'] },
    salon: { mood: 'calm', name: 'الصالون', hero: ['إطلالة تشبهك وتريحك', 'تعرّف على خدماتنا واختر وقتك واسترخِ.', 'احجز موعدك'], highlightsTitle: 'ماذا تتوقع', highlights: [['أيدٍ خبيرة', 'مختصون لكل خدمة.'], ['نظافة وهدوء', 'أدوات تُعقّم بعد كل زيارة.'], ['وقتك مهم', 'مواعيد تبدأ في وقتها.']], second: { name: 'الخدمات', purpose: 'شرح كل خدمة ببساطة.', kind: 'features', title: 'خدماتنا', items: [['قص الشعر', 'ما تشمله الخدمة.'], ['الصبغة', 'ما تشمله الخدمة.'], ['العناية بالبشرة', 'ما تشمله الخدمة.']] }, questions: ['هل أحتاج إلى حجز؟', 'هل أختار المختص؟', 'هل أقدر أغيّر موعدي؟', 'ما المنتجات المستخدمة؟'] },
    realEstate: { mood: 'minimal', name: 'دار العقار', hero: ['اعثر على مكان تسميه بيتك', 'تصفح العقارات حسب الحي ورتّب موعد المعاينة.', 'رتّب معاينة'], highlightsTitle: 'كيف نساعدك', highlights: [['تفاصيل واضحة', 'المساحة والغرف والصور لكل عقار.'], ['معاينة تناسبك', 'اختر اليوم والوقت.'], ['معك حتى النهاية', 'من أول زيارة إلى التوقيع.']], second: { name: 'العقارات', purpose: 'مساعدة الزائر على مقارنة العقارات.', kind: 'products', title: 'العقارات المتاحة', items: [['شقة', 'المساحة والغرف والحي.'], ['فيلا', 'المساحة والغرف والحي.'], ['مكتب', 'المساحة والحي.']] }, questions: ['كيف أرتّب معاينة؟', 'هل تعرضون عقاري؟', 'ما الأحياء التي تغطونها؟', 'ما الأوراق المطلوبة؟'] },
    game: { mood: 'energetic', name: 'اللعبة', hero: ['ادخل، مباراتك القادمة تنتظرك', 'تعرّف على عالم اللعبة وأطوارها وانضم للاعبين.', 'انضم الآن'], highlightsTitle: 'لماذا ستبقى', highlights: [['بداية سهلة', 'تتعلمها في جولة واحدة.'], ['أحلى مع أصحابك', 'كوّنوا فريقًا وتنافسوا.'], ['دائمًا جديد', 'تحديات تتغير باستمرار.']], second: { name: 'أطوار اللعب', purpose: 'شرح كل طريقة لعب.', kind: 'features', title: 'طرق اللعب', items: [['فردي', 'كيف يعمل هذا الطور.'], ['فريق', 'كيف يعمل هذا الطور.'], ['بطولة', 'كيف يعمل هذا الطور.']] }, questions: ['على أي أجهزة تعمل؟', 'هل اللعب مجاني؟', 'هل ألعب مع أصحابي؟', 'كيف أبلّغ عن مشكلة؟'] },
    restaurant: { mood: 'warm', name: 'مطبخنا', hero: ['طعام طازج نحضّره بعناية', 'تصفّح القائمة واختر ما تحب واحجز طاولتك.', 'احجز طاولة'], highlightsTitle: 'ما يميزنا', highlights: [['طازج كل يوم', 'مكونات نختارها كل صباح.'], ['مكان هادئ', 'جلسات مريحة للأصدقاء والعائلة.'], ['حجز سهل', 'احجز طاولتك في دقيقة.']], second: { name: 'قائمة الطعام', purpose: 'مساعدة الزائر على مقارنة الأطباق بسرعة.', kind: 'products', title: 'قائمة الطعام', items: [['المقبلات', 'اكتب المكونات.'], ['الطبق الرئيسي', 'اكتب المكونات.'], ['الحلى', 'اكتب المكونات.']] }, questions: ['هل أحتاج إلى حجز؟', 'هل توجد أطباق نباتية؟', 'هل يوجد توصيل؟', 'ما أوقات العمل؟'] },
    store: { mood: 'minimal', name: 'متجري', hero: ['أشياء ستحب استخدامها', 'مجموعة مختارة بعناية وطلب سهل.', 'تسوّق الآن'], highlightsTitle: 'تسوّق بلا تعقيد', highlights: [['توصيل واضح', 'تعرف متى يصل طلبك.'], ['إرجاع سهل', 'غيّرت رأيك؟ أعده ببساطة.'], ['دعم حقيقي', 'شخص يجيب عن أسئلتك.']], second: { name: 'المنتجات', purpose: 'مساعدة الزائر على إيجاد المنتجات ومقارنتها.', kind: 'products', title: 'كل المنتجات', items: [['المنتج الأول', 'وصف قصير.'], ['المنتج الثاني', 'وصف قصير.'], ['المنتج الثالث', 'وصف قصير.'], ['المنتج الرابع', 'وصف قصير.'], ['المنتج الخامس', 'وصف قصير.'], ['المنتج السادس', 'وصف قصير.']] }, questions: ['كم يستغرق التوصيل؟', 'كيف أرجّع المنتج؟', 'ما طرق الدفع؟', 'كيف أتتبع طلبي؟'] },
    portfolio: { mood: 'midnight', name: 'أعمالي', hero: ['أصمم أعمالًا تبقى في الذاكرة', 'مشاريع مختارة وطريقة عملي وكيف تتواصل معي.', 'اعمل معي'], highlightsTitle: 'ماذا أقدم', highlights: [['التوجيه', 'أحوّل الفكرة الغامضة إلى خطة واضحة.'], ['التصميم', 'واجهات وصور لها هدف.'], ['التسليم', 'ملفات وتفاصيل جاهزة للاستخدام.']], second: { name: 'الأعمال', purpose: 'عرض المشاريع المختارة.', kind: 'gallery', title: 'أعمال مختارة', items: [['المشروع الأول', ''], ['المشروع الثاني', ''], ['المشروع الثالث', ''], ['المشروع الرابع', ''], ['المشروع الخامس', ''], ['المشروع السادس', '']] }, questions: ['كيف نبدأ؟', 'كم يستغرق المشروع؟', 'ماذا أجهّز قبل البدء؟', 'هل أقدر أطلب تعديلات؟'] },
    app: { mood: 'holographic', name: 'تطبيقي', hero: ['أبسط طريقة لإنجاز المهمة', 'اشرح المشكلة التي يحلها تطبيقك ومن يستفيد منه.', 'جرّبه الآن'], highlightsTitle: 'مصمم ليناسب عملك', highlights: [['سهل التعلّم', 'مفيد من أول دقيقة.'], ['يعمل في كل مكان', 'على الجوال والكمبيوتر.'], ['الخصوصية أولًا', 'بياناتك تبقى لك.']], second: { name: 'الباقات', purpose: 'مساعدة الزائر على اختيار الباقة.', kind: 'pricing', title: 'الباقات', items: [['الأساسية', 'ما تشمله هذه الباقة.'], ['الاحترافية', 'ما تضيفه هذه الباقة.'], ['الفِرق', 'لمن تناسب هذه الباقة.']] }, questions: ['على أي أجهزة يعمل؟', 'هل أقدر أجرّبه أولًا؟', 'كيف تُحمى بياناتي؟', 'هل أقدر ألغي؟'] },
    clinic: { mood: 'calm', name: 'مركز العناية', hero: ['عناية تشعر معها بالراحة', 'تعرّف على خدماتنا واطلب موعدًا يناسبك.', 'اطلب موعدًا'], highlightsTitle: 'ماذا تتوقع', highlights: [['خطوات واضحة', 'تعرف ما يحدث في كل زيارة.'], ['وقتك مهم', 'مواعيد تبدأ في وقتها.'], ['متابعة', 'نبقى على تواصل بعد زيارتك.']], second: { name: 'الخدمات', purpose: 'شرح كل خدمة ببساطة.', kind: 'features', title: 'خدماتنا', items: [['الخدمة الأولى', 'لمن تناسب.'], ['الخدمة الثانية', 'لمن تناسب.'], ['الخدمة الثالثة', 'لمن تناسب.']] }, questions: ['كيف أطلب موعدًا؟', 'ماذا أحضر معي؟', 'هل أقدر أغيّر موعدي؟', 'ما التأمين المقبول؟'] },
    event: { mood: 'energetic', name: 'الفعالية', hero: ['يوم يستحق أن تتذكره', 'أضف التاريخ والمكان وسببًا واحدًا للحضور.', 'احجز مقعدك'], highlightsTitle: 'لماذا تحضر', highlights: [['قابل أشخاصًا جددًا', 'وقت مخصص للحوار.'], ['تعلّم شيئًا', 'جلسات تطبقها في اليوم التالي.'], ['استمتع', 'ضيافة وأجواء جميلة.']], second: { name: 'الجدول', purpose: 'توضيح ما يحدث ومتى.', kind: 'steps', title: 'جدول الفعالية', items: [['الافتتاح', 'أضف الوقت.'], ['الجلسة الرئيسية', 'أضف الوقت.'], ['الختام', 'أضف الوقت.']] }, questions: ['أين المكان؟', 'كيف أحجز مقعدًا؟', 'هل أحضر معي أحدًا؟', 'هل توجد مواقف؟'] },
    course: { mood: 'nature', name: 'الأكاديمية', hero: ['تعلّم خطوة بخطوة', 'قل ما الذي سيتقنه المتعلم في النهاية.', 'انضم للدورة'], highlightsTitle: 'كيف ستتعلم', highlights: [['دروس قصيرة', 'تناسب يومك المزدحم.'], ['التطبيق أولًا', 'كل درس ينتهي بشيء تصنعه.'], ['ملاحظات', 'تعرف ما الذي تحسّنه.']], second: { name: 'المنهج', purpose: 'عرض محتوى الدورة بالترتيب.', kind: 'steps', title: 'محتوى الدورة', items: [['الجزء الأول', 'ماذا ستتعلم.'], ['الجزء الثاني', 'ماذا ستتعلم.'], ['الجزء الثالث', 'ماذا ستتعلم.']] }, questions: ['هل أحتاج إلى خبرة؟', 'كم مدة الدورة؟', 'هل أحصل على شهادة؟', 'هل أتعلم حسب وقتي؟'] },
    company: { mood: 'midnight', name: 'شركتنا', hero: ['نتولى الجزء الصعب عنك', 'قل ماذا تقدم ولمن وما الذي يتغير لديهم.', 'تحدث معنا'], highlightsTitle: 'كيف نساعدك', highlights: [['نستمع', 'نبدأ مما تحتاجه فعلًا.'], ['ننفذ', 'خطوات واضحة بلا مفاجآت.'], ['نستمر', 'دعم بعد التسليم.']], second: { name: 'الخدمات', purpose: 'شرح كل خدمة ببساطة.', kind: 'features', title: 'خدماتنا', items: [['الخدمة الأولى', 'النتيجة التي تقدمها.'], ['الخدمة الثانية', 'النتيجة التي تقدمها.'], ['الخدمة الثالثة', 'النتيجة التي تقدمها.']] }, questions: ['كيف نبدأ؟', 'كم يستغرق العمل؟', 'كيف تُحسب التكلفة؟', 'ماذا بعد التسليم؟'] },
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
  const answer = DEFAULT_SECTIONS[locale].faq.items[0]?.text;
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
          { kind: 'faq', items: plan.questions.map((title) => ({ title, text: answer })) },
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
