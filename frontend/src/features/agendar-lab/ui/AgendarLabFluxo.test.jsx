import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as areaApi from '@/entities/area/api/areaApi.js';
import * as labApi from '@/entities/laboratorio/api/laboratorioApi.js';
import * as dispApi from '@/entities/reserva/api/disponibilidadeApi.js';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import * as turmaApi from '@/entities/turma/api/turmaApi.js';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { AgendarLabModal } from './AgendarLabModal.jsx';

function makeToken(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const body = btoa(JSON.stringify({ exp, ...payload }));
  return `${header}.${body}.signature`;
}

const USER_DOCENTE = {
  id: 10,
  nome: 'Prof. Dr. Roberto Mendes',
  email: 'roberto.mendes@sereducacional.com',
  perfil: 'DOCENTE',
  role: 'DOCENTE',
};

const AREA_SAUDE = {
  id: 1,
  codigo: 'SAUDE',
  nome: 'Saúde',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
};

const AREA_TI = {
  id: 2,
  codigo: 'TI',
  nome: 'Tecnologia da Informação',
  antecedencia_min_horas: 24,
  antecedencia_max_dias: 30,
  duracao_bloco_min: null,
  buffer_min: 0,
};

const TURMA_TI = {
  id: 101,
  curso: 'Sistemas de Informação',
  disciplina: 'Programação Web',
  periodo: '4º',
  codigo: 'SI401',
  qtd_alunos: 30,
  turno: 'NOITE',
  modalidade: 'Presencial',
  horario_inicio: '18:30',
  horario_fim: '22:00',
  dias_semana: [2, 4],
  lider: 'Carlos Silva',
};

const TURMA_SAUDE_GRANDE = {
  id: 102,
  curso: 'Enfermagem',
  disciplina: 'Semiologia e Semiotécnica',
  periodo: '3º',
  codigo: 'ENF301',
  qtd_alunos: 70,
  turno: 'TARDE',
  modalidade: 'Presencial',
  horario_inicio: '13:00',
  horario_fim: '17:20',
  dias_semana: [1, 3],
  lider: 'Ana Paula Souza',
};

const LAB_TI = {
  id: 201,
  area_id: 2,
  area_codigo: 'TI',
  area: AREA_TI,
  nome: 'Lab de Informática 3',
  localizacao: 'Prédio B · Sala 202',
  capacidade: 40,
  ativo: true,
  equipamentos: ['Computadores Dell Core i7', 'Projetor Epson'],
  foto_url: null,
};

const LAB_SAUDE = {
  id: 202,
  area_id: 1,
  area_codigo: 'SAUDE',
  area: AREA_SAUDE,
  nome: 'Lab de Enfermagem 1',
  localizacao: 'Prédio A · Sala 101',
  capacidade: 35,
  ativo: true,
  equipamentos: ['Manequins clínicos de simulação', 'Macas hospitalares'],
  foto_url: null,
};

function renderFluxo(props = {}) {
  saveSession({
    token: makeToken({ id: USER_DOCENTE.id, perfil: 'DOCENTE' }),
    user: USER_DOCENTE,
  });
  return render(
    <SessionProvider>
      <ToastProvider>
        <AgendarLabModal open={true} {...props} />
      </ToastProvider>
    </SessionProvider>,
  );
}

const SO_DATA = [
  'nextTick',
  'setImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'performance',
  'hrtime',
];

