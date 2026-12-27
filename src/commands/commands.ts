import type { MessageKey } from '../i18n';
import { nextLocale, useLocaleStore } from '../i18n';
import { downloadText, projectFileName, serializeProject } from '../persistence/projectFile';
import { navigate } from '../router';
import { useEditor, type Tool } from '../store/projectStore';
import { useUi } from '../store/uiStore';

export type CommandGroup = 'tools' | 'edit' | 'view' | 'studio' | 'project';

export interface Command {
  id: string;
  label: MessageKey;
  group: CommandGroup;
  shortcut: string;
  worksInPreview?: boolean;
  run: () => void;
}

const editor = () => useEditor.getState();
const ui = () => useUi.getState();
const pickTool = (tool: Tool) => () => editor().setTool(tool);

function selectAll(): void {
  const { project, activePageId, viewport, select } = editor();
  const page = project.pages.find((candidate) => candidate.id === activePageId);
  select(page?.elements.filter((element) => element.frames[viewport]).map((element) => element.id) ?? []);
}

export const COMMANDS: readonly Command[] = [
  { id: 'tool.select', label: 'command.toolSelect', group: 'tools', shortcut: 'v', run: pickTool('select') },
  { id: 'tool.rect', label: 'command.toolRect', group: 'tools', shortcut: 'r', run: pickTool('rect') },
  { id: 'tool.circle', label: 'command.toolCircle', group: 'tools', shortcut: 'o', run: pickTool('circle') },
  { id: 'tool.text', label: 'command.toolText', group: 'tools', shortcut: 't', run: pickTool('text') },
  { id: 'tool.image', label: 'command.toolImage', group: 'tools', shortcut: 'i', run: pickTool('image') },
  { id: 'tool.line', label: 'command.toolLine', group: 'tools', shortcut: 'l', run: pickTool('line') },
  { id: 'tool.pen', label: 'command.toolPen', group: 'tools', shortcut: 'shift+p', run: pickTool('pen') },
  { id: 'tool.note', label: 'command.toolNote', group: 'tools', shortcut: 'n', run: pickTool('note') },
  { id: 'tool.eraser', label: 'command.toolEraser', group: 'tools', shortcut: 'e', run: pickTool('eraser') },
  { id: 'edit.undo', label: 'command.undo', group: 'edit', shortcut: 'mod+z', run: () => editor().undo() },
  { id: 'edit.redo', label: 'command.redo', group: 'edit', shortcut: 'mod+shift+z', run: () => editor().redo() },
  { id: 'edit.copy', label: 'command.copy', group: 'edit', shortcut: 'mod+c', run: () => editor().copySelected() },
  { id: 'edit.cut', label: 'command.cut', group: 'edit', shortcut: 'mod+x', run: () => editor().cutSelected() },
  { id: 'edit.paste', label: 'command.paste', group: 'edit', shortcut: 'mod+v', run: () => editor().paste() },
  { id: 'edit.front', label: 'arrange.front', group: 'edit', shortcut: 'mod+]', run: () => editor().stackSelected('front') },
  { id: 'edit.back', label: 'arrange.back', group: 'edit', shortcut: 'mod+[', run: () => editor().stackSelected('back') },
  { id: 'edit.duplicate', label: 'command.duplicate', group: 'edit', shortcut: 'mod+d', run: () => editor().duplicateSelected() },
  { id: 'edit.group', label: 'command.group', group: 'edit', shortcut: 'mod+g', run: () => editor().groupSelected() },
  { id: 'edit.ungroup', label: 'command.ungroup', group: 'edit', shortcut: 'mod+shift+g', run: () => editor().ungroupSelected() },
  { id: 'edit.selectAll', label: 'command.selectAll', group: 'edit', shortcut: 'mod+a', run: selectAll },
  { id: 'edit.delete', label: 'command.delete', group: 'edit', shortcut: 'delete', run: () => editor().deleteSelected() },
  { id: 'view.commands', label: 'command.commands', group: 'view', shortcut: 'mod+k', worksInPreview: true, run: () => ui().open('commands') },
  { id: 'view.preview', label: 'command.preview', group: 'view', shortcut: 'p', worksInPreview: true, run: () => ui().setPreviewing(!ui().previewing) },
  { id: 'view.viewport', label: 'command.viewport', group: 'view', shortcut: 'd', run: () => editor().setViewport(editor().viewport === 'desktop' ? 'mobile' : 'desktop') },
  {
    id: 'view.language',
    label: 'command.language',
    group: 'view',
    shortcut: '',
    run: () => {
      const { locale, setLocale } = useLocaleStore.getState();
      setLocale(nextLocale(locale));
    },
  },
  { id: 'view.settings', label: 'settings.title', group: 'view', shortcut: 'mod+,', run: () => ui().open('settings') },
  { id: 'view.guide', label: 'command.guide', group: 'view', shortcut: '', run: () => ui().setTouring(true) },
  { id: 'studio.blocks', label: 'studio.blocks', group: 'studio', shortcut: 'b', run: () => ui().openStudio('blocks') },
  { id: 'studio.motion', label: 'studio.motion', group: 'studio', shortcut: 'm', run: () => ui().openStudio('motion') },
  { id: 'studio.colors', label: 'studio.colors', group: 'studio', shortcut: 'c', run: () => ui().openStudio('colors') },
  { id: 'studio.mirror', label: 'studio.mirror', group: 'studio', shortcut: '', run: () => ui().openStudio('mirror') },
  { id: 'studio.versions', label: 'studio.versions', group: 'studio', shortcut: 'h', run: () => ui().openStudio('versions') },
  { id: 'project.generate', label: 'topbar.generate', group: 'project', shortcut: 'mod+enter', run: () => ui().open('prompt') },
  { id: 'project.build', label: 'build.title', group: 'project', shortcut: '', run: () => ui().open('build') },
  { id: 'project.check', label: 'check.title', group: 'project', shortcut: '', run: () => ui().open('check') },
  { id: 'project.ai', label: 'command.ai', group: 'project', shortcut: '', run: () => ui().open('ai') },
  {
    id: 'project.export',
    label: 'command.export',
    group: 'project',
    shortcut: '',
    run: () => downloadText(projectFileName(editor().project), serializeProject(editor().project), 'application/json'),
  },
  { id: 'project.all', label: 'projects.back', group: 'project', shortcut: '', run: () => navigate({ name: 'projects' }) },
];

export function shortcutFor(command: Command, overrides: Record<string, string>): string {
  return overrides[command.id] ?? command.shortcut;
}

export function commandForShortcut(shortcut: string, overrides: Record<string, string>): Command | undefined {
  return COMMANDS.find((command) => shortcutFor(command, overrides) === shortcut);
}

