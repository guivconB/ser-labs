import { useCallback, useEffect, useState } from 'react';
import {
  getNotificacoes,
  marcarNotificacaoComoLida,
  marcarTodasNotificacoesComoLidas,
} from '@/entities/notificacao';

export function useNotificacoes(ativo, unidadeId = null) {
  const [notificacoes, setNotificacoes] = useState([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);

  const recarregar = useCallback(async () => {
    if (!ativo) return;
    setCarregando(true);
    setErro(null);
    try {
      const data = await getNotificacoes();
      setNotificacoes(data.notificacoes);
      setNaoLidas(data.nao_lidas);
    } catch (error) {
      setErro(error?.message || 'Não foi possível carregar as notificações.');
    } finally {
      setCarregando(false);
    }
  }, [ativo]);

  useEffect(() => {
    if (!ativo) return undefined;
    let vivo = true;
    getNotificacoes()
      .then((data) => {
        if (!vivo) return;
        setNotificacoes(data.notificacoes);
        setNaoLidas(data.nao_lidas);
        setErro(null);
      })
      .catch((error) => {
        if (!vivo) return;
        setErro(error?.message || 'Não foi possível carregar as notificações.');
      });
    return () => {
      vivo = false;
    };
  }, [ativo, unidadeId]);

  const marcarComoLida = useCallback(async (id) => {
    await marcarNotificacaoComoLida(id);
    setNotificacoes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, lida: true } : item)),
    );
    setNaoLidas((prev) => Math.max(0, prev - 1));
  }, []);

  const marcarTodasComoLidas = useCallback(async () => {
    await marcarTodasNotificacoesComoLidas();
    setNotificacoes((prev) => prev.map((item) => ({ ...item, lida: true })));
    setNaoLidas(0);
  }, []);

  return {
    notificacoes: ativo ? notificacoes : [],
    naoLidas: ativo ? naoLidas : 0,
    carregando,
    erro: ativo ? erro : null,
    recarregar,
    marcarComoLida,
    marcarTodasComoLidas,
  };
}
