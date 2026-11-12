import { jest } from '@jest/globals';

const sendMail = jest.fn();

jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: jest.fn() },
}));

const { default: nodemailer } = await import('nodemailer');
const emailService = await import('../../../src/services/emailService.js');

const VARIAVEIS = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'];
const mensagem = {
  para: 'maria@faculdade.edu.br',
  tipo: 'senha-alterada',
  dados: { nome: 'Maria' },
};

// dispararEmail não é aguardado por quem chama: espera as promises pendentes terminarem.
const aguardarEnvio = () => new Promise((resolve) => setImmediate(resolve));

describe('emailService', () => {
  beforeEach(() => {
    for (const nome of VARIAVEIS) delete process.env[nome];
    nodemailer.createTransport.mockReturnValue({ sendMail });
    sendMail.mockResolvedValue({ messageId: 'abc' });
  });

  afterEach(() => {
    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    for (const nome of VARIAVEIS) delete process.env[nome];
  });

  describe('sem SMTP configurado', () => {
    it('não envia nada e não abre conexão', async () => {
      expect(emailService.emailConfigurado()).toBe(false);
      await expect(emailService.enviarEmail(mensagem)).resolves.toEqual({ enviado: false });

      expect(nodemailer.createTransport).not.toHaveBeenCalled();
    });

    it('fora dos testes, mostra o email no terminal', async () => {
      const info = jest.spyOn(console, 'info').mockImplementation(() => {});
      process.env.NODE_ENV = 'development';

      await emailService.enviarEmail(mensagem);

      expect(info).toHaveBeenCalledTimes(1);
      expect(info.mock.calls[0][0]).toContain('Para: maria@faculdade.edu.br');
      expect(info.mock.calls[0][0]).toContain('Assunto: Sua senha do SERLabs foi alterada');
      expect(info.mock.calls[0][0]).toContain('Olá, Maria!');
    });

    it('recusa modelo desconhecido mesmo sem SMTP', async () => {
      await expect(emailService.enviarEmail({ ...mensagem, tipo: 'nao-existe' })).rejects.toThrow(
        'Modelo de email desconhecido',
      );
    });
  });

  describe('com SMTP configurado', () => {
    beforeEach(() => {
      process.env.SMTP_HOST = 'smtp.exemplo.br';
    });

    it('envia o modelo renderizado em HTML e texto', async () => {
      process.env.SMTP_USER = 'conta@exemplo.br';
      process.env.SMTP_PASS = 'segredo-de-teste';

      expect(emailService.emailConfigurado()).toBe(true);
      await expect(emailService.enviarEmail(mensagem)).resolves.toEqual({ enviado: true });

      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.exemplo.br',
          port: 587,
          secure: false,
          auth: { user: 'conta@exemplo.br', pass: 'segredo-de-teste' },
        }),
      );
      expect(sendMail).toHaveBeenCalledWith({
        from: 'SERLabs <conta@exemplo.br>',
        to: 'maria@faculdade.edu.br',
        subject: 'Sua senha do SERLabs foi alterada',
        html: expect.stringContaining('Olá, Maria!'),
        text: expect.stringContaining('Olá, Maria!'),
      });
    });

    it('usa TLS direto na porta 465 e o remetente do MAIL_FROM', async () => {
      process.env.SMTP_PORT = '465';
      process.env.MAIL_FROM = 'Laboratórios <labs@exemplo.br>';

      await emailService.enviarEmail(mensagem);

      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ port: 465, secure: true, auth: undefined }),
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'Laboratórios <labs@exemplo.br>' }),
      );
    });

    it('SMTP_SECURE tem prioridade sobre a porta', async () => {
      process.env.SMTP_PORT = '465';
      process.env.SMTP_SECURE = 'false';

      await emailService.enviarEmail(mensagem);

      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ port: 465, secure: false }),
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'SERLabs <nao-responda@serlabs.local>' }),
      );
    });

    it('enviarEmail rejeita quando o servidor recusa', async () => {
      sendMail.mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(emailService.enviarEmail(mensagem)).rejects.toThrow('ECONNREFUSED');
    });

    it('dispararEmail envia sem bloquear quem chamou', async () => {
      expect(emailService.dispararEmail(mensagem)).toBeUndefined();
      await aguardarEnvio();

      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('dispararEmail registra a falha no log em vez de lançar', async () => {
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});
      const erro = new Error('ECONNREFUSED');
      sendMail.mockRejectedValue(erro);

      expect(() => emailService.dispararEmail(mensagem)).not.toThrow();
      await aguardarEnvio();

      expect(log).toHaveBeenCalledWith('Falha ao enviar o email "senha-alterada":', erro);
    });

    it('dispararEmail também não lança com modelo desconhecido', async () => {
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => emailService.dispararEmail({ ...mensagem, tipo: 'nao-existe' })).not.toThrow();
      await aguardarEnvio();

      expect(log).toHaveBeenCalledWith(
        'Falha ao enviar o email "nao-existe":',
        expect.objectContaining({ message: 'Modelo de email desconhecido: nao-existe' }),
      );
      expect(sendMail).not.toHaveBeenCalled();
    });
  });
});
