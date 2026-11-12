import nodemailer from 'nodemailer';
import '../config/env.js';
import { renderEmail } from '../emails/index.js';

// Envio de emails por SMTP. A configuração vem do backend/.env (veja o .env.example):
// qualquer provedor serve, basta trocar as variáveis SMTP_*.
//
// Sem SMTP_HOST o envio fica desligado: nada sai da máquina e o email é só mostrado no
// terminal. É o modo padrão do desenvolvimento local, e permite, por exemplo, copiar o
// link de redefinição de senha direto do log.

const TEMPO_LIMITE_MS = 10_000;

export function emailConfigurado() {
  return Boolean(process.env.SMTP_HOST);
}

function remetente() {
  return (
    process.env.MAIL_FROM || `SERLabs <${process.env.SMTP_USER || 'nao-responda@serlabs.local'}>`
  );
}

function criarTransporte() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const { SMTP_USER, SMTP_PASS } = process.env;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // 465 usa TLS desde a conexão; nas outras portas o TLS entra depois, via STARTTLS.
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    connectionTimeout: TEMPO_LIMITE_MS,
    greetingTimeout: TEMPO_LIMITE_MS,
    socketTimeout: TEMPO_LIMITE_MS,
  });
}

// Monta o email a partir de um modelo (src/emails) e envia. Rejeita se o envio falhar.
export async function enviarEmail({ para, tipo, dados }) {
  const { assunto, html, texto } = renderEmail(tipo, dados);

  if (!emailConfigurado()) {
    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[email não enviado: SMTP não configurado] Para: ${para} | Assunto: ${assunto}\n${texto}\n`,
      );
    }
    return { enviado: false };
  }

  await criarTransporte().sendMail({
    from: remetente(),
    to: para,
    subject: assunto,
    html,
    text: texto,
  });

  return { enviado: true };
}

// Envia sem segurar quem chamou: a requisição responde na hora e uma falha no servidor
// de email não derruba a operação que já foi concluída (reserva aprovada, senha trocada...).
// O erro fica só no log.
export function dispararEmail(mensagem) {
  enviarEmail(mensagem).catch((error) => {
    console.error(`Falha ao enviar o email "${mensagem?.tipo}":`, error);
  });
}
