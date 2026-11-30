import * as lgpdService from '../services/lgpdService.js';
import { SenhaInvalidaError } from '../services/userServices.js';

export async function registrarConsentimento(req, res, next) {
  try {
    const { tipos, versao, aceito } = req.body ?? {};

    const tiposLista = Array.isArray(tipos) ? [...new Set(tipos)] : lgpdService.TIPOS_CONSENTIMENTO;

    if (
      tiposLista.length === 0 ||
      tiposLista.some((t) => !lgpdService.TIPOS_CONSENTIMENTO.includes(t))
    ) {
      return res.status(400).json({
        error: `tipos inválidos. Valores aceitos: ${lgpdService.TIPOS_CONSENTIMENTO.join(', ')}`,
      });
    }

    if (aceito !== true) {
      return res.status(400).json({
        error: 'É necessário confirmar o aceite explícito (aceito: true)',
      });
    }

    const versaoLimpa =
      typeof versao === 'string' && versao.trim()
        ? versao.trim().slice(0, 20)
        : lgpdService.TERMOS_VERSAO_ATUAL;

    const ipOrigem = req.ip || req.socket?.remoteAddress || null;
    const userAgent = req.get?.('user-agent') ?? req.headers?.['user-agent'] ?? null;

    const registros = await lgpdService.registrarConsentimentos({
      usuarioId: Number(req.user.id),
      tipos: tiposLista,
      versao: versaoLimpa,
      aceito: true,
      ipOrigem,
      userAgent,
    });

    return res.status(201).json({
      message: 'Consentimento registrado com sucesso',
      data: registros,
    });
  } catch (error) {
    return next(error);
  }
}

export async function obterMeusDados(req, res, next) {
  try {
    const dados = await lgpdService.obterDadosTitular(Number(req.user.id));

    if (!dados) {
      return res.status(404).json({ error: 'Titular não encontrado' });
    }

    return res.status(200).json({
      message: 'Dados do titular retornados com sucesso',
      data: dados,
    });
  } catch (error) {
    return next(error);
  }
}

export async function solicitarExclusao(req, res, next) {
  try {
    const { senha_atual, confirmacao } = req.body ?? {};

    if (typeof senha_atual !== 'string' || !senha_atual) {
      return res.status(400).json({
        error: 'senha_atual é obrigatória para confirmar a exclusão da conta',
      });
    }

    if (confirmacao !== true) {
      return res.status(400).json({
        error: 'Confirmação explícita (confirmacao: true) é obrigatória',
      });
    }

    const anonimizado = await lgpdService.anonimizarContaPropria(Number(req.user.id), {
      senha_atual,
    });

    if (!anonimizado) {
      return res.status(404).json({
        error: 'Conta não encontrada ou já anonimizada',
      });
    }

    return res.status(200).json({
      message: 'Dados pessoais anonimizados e conta desativada conforme a LGPD',
    });
  } catch (error) {
    if (error instanceof SenhaInvalidaError) {
      return res.status(400).json({ error: error.message });
    }
    if (
      error instanceof lgpdService.UltimaCoordenacaoError ||
      error instanceof lgpdService.UltimoAdminError
    ) {
      return res.status(409).json({ error: error.message });
    }
    return next(error);
  }
}
