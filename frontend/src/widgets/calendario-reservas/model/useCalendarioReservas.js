import { useCallback, useEffect, useMemo, useState } from 'react';
import { getLaboratorios } from '@/entities/laboratorio';
import {
  getDisponibilidadeDia,
  getDisponibilidadeMes,
  getHistorico,
  getMinhasReservas,
  getReservas,
} from '@/entities/reserva';
import { PERFIS } from '@/entities/user';
import { getMonthFromISO } from '@/shared/ui/Calendar';
import {
  FILTRO_TODOS,
  agruparPorDia,
  filtrarItens,
  itensDeDisponibilidade,
  itensDeMinhasReservas,
  itensDeReservas,
  marcadoresPorDia,
  mesclarDisponibilidades,
} from './agenda.js';

export const ESCOPO = Object.freeze({ MINHAS: 'MINHAS', TODOS: 'TODOS' });

const MENSAGEM_ERRO = 'Não foi possível carregar as reservas.';
const SEM_MARCAS = new Map();

// Estado do calendário: mês visível, dia escolhido, filtros e os dados de cada visão.
//
// Duas fontes:
// - "reservas": a lista de reservas inteira, carregada de uma vez e dividida por dia aqui no front
//   (o backend só filtra por dia exato, então trocar de mês não precisa de nova chamada).
//   Docente vê as próprias; Técnico e Coordenação veem as do escopo deles.
// - "disponibilidade": só para o Docente olhando "Todos os laboratórios". Busca a ocupação do mês
//   de cada laboratório e, ao escolher um dia, os blocos ocupados dele.
export function useCalendarioReservas({ perfil, hoje }) {
  const ehDocente = perfil === PERFIS.DOCENTE;

  const [mes, setMes] = useState(() => getMonthFromISO(hoje));
  const [dia, setDia] = useState(hoje);
  const [escopo, setEscopo] = useState(ESCOPO.MINHAS);
  const [laboratorioId, setLaboratorioId] = useState(FILTRO_TODOS);
  const [area, setAreaInterno] = useState(FILTRO_TODOS);
  const [tentativa, setTentativa] = useState(0);

  const modo = ehDocente && escopo === ESCOPO.TODOS ? 'disponibilidade' : 'reservas';

  // Laboratórios ativos (alimentam o filtro e a visão "todos os laboratórios")
  const [laboratorios, setLaboratorios] = useState(null);
  useEffect(() => {
    let ativo = true;
    getLaboratorios({ ativo: true })
      .then((lista) => {
        if (ativo) setLaboratorios(lista);
      })
      .catch(() => {
        if (ativo) setLaboratorios([]);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const laboratoriosDaArea = useMemo(
    () => (laboratorios ?? []).filter((lab) => area === FILTRO_TODOS || lab.area_codigo === area),
    [laboratorios, area],
  );

  const laboratoriosAlvo = useMemo(
    () =>
      laboratorioId === FILTRO_TODOS
        ? laboratoriosDaArea
        : laboratoriosDaArea.filter((lab) => String(lab.id) === String(laboratorioId)),
    [laboratoriosDaArea, laboratorioId],
  );

  // ---- Visão "reservas" ----
  const chaveBase = `${ehDocente ? 'docente' : 'gestao'}|${tentativa}`;
  const [base, setBase] = useState({ chave: null, itens: [], erro: null });

  useEffect(() => {
    if (modo !== 'reservas') return undefined;
    let ativo = true;

    const buscar = ehDocente
      ? Promise.all([getMinhasReservas(), getHistorico()]).then(([proximas, historico]) =>
          itensDeMinhasReservas([...(proximas ?? []), ...(historico ?? [])]),
        )
      : getReservas().then(itensDeReservas);

    buscar
      .then((itens) => {
        if (ativo) setBase({ chave: chaveBase, itens, erro: null });
      })
      .catch((erro) => {
        if (ativo) setBase({ chave: chaveBase, itens: [], erro: erro?.message || MENSAGEM_ERRO });
      });

    return () => {
      ativo = false;
    };
  }, [modo, ehDocente, chaveBase]);

  const mapaReservas = useMemo(
    () => agruparPorDia(filtrarItens(base.itens, { laboratorioId, area })),
    [base.itens, laboratorioId, area],
  );

  // ---- Visão "disponibilidade" (Docente, todos os laboratórios) ----
  const labsProntos = laboratorios !== null;
  const chaveLabs = laboratoriosAlvo.map((lab) => lab.id).join(',');
  const chaveMes = `${mes}|${chaveLabs}|${tentativa}`;
  const chaveDia = `${dia}|${chaveLabs}|${tentativa}`;
  const [ocupacaoMes, setOcupacaoMes] = useState({
    chave: null,
    marcadores: SEM_MARCAS,
    erro: null,
  });
  const [ocupacaoDia, setOcupacaoDia] = useState({ chave: null, itens: [], erro: null });

  useEffect(() => {
    if (modo !== 'disponibilidade' || !labsProntos) return undefined;
    let ativo = true;

    Promise.all(laboratoriosAlvo.map((lab) => getDisponibilidadeMes(lab.id, mes)))
      .then((listas) => {
        if (ativo) {
          setOcupacaoMes({
            chave: chaveMes,
            marcadores: mesclarDisponibilidades(listas),
            erro: null,
          });
        }
      })
      .catch((erro) => {
        if (ativo) {
          setOcupacaoMes({
            chave: chaveMes,
            marcadores: SEM_MARCAS,
            erro: erro?.message || MENSAGEM_ERRO,
          });
        }
      });

    return () => {
      ativo = false;
    };
  }, [modo, labsProntos, laboratoriosAlvo, mes, chaveMes]);

  useEffect(() => {
    if (modo !== 'disponibilidade' || !labsProntos) return undefined;
    let ativo = true;

    Promise.all(
      laboratoriosAlvo.map((lab) =>
        getDisponibilidadeDia(lab.id, dia).then((blocos) => itensDeDisponibilidade(blocos, lab)),
      ),
    )
      .then((listas) => {
        if (ativo) setOcupacaoDia({ chave: chaveDia, itens: listas.flat(), erro: null });
      })
      .catch((erro) => {
        if (ativo) {
          setOcupacaoDia({ chave: chaveDia, itens: [], erro: erro?.message || MENSAGEM_ERRO });
        }
      });

    return () => {
      ativo = false;
    };
  }, [modo, labsProntos, laboratoriosAlvo, dia, chaveDia]);

  const mapaDisponibilidadeDia = useMemo(
    () => agruparPorDia(ocupacaoDia.itens),
    [ocupacaoDia.itens],
  );

  // ---- O que a tela usa ----
  let marcadores;
  let itensDoDia;
  let carregandoMes;
  let carregandoDia;
  let erro;

  if (modo === 'reservas') {
    marcadores = marcadoresPorDia(mapaReservas);
    itensDoDia = mapaReservas.get(dia) ?? [];
    carregandoMes = base.chave !== chaveBase;
    carregandoDia = carregandoMes;
    erro = base.chave === chaveBase ? base.erro : null;
  } else {
    marcadores = ocupacaoMes.chave === chaveMes ? ocupacaoMes.marcadores : SEM_MARCAS;
    itensDoDia = mapaDisponibilidadeDia.get(dia) ?? [];
    carregandoMes = !labsProntos || ocupacaoMes.chave !== chaveMes;
    carregandoDia = !labsProntos || ocupacaoDia.chave !== chaveDia;
    erro =
      (ocupacaoMes.chave === chaveMes ? ocupacaoMes.erro : null) ||
      (ocupacaoDia.chave === chaveDia ? ocupacaoDia.erro : null);
  }

  // O laboratório escolhido pode ser de outra área: ao trocar a área, volta para "todos"
  const setArea = useCallback((novaArea) => {
    setAreaInterno(novaArea);
    setLaboratorioId(FILTRO_TODOS);
  }, []);

  const recarregar = useCallback(() => setTentativa((atual) => atual + 1), []);

  useEffect(() => {
    window.addEventListener('serlabs:troca-aceita', recarregar);
    return () => window.removeEventListener('serlabs:troca-aceita', recarregar);
  }, [recarregar]);

  // Atualiza uma linha na hora (ex.: aula iniciada), sem esperar nova busca
  const atualizarItem = useCallback((chave, mudancas) => {
    setBase((atual) => ({
      ...atual,
      itens: atual.itens.map((item) => (item.chave === chave ? { ...item, ...mudancas } : item)),
    }));
  }, []);

  return {
    modo,
    mes,
    setMes,
    dia,
    setDia,
    escopo,
    setEscopo,
    laboratorioId,
    setLaboratorioId,
    area,
    setArea,
    laboratorios: laboratoriosDaArea,
    marcadores,
    itensDoDia,
    carregandoMes,
    carregandoDia,
    erro,
    recarregar,
    atualizarItem,
  };
}
