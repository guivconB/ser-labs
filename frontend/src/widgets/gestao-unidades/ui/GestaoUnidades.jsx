import { useCallback, useEffect, useState } from 'react';
import {
  listInstituicoes,
  listUnidades,
  updateInstituicao,
  updateUnidade,
} from '@/entities/unidade';
import { PERFIS, useSession } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { useToast } from '@/shared/ui/Toast';
import { InstituicaoModal } from './InstituicaoModal.jsx';
import { UnidadeModal } from './UnidadeModal.jsx';
import { VinculosModal } from './VinculosModal.jsx';
import './GestaoUnidades.css';

const OPCOES_SECAO = [
  { value: 'unidades', label: 'Unidades' },
  { value: 'instituicoes', label: 'Instituições' },
];

const OPCOES_STATUS = [
  { value: 'true', label: 'Ativas' },
  { value: 'false', label: 'Inativas' },
  { value: 'todos', label: 'Todas' },
];

export function GestaoUnidades() {
  const { user } = useSession();
  const toast = useToast();
  const isAdmin = user?.perfil === PERFIS.ADMIN;

  const [secao, setSecao] = useState('unidades');
  const [statusFiltro, setStatusFiltro] = useState('todos');
  const [busca, setBusca] = useState('');

  const [unidades, setUnidades] = useState([]);
  const [instituicoes, setInstituicoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  const [unidadeModal, setUnidadeModal] = useState(null); // null | {} | unidade
  const [instituicaoModal, setInstituicaoModal] = useState(null);
  const [vinculosUnidade, setVinculosUnidade] = useState(null);

  const [reloadTick, setReloadTick] = useState(0);

  const recarregar = useCallback(() => {
    setLoading(true);
    setErro('');
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let ativo = true;
    Promise.all([
      listUnidades({ ativo: statusFiltro }),
      isAdmin ? listInstituicoes({ ativo: statusFiltro }) : Promise.resolve([]),
    ])
      .then(([unidadesData, instituicoesData]) => {
        if (!ativo) return;
        setUnidades(unidadesData);
        setInstituicoes(instituicoesData);
        setErro('');
      })
      .catch((err) => {
        if (!ativo) return;
        setErro(err?.message || 'Não foi possível carregar unidades e instituições.');
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [isAdmin, statusFiltro, reloadTick]);

  const handleToggleUnidadeStatus = async (unidade) => {
    try {
      await updateUnidade(unidade.id, {
        codigo: unidade.codigo,
        nome: unidade.nome,
        cidade: unidade.cidade,
        uf: unidade.uf,
        timezone: unidade.timezone,
        ativo: !unidade.ativo,
      });
      toast.success(unidade.ativo ? 'Unidade desativada.' : 'Unidade reativada.');
      recarregar();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível alterar o status da unidade.');
    }
  };

  const handleToggleInstituicaoStatus = async (inst) => {
    try {
      await updateInstituicao(inst.id, {
        codigo: inst.codigo,
        nome: inst.nome,
        cnpj: inst.cnpj,
        dominio_email: inst.dominio_email,
        ativo: !inst.ativo,
      });
      toast.success(inst.ativo ? 'Instituição desativada.' : 'Instituição reativada.');
      recarregar();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível alterar o status da instituição.');
    }
  };

  const termo = busca.trim().toLowerCase();
  const unidadesFiltradas = unidades.filter((u) => {
    if (!termo) return true;
    return [u.codigo, u.nome, u.cidade, u.uf, u.instituicao_nome]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(termo));
  });

  const instituicoesFiltradas = instituicoes.filter((i) => {
    if (!termo) return true;
    return [i.codigo, i.nome, i.cnpj, i.dominio_email]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(termo));
  });

  return (
    <div className="gestao-unidades" data-tour="gestao-unidades">
      <SectionHeader
        title={isAdmin ? 'Unidades e Instituições' : 'Minha Unidade e Vínculos'}
        subtitle={
          isAdmin
            ? 'Gerencie instituições, campi, fusos horários e vínculos de usuários.'
            : 'Visualize sua unidade e gerencie os vínculos de usuários vinculados a ela.'
        }
      >
        {isAdmin ? (
          secao === 'unidades' ? (
            <Button onClick={() => setUnidadeModal({})}>+ Nova unidade</Button>
          ) : (
            <Button onClick={() => setInstituicaoModal({})}>+ Nova instituição</Button>
          )
        ) : null}
      </SectionHeader>

      <div className="gestao-unidades__filtros">
        {isAdmin && (
          <SegmentedControl
            ariaLabel="Seção de gestão multi-unidade"
            options={OPCOES_SECAO}
            value={secao}
            onChange={setSecao}
          />
        )}

        <input
          type="search"
          aria-label="Buscar unidade ou instituição"
          className="gestao-unidades__busca"
          placeholder={
            secao === 'unidades'
              ? 'Buscar por código, nome, cidade ou UF...'
              : 'Buscar por código, nome, CNPJ ou domínio...'
          }
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />

        <SegmentedControl
          ariaLabel="Filtrar por situação"
          options={OPCOES_STATUS}
          value={statusFiltro}
          onChange={setStatusFiltro}
        />
      </div>

      {loading ? (
        <div className="gestao-unidades__estado" role="status">
          Carregando dados...
        </div>
      ) : erro ? (
        <div className="gestao-unidades__estado gestao-unidades__estado--erro" role="alert">
          <p>{erro}</p>
          <Button variant="secondary" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      ) : secao === 'unidades' || !isAdmin ? (
        unidadesFiltradas.length === 0 ? (
          <div className="gestao-unidades__estado">
            Nenhuma unidade encontrada para os filtros aplicados.
          </div>
        ) : (
          <div className="gestao-unidades__tabela-wrap">
            <table className="gestao-unidades__tabela">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Instituição</th>
                  <th scope="col">Cidade/UF</th>
                  <th scope="col">Fuso horário</th>
                  <th scope="col">Status</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {unidadesFiltradas.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="gestao-unidades__codigo">{u.codigo}</span>
                    </td>
                    <td>{u.nome}</td>
                    <td>{u.instituicao_nome ?? u.instituicao_codigo ?? '—'}</td>
                    <td>
                      {u.cidade}/{u.uf}
                    </td>
                    <td>{u.timezone}</td>
                    <td>
                      <span
                        className={[
                          'gestao-unidades__status',
                          u.ativo
                            ? 'gestao-unidades__status--ativo'
                            : 'gestao-unidades__status--inativo',
                        ].join(' ')}
                      >
                        {u.ativo ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td>
                      <div className="gestao-unidades__acoes">
                        <Button variant="secondary" onClick={() => setVinculosUnidade(u)}>
                          Vínculos
                        </Button>
                        {isAdmin && (
                          <>
                            <Button variant="secondary" onClick={() => setUnidadeModal(u)}>
                              Editar
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() => handleToggleUnidadeStatus(u)}
                            >
                              {u.ativo ? 'Desativar' : 'Reativar'}
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : instituicoesFiltradas.length === 0 ? (
        <div className="gestao-unidades__estado">
          Nenhuma instituição encontrada para os filtros aplicados.
        </div>
      ) : (
        <div className="gestao-unidades__tabela-wrap">
          <table className="gestao-unidades__tabela">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Instituição</th>
                <th scope="col">CNPJ</th>
                <th scope="col">Domínio de e-mail</th>
                <th scope="col">Status</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {instituicoesFiltradas.map((inst) => (
                <tr key={inst.id}>
                  <td>
                    <span className="gestao-unidades__codigo">{inst.codigo}</span>
                  </td>
                  <td>{inst.nome}</td>
                  <td>{inst.cnpj || '—'}</td>
                  <td>{inst.dominio_email || '—'}</td>
                  <td>
                    <span
                      className={[
                        'gestao-unidades__status',
                        inst.ativo
                          ? 'gestao-unidades__status--ativo'
                          : 'gestao-unidades__status--inativo',
                      ].join(' ')}
                    >
                      {inst.ativo ? 'Ativa' : 'Inativa'}
                    </span>
                  </td>
                  <td>
                    <div className="gestao-unidades__acoes">
                      <Button variant="secondary" onClick={() => setInstituicaoModal(inst)}>
                        Editar
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => handleToggleInstituicaoStatus(inst)}
                      >
                        {inst.ativo ? 'Desativar' : 'Reativar'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {unidadeModal && (
        <UnidadeModal
          unidade={unidadeModal.id ? unidadeModal : null}
          instituicoes={instituicoes}
          onClose={() => setUnidadeModal(null)}
          onSaved={() => {
            setUnidadeModal(null);
            recarregar();
          }}
        />
      )}

      {instituicaoModal && (
        <InstituicaoModal
          instituicao={instituicaoModal.id ? instituicaoModal : null}
          onClose={() => setInstituicaoModal(null)}
          onSaved={() => {
            setInstituicaoModal(null);
            recarregar();
          }}
        />
      )}

      {vinculosUnidade && (
        <VinculosModal unidade={vinculosUnidade} onClose={() => setVinculosUnidade(null)} />
      )}
    </div>
  );
}
