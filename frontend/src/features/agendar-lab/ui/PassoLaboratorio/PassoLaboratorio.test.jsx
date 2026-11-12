import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as areaApi from '@/entities/area/api/areaApi.js';
import * as labApi from '@/entities/laboratorio/api/laboratorioApi.js';
import { PainelLaboratorio } from './PainelLaboratorio.jsx';
import { PassoLaboratorio } from './PassoLaboratorio.jsx';
import { validarPassoLaboratorio } from './validarPassoLaboratorio.js';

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
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: null,
  duracao_bloco_min: null,
  buffer_min: 5,
};

const LAB_ENFERMAGEM = {
  id: 4,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Enfermagem 1',
  localizacao: 'Sala 501',
  capacidade: 35,
  descricao: 'Ambiente simulado para práticas.',
  equipamentos: [{ id: 1, nome: 'Manequim Adulto', quantidade: 4, estado: 'OPERACIONAL' }],
};

const LAB_TI = {
  id: 1,
  area_id: 2,
  area_codigo: 'TI',
  nome: 'Informática LAB 01',
  localizacao: 'Sala 701',
  capacidade: 50,
  descricao: 'Laboratório de computadores.',
  equipamentos: [{ id: 2, nome: 'Dell OptiPlex', quantidade: 50, estado: 'OPERACIONAL' }],
};

