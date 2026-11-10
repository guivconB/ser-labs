import { createElement } from 'react';
import { validarReserva } from '@/entities/reserva';
import { normalizarRascunhoParaValidacao } from '../model/rascunho.js';
import { PassoRevisao } from './PassoRevisao';

export function PassoTurmaPlaceholder() {
  return createElement(
    'div',
    { className: 'agendar-lab-modal__placeholder', 'data-testid': 'passo-turma-placeholder' },
    createElement('p', { className: 'agendar-lab-modal__placeholder-title' }, 'Seleção de Turma'),
    createElement(
      'p',
      { className: 'agendar-lab-modal__placeholder-text' },
      'Escolha a turma para a qual deseja solicitar o laboratório.',
    ),
  );
}

export function PassoLabPlaceholder() {
  return createElement(
    'div',
    {
      className: 'agendar-lab-modal__placeholder',
      'data-testid': 'passo-laboratorio-placeholder',
    },
    createElement(
      'p',
      { className: 'agendar-lab-modal__placeholder-title' },
      'Seleção de Laboratório',
    ),
    createElement(
      'p',
      { className: 'agendar-lab-modal__placeholder-text' },
      'Escolha o laboratório e anexe o PAP quando aplicável.',
    ),
  );
}

export function PassoDataPlaceholder() {
  return createElement(
    'div',
    { className: 'agendar-lab-modal__placeholder', 'data-testid': 'passo-data-placeholder' },
    createElement(
      'p',
      { className: 'agendar-lab-modal__placeholder-title' },
      'Seleção de Data e Horário',
    ),
    createElement(
      'p',
      { className: 'agendar-lab-modal__placeholder-text' },
      'Defina o dia no calendário e os horários de cada grupo da turma.',
    ),
  );
}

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
  { id: 'turma', titulo: 'Turma', Componente: PassoTurmaPlaceholder, validar: () => ({}) },
  {
    id: 'laboratorio',
    titulo: 'Laboratório',
    Componente: PassoLabPlaceholder,
    validar: () => ({}),
  },
  { id: 'data', titulo: 'Data e hora', Componente: PassoDataPlaceholder, validar: () => ({}) },
  { id: 'revisao', titulo: 'Revisão', Componente: PassoRevisao, validar: validarRevisao },
];
