import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SessionProvider } from '@/entities/user';
import { SESSION_EXPIRED_EVENT } from '@/shared/api';
import { getToken, getUser, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { MinhaContaPage } from './MinhaContaPage.jsx';

// Estas telas falam com o cliente HTTP de verdade (shared/api/http.js); só o fetch é simulado.
// Assim o teste enxerga o que o navegador enviaria e a regra do 401 global.

const SESSAO = {
  DOCENTE: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
};

const PERFIL_NO_BACKEND = {
  DOCENTE: {
    id: 2,
    nome: 'Prof. Diego Alves',
    email: 'diego@serlabs.edu.br',
    matricula: 'DOC-101',
    perfil: 'DOCENTE',
    curso_vinculado: 'Enfermagem',
    setor: null,
    turno: null,
    area_id: null,
    ativo: true,
  },
  TECNICO: {
    id: 3,
    nome: 'Carla Técnica',
    email: 'carla@serlabs.edu.br',
    matricula: 'TEC-200',
    perfil: 'TECNICO',
    curso_vinculado: null,
    setor: null,
    turno: 'NOITE',
    area_id: 2,
    ativo: true,
  },
  COORDENACAO: {
    id: 1,
    nome: 'Coordenação Geral',
    email: 'coordenacao@serlabs.edu.br',
    matricula: null,
    perfil: 'COORDENACAO',
    curso_vinculado: null,
    setor: 'Coordenação Acadêmica',
    turno: null,
    area_id: null,
    ativo: true,
  },
};

const AREAS = [
  { id: 1, codigo: 'SAUDE', nome: 'Saúde' },
  { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' },
];

function resposta(status, body) {
  return { ok: status < 400, status, json: async () => body };
}

// handlers: { 'GET /api/users/2': () => resposta(...) }. Rota sem handler derruba o teste.
function simularBackend(handlers) {
  globalThis.fetch = jest.fn(async (url, init = {}) => {
    const chave = `${init.method ?? 'GET'} ${url}`;
    const handler = handlers[chave];
    if (!handler) throw new Error(`Rota não simulada: ${chave}`);
    return handler(init);
  });
}

function backendDoPerfil(perfil, extras = {}) {
  const { id } = SESSAO[perfil];
  return {
    [`GET /api/users/${id}`]: () =>
      resposta(200, { message: 'ok', data: PERFIL_NO_BACKEND[perfil] }),
    'GET /api/areas': () => resposta(200, { data: AREAS }),
    ...extras,
  };
}

function chamadasDe(chave) {
  return globalThis.fetch.mock.calls.filter(
    ([url, init]) => `${init?.method ?? 'GET'} ${url}` === chave,
  );
}

function LocalAtual() {
  const { pathname, state } = useLocation();
  return (
    <p data-testid="local">
      {pathname}|{state?.tab ?? ''}
    </p>
  );
}

function renderPagina(perfil, usuarioDaSessao = SESSAO[perfil]) {
  saveSession({
    token: makeToken({ id: usuarioDaSessao.id, perfil }),
    user: usuarioDaSessao,
  });
  return render(
    <SessionProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/minha-conta']}>
          <Routes>
            <Route path="/minha-conta" element={<MinhaContaPage />} />
            <Route path="*" element={<LocalAtual />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </SessionProvider>,
  );
}

function dadoDe(rotulo) {
  return screen.getByText(rotulo, { selector: 'dt' }).nextElementSibling;
}

function preencherSenhas(atual, nova, confirmacao = nova) {
  fireEvent.change(screen.getByLabelText('Senha atual'), { target: { value: atual } });
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: nova } });
  fireEvent.change(screen.getByLabelText('Confirmar nova senha'), {
    target: { value: confirmacao },
  });
}

