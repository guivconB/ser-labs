# Migrations

Rode os arquivos SQL na ordem do nome sobre um banco do SERLabs que já existe, sempre depois de um backup.
A migration de integração de reservas preserva as linhas existentes, preenche `reservas.codigo` a partir
da área, do ano e do ID, e ativa os blocos das reservas `PENDENTE` e `APROVADA` para que continuem
ocupando o horário. As migrations servem para bancos criados antes da mudança correspondente no
`backend/db/schema.sql`: não rode num schema recriado do zero.

`2026-11-12_corrige_acentos_dados_iniciais.sql` corrige os acentos das linhas iniciais (`areas.nome`
e a conta da Coordenação) em bancos criados antes de o `schema.sql` ter `SET NAMES utf8mb4`. Pode
rodar mais de uma vez. No Windows/PowerShell, copie o arquivo para dentro do container e rode lá (veja
"Contas padrão e dados de teste" no `COMO_RODAR.md`).

## Lista das migrations (em ordem)

Aplique somente as que o seu banco ainda não tem, sempre na ordem do nome e depois de um backup. Num volume novo, o `schema.sql` já traz tudo.

| Arquivo                                         | O que faz                                                                                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-11-11_notification_outbox.sql`            | Cria a fila `notification_outbox` dos emails de reserva.                                                                                     |
| `2026-11-11_reservas_integracao.sql`            | Integração do backend de reservas: `reservas.codigo`, PAP como arquivo (`paps`), tabela `turmas` e blocos ativos para pendentes e aprovadas. |
| `2026-11-11_tokens_redefinicao_senha.sql`       | Cria `tokens_redefinicao_senha` ("esqueci a senha").                                                                                         |
| `2026-11-11_usuarios_must_change_password.sql`  | Adiciona `usuarios.must_change_password` (troca da senha temporária no primeiro acesso).                                                     |
| `2026-11-12_aula_e_feedback.sql`                | Cria `uso_laboratorio` (início e fim de aula) e `feedbacks`.                                                                                 |
| `2026-11-12_corrige_acentos_dados_iniciais.sql` | Corrige acentos das linhas iniciais. Pode rodar mais de uma vez.                                                                             |
| `2026-11-12_laboratorios_foto.sql`              | Adiciona a foto do laboratório.                                                                                                              |
| `2026-11-12_lgpd_conformidade.sql`              | LGPD: `usuarios.anonimizado_em` e a tabela `consentimentos_lgpd`.                                                                            |
| `2026-11-23_multi_unidade_instituicao.sql`      | Cria `instituicoes`, `unidades` e `usuario_unidades`, e adiciona `unidade_id` em usuários, laboratórios, turmas e reservas.                  |
| `2026-11-24_solicitacoes_troca.sql`             | Cria `solicitacoes_troca` (troca de horário entre Docentes).                                                                                 |
| `2026-11-25_notificacoes.sql`                   | Cria `notificacoes` (sino do header).                                                                                                        |
| `2026-11-25_object_storage_refs.sql`            | Adiciona as colunas de Object Storage em `laboratorios` e `paps`; as colunas `LONGBLOB` ficam para ler registros antigos.                    |
| `2026-11-25_reservas_turma_id.sql`              | Adiciona `reservas.turma_id` (`NULL` nas reservas antigas).                                                                                  |
| `2026-11-26_reservas_turma.sql`                 | Adiciona `reservas.turma` (`VARCHAR(60) NULL`) para reservas sem `turma_id` com turma digitada manualmente.                                  |
| `2026-11-26_perfil_admin.sql`                   | Adiciona `'ADMIN'` ao `ENUM` de `perfil` em `usuarios` e `usuario_unidades` (tarefa #25).                                                    |
| `2026-11-29_audit_logs.sql`                     | Cria `audit_logs`, a trilha de auditoria das ações administrativas (tarefa #23).                                                             |
| `2026-12-03_audit_logs_indexes.sql`             | Adiciona índices de consulta (`acao`, `entidade`, `criado_em`) em `audit_logs` para `GET /api/auditoria` (tarefa #37).                       |
| `2026-12-03_remove_bancadas_qr_token.sql`       | Remove o índice único e a coluna `bancadas.qr_token` (QR Code fora do escopo — tarefa #34, issue #37).                                       |
| `2026-12-03_audit_logs_historico_atividades.sql` | Adiciona `perfil`, `resultado` (`SUCESSO`/`FALHA`) e índice `idx_audit_logs_resultado_data` em `audit_logs` (tarefa #40).                    |
| `2026-12-09_laboratorios_nome_indice_unico.sql` | Renomeia o índice único `unidade_id` de `laboratorios` para `uq_laboratorios_unidade_area_nome` em bancos criados pelo `schema.sql` antigo. Pode rodar mais de uma vez. |
