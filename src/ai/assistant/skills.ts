import type { Project } from '../../model/schema';
import { hasSketch } from '../../sketch/read';
import { normalizeName, sameName } from '../../site/targets';
import type { AssistantAction, SectionKind } from './actions';
import { BUSINESS_TYPES, BUSINESS_WORDS, planSite, siteWords, type BusinessType, type SiteLocale } from './content';
import { siteLocale } from './sections';
import { parseColor, type Mood } from './themes';

// The assistant's built-in understanding. It needs no model, key or network: it
// recognizes requests in English and everyday Arabic and turns them into actions.

export type Understanding =
  | { kind: 'actions'; actions: AssistantAction[] }
  // Building replaces the current pages, so it is confirmed when there is work to lose.
  | { kind: 'confirmBuild'; type: BusinessType; actions: AssistantAction[] }
  | { kind: 'askBusiness' }
  | { kind: 'askTarget' }
  | { kind: 'greeting' }
  | { kind: 'thanks' }
  | { kind: 'help' }
  | { kind: 'identity' }
  | { kind: 'readDrawing' }
  | { kind: 'unknown' };

// The words are in the form normalizeName returns.
const DRAWING = /(?:^| )(?:(?:read|explain|understand|apply|look at|see) (?:my |the |this )?(?:drawing|sketch)|what did i draw|(?:اقرا|افهم|فهمت|اشرح|شوف|طبق|نفذ|فسر)(?: لي)? (?:ال)?رسم(?:ي|تي|ه|تها)?|(?:وش|ايش|ماذا) رسمت)(?= |$)/;

const PREFIX = /^(وال|بال|فال|لل|ال|و|ب|ل|ف)(?=\p{L}{3})/u;

export interface Phrase {
  raw: string;
  text: string;
  words: Set<string>;
}

export function readPhrase(raw: string): Phrase {
  const text = normalizeName(raw);
  const words = new Set<string>();
  for (const word of text.split(' ')) {
    words.add(word);
    const bare = word.replace(PREFIX, '');
    words.add(bare);
    words.add(bare.replace(PREFIX, ''));
    // The first lam of a word that starts with one merges into the prefix, as in للعبة.
    if (word.startsWith('لل')) words.add(word.slice(1));
  }
  return { raw, text, words };
}

// Multi-word entries match as phrases, single words match whole words only.
export function mentions(phrase: Phrase, entries: string[]): boolean {
  return entries.some((entry) => (entry.includes(' ') ? ` ${phrase.text} `.includes(` ${entry} `) || phrase.text.includes(entry) : phrase.words.has(entry)));
}

const VERBS = {
  make: ['make', 'build', 'create', 'design', 'generate', 'want', 'need', 'سو', 'سوي', 'سولي', 'اعمل', 'انشي', 'انشء', 'صمم', 'صممي', 'ابن', 'ابني', 'ابي', 'ابغي', 'ابغا', 'اريد', 'ولد', 'جهز', 'بناء'],
  add: ['add', 'insert', 'include', 'put', 'ضيف', 'اضف', 'اضافه', 'زيد', 'زود', 'حط', 'ادخل', 'سو', 'سوي', 'ابي', 'ابغي', 'اريد', 'make', 'create'],
  remove: ['remove', 'delete', 'drop', 'احذف', 'حذف', 'شيل', 'امسح', 'ازل', 'الغ'],
  change: ['change', 'set', 'turn', 'use', 'switch', 'غير', 'بدل', 'خل', 'خلي', 'خليه', 'خله', 'اجعل', 'استخدم', 'حول'],
};

const SECTION_WORDS: [SectionKind, string[]][] = [
  ['testimonials', ['testimonials', 'reviews', 'testimonial', 'اراء', 'تقييمات', 'شهادات', 'ريفيو']],
  ['pricing', ['pricing', 'plans', 'prices', 'باقات', 'اسعار', 'تسعير', 'الباقات']],
  ['faq', ['faq', 'questions', 'اسئله', 'الاسئله', 'اسئله شائعه']],
  ['gallery', ['gallery', 'photos', 'معرض', 'صور', 'البوم']],
  ['products', ['products', 'منتجات', 'اصناف', 'قائمه الطعام', 'منيو', 'سلع']],
  ['team', ['team', 'فريق', 'الفريق', 'اعضاء']],
  ['steps', ['steps', 'how it works', 'خطوات', 'مراحل', 'كيف نعمل', 'طريقه العمل']],
  ['contact', ['contact', 'form', 'تواصل', 'اتصل', 'اتصال', 'نموذج', 'فورم', 'حجز', 'booking']],
  ['features', ['features', 'benefits', 'services', 'مميزات', 'ميزات', 'مزايا', 'خدمات']],
  ['cta', ['cta', 'call to action', 'دعوه', 'دعوه لاتخاذ اجراء']],
  ['navbar', ['navbar', 'nav', 'header', 'navigation', 'قائمه علويه', 'هيدر', 'شريط علوي', 'شريط تنقل']],
  ['footer', ['footer', 'فوتر', 'تذييل']],
  ['hero', ['hero', 'banner', 'هيرو', 'واجهه رئيسيه', 'بانر', 'مقدمه']],
];

