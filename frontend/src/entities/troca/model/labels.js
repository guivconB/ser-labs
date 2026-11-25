const STATUS = {
  PENDENTE: 'Aguardando resposta',
  ACEITA: 'Aceita',
  RECUSADA: 'Recusada',
  CANCELADA: 'Cancelada',
  EXPIRADA: 'Expirada',
};

const MODIFICADOR = {
  PENDENTE: 'pendente',
  ACEITA: 'aceita',
  RECUSADA: 'recusada',
  CANCELADA: 'encerrada',
  EXPIRADA: 'encerrada',
};

export function getStatusTrocaLabel(status) {
  return STATUS[status] ?? status ?? '';
}

export function getStatusTrocaModifier(status) {
  return MODIFICADOR[status] ?? 'encerrada';
}

// '2026-12-01' + '18:30' + '20:10' => '01/12 · 18:30–20:10'
export function formatarHorarioTroca(bloco) {
  if (!bloco?.data) return '';
  const [, mes, dia] = String(bloco.data).split('-');
  return `${dia}/${mes} · ${bloco.hora_inicio}–${bloco.hora_fim}`;
}
