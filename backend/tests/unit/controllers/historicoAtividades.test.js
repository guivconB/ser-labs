import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/auditLogModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findPaginated: jest.fn(),
  findForExport: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/userServices.js', () => {
  class SenhaInvalidaError extends Error {}
  class UsuarioAnonimizadoError extends Error {}
  class UltimoAdminError extends Error {}
  return {
    SENHA_MIN: 8,
    SENHA_MAX: 72,
    SenhaInvalidaError,
    UsuarioAnonimizadoError,
    UltimoAdminError,
    loginUser: jest.fn(),
    changePassword: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
    updateOwnProfile: jest.fn(),
  };
});

jest.unstable_mockModule('../../../src/services/reservationServices.js', () => ({
  createReservation: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/trocaServices.js', () => ({
  isValidId: (id) => Number.isInteger(id) && id > 0,
  solicitarTroca: jest.fn(),
  responderTroca: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/reservaBlocoServices.js', () => ({
  isValidBlocoId: (id) => Number.isInteger(id) && id > 0,
  iniciarAula: jest.fn(),
  finalizarAula: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/feedbackServices.js', () => ({
  validateFeedbackInput: jest.fn(),
  enviarFeedback: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/lgpdService.js', () => {
  class UltimaCoordenacaoError extends Error {}
  class UltimoAdminError extends Error {}
  return {
    TIPOS_CONSENTIMENTO: ['TERMOS_USO', 'POLITICA_PRIVACIDADE'],
    TERMOS_VERSAO_ATUAL: '1.0',
    UltimaCoordenacaoError,
    UltimoAdminError,
    registrarConsentimentos: jest.fn(),
    obterDadosTitular: jest.fn(),
    anonimizarContaPropria: jest.fn(),
  };
});

jest.unstable_mockModule('../../../src/services/relatorioServices.js', () => ({
  parseFiltrosRelatorio: jest.fn(() => ({
    filtros: { mes_ano: '2026-12', meses: 1, area_codigo: null },
  })),
  nomeArquivoCsv: jest.fn(() => 'relatorio-2026-12.csv'),
  gerarCsvRelatorio: jest.fn(),
  gerarPdfRelatorio: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/equipamentoServices.js', () => ({
  createEquipamento: jest.fn(),
  updateEquipamento: jest.fn(),
  deleteEquipamento: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/turmaServices.js', () => ({
  isValidTurmaId: (id) => Number.isInteger(id) && id > 0,
  validateTurma: jest.fn(),
  createTurma: jest.fn(),
  updateTurma: jest.fn(),
  deleteTurma: jest.fn(),
}));

const auditLogModel = await import('../../../src/models/auditLogModel.js');
const userService = await import('../../../src/services/userServices.js');
const reservationService = await import('../../../src/services/reservationServices.js');
const trocaService = await import('../../../src/services/trocaServices.js');
const reservaBlocoService = await import('../../../src/services/reservaBlocoServices.js');
const feedbackService = await import('../../../src/services/feedbackServices.js');
const lgpdService = await import('../../../src/services/lgpdService.js');
const relatorioService = await import('../../../src/services/relatorioServices.js');
const equipamentoService = await import('../../../src/services/equipamentoServices.js');
const turmaService = await import('../../../src/services/turmaServices.js');

const userController = await import('../../../src/controllers/userController.js');
const reservationController = await import('../../../src/controllers/reservationController.js');
const trocaController = await import('../../../src/controllers/trocaController.js');
const reservaBlocoController = await import('../../../src/controllers/reservaBlocoController.js');
const feedbackController = await import('../../../src/controllers/feedbackController.js');
const lgpdController = await import('../../../src/controllers/lgpdController.js');
const relatorioController = await import('../../../src/controllers/relatorioController.js');
const equipamentoController = await import('../../../src/controllers/equipamentoController.js');
const turmaController = await import('../../../src/controllers/turmaController.js');

function makeRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
  };
  return res;
}

