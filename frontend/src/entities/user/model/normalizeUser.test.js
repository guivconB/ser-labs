import { normalizeUser } from './normalizeUser.js';

describe('normalizeUser (entities/user/model)', () => {
  it('converte ativo numérico 0/1 para booleano estrito', () => {
    expect(normalizeUser({ id: 1, ativo: 1 })).toEqual({ id: 1, ativo: true });
    expect(normalizeUser({ id: 2, ativo: 0 })).toEqual({ id: 2, ativo: false });
  });

  it('converte string "1"/"0" para booleano', () => {
    expect(normalizeUser({ id: 1, ativo: '1' }).ativo).toBe(true);
    expect(normalizeUser({ id: 2, ativo: '0' }).ativo).toBe(false);
  });

  it('mantém booleano primitivo', () => {
    expect(normalizeUser({ id: 1, ativo: true }).ativo).toBe(true);
    expect(normalizeUser({ id: 2, ativo: false }).ativo).toBe(false);
  });

  it('retorna o valor original para valores falsy/null/undefined', () => {
    expect(normalizeUser(null)).toBeNull();
    expect(normalizeUser(undefined)).toBeUndefined();
    expect(normalizeUser(false)).toBe(false);
  });
});
