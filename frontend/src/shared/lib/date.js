// Data no formato do banco (AAAA-MM-DD), deslocada em dias a partir de hoje
export function isoDateFromToday(offsetDays = 0, today = new Date()) {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
