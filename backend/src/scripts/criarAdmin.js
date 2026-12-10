import 'dotenv/config';
import { Writable } from 'node:stream';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';
import * as userModel from '../models/userModel.js';
import {
  SENHA_MAX,
  SENHA_MIN,
  normalizeEmail,
  validateInstitutionalEmail,
} from '../services/userServices.js';

function parseCliArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--nome' && argv[i + 1]) {
      args.nome = argv[i + 1];
      i += 1;
    } else if (token === '--email' && argv[i + 1]) {
      args.email = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let muted = false;

    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) {
          stdout.write(chunk, encoding);
        }
        callback();
      },
    });

    const rl = readline.createInterface({
      input: stdin,
      output: mutableStdout,
      terminal: Boolean(stdin.isTTY),
    });

    const cleanup = () => {
      muted = false;
      rl.close();
    };

    stdout.write(question);
    muted = Boolean(stdin.isTTY);

    rl.question('')
      .then((answer) => {
        if (stdin.isTTY) stdout.write('\n');
        cleanup();
        resolve(answer);
      })
      .catch((err) => {
        cleanup();
        reject(err);
      });
  });
}

export function validateAdminPassword(senha, confirmacao) {
  if (typeof senha !== 'string' || !senha) {
    return 'A senha temporária é obrigatória';
  }
  if (senha.length < SENHA_MIN || Buffer.byteLength(senha) > SENHA_MAX) {
    return `A senha deve ter entre ${SENHA_MIN} e ${SENHA_MAX} caracteres`;
  }
  if (confirmacao !== undefined && senha !== confirmacao) {
    return 'A confirmação de senha não confere';
  }
  return null;
}

export async function createAdminAccount({ nome, email, senha, confirmacao, unidade_id = 1 }) {
  const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';
  if (!nomeLimpo || nomeLimpo.length > 120) {
    const error = new Error('nome é obrigatório (até 120 caracteres)');
    error.code = 'INVALID_NAME';
    throw error;
  }

  const emailNormalizado = await validateInstitutionalEmail(normalizeEmail(email), { unidade_id });

  const passwordError = validateAdminPassword(senha, confirmacao);
  if (passwordError) {
    const error = new Error(passwordError);
    error.code = 'INVALID_PASSWORD';
    throw error;
  }

  const senha_hash = await bcrypt.hash(senha, 10);

  return await userModel.create({
    nome: nomeLimpo,
    email: emailNormalizado,
    senha_hash,
    perfil: 'ADMIN',
    unidade_id,
  });
}

async function runCli() {
  const args = parseCliArgs();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let nome = args.nome;
  let email = args.email;

  try {
    if (!nome) {
      nome = await rl.question('Nome completo do administrador: ');
    }
    if (!email) {
      email = await rl.question('E-mail institucional do administrador: ');
    }
  } finally {
    rl.close();
  }

  const senha = await promptHidden('Senha temporária (8 a 72 caracteres): ');
  const confirmacao = await promptHidden('Confirme a senha temporária: ');

  const admin = await createAdminAccount({ nome, email, senha, confirmacao });
  console.log(
    `Conta ADMIN criada com sucesso (ID ${admin.id}, e-mail ${admin.email}). A troca de senha será exigida no primeiro acesso.`,
  );
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  runCli()
    .catch((error) => {
      if (error?.code === 'ER_DUP_ENTRY') {
        console.error('Erro: já existe uma conta cadastrada com este e-mail.');
      } else {
        console.error(`Erro ao criar conta ADMIN: ${error.message}`);
      }
      process.exitCode = 1;
    })
    .finally(() => {
      pool.end().catch(() => {});
    });
}