const MOOD_WORDS: [Mood, string[]][] = [
  ['holographic', ['holographic', 'neon', 'futuristic', 'glass', 'هولوغرامي', 'هيلغرامي', 'هولوجرام', 'نيون', 'مستقبلي', 'زجاجي']],
  ['luxury', ['luxury', 'luxurious', 'elegant', 'premium', 'فخم', 'فخمه', 'فاخر', 'راقي', 'انيق']],
  ['calm', ['calm', 'soft', 'relaxed', 'هادي', 'هاديه', 'هادئ', 'هادئه', 'مريح', 'ناعم']],
  ['nature', ['nature', 'natural', 'organic', 'طبيعي', 'طبيعه', 'عضوي']],
  ['energetic', ['energetic', 'bold', 'playful', 'vibrant', 'fun', 'حماسي', 'حيوي', 'جريء', 'مرح', 'قوي']],
  ['minimal', ['minimal', 'clean', 'light', 'simple', 'بسيط', 'بسيطه', 'فاتح', 'فاتحه', 'نظيف', 'لايت', 'نهاري']],
  ['warm', ['warm', 'cozy', 'دافي', 'دافئ', 'دافئه', 'دافيه']],
  ['midnight', ['dark', 'midnight', 'night', 'غامق', 'غامقه', 'داكن', 'داكنه', 'ليلي', 'مظلم', 'دارك']],
];

const has = {
  page: ['page', 'صفحه', 'صفحات'],
  site: ['site', 'website', 'web', 'موقع', 'مواقع', 'متجر', 'store', 'تطبيق'],
  section: ['section', 'قسم', 'سكشن', 'جزء', 'فقره'],
  selected: ['this', 'it', 'selected', 'هذا', 'هذي', 'هذه', 'المحدد', 'محدد', 'ذا', 'خله', 'خليه'],
  color: ['color', 'colour', 'colors', 'لون', 'الوان', 'لونه', 'theme', 'ثيم', 'ستايل', 'style'],
  background: ['background', 'خلفيه'],
  whole: ['all', 'whole', 'every', 'entire', 'كل', 'كامل', 'كله', 'جميع'],
};

function firstMatch<T>(phrase: Phrase, table: [T, string[]][]): T | null {
  return table.find(([, words]) => mentions(phrase, words))?.[0] ?? null;
}

export function detectBusiness(phrase: Phrase): BusinessType | null {
  return BUSINESS_TYPES.find((type) => mentions(phrase, BUSINESS_WORDS[type])) ?? null;
}

export function detectLocale(text: string): SiteLocale {
  return /[\u0600-\u06ff]/.test(text) ? 'ar' : 'en';
}

// Text inside quotes, or whatever follows a word like "to" or "called".
function quoted(raw: string): string | null {
  return /["“”«»'‘’]([^"“”«»'‘’]{1,300})["“”«»'‘’]/.exec(raw)?.[1]?.trim() ?? null;
}

