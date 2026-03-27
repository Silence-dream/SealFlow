import { randomUUID } from 'node:crypto';
import { validateConfig } from '../config/load-config.js';
import { MetadataStore } from '../session/MetadataStore.js';

export class OrchestratorService {
  constructor(metadataStore = new MetadataStore(), repoRoot = process.cwd()) {
    this.metadataStore = metadataStore;
    this.repoRoot = repoRoot;
  }

  async init() {
    await this.metadataStore.ensureLayout();
    return {
      ok: true,
      runtimeRoot: this.metadataStore.sealflowRoot,
      compatibility: {
        claudeSettingsPath: `${this.repoRoot}/.claude/settings.json`,
        metadataUpdaterPath: `${this.repoRoot}/.claude/metadata-updater.sh`,
      },
      orchestratorRole: 'coordinator-only',
    };
  }

  async validate(configPath) {
    return validateConfig(configPath);
  }

  async spawn(issueId, runtime) {
    if (!issueId) {
      throw new Error('spawn requires <issue-id>');
    }

    const validated = await this.validate();
    if (!validated.ok || !validated.config) {
      throw new Error(`config validate failed: ${validated.reason}`);
    }

    const sessionId = `${validated.config.projects.SealFlow.sessionPrefix}-${issueId}-${randomUUID().slice(0, 8)}`;
    const metadata = this.buildSessionMetadata(validated.config, issueId, sessionId, runtime);

    await this.metadataStore.save(metadata, {
      type: 'session.spawned',
      actor: 'orchestrator',
      timestamp: metadata.createdAt,
      directCodeMutation: false,
    });

    return {
      ok: true,
      sessionId,
      metadata,
    };
  }

  async start(sessionId) {
    if (!sessionId) {
      throw new Error('start requires <session-id>');
    }

    const metadata = await this.metadataStore.updateStatus(sessionId, 'running', 'session.started');
    return {
      ok: true,
      sessionId,
      metadata,
      nextAction: 'delegate implementation work to the worker agent',
    };
  }

  async status(sessionId) {
    if (!sessionId) {
      return {
        ok: true,
        sessions: await this.metadataStore.list(),
        sessionsRoot: this.metadataStore.sessionsRoot,
        eventsRoot: this.metadataStore.eventsRoot,
        snapshotsRoot: this.metadataStore.snapshotsRoot,
        locksRoot: this.metadataStore.locksRoot,
      };
    }

    const metadata = await this.metadataStore.load(sessionId);
    if (!metadata) {
      throw new Error(`Unknown session: ${sessionId}`);
    }

    return {
      ok: true,
      session: metadata,
    };
  }

  buildSessionMetadata(config, issueId, sessionId, runtime) {
    return {
      sessionId,
      issueId,
      project: config.projects.SealFlow.name,
      repo: config.projects.SealFlow.repo,
      workspacePath: config.projects.SealFlow.path,
      defaultBranch: config.projects.SealFlow.defaultBranch,
      status: 'spawned',
      orchestrator: {
        role: 'coordinator',
        directCodeMutation: false,
      },
      worker: {
        agent: config.defaults.agent,
        runtime: runtime ?? config.defaults.runtime,
        workspace: config.defaults.workspace,
        branch: `feat/${issueId}`,
      },
      compatibility: {
        claudeSettingsPath: `${this.repoRoot}/.claude/settings.json`,
        metadataUpdaterPath: `${this.repoRoot}/.claude/metadata-updater.sh`,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}
