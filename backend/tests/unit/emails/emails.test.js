import { TIPOS_DE_EMAIL, renderEmail } from '../../../src/emails/index.js';
import { detalhesDaReserva, formatarData, formatarHorarios } from '../../../src/emails/formatos.js';
import { escapeHtml, renderLayout } from '../../../src/emails/layout.js';

const reserva = {
  id: 8,
  docente_id: 3,
  docente_nome: 'Maria Souza',
  docente_email: 'maria@faculdade.edu.br',
  laboratorio_nome: 'Laboratório de Anatomia',
  laboratorio_localizacao: 'Bloco B, sala 204',
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  justificativa: null,
  blocos: [{ data: '2026-11-20', hora_inicio: '08:00', hora_fim: '08:50', grupo: 1 }],
};

const DADOS_POR_TIPO = {
  'reserva-recebida': reserva,
  'reserva-aprovada': reserva,
  'reserva-rejeitada': reserva,
  'reserva-cancelada': reserva,
  'redefinir-senha': { nome: 'Maria Souza', link: 'https://x.br/r?token=abc', validadeMin: 60 },
  'senha-alterada': { nome: 'Maria Souza' },
};

describe('emails', () => {
  describe('renderEmail', () => {
    it('tem dados de exemplo para todos os modelos registrados', () => {
      expect(Object.keys(DADOS_POR_TIPO).sort()).toEqual([...TIPOS_DE_EMAIL].sort());
    });

    it.each(TIPOS_DE_EMAIL)('monta assunto, HTML e texto do modelo "%s"', (tipo) => {
      const email = renderEmail(tipo, DADOS_POR_TIPO[tipo]);

      expect(email.assunto).toEqual(expect.any(String));
      expect(email.assunto.length).toBeGreaterThan(0);
      expect(email.html).toContain('<!doctype html>');
      expect(email.html).toContain('SERLabs');
      expect(email.html).toContain('Olá, Maria Souza!');
      expect(email.texto).toContain('Olá, Maria Souza!');
      expect(email.html).not.toMatch(/undefined|null|\[object/);
      expect(email.texto).not.toMatch(/undefined|null|\[object/);
    });

    it('recusa um modelo que não existe', () => {
      expect(() => renderEmail('nao-existe')).toThrow('Modelo de email desconhecido: nao-existe');
      // Nomes herdados de Object não contam como modelo.
      expect(() => renderEmail('toString')).toThrow('Modelo de email desconhecido');
    });

    it('os emails de reserva trazem laboratório, curso e horários', () => {
      const email = renderEmail('reserva-aprovada', reserva);

      expect(email.assunto).toBe('Seu agendamento foi confirmado');
      expect(email.texto).toContain('Laboratório: Laboratório de Anatomia - Bloco B, sala 204');
      expect(email.texto).toContain('Curso: Enfermagem');
      expect(email.texto).toContain('Horários: sexta-feira, 20/11/2026, 08:00 às 08:50');
      expect(email.html).toContain('sexta-feira, 20/11/2026, 08:00 às 08:50');
    });

    it('mostra a justificativa na rejeição e a observação na aprovação, só quando existem', () => {
      const comTexto = { ...reserva, justificativa: 'Laboratório em manutenção' };

      expect(renderEmail('reserva-rejeitada', comTexto).texto).toContain(
        'Justificativa: Laboratório em manutenção',
      );
      expect(renderEmail('reserva-aprovada', comTexto).texto).toContain(
        'Observação do avaliador: Laboratório em manutenção',
      );
      expect(renderEmail('reserva-rejeitada', reserva).texto).not.toContain('Justificativa');
      expect(renderEmail('reserva-aprovada', reserva).texto).not.toContain('Observação');
    });

    it('escapa no HTML o que foi digitado por usuários', () => {
      const email = renderEmail('reserva-rejeitada', {
        ...reserva,
        docente_nome: 'Ana <b>',
        justificativa: '<script>alert("x")</script> & cia',
      });

      expect(email.html).not.toContain('<script>');
      expect(email.html).not.toContain('<b>');
      expect(email.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; cia');
      // A versão em texto puro não é interpretada como HTML: fica como foi digitada.
      expect(email.texto).toContain('<script>alert("x")</script> & cia');
    });

    it('o email de redefinição leva o link no botão e na versão em texto', () => {
      const email = renderEmail('redefinir-senha', DADOS_POR_TIPO['redefinir-senha']);

      expect(email.html).toContain('href="https://x.br/r?token=abc"');
      expect(email.texto).toContain('Criar nova senha: https://x.br/r?token=abc');
      expect(email.texto).toContain('O link vale por 60 minutos');
    });

    it('o link não consegue sair do atributo href', () => {
      const email = renderEmail('redefinir-senha', {
        nome: 'Maria',
        link: 'https://x.br/"><img src=x>',
        validadeMin: 60,
      });

      expect(email.html).not.toContain('<img');
      expect(email.html).toContain('href="https://x.br/&quot;&gt;&lt;img src=x&gt;"');
    });
  });

  describe('renderLayout', () => {
    it('aceita um conteúdo só com assunto e título', () => {
      const email = renderLayout({ assunto: 'Aviso', titulo: 'Aviso geral' });

      expect(email.assunto).toBe('Aviso');
      expect(email.html).toContain('<title>Aviso</title>');
      expect(email.html).toContain('Aviso geral');
      expect(email.html).not.toContain('<a href');
      expect(email.texto).toBe(
        'Aviso geral\n\nEste é um email automático do SERLabs. Não é preciso responder.',
      );
    });

    it('quebra em linhas os detalhes com vários valores', () => {
      const email = renderLayout({
        assunto: 'a',
        titulo: 't',
        detalhes: [['Horários', ['08:00', '09:00']]],
      });

      expect(email.html).toContain('08:00<br>09:00');
      expect(email.texto).toContain('Horários: 08:00; 09:00');
    });

    it('escapeHtml trata vazio como texto vazio', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
      expect(escapeHtml("a'b")).toBe('a&#39;b');
    });
  });

  describe('formatos', () => {
    it('formata a data com o dia da semana', () => {
      expect(formatarData('2026-11-20')).toBe('sexta-feira, 20/11/2026');
    });

    it('devolve o valor original quando a data não é válida', () => {
      expect(formatarData('amanhã')).toBe('amanhã');
    });

    it('só mostra o grupo quando a reserva foi dividida em mais de um', () => {
      const blocos = [
        { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '08:50', grupo: 1 },
        { data: '2026-11-20', hora_inicio: '08:55', hora_fim: '09:45', grupo: 2 },
      ];

      expect(formatarHorarios([blocos[0]])).toEqual(['sexta-feira, 20/11/2026, 08:00 às 08:50']);
      expect(formatarHorarios(blocos)).toEqual([
        'sexta-feira, 20/11/2026, 08:00 às 08:50 (grupo 1)',
        'sexta-feira, 20/11/2026, 08:55 às 09:45 (grupo 2)',
      ]);
      expect(formatarHorarios()).toEqual([]);
    });

    it('deixa de fora os detalhes que a reserva não tem', () => {
      expect(
        detalhesDaReserva({ laboratorio_nome: 'Lab 1', curso: 'ADS', disciplina: null }),
      ).toEqual([
        ['Laboratório', 'Lab 1'],
        ['Curso', 'ADS'],
      ]);
    });
  });
});
