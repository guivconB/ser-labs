import {
  agruparAtividadesPorDia,
  formatAcaoAuditoria,
  formatDataHoraAuditoria,
  formatEntidadeAuditoria,
  formatHoraAuditoria,
  formatResultadoAuditoria,
  formatResumoDetalhes,
} from './labels.js';

describe('entities/auditoria/model/labels', () => {
  it('traduz ações, resultados e entidades (inclusive código de reserva) para português legível', () => {
    expect(formatAcaoAuditoria('UPDATE_USER')).toBe('Usuário editado');
    expect(formatAcaoAuditoria('CANCEL_RESERVATION')).toBe('Reserva cancelada');
    expect(formatAcaoAuditoria('LOGIN_FAILED')).toBe('Tentativa de login falhou');
    expect(formatAcaoAuditoria('START_CLASS')).toBe('Aula iniciada');
    expect(formatAcaoAuditoria('ACAO_CUSTOM')).toBe('ACAO_CUSTOM');
    expect(formatAcaoAuditoria('')).toBe('—');

    expect(formatResultadoAuditoria('SUCESSO')).toBe('Sucesso');
    expect(formatResultadoAuditoria('FALHA')).toBe('Falha');
    expect(formatResultadoAuditoria(null)).toBe('Sucesso');

    expect(formatEntidadeAuditoria('usuarios', 10)).toBe('Usuários #10');
    expect(formatEntidadeAuditoria('reservas', 42, 'SAU-2026-00042')).toBe(
      'Reservas · SAU-2026-00042',
    );
    expect(formatEntidadeAuditoria('usuario_unidades', null)).toBe('Vínculos');
  });

  it('resume detalhes operacionais e motivos sem dados pessoais', () => {
    expect(formatResumoDetalhes(null)).toBe('—');
    expect(formatResumoDetalhes({ motivo: 'SENHA_INCORRETA' })).toBe('Motivo: Senha incorreta');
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
    expect(formatResumoDetalhes({ formato: 'CSV', total_exportado: 15, truncado: true })).toBe(
      'Formato: CSV · Linhas: 15 (limite atingido)',
    );
  });

  it('formata data/hora e agrupa atividades por dia no fuso da unidade', () => {
    const maceio = formatDataHoraAuditoria('2026-12-03T15:30:00.000Z', 'America/Maceio');
    const manaus = formatDataHoraAuditoria('2026-12-03T15:30:00.000Z', 'America/Manaus');
    expect(maceio).toContain('03/12/2026');
    expect(maceio).toContain('12:30');
    expect(manaus).toContain('11:30');
    expect(formatHoraAuditoria('2026-12-03T15:30:00.000Z', 'America/Maceio')).toContain('12:30');
    expect(formatDataHoraAuditoria('')).toBe('—');

    const grupos = agruparAtividadesPorDia(
      [
        { id: 3, criado_em: '2026-12-03T15:30:00.000Z', unidade_timezone: 'America/Maceio' },
        { id: 2, criado_em: '2026-12-03T12:00:00.000Z', unidade_timezone: 'America/Maceio' },
        { id: 1, criado_em: '2026-12-02T18:00:00.000Z', unidade_timezone: 'America/Maceio' },
      ],
      'America/Maceio',
    );
    expect(grupos).toHaveLength(2);
    expect(grupos[0].dia).toBe('03/12/2026');
    expect(grupos[0].itens).toHaveLength(2);
    expect(grupos[1].dia).toBe('02/12/2026');
    expect(grupos[1].itens).toHaveLength(1);
  });
});
