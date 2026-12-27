import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Armazenamento em SQLite usando o módulo nativo node:sqlite (Node 22+/26).
 * Tabelas: users, sessions, user_state.
 */
export async function createSqliteStorage(file) {
  const filePath = file.endsWith('.json') ? file.replace(/\.json$/, '.sqlite') : file;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      revision INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  const q = {
    userByEmail: db.prepare('SELECT id, email, password_hash AS passwordHash, created_at AS createdAt FROM users WHERE email = ?'),
    userById: db.prepare('SELECT id, email, password_hash AS passwordHash, created_at AS createdAt FROM users WHERE id = ?'),
    insertUser: db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)'),
    insertSession: db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)'),
    sessionById: db.prepare('SELECT id, user_id AS userId, expires_at AS expiresAt FROM sessions WHERE id = ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
    pruneSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    stateByUser: db.prepare('SELECT state_json AS stateJson, revision, updated_at AS updatedAt FROM user_state WHERE user_id = ?'),
    upsertState: db.prepare(`
      INSERT INTO user_state (user_id, state_json, revision, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, revision = excluded.revision, updated_at = excluded.updated_at
    `)
  };

  return {
    kind: 'sqlite',
    async findUserByEmail(email) {
      return q.userByEmail.get(email) || null;
    },
    async findUserById(id) {
      return q.userById.get(id) || null;
    },
    async createUser(user) {
      q.insertUser.run(user.id, user.email, user.passwordHash, user.createdAt);
      return user;
    },
    async createSession(session) {
      q.pruneSessions.run(Date.now());
      q.insertSession.run(session.id, session.userId, session.expiresAt);
      return session;
    },
    async findSession(id) {
      const row = q.sessionById.get(id);
      if (!row) return null;
      if (row.expiresAt <= Date.now()) {
        q.deleteSession.run(id);
        return null;
      }
      return row;
    },
    async deleteSession(id) {
      q.deleteSession.run(id);
    },
    async getState(userId) {
      const row = q.stateByUser.get(userId);
      if (!row) return null;
      let state = null;
      try {
        state = JSON.parse(row.stateJson);
      } catch {
        state = null;
      }
      return { state, revision: row.revision, updatedAt: row.updatedAt };
    },
    async putState(userId, state, revision, updatedAt) {
      q.upsertState.run(userId, JSON.stringify(state), revision, updatedAt);
      return { state, revision, updatedAt };
    },
    async close() {
      try {
        db.close();
      } catch {
        /* ignora */
      }
    }
  };
}
