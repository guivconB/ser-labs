import { useCallback, useMemo, useState } from 'react';
import { diaPermitido, finalizarAula, iniciarAula, TurnoDots } from '@/entities/reserva';
import { PERFIS, useSession } from '@/entities/user';
import { ModalFeedbackLab } from '@/features/feedback-aula';
import { Button } from '@/shared/ui/Button';
import { Calendar, formatLocalDate } from '@/shared/ui/Calendar';
import { SelectField } from '@/shared/ui/Field';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { useToast } from '@/shared/ui/Toast';
import { FILTRO_TODOS } from '../model/agenda.js';
import { ESCOPO, useCalendarioReservas } from '../model/useCalendarioReservas.js';
import { AgendaDiaLista } from './AgendaDiaLista.jsx';
import './CalendarioReservas.css';

// Regra de novos agendamentos (decisão da PO): no mínimo 72 h e no máximo 15 dias de antecedência.
// O mínimo vem do padrão de diaPermitido; o máximo é passado aqui porque o calendário mostra
// todos os laboratórios de uma vez, sem uma área específica.
const REGRAS_NOVA_RESERVA = { antecedencia_max_dias: 15 };

const OPCOES_ESCOPO = [
  { value: ESCOPO.MINHAS, label: 'Minhas reservas' },
  { value: ESCOPO.TODOS, label: 'Todos os laboratórios' },
];

const OPCOES_AREA = [
  { value: FILTRO_TODOS, label: 'Todas as áreas' },
  { value: 'SAUDE', label: 'Saúde' },
  { value: 'TI', label: 'Tecnologia' },
];

