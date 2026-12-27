import fs from 'node:fs';
import path from 'node:path';

/**
 * Armazenamento em arquivo JSON (usado como fallback quando node:sqlite não existe,
 * por exemplo em ambientes de desenvolvimento com Node 20).
 */
export async function createJsonStorage(file) {
  const filePath = file.endsWith('.json') ? file : `${file.replace(/\.[^.]+$/, '')}.json`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  /** @type {{users: any[], sessions: any[], states: Record<string, any>}} */
  let data = { users: [], sessions: [], states: {} };
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      data = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        states: parsed.states && typeof parsed.states === 'object' ? parsed.states : {}
      };
    }
  } catch {
    data = { users: [], sessions: [], states: {} };
  }

  let flushTimer = null;
  function persist() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      try {
        const tmp = `${filePath}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(data));
        fs.renameSync(tmp, filePath);
      } catch (err) {
        console.error('[fenix] falha ao gravar banco JSON:', err.message);
      }
    }, 15);
  }

  return {
    kind: 'json',
    async findUserByEmail(email) {
      return data.users.find((u) => u.email === email) || null;
    },
    async findUserById(id) {
      return data.users.find((u) => u.id === id) || null;
    },
    async createUser(user) {
      data.users.push(user);
      persist();
      return user;
    },
    async createSession(session) {
      data.sessions = data.sessions.filter((s) => s.expiresAt > Date.now());
      data.sessions.push(session);
      persist();
      return session;
    },
    async findSession(id) {
      const s = data.sessions.find((x) => x.id === id);
      if (!s) return null;
      if (s.expiresAt <= Date.now()) {
        data.sessions = data.sessions.filter((x) => x.id !== id);
        persist();
        return null;
      }
      return s;
    },
    async deleteSession(id) {
      data.sessions = data.sessions.filter((x) => x.id !== id);
      persist();
    },
    async getState(userId) {
      return data.states[userId] || null;
    },
    async putState(userId, state, revision, updatedAt) {
      data.states[userId] = { state, revision, updatedAt };
      persist();
      return data.states[userId];
    },
    async close() {
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = null;
      try {
        fs.writeFileSync(filePath, JSON.stringify(data));
      } catch {
        /* ignora falha de flush no encerramento */
      }
    }
  };
}
