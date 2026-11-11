import { normalizarRascunhoParaValidacao } from '../../model/rascunho.js';
import { validarReserva } from '@/entities/reserva';

export function validarPassoDataHorario(rascunho, opcoes = {}) {
  const erros = {};

  if (!rascunho?.data || typeof rascunho.data !== 'string' || !rascunho.data.trim()) {
    erros.data = 'Selecione uma data para a reserva';
    return erros;
  }

  const grupos = rascunho?.grupos || [];
  if (!Array.isArray(grupos) || grupos.length === 0) {
    erros.grupos = 'Informe ao menos um grupo com horário para a reserva';
    return erros;
  }

  const algumSemHorario = grupos.some((g) => !g?.hora_inicio || !g?.hora_fim);
  if (algumSemHorario) {
    erros.grupos = 'Preencha o horário de início e término de todos os grupos';
  }

  const agora = opcoes?.agora || new Date();
  const ocupados = opcoes?.ocupados || [];

  try {
    const validacao = validarReserva(
      normalizarRascunhoParaValidacao(rascunho),
      rascunho?.area,
      agora,
      ocupados,
    );

    if (!validacao.valido) {
      for (const e of validacao.erros) {
        if (!erros[e.campo]) {
          erros[e.campo] = e.mensagem;
        }
      }
    }
  } catch {
    // Caso de erro inesperado na normalização
  }

  return erros;
}