// Calendário mensal das reservas: pontos por turno nos dias com reserva e, ao escolher um dia,
// a agenda dele. Dá para navegar por meses passados e futuros (o calendário não limita o mês).
export function CalendarioReservas() {
  const { user } = useSession();
  const toast = useToast();
  const perfil = user?.perfil;
  const ehDocente = perfil === PERFIS.DOCENTE;
  const ehCoordenacao = perfil === PERFIS.COORDENACAO;

  // Fixos enquanto a tela está aberta (sempre em horário local, nunca toISOString)
  const agora = useMemo(() => new Date(), []);
  const hoje = useMemo(() => formatLocalDate(agora), [agora]);

  const calendario = useCalendarioReservas({ perfil, hoje });
  const [aulaEmAcao, setAulaEmAcao] = useState(null);
  const [reservaParaFeedback, setReservaParaFeedback] = useState(null);

  // Só dá para mexer na aula do dia de hoje, em reserva aprovada, na visão com situação da aula
  const podeGerenciarAula = useCallback(
    (item) =>
      calendario.modo === 'reservas' &&
      calendario.dia === hoje &&
      item.data === hoje &&
      item.status === 'APROVADA' &&
      item.bloco_id != null,
    [calendario.modo, calendario.dia, hoje],
  );

  const handleComecarAula = async (item) => {
    setAulaEmAcao(item.chave);
    try {
      await iniciarAula(item.bloco_id);
      calendario.atualizarItem(item.chave, { situacao_aula: 'EM_ANDAMENTO' });
      toast.success(`Aula iniciada em ${item.laboratorio_nome || 'laboratório'}!`);
    } catch (erro) {
      toast.error(erro?.message || 'Erro ao iniciar aula.');
      calendario.recarregar();
    } finally {
      setAulaEmAcao(null);
    }
  };

  const handleFinalizarAula = async (item) => {
    setAulaEmAcao(item.chave);
    try {
      await finalizarAula(item.bloco_id);
      calendario.atualizarItem(item.chave, { situacao_aula: 'FINALIZADA' });
      toast.success('Aula finalizada com sucesso!');
      if (ehDocente) {
        setReservaParaFeedback({
          id: item.reserva_id,
          bloco_id: item.bloco_id,
          laboratorio: { nome: item.laboratorio_nome },
        });
      }
    } catch (erro) {
      toast.error(erro?.message || 'Erro ao finalizar aula.');
      calendario.recarregar();
    } finally {
      setAulaEmAcao(null);
    }
  };

  // Dias em que ainda dá para pedir uma reserva nova (mesma regra do wizard de agendamento)
  const naJanelaDeAgendamento = useCallback(
    (iso) => diaPermitido(iso, REGRAS_NOVA_RESERVA, agora).permitido,
    [agora],
  );

  const renderDay = useCallback(
    (iso) => {
      const marca = calendario.marcadores.get(iso);
      const naJanela = naJanelaDeAgendamento(iso);
      if (!marca && !naJanela) return null;

      return (
        <>
          {naJanela && <span className="calendario-reservas__janela" aria-hidden="true" />}
          {marca && <TurnoDots turnos={marca.turnos} />}
          {marca?.quantidade > 0 && calendario.modo === 'reservas' && (
            <span className="sr-only">
              {marca.quantidade} {marca.quantidade === 1 ? 'reserva' : 'reservas'}
            </span>
          )}
        </>
      );
    },
    [calendario.marcadores, calendario.modo, naJanelaDeAgendamento],
  );

  const opcoesLaboratorio = useMemo(
    () => [
      { value: FILTRO_TODOS, label: 'Todos os laboratórios' },
      ...calendario.laboratorios.map((lab) => ({ value: String(lab.id), label: lab.nome })),
    ],
    [calendario.laboratorios],
  );

  return (
    <section className="calendario-reservas" aria-labelledby="titulo-calendario">
      <SectionHeader
        id="titulo-calendario"
        title="Calendário de reservas"
        subtitle="Veja os laboratórios reservados em cada dia, nos meses passados e futuros"
      >
        <div className="calendario-reservas__filtros">
          {ehDocente && (
            <SegmentedControl
              ariaLabel="O que mostrar no calendário"
              options={OPCOES_ESCOPO}
              value={calendario.escopo}
              onChange={calendario.setEscopo}
            />
          )}

          {ehCoordenacao && (
            <SegmentedControl
              ariaLabel="Filtrar por área"
              options={OPCOES_AREA}
              value={calendario.area}
              onChange={calendario.setArea}
            />
          )}

          {calendario.laboratorios.length > 0 && (
            <div className="calendario-reservas__lab">
              <SelectField
                label="Filtrar por laboratório"
                value={calendario.laboratorioId}
                onChange={(evento) => calendario.setLaboratorioId(evento.target.value)}
                options={opcoesLaboratorio}
              />
            </div>
          )}
        </div>
      </SectionHeader>

      <div className="calendario-reservas__corpo">
        <div className="calendario-reservas__calendario">
          <Calendar
            mode="single"
            value={calendario.dia}
            onChange={calendario.setDia}
            month={calendario.mes}
            onMonthChange={calendario.setMes}
            today={hoje}
            headingLevel={3}
            ariaLabel="Calendário de reservas"
            renderDay={renderDay}
          />

          <div className="calendario-reservas__rodape">
            {calendario.carregandoMes && (
              <p className="calendario-reservas__carregando" role="status">
                Carregando reservas...
              </p>
            )}

            <ul className="calendario-reservas__legenda" aria-label="Legenda do calendário">
              <li>
                <TurnoDots turnos={{ MANHA: 'OCUPADO', TARDE: 'LIVRE', NOITE: 'LIVRE' }} />
                <span>Três pontos: manhã, tarde e noite (vermelho = com reserva)</span>
              </li>
              <li>
                <span
                  className="calendario-reservas__amostra-janela"
                  aria-hidden="true"
                  title="Dentro do prazo para novos agendamentos"
                />
                <span>Prazo para pedir novas reservas</span>
              </li>
            </ul>

            {calendario.dia !== hoje && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  calendario.setDia(hoje);
                  calendario.setMes(hoje.slice(0, 7));
                }}
              >
                Voltar para hoje
              </Button>
            )}
          </div>
        </div>

        <AgendaDiaLista
          dia={calendario.dia}
          itens={calendario.itensDoDia}
          carregando={calendario.carregandoDia}
          erro={calendario.erro}
          onTentarDeNovo={calendario.recarregar}
          podeGerenciarAula={podeGerenciarAula}
          aulaEmAcao={aulaEmAcao}
          onComecarAula={handleComecarAula}
          onFinalizarAula={handleFinalizarAula}
        />
      </div>

      <ModalFeedbackLab
        open={Boolean(reservaParaFeedback)}
        reserva={reservaParaFeedback}
        onClose={() => setReservaParaFeedback(null)}
        onFeedbackEnviado={calendario.recarregar}
      />
    </section>
  );
}
