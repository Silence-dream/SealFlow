import path from 'node:path';
import { readFile } from 'node:fs/promises';

const DEFAULT_CONFIG_FILE = 'agent-orchestrator.yaml';

export async function loadConfig(configPath) {
  const repoRoot = process.cwd();
  const resolvedPath = configPath
    ? path.resolve(repoRoot, configPath)
    : path.join(repoRoot, DEFAULT_CONFIG_FILE);

  const raw = await readFile(resolvedPath, 'utf8');
  const getMatch = (pattern) => raw.match(pattern)?.[1]?.trim() ?? null;
  const getList = (pattern) => Array.from(raw.matchAll(pattern)).map((item) => item[1].trim());

  return {
    port: Number(getMatch(/^port:\s*(\d+)$/m) ?? 3000),
    defaults: {
      runtime: getMatch(/^\s{2}runtime:\s*(.+)$/m) ?? 'tmux',
      agent: getMatch(/^\s{2}agent:\s*(.+)$/m) ?? 'claude-code',
      workspace: getMatch(/^\s{2}workspace:\s*(.+)$/m) ?? 'worktree',
      notifiers: getList(/^\s{4}-\s*(.+)$/gm),
    },
    projects: {
      SealFlow: {
        name: getMatch(/^\s{4}name:\s*(.+)$/m) ?? 'SealFlow',
        repo: getMatch(/^\s{4}repo:\s*(.+)$/m),
        path: getMatch(/^\s{4}path:\s*(.+)$/m),
        defaultBranch: getMatch(/^\s{4}defaultBranch:\s*(.+)$/m) ?? 'main',
        sessionPrefix: getMatch(/^\s{4}sessionPrefix:\s*(.+)$/m) ?? 'sf',
        agentRules: getMatch(/^\s{4}agentRules:\s*\|-\n([\s\S]*)$/m) ?? '',
      },
    },
    configPath: resolvedPath,
    raw,
  };
}

export async function validateConfig(configPath) {
  try {
    const config = await loadConfig(configPath);
    return {
      ok: Boolean(config.projects.SealFlow.repo && config.projects.SealFlow.path),
      config,
      reason: config.projects.SealFlow.repo && config.projects.SealFlow.path ? 'ok' : 'missing-project-fields',
    };
  } catch (error) {
    return {
      ok: false,
      config: null,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}