describe('PassoLaboratorio (W4)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(areaApi, 'getAreas').mockResolvedValue([AREA_SAUDE, AREA_TI]);
    jest.spyOn(labApi, 'getLaboratorios').mockImplementation(async ({ area_id }) => {
      if (area_id === AREA_TI.id) return [LAB_TI];
      return [LAB_ENFERMAGEM];
    });
    jest.spyOn(labApi, 'getLaboratorio').mockImplementation(async (id) => {
      if (String(id) === '1') return LAB_TI;
      return LAB_ENFERMAGEM;
    });
  });

  it('carrega e exibe áreas no SegmentedControl e laboratórios no SelectField', async () => {
    render(<PassoLaboratorio rascunho={{ area: AREA_SAUDE, laboratorio: null }} />);

    expect(await screen.findByRole('radio', { name: 'Saúde' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tecnologia da Informação' })).not.toBeChecked();

    const select = await screen.findByLabelText('Selecione o laboratório');
    expect(select).toBeInTheDocument();
    expect(screen.getByText(/Enfermagem 1 \(até 35 pessoas\)/i)).toBeInTheDocument();
  });

  it('busca os laboratórios pelo area_id da área (o backend não filtra por código)', async () => {
    render(<PassoLaboratorio rascunho={{ area: AREA_SAUDE, laboratorio: null }} />);
    await screen.findByLabelText('Selecione o laboratório');

    expect(labApi.getLaboratorios).toHaveBeenCalledWith({ area_id: AREA_SAUDE.id, ativo: true });
    expect(labApi.getLaboratorios).not.toHaveBeenCalledWith(
      expect.objectContaining({ area_codigo: expect.anything() }),
    );
  });

  it('sem rascunho de área, espera as áreas carregarem e usa o id da área padrão (Saúde)', async () => {
    render(<PassoLaboratorio rascunho={{ laboratorio: null }} />);

    expect(await screen.findByText(/Enfermagem 1 \(até 35 pessoas\)/i)).toBeInTheDocument();
    expect(labApi.getLaboratorios).toHaveBeenCalledTimes(1);
    expect(labApi.getLaboratorios).toHaveBeenCalledWith({ area_id: 1, ativo: true });
  });

  it('mudar para TI altera a área, limpa o lab selecionado e chama onChange', async () => {
    const onChange = jest.fn();

    render(
      <PassoLaboratorio
        rascunho={{ area: AREA_SAUDE, laboratorio: LAB_ENFERMAGEM }}
        onChange={onChange}
      />,
    );

    const radioTI = await screen.findByRole('radio', { name: 'Tecnologia da Informação' });
    fireEvent.click(radioTI);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ laboratorio: null, area: AREA_TI });
    });
  });

  it('ao selecionar laboratório, busca detalhes com getLaboratorio e dispara onChange', async () => {
    const onChange = jest.fn();

    render(
      <PassoLaboratorio rascunho={{ area: AREA_SAUDE, laboratorio: null }} onChange={onChange} />,
    );

    const select = await screen.findByLabelText('Selecione o laboratório');
    fireEvent.change(select, { target: { value: '4' } });

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ laboratorio: LAB_ENFERMAGEM, area: AREA_SAUDE });
    });
  });

  it('exibe avisos amarelos de capacidade e de fracionamento quando aplicável', async () => {
    render(
      <PassoLaboratorio
        rascunho={{
          area: AREA_SAUDE,
          laboratorio: { ...LAB_ENFERMAGEM, capacidade: 30 },
          turma: { qtd_alunos: 70 },
        }}
      />,
    );

    expect(
      await screen.findByText(
        /Sua turma tem 70 alunos e este laboratório comporta até 30 pessoas\./i,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/Sua turma será dividida em 2 grupos de até 35 alunos/i),
    ).toBeInTheDocument();
  });

  it('anexo de PAP só aparece para laboratórios de Saúde', async () => {
    const { rerender } = render(
      <PassoLaboratorio
        rascunho={{
          area: AREA_TI,
          laboratorio: LAB_TI,
        }}
      />,
    );

    // Em TI não deve exibir FileUpload do PAP
    expect(screen.queryByText(/PAP \(Procedimento de Aula Prática\)/i)).not.toBeInTheDocument();

    // Em Saúde, com lab selecionado, exibe FileUpload e TextField de código
    rerender(
      <PassoLaboratorio
        rascunho={{
          area: AREA_SAUDE,
          laboratorio: LAB_ENFERMAGEM,
        }}
      />,
    );

    expect(await screen.findByText(/PAP \(Procedimento de Aula Prática\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Código ou título da PAP/i)).toBeInTheDocument();
  });

  it('validarPassoLaboratorio valida ausência de laboratório e obrigatoriedade de PAP em Saúde', () => {
    expect(validarPassoLaboratorio({ laboratorio: null })).toEqual({
      laboratorio: 'Escolha o laboratório',
    });

    // TI sem PAP é válido
    expect(
      validarPassoLaboratorio({
        area: AREA_TI,
        laboratorio: LAB_TI,
        pap: null,
      }),
    ).toEqual({});

    // Saúde sem PAP é inválido
    expect(
      validarPassoLaboratorio({
        area: AREA_SAUDE,
        laboratorio: LAB_ENFERMAGEM,
        pap: null,
      }),
    ).toEqual({
      pap: 'O anexo da PAP é obrigatório para laboratórios de Saúde',
    });

    // Saúde com PAP é válido
    expect(
      validarPassoLaboratorio({
        area: AREA_SAUDE,
        laboratorio: LAB_ENFERMAGEM,
        pap: new File([''], 'pap.pdf', { type: 'application/pdf' }),
      }),
    ).toEqual({});
  });

  it('PainelLaboratorio renderiza detalhes completos do laboratório e equipamentos', () => {
    const { rerender } = render(<PainelLaboratorio rascunho={{ laboratorio: null }} />);
    expect(screen.getByText(/Selecione a área e um laboratório/i)).toBeInTheDocument();

    rerender(
      <PainelLaboratorio
        rascunho={{
          area: AREA_SAUDE,
          laboratorio: LAB_ENFERMAGEM,
        }}
      />,
    );

    expect(screen.getByText('Enfermagem 1')).toBeInTheDocument();
    expect(screen.getByText('Sala 501')).toBeInTheDocument();
    expect(screen.getByText(/Comporta até/i)).toBeInTheDocument();
    expect(screen.getByText('Manequim Adulto')).toBeInTheDocument();
    expect(screen.getByText(/4 un\./i)).toBeInTheDocument();
    expect(screen.queryByText(/OPERACIONAL/)).not.toBeInTheDocument();
  });

  it('PainelLaboratorio avisa quando um equipamento está em manutenção', () => {
    const laboratorio = {
      ...LAB_ENFERMAGEM,
      equipamentos: [{ id: 3, nome: 'Bancada', quantidade: 2, estado: 'EM_MANUTENCAO' }],
    };

    render(<PainelLaboratorio rascunho={{ area: AREA_SAUDE, laboratorio }} />);

    expect(screen.getByText('Bancada')).toBeInTheDocument();
    expect(screen.getByText(/Em manutenção/)).toBeInTheDocument();
  });
});