function namedAs(raw: string): string | null {
  const value =
    /(?:called|named|name it|اسمه|اسمها|إسمه|إسمها|باسم|بإسم|سمّه|سمه|سمها)\s+(.+?)(?=\s+(?:with|and|for|about|بألوان|بالوان|مع|فيه|فيها|وأضف|واضف|وضيف|و\p{L}{3,})(?:\s|$)|[.,،؛\n]|$)/iu.exec(raw)?.[1] ??
    /(?:site name(?: to| is)?|rename (?:the )?site(?: to)?|اسم الموقع(?: إلى| الى)?)\s+(.+?)(?=[.,،؛\n]|$)/iu.exec(raw)?.[1];
  return value?.replace(/^["“«']+|["”»']+$/g, '').trim() || null;
}

// "add a page for booking" / "ضيف صفحة الحجز" → the words after "page".
function pageName(raw: string): string | null {
  const arabic = /صفح[ةه]\s+(?:(?:جديدة|جديده|عن|لـ?|حق|باسم|اسمها|اسمه)\s+)*([\p{L}\p{N} ]{2,40}?)(?=\s+(?:و(?:فيها|فيه|حط|ضيف|أضف|خل)|فيها|فيه|مع|بعد|من|في)(?:\s|$)|[.,،؛\n]|$)/u.exec(raw)?.[1];
  const english = /(?:page|pages)\s+(?:for|about|called|named)\s+(?:the\s+|our\s+)?([\p{L}\p{N} ]{2,40}?)(?=\s+(?:with|and|that|to)\b|[.,\n]|$)/iu.exec(raw)?.[1] ?? /(?:add|create|make|remove|delete)\s+(?:an?\s+|the\s+)?(?:new\s+)?([\p{L}\p{N} ]{2,30}?)\s+page/iu.exec(raw)?.[1];
  const name = (arabic ?? english)?.trim();
  if (!name || /^(new|جديدة|جديده)$/i.test(name)) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function themeActions(phrase: Phrase, isBuild: boolean): AssistantAction[] {
  const mood = firstMatch(phrase, MOOD_WORDS);
  const color = parseColor(phrase.raw);
  const aboutColor = mentions(phrase, has.color) || mentions(phrase, has.background) || mentions(phrase, VERBS.change);
  if (color && (aboutColor || isBuild)) {
    if (mentions(phrase, has.background)) return [{ type: 'setTheme', background: color }];
    if (mentions(phrase, ['accent', 'تمييز', 'ثانوي'])) return [{ type: 'setTheme', accent: color }];
    return [{ type: 'setTheme', ...(mood ? { mood } : {}), primary: color }];
  }
  if (mood && !isBuild && (aboutColor || mentions(phrase, has.site) || mentions(phrase, VERBS.make) || phrase.text.split(' ').length <= 3)) return [{ type: 'setTheme', mood }];
  return [];
}

const LINK_WORDS = ['link', 'opens', 'open', 'goes to', 'go to', 'يفتح', 'يودي', 'ينقل', 'يروح', 'اربط', 'يوديني'];

const TARGET_GROUPS: [string, string[]][] = [
  ['buttons', ['button', 'buttons', 'زر', 'ازرار', 'الزر']],
  ['headings', ['heading', 'headings', 'title', 'titles', 'عنوان', 'عناوين']],
  ['cards', ['card', 'cards', 'بطاقه', 'بطاقات', 'كرت', 'كروت']],
  ['images', ['image', 'images', 'صوره', 'صور']],
];

function elementActions(phrase: Phrase, project: Project, context: { activePageId: string; hasSelection: boolean }): AssistantAction[] | 'askTarget' {
  const page = project.pages.find((candidate) => candidate.id === context.activePageId);
  const group = firstMatch(phrase, TARGET_GROUPS);
  const pointsAtSelection = mentions(phrase, has.selected);
  const named = page?.elements.find((element) => element.name.trim().length > 2 && ` ${phrase.text} `.includes(` ${normalizeName(element.name)} `));
  const target = context.hasSelection && (pointsAtSelection || !group) ? 'selected' : (named?.name ?? group);

  if (mentions(phrase, VERBS.remove)) {
    const kind = firstMatch(phrase, SECTION_WORDS);
    const section = kind && page?.elements.find((element) => element.component === kind || (element.component === 'section' && SECTION_WORDS.some(([name, words]) => name === kind && words.some((word) => sameName(element.name, word)))));
    if (section) return [{ type: 'removeElement', target: section.name || section.component }];
    return target ? [{ type: 'removeElement', target }] : 'askTarget';
  }

  const color = parseColor(phrase.raw);
  if (color && target && (group || pointsAtSelection || named)) {
    const ink = mentions(phrase, ['text', 'font', 'نص', 'خط', 'كلام']);
    return [{ type: 'editElement', target, ...(ink ? { textColor: color } : { fill: color }) }];
  }

  const bigger = mentions(phrase, ['bigger', 'larger', 'enlarge', 'كبر', 'كبره', 'اكبر']);
  const smaller = mentions(phrase, ['smaller', 'shrink', 'صغر', 'صغره', 'اصغر']);
  if (bigger || smaller) return target ? [{ type: 'editElement', target, scaleText: bigger ? 1.25 : 0.8 }] : 'askTarget';

  const text = quoted(phrase.raw);
  if (text && mentions(phrase, ['text', 'write', 'say', 'نص', 'اكتب', 'كلام', ...VERBS.change])) return target ? [{ type: 'editElement', target, text }] : 'askTarget';

  if (mentions(phrase, LINK_WORDS) && target) {
    const destination = project.pages.find((candidate) => candidate !== page && ` ${phrase.text} `.includes(normalizeName(candidate.name)));
    if (destination) return [{ type: 'setBehavior', target, click: 'navigate', clickTarget: destination.name }];
  }
  return [];
}

export function understand(raw: string, project: Project, context: { activePageId: string; hasSelection: boolean }): Understanding {
  const phrase = readPhrase(raw);
  const { text } = phrase;
  if (!text) return { kind: 'unknown' };

  if (DRAWING.test(text)) return { kind: 'readDrawing' };

  const wantsRun = mentions(phrase, ['run', 'launch', 'preview', 'شغل', 'شغله', 'تشغيل', 'جرب', 'عاين', 'معاينه']);
  const wantsExport = mentions(phrase, ['export', 'download', 'html', 'صدر', 'تصدير', 'حمل', 'نزل']);
  const wantsPrompt = mentions(phrase, ['prompt', 'برومت', 'برومبت', 'بروميت']);
  const removing = mentions(phrase, VERBS.remove);
  const business = detectBusiness(phrase);
  const wantsSite = mentions(phrase, has.site) || mentions(phrase, ['landing page', 'صفحه هبوط']);
  const building = !removing && !mentions(phrase, VERBS.change) && mentions(phrase, VERBS.make) && (wantsSite || business !== null) && !mentions(phrase, has.section) && !(mentions(phrase, has.page) && !wantsSite) && !wantsExport;

  const actions: AssistantAction[] = [];

  if (building) {
    if (!business) return { kind: 'askBusiness' };
    const locale = mentions(phrase, ['english', 'انجليزي', 'بالانجليزي']) ? 'en' : mentions(phrase, ['arabic', 'عربي', 'بالعربي']) ? 'ar' : detectLocale(raw);
    actions.push(...buildActions(business, locale, namedAs(raw) ?? undefined, firstMatch(phrase, MOOD_WORDS) ?? undefined), ...themeActions(phrase, true));
  }

  const linking = mentions(phrase, LINK_WORDS);
  if (!building && !linking && mentions(phrase, has.page) && (removing || mentions(phrase, VERBS.add))) {
    const name = quoted(raw) ?? pageName(raw);
    if (name && removing) actions.push({ type: 'removePage', page: name });
    else if (name) actions.push(pageAction(name, siteLocale(project)));
  } else if (!building && !removing && mentions(phrase, VERBS.add)) {
    const kinds = SECTION_WORDS.filter(([, words]) => mentions(phrase, words)).map(([kind]) => kind);
    // "Services team section" style overlaps are rare; every named section is added.
    for (const kind of kinds) if (mentions(phrase, has.section) || !mentions(phrase, ['button', 'زر', 'color', 'لون'])) actions.push({ type: 'addSection', section: { kind } });
  }

  if (!building) {
    const siteName = /site name|rename (?:the )?site|name the site|اسم الموقع|سم الموقع|سمّ الموقع/i.test(raw) ? (quoted(raw) ?? namedAs(raw) ?? /(?:سمّ? الموقع|name the site)\s+(.+)$/iu.exec(raw)?.[1]?.trim()) : null;
    if (siteName) actions.push({ type: 'setSite', name: siteName });
    if (mentions(phrase, ['rtl', 'arabic', 'عربي', 'بالعربي']) && (wantsSite || mentions(phrase, VERBS.change))) actions.push({ type: 'setSite', language: 'ar' });
    else if (mentions(phrase, ['ltr', 'english', 'انجليزي']) && (wantsSite || mentions(phrase, VERBS.change))) actions.push({ type: 'setSite', language: 'en' });
  }

  const moveUp = mentions(phrase, ['move up', 'ارفع', 'فوق']);
  const moveDown = mentions(phrase, ['move down', 'نزل القسم', 'تحت']);
  if (actions.length === 0 && (moveUp || moveDown || (mentions(phrase, ['move']) && mentions(phrase, ['up', 'down'])))) {
    const kind = firstMatch(phrase, SECTION_WORDS);
    const page = project.pages.find((candidate) => candidate.id === context.activePageId);
    const words = SECTION_WORDS.find(([name]) => name === kind)?.[1] ?? [];
    const section = page?.elements.find((element) => (element.component === 'section' || element.component === 'hero') && (element.component === kind || words.some((word) => sameName(element.name, word))));
    const direction = moveUp || mentions(phrase, ['up']) ? 'up' : 'down';
    if (section) return { kind: 'actions', actions: [{ type: 'moveSection', section: section.name, direction }] };
    return context.hasSelection ? { kind: 'actions', actions: [{ type: 'moveSection', section: 'selected', direction }] } : { kind: 'askTarget' };
  }

  const aboutMotion = mentions(phrase, ['animate', 'animation', 'animations', 'motion', 'حركه', 'حركات', 'انيميشن', 'تحريك', 'حرك', 'متحرك']);
  const aboutMobile = !building && mentions(phrase, ['mobile', 'phone', 'responsive', 'جوال', 'الجوال', 'موبايل', 'متجاوب']) && !mentions(phrase, ['رقم']);
  if (actions.length === 0 && !aboutMotion && !aboutMobile) {
    const edits = elementActions(phrase, project, context);
    if (edits === 'askTarget') return { kind: 'askTarget' };
    actions.push(...edits);
    if (edits.length === 0) actions.push(...themeActions(phrase, false));
  }

  const wholeSite = mentions(phrase, has.whole) || mentions(phrase, has.site);
  if (aboutMotion) {
    const style = removing || mentions(phrase, ['بدون', 'without', 'stop', 'وقف']) ? 'none' : mentions(phrase, ['lively', 'strong', 'bold', 'حماسيه', 'قويه', 'كثير', 'حماسي', 'قوي']) ? 'lively' : 'subtle';
    actions.push({ type: 'animatePage', style, wholeSite });
  }
  if (aboutMobile) actions.push({ type: 'arrangeMobile', wholeSite });
  if (mentions(phrase, ['issues', 'problems', 'مشاكل', 'اخطاء', ...(aboutMobile ? [] : ['fix', 'repair', 'improve', 'صلح', 'اصلح', 'صلحه', 'تصليح', 'حسن'])])) actions.push({ type: 'fixIssues' });

  if (actions.length > 0 && !(wantsRun || wantsExport || wantsPrompt)) return finish(actions, building, business, project);
  if (wantsExport) actions.push({ type: 'open', what: 'export' });
  else if (wantsPrompt) actions.push({ type: 'open', what: 'prompt' });
  else if (wantsRun) actions.push({ type: 'open', what: 'run' });
  else if (mentions(phrase, ['check', 'review', 'audit', 'افحص', 'فحص', 'راجع', 'قيم'])) actions.push({ type: 'open', what: 'check' });
  else if (mentions(phrase, ['model', 'ollama', 'api key', 'نموذج', 'اولاما', 'مفتاح'])) actions.push({ type: 'open', what: 'model' });
  if (actions.length > 0) return finish(actions, building, business, project);

  if (mentions(phrase, ['who are you', 'your name', 'من انت', 'مين انت', 'وش اسمك', 'اسمك'])) return { kind: 'identity' };
  if (mentions(phrase, ['help', 'what can you do', 'ساعدني', 'مساعده', 'وش تقدر', 'وش تسوي', 'ايش تقدر', 'كيف استخدم'])) return { kind: 'help' };
  if (mentions(phrase, ['thanks', 'thank', 'great', 'perfect', 'شكرا', 'مشكور', 'يعطيك العافيه', 'ممتاز', 'حلو', 'كفو', 'رهيب'])) return { kind: 'thanks' };
  if (mentions(phrase, ['hi', 'hello', 'hey', 'هلا', 'مرحبا', 'اهلا', 'السلام عليكم', 'سلام', 'هاي'])) return { kind: 'greeting' };
  return { kind: 'unknown' };
}

function finish(actions: AssistantAction[], building: boolean, business: BusinessType | null, project: Project): Understanding {
  const hasWork = project.pages.some((page) => page.elements.length > 0 || hasSketch(page));
  return building && business && hasWork ? { kind: 'confirmBuild', type: business, actions } : { kind: 'actions', actions };
}

export function buildActions(type: BusinessType, locale: SiteLocale, name?: string, mood?: Mood): AssistantAction[] {
  const plan = planSite(type, locale);
  return [{ type: 'buildSite', name: name ?? plan.name, language: locale, mood: mood ?? plan.mood, pages: plan.pages }];
}

function pageAction(name: string, locale: SiteLocale): AssistantAction {
  const kind = firstMatch(readPhrase(name), SECTION_WORDS);
  const body: SectionKind = kind && kind !== 'navbar' && kind !== 'footer' ? kind : 'features';
  const title = kind === null ? name : undefined;
  return { type: 'addPage', name: name.slice(0, 200) || siteWords(locale).home, sections: [{ kind: body, title }] };
}
