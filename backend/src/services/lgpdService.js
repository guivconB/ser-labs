import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import * as lgpdModel from '../models/lgpdModel.js';
import * as userModel from '../models/userModel.js';
import { SenhaInvalidaError } from './userServices.js';

export const TERMOS_VERSAO_ATUAL = '1.0';
export const TIPOS_CONSENTIMENTO = ['TERMOS_USO', 'POLITICA_PRIVACIDADE'];

export class UltimaCoordenacaoError extends Error {}

export async function registrarConsentimentos({
  usuarioId,
  tipos,
  versao = TERMOS_VERSAO_ATUAL,
  aceito = true,
  ipOrigem = null,
  userAgent = null,
}) {
  const registros = [];
  for (const tipo of tipos) {
    const registro = await lgpdModel.createConsentimento({
      usuario_id: usuarioId,
      tipo,
      versao,
      aceito,
      ip_origem: ipOrigem,
      user_agent: userAgent,
    });
    if (registro) {
      registros.push({
        ...registro,
        aceito: Boolean(Number(registro.aceito)),
      });
    }
  }
  return registros;
}

export async function obterDadosTitular(usuarioId) {
  const user = await userModel.findById(usuarioId);
  if (!user) {
    return null;
  }

  const [consentimentos, resumoTratamento] = await Promise.all([
    lgpdModel.findConsentimentosByUsuario(usuarioId),
    lgpdModel.findResumoTratamentoByUsuario(usuarioId),
  ]);

  return {
    titular: {
      ...user,
      ativo: Boolean(Number(user.ativo)),
    },
    consentimentos: consentimentos.map((item) => ({
      ...item,
      aceito: Boolean(Number(item.aceito)),
    })),
    resumo_tratamento: resumoTratamento,
    versao_termos_atual: TERMOS_VERSAO_ATUAL,
  };
}

export async function anonimizarContaPropria(usuarioId, { senha_atual }) {
  const hashAtual = await userModel.findPasswordHashById(usuarioId);

  if (!hashAtual || !(await bcrypt.compare(senha_atual, hashAtual))) {
    throw new SenhaInvalidaError('Senha atual incorreta');
  }

  const usuario = await userModel.findActiveById(usuarioId);
  if (usuario?.perfil === 'COORDENACAO') {
    const totalCoordenacaoAtiva = await userModel.countActiveByPerfil('COORDENACAO');
    if (totalCoordenacaoAtiva <= 1) {
      throw new UltimaCoordenacaoError(
        'Não é possível anonimizar a única conta de Coordenação ativa do sistema. É necessário haver outra conta de Coordenação ativa.',
      );
    }
  }

  const senhaAleatoria = randomBytes(32).toString('hex');
  const hashInutilizavel = await bcrypt.hash(senhaAleatoria, 10);

  return await lgpdModel.anonymizeUsuarioById(usuarioId, hashInutilizavel);
}
