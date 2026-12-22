import { beforeEach, describe, expect, it } from 'vitest';
import { createSampleProject } from '../model/sample';
import { findPage, useEditor } from './projectStore';

const state = () => useEditor.getState();
const page = () => findPage(state().project, state().activePageId);

describe('editor store', () => {
  beforeEach(() => state().loadProject(createSampleProject()));

  it('adds an element on both viewports and selects it', () => {
    const before = page().elements.length;
    state().addElement('rect', { x: 10, y: 10, width: 100, height: 40 });
    const added = page().elements.at(-1)!;
    expect(page().elements).toHaveLength(before + 1);
    expect(added.frames.desktop).toEqual({ x: 10, y: 10, width: 100, height: 40 });
    expect(added.frames.mobile).not.toBeNull();
    expect(state().selectedIds).toEqual([added.id]);
    expect(state().tool).toBe('select');
  });

  it('undoes and redoes edits', () => {
    const count = page().elements.length;
    state().addElement('text', { x: 0, y: 0, width: 100, height: 40 });
    state().undo();
    expect(page().elements).toHaveLength(count);
    state().redo();
    expect(page().elements).toHaveLength(count + 1);
  });

  it('coalesces rapid edits with the same key into one undo step', () => {
    const id = page().elements[0]!.id;
    for (const name of ['N', 'Na', 'Nav']) state().updateElement(id, (el) => void (el.name = name), 'name');
    expect(state().history.past).toHaveLength(1);
    state().undo();
    expect(page().elements[0]!.name).toBe('Main navigation');
  });

  it('selects whole groups and moves them together', () => {
    const [a, b] = page().elements;
    state().select([a!.id, b!.id]);
    state().groupSelected();
    state().select([a!.id]);
    expect(state().selectedIds.sort()).toEqual([a!.id, b!.id].sort());
    const beforeY = page().elements[1]!.frames.desktop!.y;
    state().moveElements(state().selectedIds, 0, 10);
    expect(page().elements[1]!.frames.desktop!.y).toBe(beforeY + 10);
  });

  it('duplicates with fresh ids and an offset', () => {
    const original = page().elements[3]!;
    state().select([original.id]);
    state().duplicateSelected();
    const copy = page().elements.at(-1)!;
    expect(copy.id).not.toBe(original.id);
    expect(copy.frames.desktop!.x).toBe(original.frames.desktop!.x + 24);
  });

  it('hides and restores an element per viewport', () => {
    const id = page().elements[4]!.id;
    state().setVisibility(id, 'mobile', false);
    expect(page().elements[4]!.frames.mobile).toBeNull();
    state().setVisibility(id, 'mobile', true);
    expect(page().elements[4]!.frames.mobile).not.toBeNull();
  });

  it('clears navigation targets when a page is deleted', () => {
    const menuId = state().project.pages[1]!.id;
    state().deletePage(menuId);
    expect(state().project.pages).toHaveLength(1);
    const button = page().elements.find((el) => el.name === 'See the menu')!;
    expect(button.behavior.click.targetPageId).toBeNull();
  });

  it('never deletes the last page', () => {
    state().deletePage(state().project.pages[1]!.id);
    state().deletePage(state().project.pages[0]!.id);
    expect(state().project.pages).toHaveLength(1);
  });

  it('gives new pages unique routes', () => {
    state().addPage('Menu');
    expect(state().project.pages.at(-1)!.path).toBe('/menu-2');
  });

  it('stops a move at the edge of the site', () => {
    const promo = page().elements.find((element) => element.name === 'First-order promo')!;
    state().moveElements([promo.id], 5000, 0);
    const moved = page().elements.find((element) => element.id === promo.id)!.frames.desktop!;
    expect(moved.x + moved.width).toBe(1440);
  });

  it('keeps mobile in step with desktop until mobile is edited', () => {
    const footer = () => page().elements.find((element) => element.name === 'Footer')!;
    const before = footer().frames.mobile!.y;
    const section = page().elements.find((element) => element.name === 'Why Lumen')!;
    state().updateElement(section.id, (element) => void (element.frames.mobile = null));
    expect(footer().frames.mobile!.y).toBeLessThan(before);

    state().setViewport('mobile');
    state().moveElements([footer().id], 0, 40);
    expect(page().mobileLayout).toBe('custom');
    const custom = footer().frames.mobile!.y;
    state().setViewport('desktop');
    state().moveElements([section.id], 0, 10);
    expect(footer().frames.mobile!.y).toBe(custom);

    state().matchDesktop();
    expect(page().mobileLayout).toBe('auto');
    expect(footer().frames.mobile!.y).not.toBe(custom);
  });
});
