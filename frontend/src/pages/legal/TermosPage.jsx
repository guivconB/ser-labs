import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes.js';
import { Card } from '@/shared/ui/Card';
import { Footer } from '@/shared/ui/Footer';
import './LegalPage.css';

export function TermosPage() {
  return (
    <div className="legal-page">
      <main className="legal-page__main">
        <Card className="legal-page__card">
          <header className="legal-page__header">
            <Link to={ROUTES.INTRO} className="legal-page__voltar">
              ← Voltar ao início
            </Link>
            <h1 className="legal-page__titulo">Termos de Uso</h1>
            <p className="legal-page__meta">
              Versão 1.0 · Aplicável aos usuários do sistema SERLabs
            </p>
          </header>

          <div className="legal-page__conteudo">
            <section className="legal-page__secao">
              <h2>1. Objeto</h2>
              <p>
                Estes Termos de Uso regulam o acesso e a utilização do sistema{' '}
                <strong>SERLabs</strong>, destinado ao agendamento, aprovação e acompanhamento de
                uso dos laboratórios físicos da instituição{' '}
                <strong>[Inserir Nome da Instituição]</strong>.
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>2. Cadastro e Credenciais</h2>
              <p>
                O acesso ao SERLabs é pessoal e intransferível, sendo concedido pela Coordenação com
                senha temporária que deve ser substituída no primeiro acesso. O usuário é
                responsável por manter a confidencialidade de sua senha e por todas as ações
                realizadas com sua conta.
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>3. Regras de Utilização dos Laboratórios</h2>
              <ul>
                <li>
                  Respeitar os prazos de antecedência mínima e máxima definidos para cada área;
                </li>
                <li>Informar corretamente turma, disciplina e quantidade prevista de alunos;</li>
                <li>Registrar ocorrências e danos em bancadas ou equipamentos com veracidade;</li>
                <li>
                  Não utilizar a plataforma para fins alheios às atividades acadêmicas e
                  administrativas da instituição.
                </li>
              </ul>
            </section>

            <section className="legal-page__secao">
              <h2>4. Privacidade e Proteção de Dados</h2>
              <p>
                O tratamento dos dados pessoais realizados nesta plataforma observa integralmente a{' '}
                <Link to={ROUTES.POLITICA_PRIVACIDADE}>Política de Privacidade</Link> do SERLabs e a
                Lei nº 13.709/2018 (LGPD).
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>5. Alterações e Vigência</h2>
              <p>
                Estes Termos podem ser atualizados periodicamente para adequação legal ou
                operacional. Alterações relevantes exigirão nova ciência e aceite pelo usuário no
                acesso ao sistema.
              </p>
            </section>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
