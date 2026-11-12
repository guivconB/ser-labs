#!/usr/bin/env node
/**
 * Verificação local do SERLabs.
 *
 * Uso:  npm run verify            (na raiz do repositório)
 *       node scripts/verify.mjs
 *
 * O que roda:
 *   1. Varredura de segredos (chaves, tokens, senhas e arquivos .env versionáveis)
 *   2. Para cada projeto do monorepo (frontend/ e backend/, se existirem):
 *        - lint, format:check, test e build  (apenas os scripts definidos no package.json)
 *        - npm audit (vulnerabilidades de nível "high" ou superior)
 *
 * Sai com código 0 se tudo passar e 1 se qualquer etapa falhar.
 * Também é usado pelo hook do agente em .agents/hooks.json.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECTS = ['frontend', 'backend'];
const PROJECT_SCRIPTS = ['lint', 'format:check', 'test', 'build'];

const results = [];

function run(command, cwd) {
  const res = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true', FORCE_COLOR: '0', NO_COLOR: '1' },
    maxBuffer: 50 * 1024 * 1024,
  });
  return { ok: res.status === 0, output: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() };
}

function record(name, ok, output = '', warning = false) {
  results.push({ name, ok, output, warning });
  const icon = ok ? (warning ? '⚠' : '✔') : '✖';
  console.log(`${icon} ${name}`);
}

// ---------------------------------------------------------------------------
// 1. Varredura de segredos
// ---------------------------------------------------------------------------
const SECRET_PATTERNS = [
  { name: 'Chave privada', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { name: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_\w{40,}/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'OpenAI/Stripe secret key', re: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{20,}\b|\bsk-[A-Za-z0-9_-]{32,}\b/ },
  { name: 'Slack token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'JWT', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  {
    name: 'Credencial hardcoded',
    re: /\b(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\b\s*[:=]\s*['"`][^'"`\s$]{8,}['"`]/i,
  },
  {
    name: 'Connection string com senha',
    re: /\b(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis|amqp):\/\/[^:\s/]+:[^@\s]{3,}@/i,
  },
];

const SKIP_FILES = new Set(['scripts/verify.mjs']);
const SKIP_EXT = /\.(?:png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|woff2?|ttf|eot|mp4|mp3|lock)$/i;
const SKIP_NAMES = /(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/;
// Valores claramente de exemplo/placeholder não contam como vazamento
const PLACEHOLDER = /(?:example|exemplo|changeme|change_me|your[_-]|sua[_-]|seu[_-]|placeholder|xxxx|\*\*\*\*|<[^>]+>|\$\{)/i;

function secretScan() {
  // Arquivos versionados + arquivos novos que não estão no .gitignore
  const ls = run('git ls-files --cached --others --exclude-standard', ROOT);
  if (!ls.ok) {
    record('Varredura de segredos', false, `Não foi possível listar arquivos com git:\n${ls.output}`);
    return;
  }

  const files = ls.output.split(/\r?\n/).filter(Boolean);
  const findings = [];

  for (const rel of files) {
    const base = path.posix.basename(rel);
    if (/^\.env(?:\..+)?$/.test(base) && !/\.example$/.test(base)) {
      findings.push(`${rel}: arquivo de ambiente não está no .gitignore`);
      continue;
    }
    if (SKIP_FILES.has(rel) || SKIP_EXT.test(rel) || SKIP_NAMES.test(rel)) continue;

    const abs = path.join(ROOT, rel);
    let content;
    try {
      if (!existsSync(abs) || statSync(abs).size > 1024 * 1024) continue;
      content = readFileSync(abs, 'utf8');
    } catch {
      continue;
    }

    content.split(/\r?\n/).forEach((line, i) => {
      if (line.includes('verify-ignore-secret')) return; // escape explícito por linha
      for (const { name, re } of SECRET_PATTERNS) {
        const match = line.match(re);
        if (match && !PLACEHOLDER.test(match[0])) {
          findings.push(`${rel}:${i + 1}: ${name}`);
          break;
        }
      }
    });
  }

  record(
    'Varredura de segredos',
    findings.length === 0,
    findings.length
      ? `Possíveis segredos encontrados (adicione "verify-ignore-secret" na linha se for falso positivo):\n${findings.join('\n')}`
      : '',
  );
}

// ---------------------------------------------------------------------------
// 2. Projetos do monorepo
// ---------------------------------------------------------------------------
function checkProject(dir) {
  const cwd = path.join(ROOT, dir);
  const pkgPath = path.join(cwd, 'package.json');
  if (!existsSync(pkgPath)) return;

  if (!existsSync(path.join(cwd, 'node_modules'))) {
    record(`${dir}: dependências`, false, `node_modules não encontrado. Rode "npm install" dentro de ${dir}/.`);
    return;
  }

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  for (const script of PROJECT_SCRIPTS) {
    if (!pkg.scripts?.[script]) continue;
    const { ok, output } = run(`npm run ${script} --silent`, cwd);
    record(`${dir}: ${script}`, ok, output);
  }

  const audit = run('npm audit --audit-level=high', cwd);
  const offline = /ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ECONNRESET|network/i.test(audit.output);
  if (!audit.ok && offline) {
    record(`${dir}: npm audit (sem rede, ignorado)`, true, audit.output, true);
  } else {
    record(`${dir}: npm audit`, audit.ok, audit.output);
  }
}

// ---------------------------------------------------------------------------
// 3. Garantias automáticas sem-mock (frontend)
// ---------------------------------------------------------------------------
function noMockScan() {
  const frontendSrc = path.join(ROOT, 'frontend', 'src');
  if (!existsSync(frontendSrc)) return;

  const ls = run('git ls-files --cached --others --exclude-standard frontend/src', ROOT);
  if (!ls.ok) {
    record('Garantia sem mocks (frontend)', false, `Não foi possível listar arquivos do frontend:\n${ls.output}`);
    return;
  }

  const files = ls.output.split(/\r?\n/).filter(Boolean);
  const findings = [];
  const MOCK_KEYWORDS = /\b(?:VITE_USE_MOCKS|useMocks|MOCK_)\b/;

  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    if (!existsSync(abs)) continue;

    const base = path.posix.basename(rel);
    // (a) Proibido *.mock.* em frontend/src
    if (/\.mock\./i.test(base)) {
      findings.push(`${rel}: arquivo com padrão *.mock.* não é permitido`);
      continue;
    }

    const isTestFile = /\.test\.[a-z]+$/i.test(base) || rel.includes('/test-utils/') || rel.includes('/__tests__/');
    if (isTestFile) continue;

    let content;
    try {
      content = readFileSync(abs, 'utf8');
    } catch {
      continue;
    }

    content.split(/\r?\n/).forEach((line, i) => {
      if (MOCK_KEYWORDS.test(line)) {
        findings.push(`${rel}:${i + 1}: referência a mock fora de arquivos de teste: "${line.trim()}"`);
      }
    });
  }

  // (b) Depois do build, verificação em dist/ por credenciais de teste
  const distDir = path.join(ROOT, 'frontend', 'dist');
  if (existsSync(distDir)) {
    const credentials = ['docente123', 'tecnico123', 'coordenacao123'];
    function scanDist(dir) {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDist(full);
        } else if (entry.isFile() && /\.(?:js|html|css|json)$/i.test(entry.name)) {
          const text = readFileSync(full, 'utf8');
          for (const cred of credentials) {
            if (text.includes(cred)) {
              findings.push(`${path.relative(ROOT, full)}: credencial mock "${cred}" encontrada no build de produção`);
            }
          }
        }
      }
    }
    try {
      scanDist(distDir);
    } catch {
      // Ignora erro se dist não existir
    }
  }

  record(
    'Garantia sem mocks (frontend)',
    findings.length === 0,
    findings.length ? `Violações de integridade sem-mock encontradas:\n${findings.join('\n')}` : '',
  );
}

// ---------------------------------------------------------------------------
console.log('🔍 Verificação local do SERLabs\n');
secretScan();
PROJECTS.forEach(checkProject);
noMockScan();

const failures = results.filter((r) => !r.ok);
if (failures.length) {
  console.log(`\n✖ ${failures.length} etapa(s) falharam:\n`);
  for (const f of failures) {
    console.log(`──── ${f.name} ────`);
    // Limita a saída para não poluir o terminal / contexto do agente
    console.log(f.output.length > 6000 ? `…${f.output.slice(-6000)}` : f.output);
    console.log('');
  }
  process.exit(1);
}

console.log('\n✔ Tudo certo! Todas as verificações passaram.');
