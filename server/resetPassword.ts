import { createInterface } from 'node:readline/promises';
import { passwordSchema } from './context.js';
import { readConfig } from './config.js';
import { openDatabase } from './db.js';
import { hashPassword } from './passwords.js';
import { deleteUserSessions } from './sessions.js';
import { clearTwoFactor } from './twoFactor.js';

// Recovery for the owner of the computer: whoever can run this can already read the database file.
const db = openDatabase(readConfig().dataDir);
const users = db.prepare("SELECT id, username FROM users WHERE role = 'owner'").all() as unknown as { id: string; username: string }[];
const prompt = createInterface({ input: process.stdin, output: process.stdout });

try {
  const [owner] = users;
  if (!owner) {
    console.log('There is no account yet. Open Intentora in the browser to create one.');
  } else {
    const password = passwordSchema.safeParse(await prompt.question(`New password for ${owner.username} (at least 10 characters): `));
    if (password.success) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(password.data), owner.id);
      clearTwoFactor(db, owner.id);
      deleteUserSessions(db, owner.id);
      console.log('Password changed and two-step sign-in turned off. Every device must sign in again.');
    } else {
      console.error('The password must be 10 to 256 characters. Nothing was changed.');
      process.exitCode = 1;
    }
  }
} finally {
  prompt.close();
  db.close();
}
