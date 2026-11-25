import { useCallback, useEffect, useState } from 'react';
import { getTrocas, responderTroca } from '@/entities/troca';

// Pedidos de troca do Docente logado (recebidos e enviados), para o sino do header.
// `ativo` desliga tudo para quem não é Docente (a API de trocas é só do Docente).
export function useTrocas(ativo) {
  const [estado, setEstado] = useState({
    recebidas: [],
    enviadas: [],
    erro: null,
    carregado: false,
  });
  const [tentativa, setTentativa] = useState(0);
  const [emAcao, setEmAcao] = useState(null);

  useEffect(() => {
    if (!ativo) return undefined;
    let vivo = true;
    Promise.all([getTrocas('recebidas'), getTrocas('enviadas')])
      .then(([recebidas, enviadas]) => {
        if (vivo) setEstado({ recebidas, enviadas, erro: null, carregado: true });
      })
      .catch((erro) => {
        if (vivo) {
          setEstado((anterior) => ({
            ...anterior,
            erro: erro?.message || 'Não foi possível carregar os pedidos de troca.',
            carregado: true,
          }));
        }
      });
    return () => {
      vivo = false;
    };
  }, [ativo, tentativa]);

  const recarregar = useCallback(() => setTentativa((valor) => valor + 1), []);

  const responder = useCallback(
    async (id, acao) => {
      setEmAcao(id);
      try {
        await responderTroca(id, acao);
        recarregar();
      } finally {
        setEmAcao(null);
      }
    },
    [recarregar],
  );

  const pendentesRecebidas = estado.recebidas.filter((troca) => troca.status === 'PENDENTE');

  return {
    ...estado,
    pendentesRecebidas,
    pendentesEnviadas: estado.enviadas.filter((troca) => troca.status === 'PENDENTE'),
    respondidas: [...estado.recebidas, ...estado.enviadas]
      .filter((troca) => troca.status !== 'PENDENTE')
      .sort((a, b) => String(b.respondido_em ?? '').localeCompare(String(a.respondido_em ?? '')))
      .slice(0, 5),
    totalPendentes: pendentesRecebidas.length,
    emAcao,
    recarregar,
    responder,
  };
}
