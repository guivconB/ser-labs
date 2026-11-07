import { Link, useNavigate, useParams } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes.js';
import { AppShell } from '@/widgets/app-shell';
import { DashboardLaboratorio } from '@/widgets/dashboard-laboratorio';
import './PainelLaboratorioPage.css';

const PAINEL_TECNICO_PATH = ROUTES.PAINEL_TECNICO;

// Dashboard de um laboratório (D3). Abre a partir da grade de laboratórios.
// As abas do header levam de volta ao painel do Técnico, já na aba escolhida.
export function PainelLaboratorioPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <AppShell
      titulo="Dashboard do laboratório"
      activeTab="laboratorios"
      onTabChange={(tab) => navigate(PAINEL_TECNICO_PATH, { state: { tab } })}
    >
      {() => (
        <div
          className="painel-laboratorio"
          role="tabpanel"
          id="tabpanel-laboratorios"
          aria-labelledby="tab-laboratorios"
        >
          <Link
            to={PAINEL_TECNICO_PATH}
            state={{ tab: 'laboratorios' }}
            className="painel-laboratorio__voltar"
          >
            ← Voltar para Laboratórios
          </Link>
          {/* key força remontar ao trocar de laboratório, assim nenhum dado do anterior sobra */}
          <DashboardLaboratorio key={id} laboratorioId={Number(id)} />
        </div>
      )}
    </AppShell>
  );
}
