import { Can, PERMISSOES } from '@/entities/user';
import { PainelPlaceholder } from '@/widgets/painel-placeholder';

// Será o painel do Técnico (painel ao vivo, aprovações, laboratórios), bloco D do plano.
// A Coordenação usa o mesmo painel e vê as áreas extras dela.
export function PainelTecnicoPage() {
  return (
    <PainelPlaceholder titulo="Painel do Técnico">
      <Can permissao={PERMISSOES.VER_RELATORIOS}>
        <p className="painel-placeholder__note">
          Você é da Coordenação: além de tudo do Técnico, verá Relatórios e Usuários aqui.
        </p>
      </Can>
    </PainelPlaceholder>
  );
}