describe('Registro de histórico de atividades em todos os domínios (#40)', () => {
  beforeEach(() => {
    auditLogModel.create.mockResolvedValue({ id: 1 });
  });

  it('grava LOGIN_SUCCESS, LOGIN_FAILED (sem email/senha) e LOGOUT', async () => {
    userService.loginUser.mockResolvedValueOnce({
      token: 'jwt',
      user: { id: 7, nome: 'Ana', email: 'ana@serlabs.edu.br', perfil: 'DOCENTE', unidade_id: 1 },
    });
    const resOk = makeRes();
    await userController.loginUser(
      { body: { email: 'ana@serlabs.edu.br', senha: 'SenhaSecreta123' } },
      resOk,
      jest.fn(),
    );
    expect(resOk.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'LOGIN_SUCCESS',
        resultado: 'SUCESSO',
        usuario_id: 7,
        perfil: 'DOCENTE',
        entidade: 'autenticacao',
      }),
    );

    const errInexistente = new Error('Email ou senha inválidos');
    errInexistente.auditContext = { motivo: 'EMAIL_INEXISTENTE' };
    userService.loginUser.mockRejectedValueOnce(errInexistente);
    const resFail1 = makeRes();
    await userController.loginUser(
      { body: { email: 'naoexiste@serlabs.edu.br', senha: 'SenhaSecreta123' } },
      resFail1,
      jest.fn(),
    );
    expect(resFail1.statusCode).toBe(401);
    const lastCall1 = auditLogModel.create.mock.calls.at(-1)[0];
    expect(lastCall1).toMatchObject({
      acao: 'LOGIN_FAILED',
      resultado: 'FALHA',
      usuario_id: null,
      detalhes: { motivo: 'EMAIL_INEXISTENTE' },
    });
    expect(JSON.stringify(lastCall1)).not.toContain('naoexiste@serlabs.edu.br');
    expect(JSON.stringify(lastCall1)).not.toContain('SenhaSecreta123');

    const errSenha = new Error('Email ou senha inválidos');
    errSenha.auditContext = {
      motivo: 'SENHA_INCORRETA',
      usuarioId: 7,
      perfil: 'DOCENTE',
      unidadeId: 1,
    };
    userService.loginUser.mockRejectedValueOnce(errSenha);
    const resFail2 = makeRes();
    await userController.loginUser(
      { body: { email: 'ana@serlabs.edu.br', senha: 'errada' } },
      resFail2,
      jest.fn(),
    );
    expect(resFail2.statusCode).toBe(401);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'LOGIN_FAILED',
        resultado: 'FALHA',
        usuario_id: 7,
        perfil: 'DOCENTE',
        unidade_id: 1,
        detalhes: { motivo: 'SENHA_INCORRETA' },
      }),
    );

    const resLogout = makeRes();
    await userController.logoutUser(
      { user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 }, unidadeId: 1 },
      resLogout,
    );
    expect(resLogout.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'LOGOUT',
        resultado: 'SUCESSO',
        usuario_id: 7,
        perfil: 'DOCENTE',
        entidade: 'autenticacao',
      }),
    );
  });

  it('grava CHANGE_PASSWORD (sucesso e falha), REQUEST_PASSWORD_RESET, RESET_PASSWORD e UPDATE_OWN_PROFILE', async () => {
    userService.changePassword.mockResolvedValueOnce(true);
    const resPassOk = makeRes();
    await userController.changeOwnPassword(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { senha_atual: 'Velha1234', senha_nova: 'Nova12345' },
      },
      resPassOk,
      jest.fn(),
    );
    expect(resPassOk.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'CHANGE_PASSWORD', resultado: 'SUCESSO', usuario_id: 7 }),
    );
    expect(JSON.stringify(auditLogModel.create.mock.calls.at(-1))).not.toContain('Nova12345');

    userService.changePassword.mockRejectedValueOnce(
      new userService.SenhaInvalidaError('Senha atual incorreta'),
    );
    const resPassFail = makeRes();
    await userController.changeOwnPassword(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { senha_atual: 'Errada123', senha_nova: 'Nova12345' },
      },
      resPassFail,
      jest.fn(),
    );
    expect(resPassFail.statusCode).toBe(400);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CHANGE_PASSWORD',
        resultado: 'FALHA',
        detalhes: { motivo: 'SENHA_INCORRETA' },
      }),
    );

    userService.requestPasswordReset.mockImplementationOnce(async (_email, { onAudit }) => {
      onAudit?.({ enviado: true, usuarioId: 7, perfil: 'DOCENTE', unidadeId: 1 });
    });
    const resForgot = makeRes();
    await userController.forgotPassword({ body: { email: 'ana@serlabs.edu.br' } }, resForgot);
    expect(resForgot.statusCode).toBe(200);
    const forgotLog = auditLogModel.create.mock.calls.at(-1)[0];
    expect(forgotLog).toMatchObject({
      acao: 'REQUEST_PASSWORD_RESET',
      resultado: 'SUCESSO',
      usuario_id: 7,
      detalhes: { enviado: true },
    });
    expect(JSON.stringify(forgotLog)).not.toContain('ana@serlabs.edu.br');

    userService.resetPassword.mockResolvedValueOnce({
      usuarioId: 7,
      perfil: 'DOCENTE',
      unidadeId: 1,
    });
    const resResetOk = makeRes();
    await userController.resetPassword(
      { body: { token: 'token-secreto', senha_nova: 'NovaSenha123' } },
      resResetOk,
      jest.fn(),
    );
    expect(resResetOk.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'RESET_PASSWORD', resultado: 'SUCESSO', usuario_id: 7 }),
    );
    expect(JSON.stringify(auditLogModel.create.mock.calls.at(-1))).not.toContain('token-secreto');

    const tokenErr = new Error('Link de redefinição inválido ou expirado');
    tokenErr.code = 'INVALID_RESET_TOKEN';
    userService.resetPassword.mockRejectedValueOnce(tokenErr);
    const resResetFail = makeRes();
    await userController.resetPassword(
      { body: { token: 'token-invalido', senha_nova: 'NovaSenha123' } },
      resResetFail,
      jest.fn(),
    );
    expect(resResetFail.statusCode).toBe(400);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'RESET_PASSWORD',
        resultado: 'FALHA',
        detalhes: { motivo: 'TOKEN_INVALIDO_OU_EXPIRADO' },
      }),
    );

    userService.updateOwnProfile.mockResolvedValueOnce({
      id: 7,
      nome: 'Ana Atualizada',
      ativo: 1,
    });
    const resMe = makeRes();
    await userController.updateOwnProfile(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { nome: 'Ana Atualizada', curso_vinculado: 'Enfermagem' },
      },
      resMe,
      jest.fn(),
    );
    expect(resMe.statusCode).toBe(200);
    const meLog = auditLogModel.create.mock.calls.at(-1)[0];
    expect(meLog).toMatchObject({
      acao: 'UPDATE_OWN_PROFILE',
      detalhes: { campos_alterados: ['nome', 'curso_vinculado'] },
    });
    expect(JSON.stringify(meLog)).not.toContain('Ana Atualizada');
  });

  it('grava CREATE_RESERVATION, trocas, START_CLASS, FINISH_CLASS e CREATE_FEEDBACK', async () => {
    reservationService.createReservation.mockResolvedValueOnce({
      id: 42,
      codigo: 'SAU-2026-00042',
      status: 'PENDENTE',
      laboratorio_id: 3,
      blocos: [{ id: 100 }],
    });
    const resCreateRes = makeRes();
    await reservationController.createReservation(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: {
          laboratorio_id: 3,
          disciplina: 'Anatomia',
          horarios: [{ data: '2026-12-10', hora_inicio: '08:00', hora_fim: '10:00' }],
        },
      },
      resCreateRes,
      jest.fn(),
    );
    expect(resCreateRes.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_RESERVATION',
        entidade: 'reservas',
        entidade_id: 42,
        detalhes: expect.objectContaining({ codigo: 'SAU-2026-00042', qtd_blocos: 1 }),
      }),
    );

    trocaService.solicitarTroca.mockResolvedValueOnce({ id: 9, tipo: 'DIRETA', laboratorio_id: 3 });
    const resSol = makeRes();
    await trocaController.solicitar(
      { user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 }, unidadeId: 1, body: {} },
      resSol,
      jest.fn(),
    );
    expect(resSol.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'REQUEST_TROCA', entidade: 'solicitacoes_troca' }),
    );

    for (const [acaoBody, expected] of [
      ['ACEITAR', 'ACCEPT_TROCA'],
      ['RECUSAR', 'REJECT_TROCA'],
      ['CANCELAR', 'CANCEL_TROCA'],
    ]) {
      trocaService.responderTroca.mockResolvedValueOnce({ id: 9, status: acaoBody });
      const resResp = makeRes();
      await trocaController.responder(
        {
          params: { id: '9' },
          user: { id: 8, perfil: 'DOCENTE', unidade_id: 1 },
          unidadeId: 1,
          body: { acao: acaoBody },
        },
        resResp,
        jest.fn(),
      );
      expect(resResp.statusCode).toBe(200);
      expect(auditLogModel.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ acao: expected, entidade: 'solicitacoes_troca', entidade_id: 9 }),
      );
    }

    reservaBlocoService.iniciarAula.mockResolvedValueOnce({ reserva_id: 42, laboratorio_id: 3 });
    const resIni = makeRes();
    await reservaBlocoController.iniciar(
      { params: { id: '100' }, user: { id: 2, perfil: 'TECNICO', unidade_id: 1 }, unidadeId: 1 },
      resIni,
      jest.fn(),
    );
    expect(resIni.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'START_CLASS', entidade: 'uso_laboratorio' }),
    );

    reservaBlocoService.finalizarAula.mockResolvedValueOnce({ reserva_id: 42, laboratorio_id: 3 });
    const resFim = makeRes();
    await reservaBlocoController.finalizar(
      { params: { id: '100' }, user: { id: 2, perfil: 'TECNICO', unidade_id: 1 }, unidadeId: 1 },
      resFim,
      jest.fn(),
    );
    expect(resFim.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'FINISH_CLASS', entidade: 'uso_laboratorio' }),
    );

    feedbackService.validateFeedbackInput.mockReturnValueOnce({
      data: { reserva_bloco_id: 100, nota: 5, comentario: 'Excelente' },
    });
    feedbackService.enviarFeedback.mockResolvedValueOnce({ id: 55 });
    const resFb = makeRes();
    await feedbackController.criar(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { reserva_bloco_id: 100, nota: 5 },
      },
      resFb,
      jest.fn(),
    );
    expect(resFb.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_FEEDBACK',
        entidade: 'feedbacks',
        entidade_id: 55,
      }),
    );
  });

  it('grava ações de LGPD, relatórios (CSV/PDF), equipamentos e turmas sem quebrar se auditoria falhar', async () => {
    auditLogModel.create.mockRejectedValue(new Error('Falha no log'));

    lgpdService.registrarConsentimentos.mockResolvedValueOnce([{ id: 1 }]);
    const resConsent = makeRes();
    await lgpdController.registrarConsentimento(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { aceito: true },
        headers: {},
      },
      resConsent,
      jest.fn(),
    );
    expect(resConsent.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'LGPD_CONSENT', entidade: 'lgpd' }),
    );

    lgpdService.obterDadosTitular.mockResolvedValueOnce({ titular: { id: 7 } });
    const resExportDados = makeRes();
    await lgpdController.obterMeusDados(
      { user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 }, unidadeId: 1 },
      resExportDados,
      jest.fn(),
    );
    expect(resExportDados.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'LGPD_EXPORT_DATA', entidade: 'lgpd' }),
    );

    lgpdService.anonimizarContaPropria.mockResolvedValueOnce(true);
    const resAnon = makeRes();
    await lgpdController.solicitarExclusao(
      {
        user: { id: 7, perfil: 'DOCENTE', unidade_id: 1 },
        unidadeId: 1,
        body: { senha_atual: 'Senha1234', confirmacao: true },
      },
      resAnon,
      jest.fn(),
    );
    expect(resAnon.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'LGPD_ANONYMIZE_ACCOUNT', entidade: 'usuarios' }),
    );

    relatorioService.parseFiltrosRelatorio.mockReturnValue({
      filtros: { mes_ano: '2026-12', meses: 1, area_codigo: null },
    });
    relatorioService.nomeArquivoCsv.mockReturnValue('relatorio-2026-12.csv');
    relatorioService.gerarCsvRelatorio.mockResolvedValueOnce('col1;col2\n1;2');
    const resCsv = makeRes();
    await relatorioController.exportarRelatorio(
      { user: { id: 1, perfil: 'COORDENACAO', unidade_id: 1 }, unidadeId: 1, query: {} },
      resCsv,
    );
    expect(resCsv.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'EXPORT_RELATORIO_CSV', entidade: 'relatorios' }),
    );

    relatorioService.gerarPdfRelatorio.mockResolvedValueOnce(Buffer.from('%PDF'));
    const resPdf = makeRes();
    await relatorioController.exportarRelatorioPdf(
      { user: { id: 1, perfil: 'COORDENACAO', unidade_id: 1 }, unidadeId: 1, query: {} },
      resPdf,
    );
    expect(resPdf.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'EXPORT_RELATORIO_PDF', entidade: 'relatorios' }),
    );

    equipamentoService.createEquipamento.mockResolvedValueOnce({
      id: 30,
      quantidade: 4,
      estado: 'OPERACIONAL',
    });
    const resEqC = makeRes();
    await equipamentoController.createEquipamento(
      {
        params: { id: '3' },
        user: { id: 2, perfil: 'TECNICO', unidade_id: 1 },
        unidadeId: 1,
        body: {},
      },
      resEqC,
      jest.fn(),
    );
    expect(resEqC.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'CREATE_EQUIPAMENTO', entidade: 'equipamentos' }),
    );

    equipamentoService.updateEquipamento.mockResolvedValueOnce({ id: 30, estado: 'MANUTENCAO' });
    const resEqU = makeRes();
    await equipamentoController.updateEquipamento(
      {
        params: { id: '30' },
        user: { id: 2, perfil: 'TECNICO', unidade_id: 1 },
        unidadeId: 1,
        body: { estado: 'MANUTENCAO' },
      },
      resEqU,
      jest.fn(),
    );
    expect(resEqU.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'UPDATE_EQUIPAMENTO', entidade: 'equipamentos' }),
    );

    equipamentoService.deleteEquipamento.mockResolvedValueOnce(true);
    const resEqD = makeRes();
    await equipamentoController.deleteEquipamento(
      { params: { id: '30' }, user: { id: 2, perfil: 'TECNICO', unidade_id: 1 }, unidadeId: 1 },
      resEqD,
      jest.fn(),
    );
    expect(resEqD.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'DELETE_EQUIPAMENTO', entidade: 'equipamentos' }),
    );

    turmaService.validateTurma.mockReturnValue({
      data: { codigo: 'ENF-2026-1', nome: 'Enfermagem 1', qtd_alunos: 30 },
    });
    turmaService.createTurma.mockResolvedValueOnce({
      id: 12,
      codigo: 'ENF-2026-1',
      qtd_alunos: 30,
    });
    const resTurC = makeRes();
    await turmaController.createTurma(
      { user: { id: 1, perfil: 'COORDENACAO', unidade_id: 1 }, unidadeId: 1, body: {} },
      resTurC,
    );
    expect(resTurC.statusCode).toBe(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'CREATE_TURMA', entidade: 'turmas' }),
    );

    turmaService.updateTurma.mockResolvedValueOnce({
      id: 12,
      codigo: 'ENF-2026-1',
      qtd_alunos: 35,
    });
    const resTurU = makeRes();
    await turmaController.updateTurma(
      {
        params: { id: '12' },
        user: { id: 1, perfil: 'COORDENACAO', unidade_id: 1 },
        unidadeId: 1,
        body: {},
      },
      resTurU,
    );
    expect(resTurU.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'UPDATE_TURMA', entidade: 'turmas' }),
    );

    turmaService.deleteTurma.mockResolvedValueOnce(true);
    const resTurD = makeRes();
    await turmaController.deleteTurma(
      { params: { id: '12' }, user: { id: 1, perfil: 'COORDENACAO', unidade_id: 1 }, unidadeId: 1 },
      resTurD,
    );
    expect(resTurD.statusCode).toBe(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'DELETE_TURMA', entidade: 'turmas' }),
    );
  });
});
