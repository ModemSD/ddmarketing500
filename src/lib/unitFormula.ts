export interface CustomUnitColumn {
  id: string;
  name: string;
  formula: string;
}

export const UNIT_FORMULA_VARS: { key: string; label: string }[] = [
  { key: 'spend', label: 'Расход (₽)' },
  { key: 'new_users', label: 'New Users' },
  { key: 'total_users', label: 'Total Users' },
  { key: 'dau', label: 'Сумма DAU' },
  { key: 'avg_dau', label: 'Ср. DAU' },
  { key: 'max_dau', label: 'Макс. DAU' },
  { key: 'tool_calls', label: 'Tool Calls' },
  { key: 'llm_requests', label: 'LLM Requests' },
  { key: 'tool_requests', label: 'Tool Requests' },
  { key: 'depth', label: 'Ср. глубина ИИ' },
  { key: 'd1', label: 'D1 Retention (%)' },
  { key: 'd3', label: 'D3 Retention (%)' },
  { key: 'd7', label: 'D7 Retention (%)' },
  { key: 'd14', label: 'D14 Retention (%)' },
  { key: 'cac', label: 'CAC (₽)' },
  { key: 'cpi', label: 'CPI (₽)' },
  { key: 'days', label: 'Дней в периоде' },
  { key: 'new_ai_dau', label: 'Ср. AI DAU' },
  { key: 'new_ai_users', label: 'AI New Users' },
  { key: 'new_llm_requests', label: 'New LLM' },
  { key: 'cac_new', label: 'CAC New (₽)' },
  { key: 'depth_new', label: 'Глубина NEW' },
];

/**
 * Проверяет корректность формулы и возвращает текст ошибки или null, если всё ок.
 */
export function validateUnitFormula(formula: string): string | null {
  const trimmed = formula.trim();
  if (!trimmed) return 'Введите формулу';

  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  if (openBrackets !== closeBrackets) {
    return 'Незакрытая квадратная скобка [ ]';
  }

  const validKeys = new Set(UNIT_FORMULA_VARS.map((v) => v.key));
  const unknownVars: string[] = [];
  const replaced = trimmed.replace(/\[([^\]]+)\]/g, (_, rawName: string) => {
    const normalized = rawName.trim().toLowerCase().replace(/\s+/g, '_');
    if (!validKeys.has(normalized)) {
      unknownVars.push(`[${rawName}]`);
    }
    return '1';
  });

  if (unknownVars.length > 0) {
    return `Неизвестная переменная: ${unknownVars.join(', ')}`;
  }

  if (!/^[0-9+\-*/().\s]+$/.test(replaced)) {
    return 'Допустимы только числа, переменные [ ] и операторы + - * / ( )';
  }

  try {
    const fn = new Function(`"use strict"; return (${replaced});`);
    const res = fn();
    if (typeof res !== 'number') return 'Выражение не возвращает число';
  } catch {
    return 'Синтаксическая ошибка в выражении (проверьте операторы и скобки)';
  }

  return null;
}

/**
 * Безопасно вычисляет формулу с переменными вида [tool_calls] / [days] или [tool calls] / 14.
 */
export function evalUnitFormula(
  formula: string,
  vars: Record<string, number>
): number | null {
  if (!formula.trim()) return null;

  const replaced = formula.replace(/\[([^\]]+)\]/g, (_, rawName: string) => {
    const normalized = rawName.trim().toLowerCase().replace(/\s+/g, '_');
    const val = vars[normalized];
    return typeof val === 'number' && Number.isFinite(val) ? String(val) : 'NaN';
  });

  // Разрешаем только числа, пробелы, точку и базовые арифметические операторы
  if (!/^[0-9+\-*/().\sNaN]+$/.test(replaced)) {
    return null;
  }

  try {
    const fn = new Function(`"use strict"; return (${replaced});`);
    const res = fn();
    if (typeof res !== 'number' || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}
