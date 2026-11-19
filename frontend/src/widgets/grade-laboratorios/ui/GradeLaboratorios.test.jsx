import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getAreas } from '@/entities/area';
import {
  atualizarLaboratorio,
  criarLaboratorio,
  desativarLaboratorio,
  getLaboratorios,
  reativarLaboratorio,
} from '@/entities/laboratorio/api/laboratorioApi.js';
import { SessionProvider } from '@/entities/user';
import { ApiError } from '@/shared/api';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { GradeLaboratorios } from './GradeLaboratorios.jsx';

jest.mock('@/entities/laboratorio/api/laboratorioApi.js');
jest.mock('@/entities/area', () => ({ getAreas: jest.fn() }));

const AREAS = [
  { id: 1, codigo: 'SAUDE', nome: 'Saúde' },
  { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' },
];

const USERS = {
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
  DOCENTE: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
};

const LAB_TI = {
  id: 1,
  area_id: 2,
  area_codigo: 'TI',
  nome: 'Informática LAB 01',
  localizacao: 'Sala 701',
  capacidade: 50,
  descricao: 'Foco em computadores',
  ativo: true,
};

const LAB_SAUDE = {
  id: 2,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Anatomia 1',
  localizacao: null,
  capacidade: 35,
  descricao: null,
  ativo: true,
};

const LAB_INATIVO = {
  id: 3,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Química 2',
  localizacao: 'Bloco C',
  capacidade: 20,
  descricao: null,
  ativo: false,
};

function renderComo(perfil = 'TECNICO') {
  const user = USERS[perfil];
  saveSession({ token: makeToken({ id: user.id, perfil }), user });
  return render(
    <ToastProvider>
      <SessionProvider>
        <MemoryRouter>
          <GradeLaboratorios />
        </MemoryRouter>
      </SessionProvider>
    </ToastProvider>,
  );
}

// "Todos" existe nos dois filtros (área e situação), então a busca precisa do grupo
function filtro(grupo, nome) {
  return within(screen.getByRole('radiogroup', { name: grupo })).getByRole('radio', { name: nome });
}

function campo(nome) {
  return screen.getByLabelText(nome);
}

describe('GradeLaboratorios', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.resetAllMocks();
    getAreas.mockResolvedValue(AREAS);
    getLaboratorios.mockImplementation(async ({ ativo } = {}) => {
      if (ativo === false) return [LAB_INATIVO];
      if (ativo === 'todos') return [LAB_TI, LAB_SAUDE, LAB_INATIVO];
      return [LAB_TI, LAB_SAUDE];
    });
  });

  describe('lista e filtros', () => {
    it('lista os ativos por padrão, com os detalhes de cada um', async () => {
      renderComo();

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.getByText('Anatomia 1')).toBeInTheDocument();
      expect(screen.getByText('50 alunos')).toBeInTheDocument();
      expect(screen.getByText('Foco em computadores')).toBeInTheDocument();
      expect(screen.getByText('Não informado')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Ativos' })).toBeChecked();
      expect(getLaboratorios).toHaveBeenCalledWith({ ativo: true });
    });

    it('filtra por área', async () => {
      renderComo();
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('radio', { name: 'Tecnologia' }));

      expect(screen.getByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.queryByText('Anatomia 1')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

      expect(screen.queryByText('Informática LAB 01')).not.toBeInTheDocument();
      expect(screen.getByText('Anatomia 1')).toBeInTheDocument();
    });

    it('mostra aviso quando a área escolhida não tem laboratórios', async () => {
      getLaboratorios.mockResolvedValue([LAB_TI]);
      renderComo();
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

      expect(screen.getByText('Nenhum laboratório nesta área')).toBeInTheDocument();
    });

    it('situação "Inativos" busca ativo=false e mostra o selo Inativo', async () => {
      renderComo();
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));

      expect(await screen.findByText('Química 2')).toBeInTheDocument();
      expect(screen.getByText('Inativo')).toBeInTheDocument();
      expect(screen.queryByText('Informática LAB 01')).not.toBeInTheDocument();
      expect(getLaboratorios).toHaveBeenLastCalledWith({ ativo: false });
    });

    it('situação "Todos" busca ativo=todos', async () => {
      renderComo();
      await screen.findByText('Informática LAB 01');

      fireEvent.click(filtro('Filtrar por situação', 'Todos'));

      expect(await screen.findByText('Química 2')).toBeInTheDocument();
      expect(screen.getByText('Informática LAB 01')).toBeInTheDocument();
      expect(getLaboratorios).toHaveBeenLastCalledWith({ ativo: 'todos' });
    });

    it('ao trocar a situação não mostra a lista antiga enquanto carrega a nova', async () => {
      renderComo();
      await screen.findByText('Informática LAB 01');
      let liberar;
      getLaboratorios.mockImplementationOnce(
        () => new Promise((resolve) => (liberar = () => resolve([LAB_INATIVO]))),
      );

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));

      expect(screen.queryByText('Informática LAB 01')).not.toBeInTheDocument();
      expect(screen.getByText('Carregando laboratórios...')).toBeInTheDocument();

      liberar();
      expect(await screen.findByText('Química 2')).toBeInTheDocument();
    });

    it('mostra o estado vazio quando não há laboratórios cadastrados', async () => {
      getLaboratorios.mockResolvedValue([]);
      renderComo();

      expect(await screen.findByText('Nenhum laboratório encontrado')).toBeInTheDocument();
      expect(screen.getByText(/Use o botão "\+ Novo laboratório"/)).toBeInTheDocument();
    });

    it('mostra o estado vazio dos inativos', async () => {
      getLaboratorios.mockResolvedValue([]);
      renderComo();
      await screen.findByText('Nenhum laboratório encontrado');

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));

      expect(await screen.findByText('Não há laboratórios desativados.')).toBeInTheDocument();
    });

    it('mostra o erro e deixa tentar de novo', async () => {
      getLaboratorios.mockRejectedValueOnce(new Error('Servidor fora do ar'));
      renderComo();

      expect(await screen.findByRole('alert')).toHaveTextContent('Servidor fora do ar');

      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
    });

    it('cada laboratório tem um link para o dashboard dele', async () => {
      renderComo();

      const link = await screen.findByRole('link', { name: 'Ver dashboard de Informática LAB 01' });

      expect(link).toHaveAttribute('href', '/painel/tecnico/laboratorios/1');
    });
  });

  describe('botões por perfil', () => {
    it('Técnico vê Novo laboratório e Editar, mas não Desativar nem Reativar', async () => {
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      expect(screen.getByRole('button', { name: '+ Novo laboratório' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Editar Informática LAB 01' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Desativar/ })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));
      await screen.findByText('Química 2');

      expect(screen.getByRole('button', { name: 'Editar Química 2' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Reativar/ })).not.toBeInTheDocument();
    });

    it('Coordenação vê Desativar nos ativos e Reativar nos inativos', async () => {
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      expect(
        screen.getByRole('button', { name: 'Desativar Informática LAB 01' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Reativar/ })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));
      await screen.findByText('Química 2');

      expect(screen.getByRole('button', { name: 'Reativar Química 2' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Desativar/ })).not.toBeInTheDocument();
    });

    it('perfil sem permissão de gerenciar só consulta', async () => {
      renderComo('DOCENTE');
      await screen.findByText('Informática LAB 01');

      expect(screen.queryByRole('button', { name: '+ Novo laboratório' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Editar/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Desativar/ })).not.toBeInTheDocument();
    });
  });

  describe('criar', () => {
    async function abrirNovo(perfil = 'TECNICO') {
      renderComo(perfil);
      await screen.findByText('Informática LAB 01');
      fireEvent.click(screen.getByRole('button', { name: '+ Novo laboratório' }));
      return screen.findByRole('dialog', { name: 'Novo laboratório' });
    }

    it('valida no cliente e não chama a API com campos inválidos', async () => {
      await abrirNovo();

      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      expect(await screen.findByText('Selecione a área do laboratório.')).toBeInTheDocument();
      expect(screen.getByText('Informe o nome do laboratório.')).toBeInTheDocument();
      expect(screen.getByText('Informe a capacidade.')).toBeInTheDocument();
      expect(criarLaboratorio).not.toHaveBeenCalled();
      expect(campo('Área do laboratório')).toHaveFocus();

      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '0' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      expect(
        await screen.findByText('A capacidade deve ser um número inteiro entre 1 e 65535.'),
      ).toBeInTheDocument();
    });

    it('envia os dados, mostra o toast e recarrega a lista', async () => {
      criarLaboratorio.mockResolvedValue({ ...LAB_SAUDE, id: 9, nome: 'Fisiologia' });
      await abrirNovo();

      fireEvent.change(campo('Área do laboratório'), { target: { value: '1' } });
      fireEvent.change(campo('Nome do laboratório'), { target: { value: '  Fisiologia  ' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '30' } });
      fireEvent.change(campo('Local (ex.: Bloco B, sala 204)'), { target: { value: 'Bloco D' } });
      fireEvent.change(campo('Descrição (opcional)'), { target: { value: 'Bancadas' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      await waitFor(() =>
        expect(criarLaboratorio).toHaveBeenCalledWith({
          area_id: 1,
          nome: 'Fisiologia',
          capacidade: 30,
          localizacao: 'Bloco D',
          descricao: 'Bancadas',
        }),
      );
      expect(await screen.findByText('Laboratório criado com sucesso!')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(getLaboratorios).toHaveBeenCalledTimes(2);
    });

    it('local e descrição vazios vão como null', async () => {
      criarLaboratorio.mockResolvedValue(LAB_TI);
      await abrirNovo();

      fireEvent.change(campo('Área do laboratório'), { target: { value: '2' } });
      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Redes' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '25' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      await waitFor(() =>
        expect(criarLaboratorio).toHaveBeenCalledWith({
          area_id: 2,
          nome: 'Redes',
          capacidade: 25,
          localizacao: null,
          descricao: null,
        }),
      );
    });

    it('409 de nome duplicado aparece no campo nome e o modal continua aberto', async () => {
      criarLaboratorio.mockRejectedValue(
        new ApiError('Já existe um laboratório com este nome nesta área', 409),
      );
      await abrirNovo();

      fireEvent.change(campo('Área do laboratório'), { target: { value: '1' } });
      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Anatomia 1' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '35' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      const dialogo = screen.getByRole('dialog');
      expect(
        await within(dialogo).findByText('Já existe um laboratório com este nome nesta área.'),
      ).toBeInTheDocument();
      expect(campo('Nome do laboratório')).toHaveAttribute('aria-invalid', 'true');
      expect(campo('Nome do laboratório')).toHaveFocus();
      expect(getLaboratorios).toHaveBeenCalledTimes(1);
    });

    it('400 do backend vai para o campo certo', async () => {
      criarLaboratorio.mockRejectedValue(
        new ApiError('capacidade deve ser um número inteiro entre 1 e 65535', 400),
      );
      await abrirNovo();

      fireEvent.change(campo('Área do laboratório'), { target: { value: '1' } });
      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Novo' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '10' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      expect(
        await screen.findByText('capacidade deve ser um número inteiro entre 1 e 65535'),
      ).toBeInTheDocument();
      expect(campo('Capacidade (número de alunos)')).toHaveAttribute('aria-invalid', 'true');
    });

    it('erro sem campo (ex.: 403 ou rede) aparece no topo do modal', async () => {
      criarLaboratorio.mockRejectedValue(new ApiError('Acesso negado', 403));
      await abrirNovo();

      fireEvent.change(campo('Área do laboratório'), { target: { value: '1' } });
      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Novo' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '10' } });
      fireEvent.click(screen.getByRole('button', { name: 'Criar laboratório' }));

      expect(await screen.findByText('Acesso negado')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('avisa no campo de área quando as áreas não carregam', async () => {
      getAreas.mockRejectedValue(new Error('falhou'));
      await abrirNovo();

      expect(
        await screen.findByText(
          'Não foi possível carregar as áreas. Feche e abra o cadastro de novo.',
        ),
      ).toBeInTheDocument();
      expect(campo('Área do laboratório')).toBeDisabled();
    });

    it('Cancelar fecha o modal sem chamar a API', async () => {
      await abrirNovo();

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(criarLaboratorio).not.toHaveBeenCalled();
    });
  });

  describe('editar', () => {
    it('abre com os dados atuais, trava a área e envia o PUT sem area_id', async () => {
      atualizarLaboratorio.mockResolvedValue({ ...LAB_TI, nome: 'Informática 1' });
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Editar Informática LAB 01' }));

      const dialogo = await screen.findByRole('dialog', { name: 'Editar laboratório' });
      expect(within(dialogo).queryByLabelText('Área do laboratório')).not.toBeInTheDocument();
      expect(within(dialogo).getByText('Tecnologia')).toBeInTheDocument();
      expect(campo('Nome do laboratório')).toHaveValue('Informática LAB 01');
      expect(campo('Capacidade (número de alunos)')).toHaveValue('50');
      expect(campo('Local (ex.: Bloco B, sala 204)')).toHaveValue('Sala 701');
      expect(campo('Descrição (opcional)')).toHaveValue('Foco em computadores');
      expect(campo('Nome do laboratório')).toHaveFocus();

      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Informática 1' } });
      fireEvent.change(campo('Capacidade (número de alunos)'), { target: { value: '48' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

      await waitFor(() =>
        expect(atualizarLaboratorio).toHaveBeenCalledWith(1, {
          nome: 'Informática 1',
          capacidade: 48,
          localizacao: 'Sala 701',
          descricao: 'Foco em computadores',
        }),
      );
      expect(await screen.findByText('Laboratório atualizado com sucesso!')).toBeInTheDocument();
      expect(getLaboratorios).toHaveBeenCalledTimes(2);
    });

    it('limpar o local manda null (o PUT substitui tudo)', async () => {
      atualizarLaboratorio.mockResolvedValue(LAB_TI);
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Editar Informática LAB 01' }));
      await screen.findByRole('dialog');
      fireEvent.change(campo('Local (ex.: Bloco B, sala 204)'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

      await waitFor(() =>
        expect(atualizarLaboratorio).toHaveBeenCalledWith(
          1,
          expect.objectContaining({ localizacao: null }),
        ),
      );
    });

    it('409 ao renomear mostra o erro no campo nome', async () => {
      atualizarLaboratorio.mockRejectedValue(
        new ApiError('Já existe um laboratório com este nome nesta área', 409),
      );
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Editar Informática LAB 01' }));
      await screen.findByRole('dialog');
      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Outro' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

      expect(
        await screen.findByText('Já existe um laboratório com este nome nesta área.'),
      ).toBeInTheDocument();
      expect(campo('Nome do laboratório')).toHaveAttribute('aria-invalid', 'true');
    });

    it('o erro do campo some quando a pessoa volta a digitar', async () => {
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Editar Informática LAB 01' }));
      await screen.findByRole('dialog');
      fireEvent.change(campo('Nome do laboratório'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
      expect(await screen.findByText('Informe o nome do laboratório.')).toBeInTheDocument();

      fireEvent.change(campo('Nome do laboratório'), { target: { value: 'Novo nome' } });

      expect(screen.queryByText('Informe o nome do laboratório.')).not.toBeInTheDocument();
    });
  });

  describe('desativar e reativar', () => {
    it('Desativar pede confirmação, mostra o toast e recarrega a lista', async () => {
      desativarLaboratorio.mockResolvedValue({ message: 'ok' });
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Desativar Informática LAB 01' }));

      const dialogo = await screen.findByRole('dialog', { name: 'Desativar laboratório' });
      expect(dialogo).toHaveTextContent('Informática LAB 01');
      expect(desativarLaboratorio).not.toHaveBeenCalled();

      fireEvent.click(within(dialogo).getByRole('button', { name: 'Desativar' }));

      await waitFor(() => expect(desativarLaboratorio).toHaveBeenCalledWith(1));
      expect(await screen.findByText('Laboratório desativado com sucesso!')).toBeInTheDocument();
      await waitFor(() => expect(getLaboratorios).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() =>
        expect(screen.getByRole('region', { name: 'Lista de laboratórios' })).toHaveFocus(),
      );
    });

    it('Cancelar a confirmação não desativa nada', async () => {
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Desativar Informática LAB 01' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar' }),
      );

      expect(desativarLaboratorio).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('depois de desativar, o laboratório aparece em Inativos e pode ser reativado', async () => {
      desativarLaboratorio.mockResolvedValue({ message: 'ok' });
      reativarLaboratorio.mockResolvedValue({ ...LAB_INATIVO, ativo: true });
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));
      await screen.findByText('Química 2');
      fireEvent.click(screen.getByRole('button', { name: 'Reativar Química 2' }));

      const dialogo = await screen.findByRole('dialog', { name: 'Reativar laboratório' });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Reativar' }));

      await waitFor(() => expect(reativarLaboratorio).toHaveBeenCalledWith(3));
      expect(await screen.findByText('Laboratório reativado com sucesso!')).toBeInTheDocument();
      await waitFor(() => expect(getLaboratorios).toHaveBeenCalledTimes(3));
    });

    it('404 ao desativar ("já desativado") recarrega a lista com um aviso', async () => {
      desativarLaboratorio.mockRejectedValue(
        new ApiError('Laboratório não encontrado ou já desativado', 404),
      );
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Desativar Informática LAB 01' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desativar' }),
      );

      expect(
        await screen.findByText('Este laboratório já estava desativado. A lista foi atualizada.'),
      ).toBeInTheDocument();
      await waitFor(() => expect(getLaboratorios).toHaveBeenCalledTimes(2));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('404 ao reativar ("já ativo") recarrega a lista com um aviso', async () => {
      reativarLaboratorio.mockRejectedValue(
        new ApiError('Laboratório não encontrado ou já ativo', 404),
      );
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('radio', { name: 'Inativos' }));
      await screen.findByText('Química 2');
      fireEvent.click(screen.getByRole('button', { name: 'Reativar Química 2' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Reativar' }),
      );

      expect(
        await screen.findByText('Este laboratório já estava ativo. A lista foi atualizada.'),
      ).toBeInTheDocument();
      await waitFor(() => expect(getLaboratorios).toHaveBeenCalledTimes(3));
    });

    it('outro erro ao desativar mostra a mensagem e não recarrega', async () => {
      desativarLaboratorio.mockRejectedValue(new ApiError('Acesso negado', 403));
      renderComo('COORDENACAO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('button', { name: 'Desativar Informática LAB 01' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desativar' }),
      );

      expect(await screen.findByText('Acesso negado')).toBeInTheDocument();
      expect(getLaboratorios).toHaveBeenCalledTimes(1);
    });
  });
});
