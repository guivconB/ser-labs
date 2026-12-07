# 🔒 LGPD no SERLabs

Como o sistema trata dados pessoais, registra o consentimento e atende o direito do titular de ver e excluir os próprios dados (Lei nº 13.709/2018, Art. 18). O contrato exato das rotas está no Swagger (`/api-docs`).

---

## 1. Dados pessoais tratados

- **Cadastro** (tabela `usuarios`): nome, e-mail, matrícula, curso vinculado, setor e turno.
- **Histórico de uso:** reservas, aprovações, ocorrências e feedbacks ligados ao usuário pelo ID.
- **Histórico de atividades / trilha de auditoria** (tabela `audit_logs`, tarefas #23, #35, #37 e #40):
  - **O que guarda:** data e hora do evento, unidade, ID e `perfil` do autor no momento da ação, código da `acao`, `resultado` (`SUCESSO` ou `FALHA`), entidade/ID de referência e metadados estritamente operacionais em `detalhes` (nomes de campos alterados em `campos_alterados`, valores `antes`/`depois` apenas de campos não pessoais como `perfil`, `ativo`, `timezone` e `capacidade`, códigos de reserva, totais de importação/exportação ou motivo técnico de falha).
  - **O que nunca guarda:** campos pessoais e sensíveis (`email`, `nome`, `matricula`, `curso_vinculado`, `setor`, `turno`, `senha`, `senha_atual`, `senha_nova`, `token`, `ip`, `user_agent`) são removidos recursivamente em `auditLogService.js`. Em tentativas de login com falha (`LOGIN_FAILED`), nunca são gravados senha nem e-mail digitado; quando o e-mail corresponde a uma conta cadastrada, grava-se apenas o `usuario_id`, e quando não corresponde, apenas o motivo técnico (`EMAIL_INEXISTENTE`).
  - **Imutabilidade:** os registros são somente leitura para o sistema (não há rota de edição nem de exclusão de registros em `/api/auditoria`).
  - **Base legal:** segurança da informação, prestação de contas e prevenção a fraudes / acessos indevidos (LGPD, Art. 7º, II e IX, e Art. 46 — medidas técnicas e administrativas aptas a proteger os dados pessoais).
  - **Quem consulta (`GET /api/auditoria` e `GET /api/auditoria/export`):** somente `ADMIN` (todas as unidades, respeitando `X-Unidade-Id` quando enviado) e `COORDENACAO` (apenas nas unidades em que atua como Coordenação, recebendo `403` em qualquer outra e sem nunca visualizar registros cujo autor ou alvo seja `ADMIN`). Demais perfis recebem `403`.
  - **Decisões pendentes com produto e jurídico (não implementadas):**
    1. **Tempo de retenção dos logs:** ainda não há exclusão automática por prazo. O serviço `auditLogService.js` expõe `AUDIT_RETENTION_DAYS = null` / `getAuditRetentionPolicy()` pronto para receber a política quando PO e jurídico definirem o período.
    2. **Guarda de IP e navegador (_user-agent_) no histórico de atividades:** não é coletada nem gravada em `audit_logs` (diferente de `consentimentos_lgpd`, onde a prova de aceite registra IP e _user-agent_). Depende de definição do jurídico e da PO quanto à necessidade e finalidade.

---

## 2. Consentimento

Cada aceite fica registrado na tabela `consentimentos_lgpd`: tipo (`TERMOS_USO` ou `POLITICA_PRIVACIDADE`), versão, se foi aceito, IP, _user agent_ e data e hora.

- **Rota:** `POST /api/lgpd/consentimentos`. Ela funciona também no primeiro acesso, quando o usuário ainda está com a senha temporária.
- **Onde o aceite é exigido no front:**
  - no **primeiro acesso**, junto com a troca da senha temporária (`ChangePasswordForm`);
  - no **cadastro de usuário pela Coordenação** (`UsuarioModal`), que confirma a ciência dos termos.
- **Páginas públicas:** `/privacidade` e `/termos` (`frontend/src/pages/legal`).
- **Aviso de armazenamento local:** o `CookieBanner` (`frontend/src/widgets/cookie-banner`) guarda a escolha no navegador, na chave `serlabs.cookie_consent` (versão `1.0`), em `frontend/src/shared/lib/cookieConsent.js`.

---

## 3. Direitos do titular

Ficam na página **Minha conta** (`MeusDados` e `DireitosLgpdCard`) e usam as rotas abaixo. Valem para qualquer perfil logado.

| Rota                          | O que faz                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PUT /api/users/me`           | Atende o **direito de correção de dados incompletos, inexatos ou desatualizados** (Art. 18, III da LGPD) diretamente na seção **Meus dados** (`nome`, `matricula`, `curso_vinculado`, `setor` e `turno`). E-mail e perfil permanecem somente leitura, sob gestão da Coordenação. |
| `GET /api/lgpd/meus-dados`    | Devolve os dados do titular, o histórico de consentimentos, um resumo dos registros operacionais ligados a ele e a versão atual dos termos.                                                                  |
| `DELETE /api/lgpd/meus-dados` | Exclui a conta por **anonimização**. Exige `senha_atual` e `confirmacao: true` no corpo; sem isso responde 400, e com a senha errada, erro de senha.                                                         |

### O que a anonimização faz

Tudo acontece numa **única transação**: ou muda tudo, ou nada.

- `nome` vira `Usuário Anonimizado #<id>` e `email` vira `anonimizado-<id>@anon.serlabs.local`.
- `matricula`, `curso_vinculado`, `setor` e `turno` ficam vazios.
- A senha é trocada por um hash que ninguém consegue usar, e a conta fica inativa (`ativo = FALSE`). A data fica em `usuarios.anonimizado_em`.
- Os tokens de redefinição de senha da pessoa são apagados.
- **Nada é apagado das reservas, aprovações e ocorrências:** elas continuam apontando para o mesmo ID, para não quebrar o histórico e a auditoria. Só deixa de existir quem a pessoa era.
- **Trilha de auditoria (`audit_logs`):** os registros continuam existindo com a mesma `acao`, `resultado`, datas e IDs para preservar a integridade da trilha de segurança. Na mesma transação da anonimização, eventuais dados pessoais legados gravados em `detalhes` (`email`, `nome`, `matricula`, `curso_vinculado`, `setor` e `turno`) nos registros referentes ao titular (`entidade = 'usuarios'` e `entidade_id = <id>`) são removidos, sem tocar em registros de outras pessoas. Novos registros de auditoria já não gravam dados pessoais em `detalhes`, e na consulta (`GET /api/auditoria`) e na exportação (`GET /api/auditoria/export`) autores anonimizados são exibidos como **"Usuário anonimizado"**.

Uma conta já anonimizada não pode ser anonimizada de novo.

---

## 4. Atenção

- **Banco já existente:** aplique `backend/db/migrations/2026-11-12_lgpd_conformidade.sql`, `2026-12-03_audit_logs_indexes.sql` e `2026-12-03_audit_logs_historico_atividades.sql` (veja a seção "Migrations" do [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md)). Num volume novo, o `schema.sql` já traz tudo.
- **Travas da última conta de gestão.** A única conta `COORDENACAO` ativa (PR #93) e a única conta `ADMIN` ativa (tarefa #25) não podem se anonimizar: a rota responde `409`.
- **Os textos de `/termos` e `/privacidade`** devem ser revisados pela instituição antes de produção. O código registra a **versão** aceita, então uma mudança de texto pede uma versão nova.

---

## 5. Testes

- Backend: `backend/tests/api/lgpd.api.test.js`, `backend/tests/api/lgpdAudit.api.test.js`, `backend/tests/unit/models/lgpdModel.test.js` e `backend/tests/integration/lgpd.int.test.js`.
- Frontend: `CookieBanner.test.jsx`, `LegalPages.test.jsx` e `MinhaContaPage.test.jsx`.
