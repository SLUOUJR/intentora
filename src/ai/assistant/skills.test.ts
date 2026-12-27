import { describe, expect, it } from 'vitest';
import { createElement, createProject } from '../../model/factory';
import { createSampleProject } from '../../model/sample';
import type { AssistantAction } from './actions';
import { understand } from './skills';

type Expected = Partial<Record<string, unknown>> & { type: AssistantAction['type'] };

function actionsFor(text: string, { selected = false, project = createSampleProject() } = {}) {
  const page = project.pages[0]!;
  const result = understand(text, project, { activePageId: page.id, hasSelection: selected });
  return { result, actions: result.kind === 'actions' || result.kind === 'confirmBuild' ? result.actions : [] };
}

// Requests written the way people type them, in English and everyday Arabic.
const REQUESTS: [string, Expected[]][] = [
  ['Add a testimonials section', [{ type: 'addSection', section: { kind: 'testimonials' } }]],
  ['add pricing and faq', [{ type: 'addSection', section: { kind: 'pricing' } }, { type: 'addSection', section: { kind: 'faq' } }]],
  ['ضيف قسم آراء العملاء', [{ type: 'addSection', section: { kind: 'testimonials' } }]],
  ['حط أسئلة شائعة', [{ type: 'addSection', section: { kind: 'faq' } }]],
  ['أبغى قسم الأسعار', [{ type: 'addSection', section: { kind: 'pricing' } }]],
  ['زود معرض صور وفريق العمل', [{ type: 'addSection', section: { kind: 'gallery' } }, { type: 'addSection', section: { kind: 'team' } }]],
  ['Add a page for booking', [{ type: 'addPage', name: 'Booking' }]],
  ['add an about page', [{ type: 'addPage', name: 'About' }]],
  ['ضيف صفحة تواصل معنا', [{ type: 'addPage', name: 'تواصل معنا' }]],
  ['سوي صفحة المدونة', [{ type: 'addPage', name: 'المدونة' }]],
  ['delete the menu page', [{ type: 'removePage', page: 'Menu' }]],
  ['احذف صفحة Menu', [{ type: 'removePage', page: 'Menu' }]],
  ['make it dark', [{ type: 'setTheme', mood: 'midnight' }]],
  ['خل الألوان فخمة', [{ type: 'setTheme', mood: 'luxury' }]],
  ['غير الثيم إلى هيلغرامي', [{ type: 'setTheme', mood: 'holographic' }]],
  ['change the main color to blue', [{ type: 'setTheme', primary: '#3b82f6' }]],
  ['غير اللون الأساسي إلى أخضر', [{ type: 'setTheme', primary: '#22a565' }]],
  ['خل الخلفية بيضا', [{ type: 'setTheme', background: '#ffffff' }]],
  ['set the background to #101820', [{ type: 'setTheme', background: '#101820' }]],
  ['خل الأزرار حمرا', [{ type: 'editElement', target: 'buttons', fill: '#e5484d' }]],
  ['make the buttons orange', [{ type: 'editElement', target: 'buttons', fill: '#f97316' }]],
  ['كبر العناوين', [{ type: 'editElement', target: 'headings', scaleText: 1.25 }]],
  ['add animations', [{ type: 'animatePage', style: 'subtle' }]],
  ['ضيف حركات حماسية لكل الموقع', [{ type: 'animatePage', style: 'lively', wholeSite: true }]],
  ['شيل الحركات', [{ type: 'animatePage', style: 'none' }]],
  ['رتب نسخة الجوال', [{ type: 'arrangeMobile' }]],
  ['fix the mobile layout', [{ type: 'arrangeMobile' }]],
  ['صلح المشاكل', [{ type: 'fixIssues' }]],
  ['fix all issues', [{ type: 'fixIssues' }]],
  ['شغل الموقع', [{ type: 'open', what: 'run' }]],
  ['run the site', [{ type: 'open', what: 'run' }]],
  ['صدر الموقع html', [{ type: 'open', what: 'export' }]],
  ['ولد البرومت', [{ type: 'open', what: 'prompt' }]],
  ['غير الموقع للعربي', [{ type: 'setSite', language: 'ar' }]],
  ['سم الموقع نجمة', [{ type: 'setSite', name: 'نجمة' }]],
];

