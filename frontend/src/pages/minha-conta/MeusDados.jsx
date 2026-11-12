import { useEffect, useState } from 'react';
import { getAreas } from '@/entities/area';
import { PERFIL_LABEL, PERFIS, getMeuPerfil } from '@/entities/user';
import { ErrorState, LoadingState } from '@/shared/ui/State';

const TURNO_LABEL = Object.freeze({ MANHA: 'Manhã', TARDE: 'Tarde', NOITE: 'Noite' });
const SEM_VALOR = '—';

// Campos que dependem do perfil: Docente tem curso, Técnico tem turno e área, Coordenação tem setor
function montarCampos(perfil, areaNome) {
  const campos = [
    { rotulo: 'Nome', valor: perfil.nome },
    { rotulo: 'E-mail', valor: perfil.email },
    { rotulo: 'Perfil', valor: PERFIL_LABEL[perfil.perfil] ?? perfil.perfil },
    { rotulo: 'Matrícula', valor: perfil.matricula },
  ];

  if (perfil.perfil === PERFIS.DOCENTE) {
    campos.push({ rotulo: 'Curso vinculado', valor: perfil.curso_vinculado });
  }
  if (perfil.perfil === PERFIS.COORDENACAO) {
    campos.push({ rotulo: 'Setor', valor: perfil.setor });
  }
  if (perfil.perfil === PERFIS.TECNICO) {
    campos.push(
      { rotulo: 'Turno', valor: TURNO_LABEL[perfil.turno] ?? perfil.turno },
      { rotulo: 'Área', valor: areaNome },
    );
  }

  return campos;
}

// Só o Técnico mostra a área; se a lista de áreas falhar, o resto dos dados continua aparecendo
async function buscarNomeDaArea(perfil) {
  if (perfil.perfil !== PERFIS.TECNICO || !perfil.area_id) return null;

  try {
    const areas = await getAreas();
    const area = (Array.isArray(areas) ? areas : []).find(
      (item) => Number(item.id) === Number(perfil.area_id),
    );
    return area?.nome ?? `Área nº ${perfil.area_id}`;
  } catch {
    return `Área nº ${perfil.area_id}`;
  }
}

export function MeusDados() {
  const [dados, setDados] = useState(null);
  const [error, setError] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let active = true;

    getMeuPerfil()
      .then(async (perfil) => {
        const areaNome = await buscarNomeDaArea(perfil);
        if (!active) return;
        setDados({ perfil, areaNome });
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Não foi possível carregar seus dados.');
      });

    return () => {
      active = false;
    };
  }, [tentativa]);

  function tentarDeNovo() {
    setDados(null);
    setError(null);
    setTentativa((atual) => atual + 1);
  }

  if (error) {
    return <ErrorState message={error} onRetry={tentarDeNovo} />;
  }

  if (!dados) {
    return <LoadingState label="Carregando seus dados..." count={2} />;
  }

  return (
    <>
      <dl className="minha-conta__dados">
        {montarCampos(dados.perfil, dados.areaNome).map(({ rotulo, valor }) => (
          <div key={rotulo} className="minha-conta__dado">
            <dt>{rotulo}</dt>
            <dd>{valor || SEM_VALOR}</dd>
          </div>
        ))}
      </dl>
      <p className="minha-conta__aviso">Para alterar seus dados, fale com a Coordenação.</p>
    </>
  );
}
