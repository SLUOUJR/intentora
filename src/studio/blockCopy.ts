import type { BuiltInBlock } from './blocks';

// Starter copy in the site's own language, so an Arabic site never starts from English text.
type BlockCopy = Record<BuiltInBlock, Record<string, { name: string; text: string }>>;

const en: BlockCopy = {
  navbar: { bar: { name: 'Main navigation', text: 'Brand · Product · Pricing · Contact' } },
  hero: {
    section: { name: 'Hero', text: '' },
    title: { name: 'Hero headline', text: 'Say what you do in one clear sentence.' },
    body: { name: 'Hero text', text: 'One more line that explains who it is for and why it matters.' },
    action: { name: 'Primary action', text: 'Get started' },
    media: { name: 'Product image', text: '' },
  },
  features: {
    title: { name: 'Features headline', text: 'Everything you need' },
    one: { name: 'Feature 1', text: 'First benefit and the result it brings' },
    two: { name: 'Feature 2', text: 'Second benefit and the result it brings' },
    three: { name: 'Feature 3', text: 'Third benefit and the result it brings' },
  },
  pricing: {
    title: { name: 'Pricing headline', text: 'Simple pricing' },
    one: { name: 'Free plan', text: 'Free · The essentials' },
    two: { name: 'Pro plan', text: 'Pro · For growing teams' },
    three: { name: 'Business plan', text: 'Business · Advanced control' },
    action: { name: 'Choose Pro', text: 'Choose Pro' },
  },
  testimonials: {
    title: { name: 'Testimonials headline', text: 'What customers say' },
    list: { name: 'Testimonials', text: 'Quote · Name · Role' },
  },
  faq: {
    title: { name: 'FAQ headline', text: 'Common questions' },
    one: { name: 'Question 1', text: 'How do I get started?' },
    two: { name: 'Question 2', text: 'Can I change my plan later?' },
    three: { name: 'Question 3', text: 'How do I contact support?' },
  },
  contact: {
    title: { name: 'Contact headline', text: 'Talk to us' },
    name: { name: 'Name field', text: 'Your name' },
    email: { name: 'Email field', text: 'Email address' },
    message: { name: 'Message field', text: 'How can we help?' },
    action: { name: 'Send message', text: 'Send message' },
  },
  gallery: {
    title: { name: 'Gallery headline', text: 'Recent work' },
    one: { name: 'Project 1', text: '' },
    two: { name: 'Project 2', text: '' },
    three: { name: 'Project 3', text: '' },
  },
  callToAction: {
    section: { name: 'Call to action', text: '' },
    title: { name: 'Call to action headline', text: 'Ready to start?' },
    action: { name: 'Call to action button', text: 'Create an account' },
  },
  footer: { bar: { name: 'Footer', text: 'Brand · About · Privacy · Contact' } },
};

const ar: BlockCopy = {
  navbar: { bar: { name: 'القائمة الرئيسية', text: 'العلامة · المنتج · الأسعار · تواصل معنا' } },
  hero: {
    section: { name: 'القسم الافتتاحي', text: '' },
    title: { name: 'العنوان الرئيسي', text: 'اشرح ما تقدّمه في جملة واحدة واضحة.' },
    body: { name: 'النص التعريفي', text: 'سطر إضافي يوضّح لمن صُمّم المنتج ولماذا يهمّه.' },
    action: { name: 'الزر الرئيسي', text: 'ابدأ الآن' },
    media: { name: 'صورة المنتج', text: '' },
  },
  features: {
    title: { name: 'عنوان المزايا', text: 'كل ما تحتاج إليه' },
    one: { name: 'الميزة 1', text: 'الفائدة الأولى ونتيجتها' },
    two: { name: 'الميزة 2', text: 'الفائدة الثانية ونتيجتها' },
    three: { name: 'الميزة 3', text: 'الفائدة الثالثة ونتيجتها' },
  },
  pricing: {
    title: { name: 'عنوان الأسعار', text: 'أسعار واضحة' },
    one: { name: 'الباقة المجانية', text: 'مجانية · الأساسيات' },
    two: { name: 'الباقة الاحترافية', text: 'احترافية · للفرق النامية' },
    three: { name: 'باقة الأعمال', text: 'أعمال · تحكم متقدم' },
    action: { name: 'اختيار الاحترافية', text: 'اختر الاحترافية' },
  },
  testimonials: {
    title: { name: 'عنوان الآراء', text: 'ماذا يقول عملاؤنا' },
    list: { name: 'آراء العملاء', text: 'الاقتباس · الاسم · المنصب' },
  },
  faq: {
    title: { name: 'عنوان الأسئلة', text: 'أسئلة شائعة' },
    one: { name: 'السؤال 1', text: 'كيف أبدأ؟' },
    two: { name: 'السؤال 2', text: 'هل يمكنني تغيير الباقة لاحقًا؟' },
    three: { name: 'السؤال 3', text: 'كيف أتواصل مع الدعم؟' },
  },
  contact: {
    title: { name: 'عنوان التواصل', text: 'تواصل معنا' },
    name: { name: 'حقل الاسم', text: 'الاسم' },
    email: { name: 'حقل البريد', text: 'البريد الإلكتروني' },
    message: { name: 'حقل الرسالة', text: 'كيف نساعدك؟' },
    action: { name: 'إرسال الرسالة', text: 'أرسل الرسالة' },
  },
  gallery: {
    title: { name: 'عنوان المعرض', text: 'أحدث الأعمال' },
    one: { name: 'العمل 1', text: '' },
    two: { name: 'العمل 2', text: '' },
    three: { name: 'العمل 3', text: '' },
  },
  callToAction: {
    section: { name: 'دعوة للتسجيل', text: '' },
    title: { name: 'عنوان الدعوة', text: 'جاهز للبدء؟' },
    action: { name: 'زر الدعوة', text: 'أنشئ حسابًا' },
  },
  footer: { bar: { name: 'التذييل', text: 'العلامة · من نحن · الخصوصية · تواصل معنا' } },
};

export function blockCopy(siteLanguage: string): BlockCopy {
  return siteLanguage.toLowerCase().startsWith('ar') ? ar : en;
}