describe('understand', () => {
  it.each(REQUESTS)('%s', (text, expected) => {
    const { actions } = actionsFor(text);
    expect(actions).toHaveLength(expected.length);
    for (const [index, action] of expected.entries()) expect(actions[index]).toMatchObject(action);
  });

  it.each([
    ['سو لي موقع مطعم اسمه بيت الشواء بألوان فخمة', 'restaurant', 'بيت الشواء', 'luxury', 'ar'],
    ['ابغى متجر عطور', 'perfume', 'دار العطور', 'luxury', 'ar'],
    ['ابن لي موقع لمقهى قهوة مختصة', 'cafe', 'بيت القهوة', 'warm', 'ar'],
    ['سو موقع كوفي', 'cafe', 'بيت القهوة', 'warm', 'ar'],
    ['ابغى موقع محمصة', 'cafe', 'بيت القهوة', 'warm', 'ar'],
    ['build a site for my coffee shop', 'cafe', 'The Coffee House', 'warm', 'en'],
    ['سو لي موقع حلويات', 'bakery', 'المخبز', 'warm', 'ar'],
    ['صمم موقع لمحل ورد', 'flowers', 'محل الورد', 'nature', 'ar'],
    ['ابي متجر عبايات', 'fashion', 'البوتيك', 'minimal', 'ar'],
    ['سو موقع نادي رياضي', 'gym', 'النادي الرياضي', 'energetic', 'ar'],
    ['ابغى موقع صالون حلاقة', 'salon', 'الصالون', 'calm', 'ar'],
    ['سو موقع عقارات', 'realEstate', 'دار العقار', 'minimal', 'ar'],
    ['ابغى موقع للعبة', 'game', 'اللعبة', 'energetic', 'ar'],
    ['سو موقع لمصور', 'photographer', 'عدستي', 'midnight', 'ar'],
    ['ابغى متجر', 'store', 'متجري', 'minimal', 'ar'],
    ['build a site for a café', 'cafe', 'The Coffee House', 'warm', 'en'],
    ['ابغى متجر العاب', 'store', 'متجري', 'minimal', 'ar'],
    ['سو موقع عيادة تجميل', 'clinic', 'مركز العناية', 'calm', 'ar'],
    ['Build a portfolio site called Noor Studio with a calm look', 'portfolio', 'Noor Studio', 'calm', 'en'],
    ['صمم موقع لعيادة أسنان بالانجليزي', 'clinic', 'Care Center', 'calm', 'en'],
    ['create a landing page for my app', 'app', 'My App', 'holographic', 'en'],
  ])('plans a site: %s', (text, type, name, mood, language) => {
    const { result, actions } = actionsFor(text);
    expect(result).toMatchObject({ kind: 'confirmBuild', type });
    expect(actions[0]).toMatchObject({ type: 'buildSite', name, mood, language });
  });

  it('builds without asking when the project is still empty', () => {
    expect(actionsFor('سو موقع مقهى', { project: createProject('Untitled project') }).result.kind).toBe('actions');
  });

  it('asks for the missing piece instead of guessing', () => {
    expect(actionsFor('سو لي موقع').result.kind).toBe('askBusiness');
    expect(actionsFor('make it bigger').result.kind).toBe('askTarget');
    expect(actionsFor('احذف').result.kind).toBe('askTarget');
  });

  it('edits the selected element when the request points at it', () => {
    expect(actionsFor('خل هذا أزرق', { selected: true }).actions).toEqual([{ type: 'editElement', target: 'selected', fill: '#3b82f6' }]);
    expect(actionsFor('غير النص إلى "احجز الآن"', { selected: true }).actions).toEqual([{ type: 'editElement', target: 'selected', text: 'احجز الآن' }]);
    expect(actionsFor('make it bigger', { selected: true }).actions).toEqual([{ type: 'editElement', target: 'selected', scaleText: 1.25 }]);
  });

  it('links an element to a page by name', () => {
    const project = createSampleProject();
    const button = createElement('rect', { x: 0, y: 0, width: 10, height: 10 }, 'desktop', project.tokens);
    button.name = 'Order button';
    project.pages[0]!.elements.push(button);
    expect(actionsFor('make the order button open the menu page', { project }).actions).toEqual([{ type: 'setBehavior', target: 'Order button', click: 'navigate', clickTarget: 'Menu' }]);
  });

  it('answers small talk and admits what it does not understand', () => {
    expect(actionsFor('السلام عليكم').result.kind).toBe('greeting');
    expect(actionsFor('وش تقدر تسوي؟').result.kind).toBe('help');
    expect(actionsFor('يعطيك العافية').result.kind).toBe('thanks');
    expect(actionsFor('وش اسمك').result.kind).toBe('identity');
    for (const request of ['Read my drawing', 'اقرأ رسمي', 'اشرح لي الرسمة', 'وش رسمت']) expect(actionsFor(request).result.kind).toBe('readDrawing');
    expect(actionsFor('what is the capital of France').result.kind).toBe('unknown');
  });
});
