import Dexie, { type EntityTable } from 'dexie';
import { projectSchema, type Project } from '../model/schema';

interface StoredProject {
  slot: string;
  project: Project;
}

const CURRENT_SLOT = 'current';

const db = new Dexie('intentora') as Dexie & { projects: EntityTable<StoredProject, 'slot'> };
db.version(1).stores({ projects: 'slot' });

export async function loadCurrentProject(): Promise<Project | null> {
  const record = await db.projects.get(CURRENT_SLOT);
  if (!record) return null;
  // Stored data is re-validated because it may come from an older or tampered build.
  const parsed = projectSchema.safeParse(record.project);
  return parsed.success ? parsed.data : null;
}

export async function saveCurrentProject(project: Project): Promise<void> {
  await db.projects.put({ slot: CURRENT_SLOT, project });
}
