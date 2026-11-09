/**
 * Utilitários de data locais para o componente Calendar.
 *
 * REGRA CRÍTICA:
 * NUNCA utilizar `toISOString()` para extrair a data (dia/mês/ano), pois ele converte
 * o horário para UTC. No Brasil (UTC-3), qualquer horário entre 21:00 e 23:59 resulta no
 * dia SEGUINTE quando convertido para UTC.
 * Também nunca use `new Date('YYYY-MM-DD')` diretamente, pois a especificação ECMAScript
 * interpreta strings apenas com data no formato ISO como UTC meia-noite, o que resulta
 * no dia ANTERIOR às 21:00 no Brasil!
 */

/**
 * Formata um objeto Date no padrão 'YYYY-MM-DD' usando os métodos de horário local.
 *
 * @param {Date} date
 * @returns {string} 'YYYY-MM-DD' ou '' se inválido
 */
export function formatLocalDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Decompõe uma string 'YYYY-MM-DD' em ano, mês e dia numéricos.
 *
 * @param {string} isoString
 * @returns {{ year: number, month: number, day: number } | null}
 */
export function parseISODate(isoString) {
  if (!isoString || typeof isoString !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoString.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/**
 * Cria uma data local segura a partir de 'YYYY-MM-DD'.
 * Usa meio-dia (12:00:00) para garantir imunidade a desvios de fuso/horário de verão.
 *
 * @param {string} isoString
 * @returns {Date | null}
 */
export function createLocalDate(isoString) {
  const parts = parseISODate(isoString);
  if (!parts) return null;
  return new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
}

/**
 * Decompõe uma string 'YYYY-MM' em ano e mês numéricos.
 *
 * @param {string} monthString
 * @returns {{ year: number, month: number } | null}
 */
export function parseMonthYear(monthString) {
  if (!monthString || typeof monthString !== 'string') return null;
  const match = /^(\d{4})-(\d{2})$/.exec(monthString.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

/**
 * Formata o cabeçalho mês/ano em pt-BR (ex: "outubro de 2026").
 *
 * @param {number} year
 * @param {number} month - 1 a 12
 * @returns {string}
 */
export function formatMonthYear(year, month) {
  const date = new Date(year, month - 1, 1, 12, 0, 0);
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
}

/**
 * Formata a data completa para leitor de tela (ex: "terça-feira, 10 de novembro de 2026").
 *
 * @param {string} isoString - 'YYYY-MM-DD'
 * @returns {string}
 */
export function formatDayAriaLabel(isoString) {
  const date = createLocalDate(isoString);
  if (!date) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Adiciona ou subtrai meses de uma string 'YYYY-MM'.
 *
 * @param {string} monthString - 'YYYY-MM'
 * @param {number} delta - número de meses (+1, -1, etc.)
 * @returns {string} 'YYYY-MM'
 */
export function addMonths(monthString, delta) {
  const parsed = parseMonthYear(monthString);
  if (!parsed) return monthString;
  const target = new Date(parsed.year, parsed.month - 1 + delta, 1, 12, 0, 0);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Adiciona ou subtrai dias de uma string 'YYYY-MM-DD' no horário local.
 *
 * @param {string} isoString - 'YYYY-MM-DD'
 * @param {number} delta - número de dias (+1, -1, +7, -7, etc.)
 * @returns {string} 'YYYY-MM-DD'
 */
export function addDays(isoString, delta) {
  const date = createLocalDate(isoString);
  if (!date) return isoString;
  date.setDate(date.getDate() + delta);
  return formatLocalDate(date);
}

/**
 * Retorna o mês 'YYYY-MM' a partir de uma data ISO.
 *
 * @param {string} isoString
 * @returns {string}
 */
export function getMonthFromISO(isoString) {
  if (!isoString || typeof isoString !== 'string') return '';
  return isoString.slice(0, 7);
}

/**
 * Ajusta o dia para não ultrapassar o último dia do mês (ex: 31 de março -> 28/29 de fevereiro).
 *
 * @param {number} year
 * @param {number} month - 1 a 12
 * @param {number} day - dia desejado
 * @returns {string} 'YYYY-MM-DD'
 */
export function clampDayToMonth(year, month, day) {
  const daysInMonth = new Date(year, month, 0, 12, 0, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), daysInMonth);
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

/**
 * Gera a grade de semanas do mês, iniciando no Domingo (coluna 0).
 * Preenche os dias que antecedem o dia 1 com o mês anterior e os dias restantes com o mês seguinte.
 *
 * @param {number} year
 * @param {number} month - 1 a 12
 * @returns {Array<Array<{ iso: string, dayNumber: number, isCurrentMonth: boolean }>>}
 */
export function getCalendarGrid(year, month) {
  const firstDayOfMonth = new Date(year, month - 1, 1, 12, 0, 0);
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Domingo
  const daysInCurrentMonth = new Date(year, month, 0, 12, 0, 0).getDate();
  const daysInPrevMonth = new Date(year, month - 1, 0, 12, 0, 0).getDate();

  const days = [];

  // Dias do mês anterior para preencher a primeira semana
  for (let i = startDayOfWeek - 1; i >= 0; i -= 1) {
    const d = daysInPrevMonth - i;
    const prevMonthDate = new Date(year, month - 2, d, 12, 0, 0);
    days.push({
      iso: formatLocalDate(prevMonthDate),
      dayNumber: d,
      isCurrentMonth: false,
    });
  }

  // Dias do mês atual
  for (let d = 1; d <= daysInCurrentMonth; d += 1) {
    const curDate = new Date(year, month - 1, d, 12, 0, 0);
    days.push({
      iso: formatLocalDate(curDate),
      dayNumber: d,
      isCurrentMonth: true,
    });
  }

  // Dias do próximo mês para completar a última semana
  const remainder = days.length % 7;
  const remainingDays = remainder === 0 ? 0 : 7 - remainder;
  for (let d = 1; d <= remainingDays; d += 1) {
    const nextMonthDate = new Date(year, month, d, 12, 0, 0);
    days.push({
      iso: formatLocalDate(nextMonthDate),
      dayNumber: d,
      isCurrentMonth: false,
    });
  }

  // Agrupa em semanas de 7 dias
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  return weeks;
}
