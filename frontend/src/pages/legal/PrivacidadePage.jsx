import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes.js';
import { Card } from '@/shared/ui/Card';
import { Footer } from '@/shared/ui/Footer';
import './LegalPage.css';

export function PrivacidadePage() {
  return (
    <div className="legal-page">
      <main className="legal-page__main">
        <Card className="legal-page__card">
          <header className="legal-page__header">
            <Link to={ROUTES.INTRO} className="legal-page__voltar">
              ← Voltar ao início
            </Link>
            <h1 className="legal-page__titulo">Política de Privacidade</h1>
            <p className="legal-page__meta">
              Versão 1.0 · Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018
              — LGPD)
            </p>
          </header>

          <div className="legal-page__conteudo">
            <section className="legal-page__secao">
              <h2>1. Controlador e Encarregado (DPO)</h2>
              <p>
                O sistema <strong>SERLabs</strong> é operado pela instituição de ensino responsável
                pela gestão dos laboratórios acadêmicos (
                <strong>[Inserir Razão Social / Campus]</strong>), na qualidade de Controladora dos
                dados pessoais tratados nesta plataforma.
              </p>
              <p>
                Para dúvidas ou solicitações referentes à proteção de dados, entre em contato com o
                Encarregado pelo Tratamento de Dados Pessoais (DPO):{' '}
                <strong>
                  [Inserir e-mail institucional do DPO / privacidade@instituicao.edu.br]
                </strong>
                .
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>2. Dados Pessoais Coletados</h2>
              <p>Coletamos apenas os dados estritamente necessários à operação acadêmica:</p>
              <ul>
                <li>
                  <strong>Identificação e acesso:</strong> nome completo, e-mail institucional,
                  matrícula (opcional), perfil de acesso (Docente, Técnico ou Coordenação) e senha
                  armazenada exclusivamente em formato criptografado (hash bcrypt).
                </li>
                <li>
                  <strong>Vínculo acadêmico:</strong> curso vinculado, setor de atuação ou turno de
                  trabalho e área de laboratório.
                </li>
                <li>
                  <strong>Registros operacionais:</strong> solicitações de reserva, aprovações,
                  turmas cadastradas, feedbacks de aula e ocorrências em laboratórios.
                </li>
                <li>
                  <strong>Registros de consentimento:</strong> data, hora, versão dos termos
                  aceitos, endereço IP e agente de navegador para comprovação legal (Art. 8º, § 2º
                  da LGPD).
                </li>
              </ul>
            </section>

            <section className="legal-page__secao">
              <h2>3. Finalidade e Base Legal</h2>
              <p>
                Os dados são tratados para viabilizar o agendamento de laboratórios físicos, evitar
                conflitos de horários, controlar o acesso por perfil, enviar notificações
                transacionais sobre reservas e manter a rastreabilidade de ocorrências e patrimônio,
                com fundamento na execução de contrato/procedimentos preliminares, no cumprimento de
                obrigação legal/regulatória e no consentimento do titular quando aplicável (Art. 7º
                da LGPD).
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>4. Cookies e Armazenamento Local</h2>
              <p>
                O SERLabs não utiliza cookies de rastreamento publicitário ou de terceiros.
                Utilizamos apenas armazenamento local estritamente necessário (
                <code>localStorage</code>) para manter sua sessão autenticada e registrar sua
                preferência de consentimento.
              </p>
            </section>

            <section className="legal-page__secao">
              <h2>5. Direitos do Titular (Art. 18 da LGPD)</h2>
              <p>
                Você pode, a qualquer momento, na área <strong>Minha conta</strong>:
              </p>
              <ul>
                <li>
                  Confirmar a existência de tratamento e acessar ou exportar seus dados pessoais;
                </li>
                <li>
                  Solicitar a correção de dados incompletos ou desatualizados junto à Coordenação;
                </li>
                <li>
                  Solicitar a exclusão e anonimização da sua conta pessoal, preservando-se apenas os
                  registros históricos de reservas e ocorrências sem identificação pessoal, para
                  integridade acadêmica e auditoria.
                </li>
              </ul>
            </section>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
