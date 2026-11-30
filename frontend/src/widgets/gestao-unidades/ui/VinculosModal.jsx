import { useEffect, useState } from 'react';
import { getAreas } from '@/entities/area';
import { deleteVinculo, listVinculos, upsertVinculo } from '@/entities/unidade';
import { PERFIS, PERFIS_GERENCIAVEIS, PERFIL_LABEL, listUsers, useSession } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

export function VinculosModal({ unidade, onClose }) {
  const toast = useToast();
  const { user: currentUser } = useSession();

  const [vinculos, setVinculos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  const [usuarioId, setUsuarioId] = useState('');
  const [perfil, setPerfil] = useState(PERFIS.DOCENTE);
  const [areaId, setAreaId] = useState('');
  const [padrao, setPadrao] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  const recarregar = () => {
    setLoading(true);
    setErro('');
    setReloadTick((prev) => prev + 1);
  };

  useEffect(() => {
    let ativo = true;
    Promise.all([listVinculos(unidade.id), listUsers().catch(() => []), getAreas().catch(() => [])])
      .then(([vinculosData, usuariosData, areasData]) => {
        if (!ativo) return;
        setVinculos(vinculosData);
        setUsuarios(
          (usuariosData ?? []).filter((u) => u.perfil !== PERFIS.ADMIN && !u.anonimizado),
        );
        setAreas(areasData ?? []);
        setErro('');
      })
      .catch((err) => {
        if (!ativo) return;
        setErro(err?.message || 'Não foi possível carregar os vínculos da unidade.');
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [unidade.id, reloadTick]);

  const handleSalvar = async (event) => {
    event.preventDefault();
    if (!usuarioId) {
      toast.error('Selecione um usuário.');
      return;
    }
    if (perfil === PERFIS.TECNICO && !areaId) {
      toast.error('Selecione a área para o perfil Técnico.');
      return;
    }

    setSalvando(true);
    try {
      await upsertVinculo(unidade.id, {
        usuario_id: Number(usuarioId),
        perfil,
        area_id: areaId ? Number(areaId) : null,
        padrao,
        ativo: true,
      });
      toast.success('Vínculo salvo com sucesso.');
      setUsuarioId('');
      setAreaId('');
      setPadrao(false);
      recarregar();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar o vínculo.');
    } finally {
      setSalvando(false);
    }
  };

  const handleRemover = async (vinculo) => {
    try {
      await deleteVinculo(unidade.id, vinculo.usuario_id);
      toast.success('Vínculo desativado.');
      recarregar();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível desativar o vínculo.');
    }
  };

  return (
    <Modal open title={`Vínculos — ${unidade.codigo} (${unidade.nome})`} onClose={onClose}>
      <div className="gestao-unidades__vinculos">
        <form className="gestao-unidades__vinculo-form" onSubmit={handleSalvar}>
          <label className="gestao-unidades__campo">
            <span>Usuário</span>
            <select value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)} required>
              <option value="">Selecione um usuário...</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome} ({u.email})
                </option>
              ))}
            </select>
          </label>

          <div className="gestao-unidades__linha-dupla">
            <label className="gestao-unidades__campo">
              <span>Perfil na unidade</span>
              <select value={perfil} onChange={(e) => setPerfil(e.target.value)}>
                {PERFIS_GERENCIAVEIS.map((p) => (
                  <option key={p} value={p}>
                    {PERFIL_LABEL[p] ?? p}
                  </option>
                ))}
              </select>
            </label>

            {perfil === PERFIS.TECNICO && (
              <label className="gestao-unidades__campo">
                <span>Área</span>
                <select value={areaId} onChange={(e) => setAreaId(e.target.value)} required>
                  <option value="">Selecione...</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <label className="gestao-unidades__checkbox">
            <input type="checkbox" checked={padrao} onChange={(e) => setPadrao(e.target.checked)} />
            <span>Definir como unidade padrão deste usuário</span>
          </label>

          <div className="gestao-unidades__modal-acoes">
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Vincular usuário'}
            </Button>
          </div>
        </form>

        {loading ? (
          <p className="gestao-unidades__estado">Carregando vínculos...</p>
        ) : erro ? (
          <p className="gestao-unidades__form-erro" role="alert">
            {erro}
          </p>
        ) : vinculos.length === 0 ? (
          <p className="gestao-unidades__estado">Nenhum vínculo cadastrado nesta unidade.</p>
        ) : (
          <ul className="gestao-unidades__vinculos-lista">
            {vinculos.map((v) => {
              const ehProprio = Number(v.usuario_id) === Number(currentUser?.id);
              return (
                <li key={v.id ?? v.usuario_id} className="gestao-unidades__vinculo-item">
                  <div>
                    <strong>{v.nome}</strong>
                    <span className="gestao-unidades__sub">
                      {v.email} · {PERFIL_LABEL[v.perfil] ?? v.perfil}
                      {v.padrao ? ' · Padrão' : ''}
                      {!v.ativo ? ' · Inativo' : ''}
                    </span>
                  </div>
                  {v.ativo && !ehProprio && (
                    <Button type="button" variant="secondary" onClick={() => handleRemover(v)}>
                      Desativar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
