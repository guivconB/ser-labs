# 🧭 Estudo de viabilidade: Wizard "Agendar Lab"

Estudo feito em **10/11/2026** sobre a `develop` (`d53e2a1`, já com o PR #14 do backend de reservas) e as branches `feat/ui-stepper-calendar`, `feat/ui-timepicker-switch`, `feat/reserva-regras` e `feat/gestao-usuarios` (PRs abertos).
Especificação de produto: [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md), seção 3.2 (decisões da PO de 09/11/2026). Integração com o backend (divergências D1–D12, conflito entre os PRs #14 e #44, rotas que faltam, adaptadores): [`PLANO_INTEGRACAO_RESERVAS.md`](./PLANO_INTEGRACAO_RESERVAS.md). Este documento cobre a **tela**: como construir o Wizard, em que ordem e com quais contratos.

---

## 1. Veredito

**Viável agora no front, com mocks.** Cerca de 70% das peças já estão prontas e testadas: componentes de interface, regras puras e mocks de área, turma, laboratório e disponibilidade. O que falta no front são as telas dos passos e a cola entre eles.

**Envio real ao backend: depois.** A rota `POST /api/reservations` existe, mas diverge das decisões da PO (seção 5). O Wizard só conversa com o backend por `criarReserva()`. O modo real dessa função é a tarefa I3 do plano de integração. Quando o backend alinhar, troca-se o corpo da função e nenhuma tela muda.

| | Estimativa |
|---|---|
| Rodada 1 (4 agentes em paralelo) | 1 a 2 dias |
| Rodada 2 (integração e testes do fluxo) | 1 dia |
| Revisão e ajustes | meio dia |
| **Total** | **~3 dias úteis** |

**Pré-requisito:** os 4 PRs acima mergeados na `develop`. O Wizard importa `Stepper`, `Calendar`, `TimeRangePicker` e as regras de `entities/reserva`.

---

## 2. O que já existe

| Peça | Onde | Situação |
|---|---|---|
| `Modal` (com `aside` para o painel lateral), `Button`, `TextArea`, `Toast`, `SegmentedControl`, `State` | `shared/ui` | ✅ na `develop` |
| `ConfirmDialog` (U4) | `shared/ui` | ✅ na `develop` (PR #54) |
| `TimeRangePicker` (U13), com a prop `horarios` para turnos com salto, e `Switch` (U16) | `shared/ui` | ✅ na `develop` (PR #52) |
| `getAreas`, `getMinhasTurmas`, `getLaboratorios({ area })`, `getLaboratorio(id)` com capacidade e equipamentos | `entities/{area,turma,laboratorio}` | ✅ na `develop` (PR #53) |
| `getDisponibilidadeMes` / `getDisponibilidadeDia`, `TURNOS_HORARIOS`, `STATUS_TURNO` | `entities/reserva/api/disponibilidadeApi.js` | ✅ na `develop` (PR #53) |
| `diaPermitido`, `gerarBlocos`, `temConflito`, `fracionar`, `validarReserva` | `entities/reserva/model/regras.js` | ✅ na `develop` (PR #53, 282 testes) |
| `Stepper` (U5) e `Calendar` (U12) | `shared/ui` | 🟡 Em PR #55 (`feat/ui-stepper-calendar`) |
| `FileUpload` (U17, anexo PAP com drag and drop) | `shared/ui` | 🟡 Em PR #57 (`feat/ui-file-upload`) |
| Fluxo do Wizard (W1–W9: casca, passos 1 a 4, mock `criarReserva` e testes) | `features/agendar-lab` | 🟡 Em PR #59 (`feat/wizard-casca`) |
| Card "+ Agendar Lab" e modal placeholder | `pages/painel-docente/PainelDocentePage.jsx` | ✅ substituído pelo Wizard no PR #59 |

## 3. Status da construção

Todas as peças do Wizard foram codificadas e organizadas em PRs:
1. **U17 (`FileUpload`)**: Criado no PR #57 (`feat/ui-file-upload`) com drag-and-drop, validação de 5 MB, suporte a JPG/PNG/PDF e acessibilidade.
2. **W1 a W9 (`AgendarLabModal`)**: Criado no PR #59 (`feat/wizard-casca`) integrando rascunho com reducer FSD, Turma (W3), Laboratório com PAP (W4), Calendário com esferas e seletor de horários sequenciais fracionados (W6/W7), Revisão/Envio (W8) e testes unitários e de integração (W9).

---

## 4. Arquitetura

### 4.1 Pastas (FSD)

```
features/agendar-lab/
  index.js                      export { AgendarLabModal }
  model/
    rascunho.js                 estado inicial, reducer e ações (Rodada 1, agente A)
    horarios.js                 listas de horários por área/turno para o TimeRangePicker (agente D)
  ui/
    AgendarLabModal.jsx         casca: Modal + Stepper + rodapé + painel lateral (agente A)
    passos.js                   lista dos passos [{ id, titulo, Componente, validar }] (agente A; Rodada 2 troca os placeholders)
    PassoTurma/                 (agente C)
    PassoLaboratorio/           (agente C) inclui CampoPap.jsx
    PassoDataHorario/           (agente D) SeletorData, SeletorHorarios, TimelineDia
    PassoRevisao/               (agente A)
    PedidoEnviado/              (agente A) tela de sucesso
entities/reserva/
  api/reservaApi.js             + criarReserva() (agente A)
  ui/TurnoDots/                 3 esferas de turno por dia (agente D)
shared/ui/FileUpload/           (agente B)
```

### 4.2 Contrato do rascunho (vale para todos os agentes)

```js
// features/agendar-lab/model/rascunho.js
rascunho = {
  turma: null,          // objeto de getMinhasTurmas(): { id, curso, disciplina, periodo, codigo, qtd_alunos,
                        //   lider, turno, modalidade, horario_inicio, horario_fim, dias_semana }
  laboratorio: null,    // objeto de getLaboratorio(id): { id, area_id, area_codigo, nome, localizacao,
                        //   capacidade, descricao, foto_url?, equipamentos: [...] }
  area: null,           // objeto de getAreas() achado por laboratorio.area_codigo (regras: 72 h, 15 dias, 50 min, buffer, lotação)
  pap: null,            // File (JPG, PNG ou PDF até 5 MB); só em Saúde
  pap_codigo: '',       // "Código ou título da PAP", opcional (decisão de 10/11)
  data: null,           // 'YYYY-MM-DD'
  grupos: [],           // [{ grupo: 1, qtd_alunos: 35, hora_inicio: null | 'HH:MM', hora_fim: null | 'HH:MM', manual: false }]
  observacao: '',
}
```

O reducer aplica estas regras, que nenhum passo repete:
- **Trocar a turma** recalcula `grupos` com `fracionar(turma.qtd_alunos, area)` e limpa os horários.
- **Trocar o laboratório** define `area`. Se a área mudou, limpa `data` e horários e refaz os grupos. Se a nova área não é Saúde e havia `pap`, descarta o arquivo e devolve um aviso para o shell mostrar em `Toast`.
- **Trocar a data** limpa os horários dos grupos.
- **"Agendar outro"** volta ao estado inicial.

Sem laboratório escolhido, a turma fica em 1 grupo. A divisão só existe depois que a área é conhecida (TI não divide).

### 4.3 Contrato de cada passo

```jsx
<PassoX rascunho={rascunho} onChange={(patch) => …} erros={{ campo: 'mensagem' }} agora={agora} />
```

- `onChange(patch)` envia só o que mudou (ex.: `{ turma }`, `{ laboratorio, area }`, `{ grupos }`). O reducer aplica as regras da 4.2.
- Cada pasta de passo exporta `validarPassoX(rascunho, { agora }) → { [campo]: mensagem }`. Objeto vazio quer dizer que pode avançar. Por baixo, usar `validarReserva` e `diaPermitido` de `entities/reserva`, sem reescrever regra.
- `agora` é um `Date` criado pelo shell ao abrir o Wizard e renovado na revisão. Nenhum passo chama `new Date()` para regra.
- O passo não renderiza botões Próximo/Voltar (o shell renderiza). Para mostrar algo no painel lateral, exporta também `PainelX({ rascunho })`, opcional.

### 4.4 Fluxo e rodapé

| Passo | Stepper | Botão secundário | Painel lateral | Avança quando |
|---|:---:|---|---|---|
| 1. Turma | 1/4 | Cancelar | Detalhes da turma | turma escolhida |
| 2. Laboratório | 2/4 | Voltar | Foto (ou ícone da área), local, capacidade, equipamentos | laboratório + PAP (Saúde) |
| 3. Data e horário(s) | 3/4 | Voltar | Legenda "Disponibilidade" (botão ⓘ) | data permitida + horário válido em todos os grupos |
| 4. Revisão | 4/4 | Voltar | — | `validarReserva` sem erros → **Enviar pedido** |
| Sucesso | — | — | — | "Ver meus laboratórios" / "Agendar outro" |

Fechar com dados preenchidos pede confirmação ("Descartar o pedido?"), usando `ConfirmDialog`, que chega no PR de usuários. O foco vai para o título do passo a cada troca de passo.

### 4.5 Horários por área (para o `TimeRangePicker`)

`model/horarios.js` gera as listas `horarios: { inicio, fim }` do dia, a partir de `TURNOS_HORARIOS` e da área:
- **Saúde (blocos de 50 min colados, contados do início de cada turno):**
  - Manhã: inícios 07:30, 08:20 … 11:40; fins 08:20 … 12:30.
  - Tarde: 13:00 … 16:20 / 13:50 … 17:10.
  - Noite: 18:30, 19:20, 20:10, 21:00 / 19:20 … 21:50.
  - Sobras do turno menores que 50 min (12:30–12:40, 17:10–17:20, 21:50–22:00) não viram bloco.
  - Um grupo não atravessa turnos: o fim fica no mesmo turno do início.
- **TI (duração livre):** passos de 5 min dentro dos turnos.

Para cada grupo, os horários que conflitam com ocupados (`getDisponibilidadeDia` + 5 min de buffer; **pendentes contam como ocupados**) ou com outro grupo (+ 5 min) ficam de fora ou aparecem como erro no grupo.

**Sugestão em sequência (decisão de 10/11):**
- Quando o Docente define o horário do grupo 1, os grupos seguintes que ele **ainda não mudou à mão** são preenchidos em sequência: mesma duração, começando 5 min depois do fim do anterior, se couber no turno e não conflitar.
- Se não couber, o grupo fica vazio e mostra "Escolha o horário deste grupo".
- O Docente pode mudar qualquer grupo. Um grupo mudado à mão deixa de ser recalculado.
- O rascunho guarda `grupos[i].manual = true` nesse caso.

O seletor de turno abre no turno da turma (`turma.turno`), e o Docente pode trocar.

---

## 5. Backend: o que afeta o Wizard

A análise completa está no [`PLANO_INTEGRACAO_RESERVAS.md`](./PLANO_INTEGRACAO_RESERVAS.md) (seções 2 e 3). Para a tela, valem estes pontos:

| Ponto (código no plano de integração) | Backend hoje (PR #14) | Como o Wizard trata |
|---|---|---|
| **D1 — Grupos** | Recebe um horário e **replica sozinho** para cada grupo, em sequência (grupo 2 começa no fim do grupo 1 + 5 min) | **Decidido (10/11):** a tela sugere a sequência automática e o Docente pode mudar cada grupo. O mock aceita os dois casos. No envio real, a sequência sugerida já funciona hoje (manda só o grupo 1); horários mudados à mão esperam o B4 |
| **D2 — PAP** | `pap: { codigo, descricao }` em JSON | **Decidido (10/11):** arquivo obrigatório + "Código ou título da PAP" opcional. Ponte até o upload: o envio real manda `pap: { codigo }` |
| **D3/D4 — Turma** | Recebe `curso`, `disciplina` e `qtd_alunos` soltos | A tela escolhe a turma do cadastro; o adaptador manda os campos dela |
| **D7 — Conflito** | Só checa conflito ao aprovar | A tela checa antes, com a disponibilidade (mock) |
| **D9 — Código** | Não existe `reservas.codigo` | Backend vai gerar `SAU-2026-00042` / `TI-2026-00043` (decisão de 10/11). Até lá, revisão e sucesso mostram `#id` |
| **D10 — Erros** | `400` (regra) e `409` (conflito, laboratório inativo) | Os mocks respondem `400`/`409` com as mesmas mensagens. A tela mostra `400` no topo da revisão e volta ao passo 3 com o `409` de conflito |
| Rotas de leitura | Faltam disponibilidade (mês/dia), turmas do Docente e "minhas reservas" | Mocks até as rotas existirem (prioridades na seção 3.3 do plano de integração) |
| **PR #44** | Segundo módulo de reservas em `/api/reservas`, conflitando com o #14 | A rota oficial do front é `/api/reservations` |

O `docente_id` já vem do token ✅. Enquanto isso, o Wizard roda com `VITE_USE_MOCKS=true`. Com os mocks desligados, `criarReserva` responde com o erro claro "Envio ao servidor ainda não disponível" até a tarefa I3 entrar.

---

## 6. Riscos e como cada um foi tratado

| Risco | Tratamento |
|---|---|
| Quatro agentes mexendo nos mesmos arquivos | Pastas separadas por agente (4.1) e contratos fechados (4.2, 4.3). Só o agente A toca `PainelDocentePage`, `reservaApi.js` e `passos.js` |
| Datas com fuso | Só strings locais `YYYY-MM-DD`/`HH:MM`, nunca `toISOString`. `agora` sempre por parâmetro |
| Regra duplicada entre passos | Os passos chamam `regras.js`. O reducer concentra as limpezas |
| Timeline (W7) é a parte mais pesada | Um agente só para o passo 3. Sem arrastar na timeline no MVP: o horário é escolhido no `TimeRangePicker`, e a timeline só mostra livre, ocupado, buffer e os grupos escolhidos |
| Figma sem confirmação, sem PAP e com 3 barras | Seguir a seção 3.2 do plano: 4 barras, revisão e sucesso especificados |
| Botão ↻ de troca (X1) ainda não existe | Ele aparece nos blocos ocupados, mas desabilitado, com dica "Em breve" |
| Perguntas abertas Q-W6 (terças em rosa) e Q-W7 (timeline desalinhada no Figma) | Não bloqueiam: ignorar o rosa e desenhar a timeline proporcional ao horário |

---

## 7. Plano de execução

**Rodada 1 — 4 agentes em paralelo, cada um no seu `git worktree`.** O agente B começa já; A, C e D depois que os 4 PRs de 10/11 entrarem na `develop` (decisão de 10/11).

| Agente | Branch | Entrega | Subtasks |
|---|---|---|---|
| A | `feat/wizard-casca` | Casca, rascunho, `criarReserva`, revisão, sucesso, ligar no painel do Docente | W1, W8 |
| B | `feat/ui-file-upload` | `FileUpload` | U17 |
| C | `feat/wizard-turma-laboratorio` | Passos 1 e 2 (com `CampoPap` simples) | W3, W4 |
| D | `feat/wizard-data-horario` | Passo 3 (data + horários + timeline), `TurnoDots`, `horarios.js` | W6, W7 |

**Rodada 2 — 1 agente** (`feat/wizard-integracao`, a partir da `develop` com os 4 PRs da Rodada 1):
- trocar os placeholders de `passos.js` pelos passos reais;
- trocar o `CampoPap` pelo `FileUpload`;
- testes do fluxo (W9);
- checar no navegador em 1280 px e 375 px.

Os prompts prontos de cada agente ficam fora do repositório, com o líder do front.

---

## 8. Critérios de aceite (fim da Rodada 2)

- [ ] O card "+ Agendar Lab" abre o Wizard. O stepper tem 4 barras e o passo atual é anunciado.
- [ ] Turma de 70 alunos em laboratório de Saúde → 2 grupos; o grupo 2 é sugerido 5 min depois do grupo 1 e o Docente pode mudar o horário dele.
- [ ] Pedidos pendentes de outros docentes bloqueiam o horário e aparecem como "Em análise" na timeline.
- [ ] O calendário destaca os dias de aula da turma e abre o horário no turno da turma.
- [ ] O PAP só aparece em Saúde e é obrigatório, com o campo opcional "Código ou título da PAP". Trocar para TI descarta o arquivo e o código, com aviso.
- [ ] Dias passados, a menos de 72 h ou além de 15 dias ficam desabilitados, em Saúde e em TI.
- [ ] Horários em Saúde andam em blocos de 50 min colados dentro do turno. TI tem duração livre.
- [ ] Conflito com reserva existente (+ 5 min) é impedido.
- [ ] A revisão mostra tudo, cada bloco tem "Editar" e o envio revalida antes de mandar.
- [ ] Após o envio, a tela de sucesso aparece e o card "Pendente" surge no carrossel.
- [ ] Fechar com dados pede confirmação.
- [ ] Teclado do começo ao fim, sem rolagem horizontal em 375 px.
- [ ] `npm run verify` verde.
