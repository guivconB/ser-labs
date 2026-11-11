import { PainelDataHorario, PassoDataHorario, validarPassoDataHorario } from './PassoDataHorario';
import { PainelLaboratorio, PassoLaboratorio, validarPassoLaboratorio } from './PassoLaboratorio';
import { PassoRevisao } from './PassoRevisao';
import { PainelTurma, PassoTurma, validarPassoTurma } from './PassoTurma';
import { normalizarRascunhoParaValidacao } from '../model/rascunho.js';
import { validarReserva } from '@/entities/reserva';

export function validarRevisao(rascunho, opcoes = {}) {
  const agora = opcoes?.agora || new Date();
  const ocupados = opcoes?.ocupados || [];
  const resultado = validarReserva(
    normalizarRascunhoParaValidacao(rascunho),
    rascunho?.area,
    agora,
    ocupados,
  );

  if (resultado.valido) {
    return {};
  }

  const mapaErros = {};
  for (const erro of resultado.erros) {
    if (!mapaErros[erro.campo]) {
      mapaErros[erro.campo] = erro.mensagem;
    }
  }
  return mapaErros;
}

export const PASSOS = [
  {
    id: 'turma',
    titulo: 'Turma',
    Componente: PassoTurma,
    Painel: PainelTurma,
    PainelLateral: PainelTurma,
    validar: validarPassoTurma,
  },
  {
    id: 'laboratorio',
    titulo: 'Laboratório',
    Componente: PassoLaboratorio,
    Painel: PainelLaboratorio,
    PainelLateral: PainelLaboratorio,
    validar: validarPassoLaboratorio,
  },
  {
    id: 'data',
    titulo: 'Data e hora',
    Componente: PassoDataHorario,
    Painel: PainelDataHorario,
    PainelLateral: PainelDataHorario,
    validar: validarPassoDataHorario,
  },
  {
    id: 'revisao',
    titulo: 'Revisão',
    Componente: PassoRevisao,
    Painel: null,
    PainelLateral: null,
    validar: validarRevisao,
  },
];
