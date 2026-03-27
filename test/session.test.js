import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MetadataStore } from '../src/core/session/MetadataStore.js';
import { OrchestratorService } from '../src/core/orchestrator/OrchestratorService.js';

test('MetadataStore ensures .sealflow runtime directories', async () => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'sealflow-'));
  const store = new MetadataStore(repoRoot);

  await store.ensureLayout();

  assert.ok(store.sessionsRoot.endsWith('/.sealflow/sessions'));
  assert.ok(store.eventsRoot.endsWith('/.sealflow/events'));
  assert.ok(store.snapshotsRoot.endsWith('/.sealflow/snapshots'));
  assert.ok(store.locksRoot.endsWith('/.sealflow/locks'));
});

test('OrchestratorService can read agent-orchestrator.yaml and spawn session metadata', async () => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'sealflow-'));
  const configPath = path.join(repoRoot, 'agent-orchestrator.yaml');
  await writeFile(configPath, `port: 3000\ndefaults:\n  runtime: tmux\n  agent: claude-code\n  workspace: worktree\n  notifiers:\n    - desktop\nprojects:\n  SealFlow:\n    name: SealFlow\n    repo: Silence-dream/SealFlow\n    path: ${repoRoot}\n    defaultBranch: main\n    sessionPrefix: sf\n    agentRules: |-\n      Always run tests before pushing.\n`, 'utf8');

  const previousCwd = process.cwd();
  process.chdir(repoRoot);

  try {
    const service = new OrchestratorService(new MetadataStore(repoRoot), repoRoot);
    const spawned = await service.spawn('SealFlow-MVP-Phase0-1-retry');

    assert.equal(spawned.ok, true);
    assert.equal(spawned.metadata.orchestrator.directCodeMutation, false);
    assert.match(spawned.metadata.worker.branch, /^feat\//);
  } finally {
    process.chdir(previousCwd);
  }
});
