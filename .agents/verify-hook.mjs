#!/usr/bin/env node
/**
 * Hook "Stop" do Antigravity (configurado em .agents/hooks.json).
 * USO PESSOAL: a pasta .agents/ é ignorada via .git/info/exclude e não vai para o repositório.
 *
 * Sempre que o agente tenta encerrar uma tarefa neste repositório:
 *   - Se nenhum arquivo mudou desde a última verificação aprovada → deixa encerrar.
 *   - Caso contrário roda `scripts/verify.mjs` (o mesmo `npm run verify` do time).
 *       ✔ passou  → deixa encerrar.
 *       ✖ falhou  → devolve { decision: "continue" } com o erro, obrigando o agente
 *                   a corrigir antes de entregar. Após MAX_ATTEMPTS falhas seguidas
 *                   na mesma conversa, libera o encerramento para não entrar em loop
 *                   (o relatório fica em .agents/.cache/verify-last.log).
 *
 * Contrato: recebe JSON no stdin e DEVE escrever apenas JSON no stdout.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, '.agents', '.cache');
const STATE_FILE = path.join(CACHE_DIR, 'verify-state.json');
const LOG_FILE = path.join(CACHE_DIR, 'verify-last.log');
const MAX_ATTEMPTS = 3;

const respond = (obj = {}) => {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
};

function git(args) {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
  return res.status === 0 ? res.stdout : null;
}

function readStdin() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function loadState() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return { lastPassedFingerprint: null, failures: {} };
  }
}

function saveState(state) {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/** Impressão digital do estado atual da working tree (alterações + arquivos novos). */
function fingerprint() {
  const status = git(['status', '--porcelain', '--untracked-files=all']);
  if (status === null) return null;
  const hash = createHash('sha256').update(git(['rev-parse', 'HEAD']) ?? '').update(status);
  hash.update(git(['diff', 'HEAD']) ?? '');
  for (const rel of (git(['ls-files', '--others', '--exclude-standard']) ?? '').split(/\r?\n/)) {
    if (!rel) continue;
    try {
      const st = statSync(path.join(ROOT, rel));
      hash.update(`${rel}:${st.size}:${st.mtimeMs}`);
    } catch {
      /* arquivo removido no meio do caminho */
    }
  }
  return hash.digest('hex');
}

// ---------------------------------------------------------------------------
const input = readStdin();
const conversationId = input.conversationId ?? 'unknown';

// Se o agente parou por erro/limite, não insiste
if (input.terminationReason && input.terminationReason !== 'model_stop') respond();

const fp = fingerprint();
if (fp === null) respond(); // não é um repositório git utilizável

const state = loadState();
if (fp === state.lastPassedFingerprint) respond(); // nada mudou desde a última aprovação

const verify = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'verify.mjs')], {
  cwd: ROOT,
  encoding: 'utf8',
  maxBuffer: 50 * 1024 * 1024,
});
const report = `${verify.stdout ?? ''}${verify.stderr ?? ''}`.trim();
mkdirSync(CACHE_DIR, { recursive: true });
writeFileSync(LOG_FILE, report);

if (verify.status === 0) {
  state.lastPassedFingerprint = fp;
  delete state.failures[conversationId];
  saveState(state);
  respond();
}

const attempts = (state.failures[conversationId] ?? 0) + 1;
state.failures[conversationId] = attempts;
saveState(state);

if (attempts > MAX_ATTEMPTS) {
  // Libera para não entrar em loop infinito; o relatório fica salvo em LOG_FILE.
  delete state.failures[conversationId];
  saveState(state);
  respond();
}

const tail = report.length > 8000 ? `…${report.slice(-8000)}` : report;
respond({
  decision: 'continue',
  reason:
    `[verificação local – tentativa ${attempts}/${MAX_ATTEMPTS}] As checagens de segurança/qualidade ` +
    `do projeto (npm run verify) falharam após as suas alterações. Corrija os problemas abaixo ` +
    `antes de finalizar. Se não for possível corrigir, explique ao usuário o motivo.\n\n${tail}`,
});
