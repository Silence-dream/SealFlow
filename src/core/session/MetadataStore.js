import path from 'node:path';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

export class MetadataStore {
  constructor(repoRoot = process.cwd()) {
    this.repoRoot = repoRoot;
  }

  get sealflowRoot() {
    return path.join(this.repoRoot, '.sealflow');
  }

  get sessionsRoot() {
    return path.join(this.sealflowRoot, 'sessions');
  }

  get eventsRoot() {
    return path.join(this.sealflowRoot, 'events');
  }

  get snapshotsRoot() {
    return path.join(this.sealflowRoot, 'snapshots');
  }

  get locksRoot() {
    return path.join(this.sealflowRoot, 'locks');
  }

  async ensureLayout() {
    await mkdir(this.sessionsRoot, { recursive: true });
    await mkdir(this.eventsRoot, { recursive: true });
    await mkdir(this.snapshotsRoot, { recursive: true });
    await mkdir(this.locksRoot, { recursive: true });
  }

  getSessionDir(sessionId) {
    return path.join(this.sessionsRoot, sessionId);
  }

  getMetadataPath(sessionId) {
    return path.join(this.getSessionDir(sessionId), 'metadata.json');
  }

  getEventsPath(sessionId) {
    return path.join(this.getSessionDir(sessionId), 'events.ndjson');
  }

  async save(metadata, initialEvent) {
    await this.ensureLayout();
    await mkdir(this.getSessionDir(metadata.sessionId), { recursive: true });
    await writeFile(this.getMetadataPath(metadata.sessionId), `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');

    if (initialEvent) {
      await this.appendEvent(metadata.sessionId, initialEvent);
    }
  }

  async load(sessionId) {
    try {
      const content = await readFile(this.getMetadataPath(sessionId), 'utf8');
      return JSON.parse(content);
    } catch {
      return null;
    }
  }

  async list() {
    try {
      const sessionIds = await readdir(this.sessionsRoot);
      const sessions = [];
      for (const sessionId of sessionIds) {
        const metadata = await this.load(sessionId);
        if (metadata) {
          sessions.push({
            sessionId: metadata.sessionId,
            issueId: metadata.issueId,
            status: metadata.status,
            branch: metadata.worker?.branch ?? null,
            updatedAt: metadata.updatedAt,
          });
        }
      }
      return sessions;
    } catch {
      return [];
    }
  }

  async updateStatus(sessionId, status, eventType) {
    const metadata = await this.load(sessionId);
    if (!metadata) {
      throw new Error(`Unknown session: ${sessionId}`);
    }

    metadata.status = status;
    metadata.updatedAt = new Date().toISOString();
    await writeFile(this.getMetadataPath(sessionId), `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
    await this.appendEvent(sessionId, {
      type: eventType,
      sessionId,
      status,
      timestamp: metadata.updatedAt,
    });
    return metadata;
  }

  async appendEvent(sessionId, event) {
    await mkdir(this.getSessionDir(sessionId), { recursive: true });
    await writeFile(this.getEventsPath(sessionId), `${JSON.stringify(event)}\n`, {
      encoding: 'utf8',
      flag: 'a',
    });
  }
}
