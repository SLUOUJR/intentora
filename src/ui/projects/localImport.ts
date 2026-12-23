import { createRemoteProject } from '../../api/projects';
import { loadCurrentProject } from '../../persistence/db';

const IMPORTED_KEY = 'intentora.localImported';

// Projects from before accounts lived only in this browser's IndexedDB. They are
// copied to the server once per browser and account; the local copy is kept.
export async function importLocalProject(userId: string): Promise<boolean> {
  const marker = `${IMPORTED_KEY}.${userId}`;
  try {
    if (localStorage.getItem(marker)) return false;
  } catch {
    return false;
  }
  const local = await loadCurrentProject().catch(() => null);
  if (local) await createRemoteProject(local);
  localStorage.setItem(marker, new Date().toISOString());
  return local !== null;
}
