// Data no formato do banco (AAAA-MM-DD), deslocada em dias a partir de hoje
export function isoDateFromToday(offsetDays = 0, today = new Date()) {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// Formata AAAA-MM-DD como "Hoje", "Amanhã", "Ontem" ou "DD/MM/AAAA"
export function formatRelativeDate(isoDate, today = new Date()) {
  if (!isoDate) return '';
  if (isoDate === isoDateFromToday(0, today)) return 'Hoje';
  if (isoDate === isoDateFromToday(1, today)) return 'Amanhã';
  if (isoDate === isoDateFromToday(-1, today)) return 'Ontem';

  const parts = String(isoDate).split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  return String(isoDate);
}

// Converte uma string de horário 'HH:MM' ou 'HH:MM:SS' em total de minutos desde 00:00
export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = /^(\d{2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}
