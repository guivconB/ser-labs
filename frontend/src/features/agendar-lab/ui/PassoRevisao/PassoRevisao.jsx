import { useEffect, useMemo, useRef } from 'react';
import { gerarBlocos, parseDateParts, validarReserva } from '@/entities/reserva';
import { Button } from '@/shared/ui/Button';
import { TextArea } from '@/shared/ui/Field';
import { normalizarRascunhoParaValidacao } from '../../model/rascunho.js';
import './PassoRevisao.css';

const MESES_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function formatarDataPorExtenso(dataISO) {
  const parts = parseDateParts(dataISO);
  if (!parts) return dataISO || 'Data não informada';
  const nomeMes = MESES_EXTENSO[parts.month - 1];
  return `${parts.day} de ${nomeMes} de ${parts.year}`;
}

function formatarTamanhoArquivo(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function getPassoAlvoPorErro(mensagem) {
  if (!mensagem || typeof mensagem !== 'string') return null;
  const texto = mensagem.toLowerCase();
  if (
    texto.includes('horário') ||
    texto.includes('horario') ||
    texto.includes('antecedência') ||
    texto.includes('antecedencia') ||
    texto.includes('buffer') ||
    texto.includes('sobrepor') ||
    texto.includes('50 minutos') ||
    texto.includes('grupo')
  ) {
    return { id: 'data', label: 'Corrigir data e horário' };
  }
  if (texto.includes('pap') || texto.includes('arquivo')) {
    return { id: 'pap', label: 'Corrigir PAP' };
  }
  if (
    texto.includes('turma') ||
    texto.includes('curso') ||
    texto.includes('disciplina') ||
    texto.includes('qtd_alunos')
  ) {
    return { id: 'turma', label: 'Corrigir turma' };
  }
  if (texto.includes('laboratório') || texto.includes('laboratorio')) {
    return { id: 'laboratorio', label: 'Corrigir laboratório' };
  }
  return null;
}

export function PassoRevisao({
  rascunho,
  dispatch,
  irParaPasso,
  onEditarPasso,
  agora,
  erroConflito,
  erroEnvio,
}) {
  const navegarParaPasso = irParaPasso || onEditarPasso;
  const {
    turma,
    laboratorio,
    area,
    pap,
    pap_codigo,
    data,
    grupos = [],
    observacao = '',
  } = rascunho || {};

  const isSaude = area?.codigo === 'SAUDE' || laboratorio?.area_codigo === 'SAUDE';
  const arquivoPap = pap && typeof pap === 'object' && 'arquivo' in pap ? pap.arquivo : pap;

  const papObjectUrlRef = useRef(null);

  useEffect(() => {
    if (!arquivoPap || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      papObjectUrlRef.current = null;
      return undefined;
    }

    let urlCriada = null;
    try {
      urlCriada = URL.createObjectURL(arquivoPap);
      papObjectUrlRef.current = urlCriada;
    } catch {
      papObjectUrlRef.current = null;
    }

    return () => {
      papObjectUrlRef.current = null;
      if (urlCriada && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(urlCriada);
      }
    };
  }, [arquivoPap]);

  const validacao = useMemo(() => {
    const referenciaAgora = agora || new Date();
    try {
      return validarReserva(normalizarRascunhoParaValidacao(rascunho), area, referenciaAgora);
    } catch {
      return {
        valido: false,
        erros: [{ campo: 'geral', mensagem: 'Data de referência inválida' }],
      };
    }
  }, [rascunho, area, agora]);

  const totalBlocosSaude = useMemo(() => {
    if (!isSaude || !Array.isArray(grupos)) return 0;
    const areaRef = area || { codigo: 'SAUDE', duracao_bloco_min: 50 };
    return grupos.reduce((acc, g) => {
      const blocos = gerarBlocos(g?.hora_inicio, g?.hora_fim, areaRef);
      return acc + blocos.length;
    }, 0);
  }, [isSaude, grupos, area]);

  const handleVerPap = () => {
    if (!papObjectUrlRef.current) return;
    window.open(papObjectUrlRef.current, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="passo-revisao">
      {/* Banner de conflito 409 vindo do envio */}
      {erroConflito && (
        <div className="passo-revisao__banner passo-revisao__banner--error" role="alert">
          <div className="passo-revisao__banner-content">
            <strong>Conflito de horário:</strong> {erroConflito}
          </div>
          <Button variant="outline" size="sm" onClick={() => navegarParaPasso?.('data')}>
            Alterar data e horário
          </Button>
        </div>
      )}

      {/* Erro genérico de envio (ex.: 400 do servidor) */}
      {erroEnvio && !erroConflito && (
        <div className="passo-revisao__banner passo-revisao__banner--error" role="alert">
          <div className="passo-revisao__banner-content">{erroEnvio}</div>
          {(() => {
            const passoAlvo = getPassoAlvoPorErro(erroEnvio);
            return (
              passoAlvo && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navegarParaPasso?.(passoAlvo.id)}
                >
                  {passoAlvo.label}
                </Button>
              )
            );
          })()}
        </div>
      )}

      {/* Banner de validação ao entrar / revisar */}
      {!validacao.valido && (
        <div className="passo-revisao__banner passo-revisao__banner--error" role="alert">
          <div className="passo-revisao__banner-content">
            <p className="passo-revisao__banner-title">
              Revise as pendências antes de enviar o pedido:
            </p>
            <ul className="passo-revisao__error-list">
              {validacao.erros.map((err, idx) => (
                <li key={`${err.campo}-${idx}`}>{err.mensagem}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Avisos em destaque */}
      {grupos.length > 1 && (
        <div className="passo-revisao__alert passo-revisao__alert--info" role="status">
          Sua turma foi dividida em {grupos.length} grupos.
        </div>
      )}

      <div className="passo-revisao__alert passo-revisao__alert--pending">
        O pedido fica Pendente até que um técnico aprove.
      </div>

      {/* Cartões de Resumo */}
      <div className="passo-revisao__cards">
        {/* 1. Cartão Turma */}
        <section className="passo-revisao__card" aria-label="Resumo da turma">
          <header className="passo-revisao__card-header">
            <h4 className="passo-revisao__card-title">Turma</h4>
            <Button
              variant="ghost"
              size="sm"
              data-step="turma"
              onClick={() => navegarParaPasso?.('turma')}
            >
              Editar
            </Button>
          </header>

          {turma ? (
            <dl className="passo-revisao__dl">
              <div>
                <dt>Curso</dt>
                <dd>{turma.curso}</dd>
              </div>
              <div>
                <dt>Disciplina</dt>
                <dd>{turma.disciplina || '—'}</dd>
              </div>
              <div>
                <dt>{turma.periodo ? 'Código / Período' : 'Turma'}</dt>
                <dd>
                  {turma.codigo || turma.turma || '—'}
                  {turma.periodo ? ` · ${turma.periodo}` : ''}
                </dd>
              </div>
              <div>
                <dt>Quantidade de alunos</dt>
                <dd>{turma.qtd_alunos} alunos</dd>
              </div>
            </dl>
          ) : (
            <p className="passo-revisao__empty">Nenhuma turma selecionada.</p>
          )}
        </section>

        {/* 2. Cartão Laboratório */}
        <section className="passo-revisao__card" aria-label="Resumo do laboratório">
          <header className="passo-revisao__card-header">
            <h4 className="passo-revisao__card-title">Laboratório</h4>
            <Button
              variant="ghost"
              size="sm"
              data-step="laboratorio"
              onClick={() => navegarParaPasso?.('laboratorio')}
            >
              Editar
            </Button>
          </header>

          {laboratorio ? (
            <div className="passo-revisao__card-body">
              <p className="passo-revisao__lab-name">{laboratorio.nome}</p>
              {laboratorio.localizacao && (
                <p className="passo-revisao__lab-meta">{laboratorio.localizacao}</p>
              )}
              <p className="passo-revisao__lab-capacity">
                Comporta até {laboratorio.capacidade} pessoas
              </p>

              {isSaude && (
                <div className="passo-revisao__pap-box">
                  <div className="passo-revisao__pap-row">
                    <div>
                      <span className="passo-revisao__pap-label">Anexo do PAP: </span>
                      {arquivoPap ? (
                        <span className="passo-revisao__pap-file">
                          {arquivoPap.name}
                          {arquivoPap.size != null && (
                            <span className="passo-revisao__pap-size">
                              {' '}
                              ({formatarTamanhoArquivo(arquivoPap.size)})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="passo-revisao__empty">Não anexado</span>
                      )}
                    </div>
                    {arquivoPap && (
                      <Button variant="ghost" size="sm" onClick={handleVerPap}>
                        Ver
                      </Button>
                    )}
                  </div>

                  {pap_codigo && (
                    <p className="passo-revisao__pap-code">
                      <span>Código da PAP:</span> <code>{pap_codigo}</code>
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="passo-revisao__empty">Nenhum laboratório selecionado.</p>
          )}
        </section>

        {/* 3. Cartão Data e Horário */}
        <section className="passo-revisao__card" aria-label="Resumo de data e horário">
          <header className="passo-revisao__card-header">
            <h4 className="passo-revisao__card-title">Data e horário</h4>
            <Button
              variant="ghost"
              size="sm"
              data-step="data"
              onClick={() => navegarParaPasso?.('data')}
            >
              Editar
            </Button>
          </header>

          {data ? (
            <div className="passo-revisao__card-body">
              <p className="passo-revisao__date-text">{formatarDataPorExtenso(data)}</p>

              {grupos.length > 0 && (
                <ul className="passo-revisao__grupos-list">
                  {grupos.map((g, index) => {
                    const numGrupo = g.grupo ?? index + 1;
                    const horarioFormatado =
                      g.hora_inicio && g.hora_fim
                        ? `${g.hora_inicio}–${g.hora_fim}`
                        : 'Horário pendente';
                    return (
                      <li key={numGrupo} className="passo-revisao__grupo-item">
                        {`Grupo ${numGrupo} · ${g.qtd_alunos} alunos · ${horarioFormatado}`}
                      </li>
                    );
                  })}
                </ul>
              )}

              {isSaude && (
                <p className="passo-revisao__blocos-total">
                  Total: {totalBlocosSaude} {totalBlocosSaude === 1 ? 'bloco' : 'blocos'} de 50 min
                </p>
              )}
            </div>
          ) : (
            <p className="passo-revisao__empty">Nenhuma data selecionada.</p>
          )}
        </section>
      </div>

      {/* Campo Observação */}
      <div className="passo-revisao__observacao">
        <TextArea
          label="Observação"
          placeholder="Adicione informações complementares para o técnico do laboratório (opcional)..."
          maxLength={500}
          showCount
          rows={3}
          value={observacao}
          onChange={(e) =>
            dispatch?.({
              type: 'DEFINIR_OBSERVACAO',
              observacao: e.target.value,
            })
          }
        />
      </div>
    </div>
  );
}