describe('MinhaContaPage', () => {
  const fetchOriginal = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  describe('Meus dados', () => {
    it('mostra o carregando e depois os dados do Docente (com curso, sem setor, turno e área)', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');

      expect(screen.getByText('Carregando seus dados...')).toBeInTheDocument();

      expect(await screen.findByText('Prof. Diego Alves')).toBeInTheDocument();
      expect(dadoDe('Nome')).toHaveTextContent('Prof. Diego Alves');
      expect(dadoDe('E-mail')).toHaveTextContent('diego@serlabs.edu.br');
      expect(dadoDe('Perfil')).toHaveTextContent('Docente');
      expect(dadoDe('Matrícula')).toHaveTextContent('DOC-101');
      expect(dadoDe('Curso vinculado')).toHaveTextContent('Enfermagem');
      expect(screen.queryByText('Setor', { selector: 'dt' })).not.toBeInTheDocument();
      expect(screen.queryByText('Turno', { selector: 'dt' })).not.toBeInTheDocument();
      expect(screen.queryByText('Área', { selector: 'dt' })).not.toBeInTheDocument();
      // Docente não precisa da lista de áreas
      expect(chamadasDe('GET /api/areas')).toHaveLength(0);
    });

    it('busca os dados em GET /api/users/:id com o id da sessão', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');

      await screen.findByText('Prof. Diego Alves');

      expect(chamadasDe('GET /api/users/2')).toHaveLength(1);
      const [, init] = chamadasDe('GET /api/users/2')[0];
      expect(init.headers.Authorization).toMatch(/^Bearer /);
    });

    it('mostra turno e o nome da área (via /api/areas) para o Técnico', async () => {
      simularBackend(backendDoPerfil('TECNICO'));
      renderPagina('TECNICO');

      expect(await screen.findByText('Carla Técnica', { selector: 'dd' })).toBeInTheDocument();
      expect(dadoDe('Perfil')).toHaveTextContent('Técnico de Laboratório');
      expect(dadoDe('Matrícula')).toHaveTextContent('TEC-200');
      expect(dadoDe('Turno')).toHaveTextContent('Noite');
      expect(dadoDe('Área')).toHaveTextContent('Tecnologia da Informação');
      expect(screen.queryByText('Curso vinculado', { selector: 'dt' })).not.toBeInTheDocument();
      expect(screen.queryByText('Setor', { selector: 'dt' })).not.toBeInTheDocument();
    });

    it('o Técnico continua vendo os dados se a lista de áreas falhar', async () => {
      simularBackend(
        backendDoPerfil('TECNICO', {
          'GET /api/areas': () => resposta(500, { error: 'Erro interno' }),
        }),
      );
      renderPagina('TECNICO');

      expect(await screen.findByText('carla@serlabs.edu.br')).toBeInTheDocument();
      expect(dadoDe('Área')).toHaveTextContent('Área nº 2');
    });

    it('mostra o setor da Coordenação e "—" onde não há valor (matrícula vazia)', async () => {
      simularBackend(backendDoPerfil('COORDENACAO'));
      renderPagina('COORDENACAO');

      expect(await screen.findByText('coordenacao@serlabs.edu.br')).toBeInTheDocument();
      expect(dadoDe('Perfil')).toHaveTextContent('Coordenação');
      expect(dadoDe('Setor')).toHaveTextContent('Coordenação Acadêmica');
      expect(dadoDe('Matrícula')).toHaveTextContent('—');
      expect(screen.queryByText('Turno', { selector: 'dt' })).not.toBeInTheDocument();
      expect(screen.queryByText('Curso vinculado', { selector: 'dt' })).not.toBeInTheDocument();
    });

    it('inicia em modo leitura com botão de editar e aviso de e-mail e perfil', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');

      await screen.findByText('Prof. Diego Alves');

      expect(
        screen.getByText('E-mail e perfil só podem ser alterados pela Coordenação.'),
      ).toBeVisible();
      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      expect(within(cartao).queryByRole('textbox')).not.toBeInTheDocument();
      expect(within(cartao).getByRole('button', { name: 'Editar dados' })).toBeInTheDocument();
    });

    it('mostra o erro do backend com "Tentar de novo" e recarrega ao clicar', async () => {
      let tentativas = 0;
      simularBackend(
        backendDoPerfil('DOCENTE', {
          'GET /api/users/2': () => {
            tentativas += 1;
            return tentativas === 1
              ? resposta(500, { error: 'Falha ao buscar o usuário' })
              : resposta(200, { data: PERFIL_NO_BACKEND.DOCENTE });
          },
        }),
      );
      renderPagina('DOCENTE');

      const alerta = await screen.findByRole('alert');
      expect(alerta).toHaveTextContent('Falha ao buscar o usuário');
      expect(screen.queryByText('Prof. Diego Alves')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

      expect(await screen.findByText('Prof. Diego Alves')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(tentativas).toBe(2);
    });

    it('mostra erro de conexão (fetch recusado) com "Tentar de novo"', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
      renderPagina('DOCENTE');

      expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível conectar/);
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    });

    it('o erro dos dados não bloqueia o cartão de troca de senha', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', {
          'GET /api/users/2': () => resposta(500, { error: 'Falhou' }),
        }),
      );
      renderPagina('DOCENTE');

      await screen.findByRole('alert');
      expect(screen.getByLabelText('Senha atual')).toBeEnabled();
    });
  });

  describe('Edição dos próprios dados', () => {
    const URL_PERFIL = 'PUT /api/users/me';

    it('entra e sai do modo edição descartando alterações ao cancelar e gerenciando o foco', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));

      const inputNome = within(cartao).getByLabelText('Nome');
      expect(inputNome).toHaveFocus();
      expect(inputNome).toHaveValue('Prof. Diego Alves');
      expect(within(cartao).getByLabelText('Matrícula')).toHaveValue('DOC-101');
      expect(within(cartao).getByLabelText('Curso vinculado')).toHaveValue('Enfermagem');
      // Campos de outros perfis não aparecem
      expect(within(cartao).queryByLabelText('Setor')).not.toBeInTheDocument();
      expect(within(cartao).queryByLabelText('Turno')).not.toBeInTheDocument();
      // E-mail e perfil continuam somente leitura
      expect(within(cartao).queryByLabelText('E-mail')).not.toBeInTheDocument();
      expect(within(cartao).queryByLabelText('Perfil')).not.toBeInTheDocument();
      expect(dadoDe('E-mail')).toHaveTextContent('diego@serlabs.edu.br');
      expect(dadoDe('Perfil')).toHaveTextContent('Docente');

      fireEvent.change(inputNome, { target: { value: 'Nome Descartado' } });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Cancelar' }));

      expect(within(cartao).queryByRole('textbox')).not.toBeInTheDocument();
      expect(dadoDe('Nome')).toHaveTextContent('Prof. Diego Alves');
      expect(within(cartao).getByRole('button', { name: 'Editar dados' })).toHaveFocus();
      expect(chamadasDe(URL_PERFIL)).toHaveLength(0);
    });

    it('valida campos no cliente e leva foco ao primeiro erro sem chamar a API', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));

      // Nome vazio
      fireEvent.change(within(cartao).getByLabelText('Nome'), { target: { value: '   ' } });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));

      expect(within(cartao).getByText('Informe seu nome.')).toBeInTheDocument();
      expect(within(cartao).getByLabelText('Nome')).toHaveAttribute('aria-invalid', 'true');
      expect(within(cartao).getByLabelText('Nome')).toHaveFocus();

      // Nome acima de 120 caracteres
      fireEvent.change(within(cartao).getByLabelText('Nome'), {
        target: { value: 'A'.repeat(121) },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));
      expect(within(cartao).getByText(/no máximo 120 caracteres/i)).toBeInTheDocument();
      expect(within(cartao).getByLabelText('Nome')).toHaveFocus();

      // Matrícula acima de 30 caracteres (limite da coluna usuarios.matricula) (nome válido → foco vai para matrícula)
      fireEvent.change(within(cartao).getByLabelText('Nome'), {
        target: { value: 'Prof. Diego Alves' },
      });
      fireEvent.change(within(cartao).getByLabelText('Matrícula'), {
        target: { value: 'M'.repeat(31) },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));
      expect(within(cartao).getByText(/no máximo 30 caracteres/i)).toBeInTheDocument();
      expect(within(cartao).getByLabelText('Matrícula')).toHaveAttribute('aria-invalid', 'true');
      expect(within(cartao).getByLabelText('Matrícula')).toHaveFocus();

      // Curso vinculado acima de 120 caracteres
      fireEvent.change(within(cartao).getByLabelText('Matrícula'), {
        target: { value: 'DOC-101' },
      });
      fireEvent.change(within(cartao).getByLabelText('Curso vinculado'), {
        target: { value: 'C'.repeat(121) },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));
      expect(
        within(cartao).getByText(/curso vinculado deve ter no máximo 120/i),
      ).toBeInTheDocument();
      expect(within(cartao).getByLabelText('Curso vinculado')).toHaveFocus();

      expect(chamadasDe(URL_PERFIL)).toHaveLength(0);
    });

    it('salva dados do Docente com sucesso, mostra toast e atualiza o nome no header e na sessão', async () => {
      let resolverPut;
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_PERFIL]: () =>
            new Promise((resolve) => {
              resolverPut = () =>
                resolve(
                  resposta(200, {
                    message: 'Perfil atualizado com sucesso',
                    data: {
                      ...PERFIL_NO_BACKEND.DOCENTE,
                      nome: 'Prof. Diego Atualizado',
                      matricula: 'DOC-202',
                      curso_vinculado: 'Fisioterapia',
                    },
                  }),
                );
            }),
        }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const header = screen.getByRole('banner');
      expect(within(header).getByText('Prof. Diego')).toBeInTheDocument();

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));

      fireEvent.change(within(cartao).getByLabelText('Nome'), {
        target: { value: '  Prof. Diego Atualizado  ' },
      });
      fireEvent.change(within(cartao).getByLabelText('Matrícula'), {
        target: { value: ' DOC-202 ' },
      });
      fireEvent.change(within(cartao).getByLabelText('Curso vinculado'), {
        target: { value: ' Fisioterapia ' },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));

      // Estado de carregando durante o envio
      expect(within(cartao).getByRole('button', { name: 'Salvando...' })).toBeDisabled();
      expect(within(cartao).getByRole('button', { name: 'Cancelar' })).toBeDisabled();

      resolverPut();

      expect(await screen.findByText('Dados atualizados com sucesso!')).toBeInTheDocument();
      expect(dadoDe('Nome')).toHaveTextContent('Prof. Diego Atualizado');
      expect(dadoDe('Matrícula')).toHaveTextContent('DOC-202');
      expect(dadoDe('Curso vinculado')).toHaveTextContent('Fisioterapia');

      // Nome no header e sessão atualizados sem recarregar a página
      expect(within(header).getByText('Prof. Diego Atualizado')).toBeInTheDocument();
      expect(getUser().nome).toBe('Prof. Diego Atualizado');

      expect(chamadasDe(URL_PERFIL)).toHaveLength(1);
      const [, init] = chamadasDe(URL_PERFIL)[0];
      expect(JSON.parse(init.body)).toEqual({
        nome: 'Prof. Diego Atualizado',
        matricula: 'DOC-202',
        curso_vinculado: 'Fisioterapia',
      });
    });

    it('permite ao Técnico editar turno (mantendo área somente leitura) e à Coordenação editar setor', async () => {
      simularBackend(
        backendDoPerfil('TECNICO', {
          [URL_PERFIL]: () =>
            resposta(200, {
              message: 'Perfil atualizado com sucesso',
              data: { ...PERFIL_NO_BACKEND.TECNICO, turno: 'MANHA' },
            }),
        }),
      );
      const { unmount } = renderPagina('TECNICO');
      await screen.findByText('Carla Técnica', { selector: 'dd' });

      const cartaoTec = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartaoTec).getByRole('button', { name: 'Editar dados' }));
      expect(dadoDe('Área')).toHaveTextContent('Tecnologia da Informação');
      expect(within(cartaoTec).getByLabelText('Turno')).toHaveValue('NOITE');
      expect(within(cartaoTec).queryByLabelText('Curso vinculado')).not.toBeInTheDocument();
      expect(within(cartaoTec).queryByLabelText('Setor')).not.toBeInTheDocument();

      fireEvent.change(within(cartaoTec).getByLabelText('Turno'), { target: { value: 'MANHA' } });
      fireEvent.click(within(cartaoTec).getByRole('button', { name: 'Salvar' }));

      expect(await screen.findByText('Dados atualizados com sucesso!')).toBeInTheDocument();
      expect(dadoDe('Turno')).toHaveTextContent('Manhã');
      expect(JSON.parse(chamadasDe(URL_PERFIL)[0][1].body)).toEqual({
        nome: 'Carla Técnica',
        matricula: 'TEC-200',
        turno: 'MANHA',
      });

      unmount();
      window.localStorage.clear();

      simularBackend(
        backendDoPerfil('COORDENACAO', {
          [URL_PERFIL]: () =>
            resposta(200, {
              message: 'Perfil atualizado com sucesso',
              data: { ...PERFIL_NO_BACKEND.COORDENACAO, setor: 'Diretoria Acadêmica' },
            }),
        }),
      );
      renderPagina('COORDENACAO');
      await screen.findByText('coordenacao@serlabs.edu.br');

      const cartaoCoord = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartaoCoord).getByRole('button', { name: 'Editar dados' }));
      expect(within(cartaoCoord).getByLabelText('Setor')).toHaveValue('Coordenação Acadêmica');
      expect(within(cartaoCoord).queryByLabelText('Turno')).not.toBeInTheDocument();

      fireEvent.change(within(cartaoCoord).getByLabelText('Setor'), {
        target: { value: 'Diretoria Acadêmica' },
      });
      fireEvent.click(within(cartaoCoord).getByRole('button', { name: 'Salvar' }));

      expect(await screen.findByText('Dados atualizados com sucesso!')).toBeInTheDocument();
      expect(dadoDe('Setor')).toHaveTextContent('Diretoria Acadêmica');
    });

    it('trata erro 409 de matrícula duplicada no campo Matrícula com foco no erro', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_PERFIL]: () =>
            resposta(409, { error: 'Matrícula já está em uso por outro usuário' }),
        }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));
      fireEvent.change(within(cartao).getByLabelText('Matrícula'), {
        target: { value: 'DOC-DUP' },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));

      const campoMatricula = within(cartao).getByLabelText('Matrícula');
      await waitFor(() => expect(campoMatricula).toHaveAttribute('aria-invalid', 'true'));
      expect(within(cartao).getByRole('alert')).toHaveTextContent(
        'Matrícula já está em uso por outro usuário',
      );
      await waitFor(() => expect(campoMatricula).toHaveFocus());
      expect(campoMatricula).toHaveValue('DOC-DUP');
    });

    it('trata erro 400 de validação do backend exibindo no campo correspondente com foco', async () => {
      simularBackend(
        backendDoPerfil('COORDENACAO', {
          [URL_PERFIL]: () => resposta(400, { error: 'setor deve ter no máximo 120 caracteres' }),
        }),
      );
      renderPagina('COORDENACAO');
      await screen.findByText('coordenacao@serlabs.edu.br');

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));
      fireEvent.change(within(cartao).getByLabelText('Setor'), {
        target: { value: 'Setor Inválido' },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));

      const campoSetor = within(cartao).getByLabelText('Setor');
      await waitFor(() => expect(campoSetor).toHaveAttribute('aria-invalid', 'true'));
      expect(within(cartao).getByRole('alert')).toHaveTextContent(
        'setor deve ter no máximo 120 caracteres',
      );
      await waitFor(() => expect(campoSetor).toHaveFocus());
    });

    it('trata erro 500 da API exibindo alerta geral sem perder os dados digitados nem a sessão', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_PERFIL]: () => resposta(500, { error: 'Erro interno no servidor.' }),
        }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const cartao = screen.getByRole('region', { name: 'Meus dados' });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Editar dados' }));
      fireEvent.change(within(cartao).getByLabelText('Nome'), {
        target: { value: 'Prof. Diego Editado' },
      });
      fireEvent.click(within(cartao).getByRole('button', { name: 'Salvar' }));

      const alerta = await within(cartao).findByRole('alert');
      expect(alerta).toHaveTextContent('Erro interno no servidor.');
      expect(within(cartao).getByLabelText('Nome')).toHaveValue('Prof. Diego Editado');
      expect(getToken()).not.toBeNull();
    });
  });

  describe('Alterar senha', () => {
    const URL_SENHA = 'PUT /api/users/me/password';

    it('mostra os três campos e o botão, com mostrar/ocultar em cada um', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      const cartao = screen.getByRole('region', { name: 'Alterar senha' });
      expect(within(cartao).getByLabelText('Senha atual')).toHaveAttribute('type', 'password');
      expect(within(cartao).getByLabelText('Nova senha')).toBeInTheDocument();
      expect(within(cartao).getByLabelText('Confirmar nova senha')).toBeInTheDocument();
      expect(within(cartao).getAllByRole('button', { name: /^Mostrar / })).toHaveLength(3);
      expect(within(cartao).getByRole('button', { name: 'Alterar senha' })).toBeInTheDocument();
    });

    it('valida no cliente (8 a 72, diferente da atual, confirmação) sem chamar o backend', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      preencherSenhas('senha-atual-1', 'curta');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(screen.getByText(/ao menos 8 caracteres/)).toBeInTheDocument();

      preencherSenhas('senha-atual-1', 'x'.repeat(73));
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(screen.getByText(/no máximo 72 caracteres/)).toBeInTheDocument();

      preencherSenhas('senha-atual-1', 'senha-atual-1');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(
        screen.getByText('A nova senha deve ser diferente da senha atual.'),
      ).toBeInTheDocument();

      preencherSenhas('senha-atual-1', 'senha-nova-123', 'senha-nova-999');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();

      expect(chamadasDe(URL_SENHA)).toHaveLength(0);
    });

    it('um 400 de senha atual errada aparece no campo certo e NÃO encerra a sessão', async () => {
      const aoExpirar = jest.fn();
      window.addEventListener(SESSION_EXPIRED_EVENT, aoExpirar);
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_SENHA]: () => resposta(400, { error: 'Senha atual incorreta' }),
        }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      preencherSenhas('errada-12345', 'senha-nova-123');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      const campo = screen.getByLabelText('Senha atual');
      await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'true'));
      expect(screen.getByRole('alert')).toHaveTextContent('Senha atual incorreta');

      // Continua logado: token guardado, evento global não disparado, página e dados no lugar
      expect(getToken()).not.toBeNull();
      expect(aoExpirar).not.toHaveBeenCalled();
      expect(screen.getByText('Prof. Diego Alves')).toBeInTheDocument();
      expect(screen.getByLabelText('Nova senha')).toHaveValue('senha-nova-123');

      window.removeEventListener(SESSION_EXPIRED_EVENT, aoExpirar);
    });

    it('envia PUT /api/users/me/password com senha_atual e senha_nova', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_SENHA]: () => resposta(200, { message: 'Senha alterada com sucesso' }),
        }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      preencherSenhas('senha-atual-1', 'senha-nova-123');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      await waitFor(() => expect(chamadasDe(URL_SENHA)).toHaveLength(1));
      const [, init] = chamadasDe(URL_SENHA)[0];
      expect(init.headers.Authorization).toMatch(/^Bearer /);
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(init.body)).toEqual({
        senha_atual: 'senha-atual-1',
        senha_nova: 'senha-nova-123',
      });
    });

    it.each(['DOCENTE', 'TECNICO', 'COORDENACAO'])(
      'no sucesso (%s): mostra o aviso, limpa os campos e mantém a sessão',
      async (perfil) => {
        simularBackend(
          backendDoPerfil(perfil, {
            [URL_SENHA]: () => resposta(200, { message: 'Senha alterada com sucesso' }),
          }),
        );
        renderPagina(perfil);
        await screen.findByText(PERFIL_NO_BACKEND[perfil].email);

        preencherSenhas('senha-atual-1', 'senha-nova-123');
        fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

        expect(await screen.findByText('Senha alterada com sucesso!')).toBeInTheDocument();
        expect(screen.getByLabelText('Senha atual')).toHaveValue('');
        expect(screen.getByLabelText('Nova senha')).toHaveValue('');
        expect(screen.getByLabelText('Confirmar nova senha')).toHaveValue('');
        expect(getToken()).not.toBeNull();
      },
    );

    it('se a sessão ainda marcava must_change_password, ele fica false depois da troca', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', {
          [URL_SENHA]: () => resposta(200, { message: 'Senha alterada com sucesso' }),
        }),
      );
      renderPagina('DOCENTE', { ...SESSAO.DOCENTE, must_change_password: true });
      await screen.findByText('Prof. Diego Alves');
      expect(getUser().must_change_password).toBe(true);

      preencherSenhas('senha-atual-1', 'senha-nova-123');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      await screen.findByText('Senha alterada com sucesso!');
      expect(getUser().must_change_password).toBe(false);
    });

    it('um erro 500 na troca vira aviso geral e não derruba a sessão', async () => {
      simularBackend(
        backendDoPerfil('DOCENTE', { [URL_SENHA]: () => resposta(500, { error: 'Erro interno' }) }),
      );
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      preencherSenhas('senha-atual-1', 'senha-nova-123');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno');
      expect(getToken()).not.toBeNull();
    });
  });

  describe('Abas do header', () => {
    it('clicar numa aba leva ao painel do perfil já nessa aba (Docente)', async () => {
      simularBackend(backendDoPerfil('DOCENTE'));
      renderPagina('DOCENTE');
      await screen.findByText('Prof. Diego Alves');

      for (const aba of screen.getAllByRole('tab')) {
        expect(aba).toHaveAttribute('aria-selected', 'false');
      }

      fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }));

      expect(screen.getByTestId('local')).toHaveTextContent('/painel/docente|historico');
    });

    it('clicar numa aba leva ao painel do Técnico (Coordenação)', async () => {
      simularBackend(backendDoPerfil('COORDENACAO'));
      renderPagina('COORDENACAO');
      await screen.findByText('coordenacao@serlabs.edu.br');

      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));

      expect(screen.getByTestId('local')).toHaveTextContent('/painel/tecnico|gestao');
    });
  });
});
