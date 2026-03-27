import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { OrchestratorService } from '../core/orchestrator/OrchestratorService.js';

const HELP_TEXT = `SealFlow Phase 0/1 MVP\n\nUsage:\n  sealflow init\n  sealflow config validate [path]\n  sealflow spawn <issue-id>\n  sealflow start <session-id>\n  sealflow status [session-id]\n`;

async function ensureConfigTemplate() {
  const configPath = path.join(process.cwd(), 'agent-orchestrator.yaml');
  const content = `port: 3000
defaults:
  runtime: tmux
  agent: claude-code
  workspace: worktree
  notifiers:
    - desktop
projects:
  SealFlow:
    name: SealFlow
    repo: Silence-dream/SealFlow
    path: ${process.cwd()}
    defaultBranch: main
    sessionPrefix: sf
    agentRules: |-
      Always run tests before pushing.
      Use conventional commits (feat:, fix:, chore:, docs:, refactor:, test:).
      Link issue numbers in commit messages.
      Write clear commit messages that explain WHY, not just WHAT.
`;

  await writeFile(configPath, content, { encoding: 'utf8', flag: 'wx' }).catch((error) => {
    if (error?.code !== 'EEXIST') {
      throw error;
    }
  });
}

export async function main(argv) {
  const [command, subcommand, ...rest] = argv;
  const service = new OrchestratorService();

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(HELP_TEXT);
    return;
  }

  if (command === 'init') {
    const result = await service.init();
    await ensureConfigTemplate();
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'config' && subcommand === 'validate') {
    const result = await service.validate(rest[0]);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'spawn') {
    const result = await service.spawn(subcommand, rest[0]);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'start') {
    const result = await service.start(subcommand);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'status') {
    const result = await service.status(subcommand);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  throw new Error(`Unsupported command: ${[command, subcommand].filter(Boolean).join(' ')}`);
}
