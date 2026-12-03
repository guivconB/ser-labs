import {
  formatAcaoAuditoria,
  formatDataHoraAuditoria,
  formatEntidadeAuditoria,
  formatResumoDetalhes,
} from './labels.js';

describe('entities/auditoria/model/labels', () => {
  it('traduz ações e entidades para português legível', () => {
    expect(formatAcaoAuditoria('UPDATE_USER')).toBe('Usuário editado');
    expect(formatAcaoAuditoria('CANCEL_RESERVATION')).toBe('Reserva cancelada');
    expect(formatAcaoAuditoria('ACAO_CUSTOM')).toBe('ACAO_CUSTOM');
    expect(formatAcaoAuditoria('')).toBe('—');

    expect(formatEntidadeAuditoria('usuarios', 10)).toBe('Usuários #10');
    expect(formatEntidadeAuditoria('usuario_unidades', null)).toBe('Vínculos');
  });

  it('resume detalhes operacionais sem dados pessoais', () => {
    expect(formatResumoDetalhes(null)).toBe('—');
    expect(
      formatResumoDetalhes({
        campos_alterados: ['nome', 'timezone'],
        alteracoes: { timezone: { antes: 'America/Maceio', depois: 'America/Manaus' } },
      }),
    ).toBe('Campos: Nome, Fuso horário · Fuso horário: America/Maceio → America/Manaus');
    expect(formatResumoDetalhes({ criados: 3, erros: 1 })).toBe('Criados: 3 · Erros: 1');
    expect(formatResumoDetalhes({ alteracoes: { ativo: { antes: true, depois: false } } })).toBe(
      'Status: Ativo → Inativo',
    );
  });

  it('formata data e hora respeitando o fuso horário da unidade', () => {
    const maceio = formatDataHoraAuditoria('2026-12-03T15:30:00.000Z', 'America/Maceio');
    const manaus = formatDataHoraAuditoria('2026-12-03T15:30:00.000Z', 'America/Manaus');
    expect(maceio).toContain('03/12/2026');
    expect(maceio).toContain('12:30');
    expect(manaus).toContain('11:30');
    expect(formatDataHoraAuditoria('')).toBe('—');
  });
});