describe('AgendarLabFluxo - Integração Completa do Fluxo (W9)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 10, 10, 0, 0), doNotFake: SO_DATA });
    window.localStorage.clear();
    jest.restoreAllMocks();

    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValue([TURMA_TI, TURMA_SAUDE_GRANDE]);
    jest.spyOn(areaApi, 'getAreas').mockResolvedValue([AREA_SAUDE, AREA_TI]);
    jest.spyOn(labApi, 'getLaboratorios').mockImplementation(async (params) => {
      if (params?.area_id === AREA_TI.id) return [LAB_TI];
      if (params?.area_id === AREA_SAUDE.id) return [LAB_SAUDE];
      return [LAB_TI, LAB_SAUDE];
    });
    jest.spyOn(labApi, 'getLaboratorio').mockImplementation(async (id) => {
      if (Number(id) === LAB_TI.id) return LAB_TI;
      if (Number(id) === LAB_SAUDE.id) return LAB_SAUDE;
      return null;
    });
    jest.spyOn(dispApi, 'getDisponibilidadeMes').mockResolvedValue([]);
    jest.spyOn(dispApi, 'getDisponibilidadeDia').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('Cenário 1: Fluxo feliz TI (seleciona turma -> escolhe lab TI -> sem PAP -> escolhe data e horário -> confere na revisão -> envia com sucesso -> exibe PedidoEnviado)', async () => {
    const dataValida = isoDateFromToday(5);
    const spyCriarReserva = jest.spyOn(reservaApi, 'criarReserva').mockResolvedValueOnce({
      id: 999,
      codigo: 'RES-2026-999',
      status: 'PENDENTE',
      created_at: new Date().toISOString(),
      laboratorio: LAB_TI,
      turma: TURMA_TI,
      data: dataValida,
      horarios: [
        {
          grupo: 1,
          qtd_alunos: 30,
          hora_inicio: '18:30',
          hora_fim: '20:10',
        },
      ],
    });

    renderFluxo();

    // 1. Passo Turma: seleciona curso e aguarda cascata auto-selecionar turma
    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, {
      target: { value: 'Sistemas de Informação' },
    });

    // Painel lateral deve exibir detalhes da turma
    await waitFor(() => {
      expect(screen.getByText('SI401')).toBeInTheDocument();
    });
    expect(screen.getAllByText('Sistemas de Informação').length).toBeGreaterThan(0);

    // Avança para Laboratório
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 2. Passo Laboratório
    expect(
      await screen.findByRole('radio', { name: 'Tecnologia da Informação' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Tecnologia da Informação' }));

    const selectLab = await screen.findByLabelText('Selecione o laboratório');
    fireEvent.change(selectLab, {
      target: { value: String(LAB_TI.id) },
    });
    await waitFor(() => {
      expect(screen.getByText('Lab de Informática 3')).toBeInTheDocument();
    });

    // Em TI, não deve haver campo de anexo de PAP
    expect(
      screen.queryByLabelText(/PAP \(Procedimento de Aula Prática\)/i),
    ).not.toBeInTheDocument();

    // Avança para Data e Hora
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 3. Passo Data e Hora
    expect(await screen.findByText('Escolha a data no calendário')).toBeInTheDocument();

    await waitFor(() => {
      expect(document.querySelector(`[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    if (!document.querySelector(`button[data-iso="${dataValida}"]`)) {
      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    }
    await waitFor(() => {
      expect(document.querySelector(`button[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    fireEvent.click(document.querySelector(`button[data-iso="${dataValida}"]`));

    // Abre o TimeRangePicker para definir horário
    const chipHorario = await screen.findByRole('button', { name: /Horário do Grupo 1/i });
    fireEvent.click(chipHorario);

    const dialogHorario = screen.getByRole('dialog', { name: /selecionar horário/i });
    const startHourWheel = within(dialogHorario).getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '18' }));
    const startMinuteWheel = within(dialogHorario).getByRole('listbox', {
      name: 'Minuto de início',
    });
    fireEvent.click(within(startMinuteWheel).getByRole('option', { name: '30' }));
    const endHourWheel = within(dialogHorario).getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '20' }));
    const endMinuteWheel = within(dialogHorario).getByRole('listbox', { name: 'Minuto de fim' });
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '10' }));
    fireEvent.click(within(dialogHorario).getByRole('button', { name: 'Concluir' }));

    // Avança para Revisão
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 4. Passo Revisão
    expect(await screen.findByRole('heading', { name: 'Revisão', level: 3 })).toBeInTheDocument();
    expect(screen.getByText('Lab de Informática 3')).toBeInTheDocument();
    expect(screen.getByText(/SI401/i)).toBeInTheDocument();
    expect(screen.getByText(/18:30/i)).toBeInTheDocument();

    // Envia o pedido
    const btnEnviar = screen.getByRole('button', { name: 'Enviar pedido' });
    expect(btnEnviar).not.toBeDisabled();
    fireEvent.click(btnEnviar);

    // 5. Sucesso - Pedido Enviado
    expect(await screen.findByText('Pedido enviado!')).toBeInTheDocument();
    expect(screen.getByText(/RES-2026-999/i)).toBeInTheDocument();
    expect(spyCriarReserva).toHaveBeenCalledTimes(1);
  });

  it('Cenário 2: Fluxo feliz Saúde (escolhe lab Saúde -> exige PAP -> avisa divisão em grupos -> define horários dos grupos com buffer -> conclui envio)', async () => {
    const dataValida = isoDateFromToday(6);
    const spyCriarReserva = jest.spyOn(reservaApi, 'criarReserva').mockResolvedValueOnce({
      id: 888,
      codigo: 'RES-SAUDE-888',
      status: 'PENDENTE',
      created_at: new Date().toISOString(),
      laboratorio: LAB_SAUDE,
      turma: TURMA_SAUDE_GRANDE,
      data: dataValida,
    });

    renderFluxo();

    // 1. Passo Turma: seleciona Enfermagem e aguarda auto-seleção da turma de 70 alunos
    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, {
      target: { value: 'Enfermagem' },
    });

    await waitFor(() => {
      expect(screen.getByText('ENF301')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 2. Passo Laboratório: Saúde
    expect(await screen.findByRole('radio', { name: 'Saúde' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

    const selectLab = await screen.findByLabelText('Selecione o laboratório');
    fireEvent.change(selectLab, {
      target: { value: String(LAB_SAUDE.id) },
    });
    await waitFor(() => {
      expect(screen.getByText('Lab de Enfermagem 1')).toBeInTheDocument();
    });

    // Deve exibir aviso de fracionamento em 2 grupos
    expect(
      await screen.findByText(/Sua turma será dividida em 2 grupos de até 35 alunos/i),
    ).toBeInTheDocument();

    // Campo de PAP é exibido
    const uploadInput = screen.getByLabelText(/PAP \(Procedimento de Aula Prática\) \*/i);
    expect(uploadInput).toBeInTheDocument();

    // Tentar avançar sem PAP deve ser bloqueado pela validação
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    const errosPap = await screen.findAllByText(
      /O anexo da PAP é obrigatório para laboratórios de Saúde/i,
    );
    expect(errosPap.length).toBeGreaterThan(0);

    // Anexa arquivo PAP
    const file = new File(['conteudo fake pdf'], 'roteiro-semiologia.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(uploadInput, { target: { files: [file] } });

    // Preenche código opcional da PAP
    const papCodInput = screen.getByLabelText(/Código ou título da PAP/i);
    fireEvent.change(papCodInput, { target: { value: 'PAP-ENF-03' } });

    // Avança para Data e Hora
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 3. Passo Data e Hora
    expect(await screen.findByText('Escolha a data no calendário')).toBeInTheDocument();

    await waitFor(() => {
      expect(document.querySelector(`[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    if (!document.querySelector(`button[data-iso="${dataValida}"]`)) {
      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    }
    await waitFor(() => {
      expect(document.querySelector(`button[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    fireEvent.click(document.querySelector(`button[data-iso="${dataValida}"]`));

    // Abre TimeRangePicker do Grupo 1: 13:00 - 14:40
    const chipGrupo1 = await screen.findByRole('button', { name: /Horário do Grupo 1/i });
    fireEvent.click(chipGrupo1);

    const dialog1 = screen.getByRole('dialog', { name: /selecionar horário/i });
    const startHour1 = within(dialog1).getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHour1).getByRole('option', { name: '13' }));
    const startMin1 = within(dialog1).getByRole('listbox', { name: 'Minuto de início' });
    fireEvent.click(within(startMin1).getByRole('option', { name: '00' }));
    const endHour1 = within(dialog1).getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHour1).getByRole('option', { name: '14' }));
    const endMin1 = within(dialog1).getByRole('listbox', { name: 'Minuto de fim' });
    fireEvent.click(within(endMin1).getByRole('option', { name: '40' }));
    fireEvent.click(within(dialog1).getByRole('button', { name: 'Concluir' }));

    // sugerirSequencia sugere automaticamente 14:45 - 16:25 para o Grupo 2
    // Avança para Revisão
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // 4. Passo Revisão
    expect(await screen.findByRole('heading', { name: 'Revisão', level: 3 })).toBeInTheDocument();
    expect(screen.getByText('Lab de Enfermagem 1')).toBeInTheDocument();
    expect(screen.getByText(/PAP-ENF-03/i)).toBeInTheDocument();
    expect(screen.getByText(/roteiro-semiologia\.pdf/i)).toBeInTheDocument();
    expect(screen.getByText(/Grupo 1/i)).toBeInTheDocument();
    expect(screen.getByText(/Grupo 2/i)).toBeInTheDocument();

    // Envia o pedido
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    // 5. Sucesso
    expect(await screen.findByText('Pedido enviado!')).toBeInTheDocument();
    expect(spyCriarReserva).toHaveBeenCalledTimes(1);
  });

  it('Cenário 3: Troca de Saúde para TI descarta PAP anexado com toast informativo', async () => {
    renderFluxo();

    // Passo 1: Seleciona turma
    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, {
      target: { value: 'Enfermagem' },
    });

    await waitFor(() => {
      expect(screen.getByText('ENF301')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // Passo 2: Seleciona Saúde e anexa PAP
    expect(await screen.findByRole('radio', { name: 'Saúde' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

    const selectLab = await screen.findByLabelText('Selecione o laboratório');
    fireEvent.change(selectLab, {
      target: { value: String(LAB_SAUDE.id) },
    });
    await waitFor(() => {
      expect(screen.getByText('Lab de Enfermagem 1')).toBeInTheDocument();
    });

    const uploadInput = await screen.findByLabelText(/PAP \(Procedimento de Aula Prática\) \*/i);
    const file = new File(['conteudo fake pdf'], 'pap-original.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(uploadInput, { target: { files: [file] } });

    // Agora muda a área para Tecnologia da Informação
    fireEvent.click(screen.getByRole('radio', { name: 'Tecnologia da Informação' }));

    // Deve exibir o toast informativo de que o PAP foi removido
    expect(
      await screen.findByText('O PAP foi removido porque o laboratório não é de Saúde'),
    ).toBeInTheDocument();

    // O upload de PAP não deve mais existir na tela
    expect(
      screen.queryByLabelText(/PAP \(Procedimento de Aula Prática\)/i),
    ).not.toBeInTheDocument();
  });

  it('Cenário 4: Horário ocupado por pedido bloqueia envio com erro 409 e redireciona para o passo de data', async () => {
    const dataValida = isoDateFromToday(5);
    const erro409 = new Error('Conflito de horário no laboratório.');
    erro409.status = 409;
    jest.spyOn(reservaApi, 'criarReserva').mockRejectedValueOnce(erro409);

    renderFluxo();

    // Turma
    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, {
      target: { value: 'Sistemas de Informação' },
    });
    await waitFor(() => {
      expect(screen.getByText('SI401')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // Lab
    expect(
      await screen.findByRole('radio', { name: 'Tecnologia da Informação' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Tecnologia da Informação' }));
    const selectLab = await screen.findByLabelText('Selecione o laboratório');
    fireEvent.change(selectLab, {
      target: { value: String(LAB_TI.id) },
    });
    await waitFor(() => {
      expect(screen.getByText('Lab de Informática 3')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // Data e Hora
    expect(await screen.findByText('Escolha a data no calendário')).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelector(`[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    fireEvent.click(document.querySelector(`[data-iso="${dataValida}"]`));

    const chipHorario = await screen.findByRole('button', { name: /Horário do Grupo 1/i });
    fireEvent.click(chipHorario);

    const dialogHorario = screen.getByRole('dialog', { name: /selecionar horário/i });
    const startHourWheel = within(dialogHorario).getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '18' }));
    const startMinuteWheel = within(dialogHorario).getByRole('listbox', {
      name: 'Minuto de início',
    });
    fireEvent.click(within(startMinuteWheel).getByRole('option', { name: '30' }));
    const endHourWheel = within(dialogHorario).getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '20' }));
    const endMinuteWheel = within(dialogHorario).getByRole('listbox', { name: 'Minuto de fim' });
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '10' }));
    fireEvent.click(within(dialogHorario).getByRole('button', { name: 'Concluir' }));

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // Revisão
    expect(await screen.findByRole('heading', { name: 'Revisão', level: 3 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    // Espera o alerta de conflito aparecer
    expect(await screen.findByText(/Conflito de horário:/i)).toBeInTheDocument();

    // Clica no botão de alterar horário (redireciona para o passo de data e hora)
    const btnAlterar = screen.getByRole('button', { name: /Alterar data e horário/i });
    fireEvent.click(btnAlterar);

    // Deve voltar para o passo de Data e Hora
    expect(screen.getByText('Escolha a data no calendário')).toBeInTheDocument();
  });

  it('Cenário 5: Cancelamento com dados preenchidos aciona ConfirmDialog', async () => {
    const onClose = jest.fn();
    renderFluxo({ onClose });

    // Preenche turma
    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, {
      target: { value: 'Sistemas de Informação' },
    });
    await waitFor(() => {
      expect(screen.getByText('SI401')).toBeInTheDocument();
    });

    // Clica em Cancelar
    const btnCancelar = screen.getByRole('button', { name: 'Cancelar' });
    fireEvent.click(btnCancelar);

    // Deve abrir o ConfirmDialog
    expect(screen.getByText('Descartar o pedido?')).toBeInTheDocument();
    expect(
      screen.getByText('As informações preenchidas até agora serão perdidas.'),
    ).toBeInTheDocument();

    // Clica em "Continuar editando" -> modal permanece aberto
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(screen.queryByText('Descartar o pedido?')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Clica em Cancelar novamente e desta vez confirma Descartar
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('Descartar o pedido?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
