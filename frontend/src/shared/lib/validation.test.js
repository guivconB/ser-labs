import { validarId } from './validation.js';

describe('validarId (shared/lib)', () => {
  it('aceita números inteiros positivos seguros', () => {
    expect(validarId(1)).toBe(1);
    expect(validarId(42)).toBe(42);
    expect(validarId(999999)).toBe(999999);
  });

  it('aceita strings numéricas inteiras positivas', () => {
    expect(validarId('1')).toBe(1);
    expect(validarId(' 42 ')).toBe(42);
    expect(validarId('999999')).toBe(999999);
  });

  it('rejeita zero e números negativos', () => {
    expect(validarId(0)).toBeNull();
    expect(validarId(-1)).toBeNull();
    expect(validarId('0')).toBeNull();
    expect(validarId('-5')).toBeNull();
  });

  it('rejeita decimais, NaN, Infinity e valores não numéricos', () => {
    expect(validarId(1.5)).toBeNull();
    expect(validarId('1.5')).toBeNull();
    expect(validarId(NaN)).toBeNull();
    expect(validarId(Infinity)).toBeNull();
    expect(validarId('abc')).toBeNull();
    expect(validarId('')).toBeNull();
    expect(validarId(null)).toBeNull();
    expect(validarId(undefined)).toBeNull();
    expect(validarId({})).toBeNull();
    expect(validarId([])).toBeNull();
  });
});
