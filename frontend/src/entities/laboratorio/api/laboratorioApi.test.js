import { getLaboratorios, getStatusAoVivo } from './laboratorioApi.js';

describe('API mockada de laboratórios', () => {
  it('painel ao vivo: todo laboratório vem com a situação atual', async () => {
    const [laboratorios, aoVivo] = await Promise.all([getLaboratorios(), getStatusAoVivo()]);

    expect(aoVivo).toHaveLength(laboratorios.length);
    expect(
      aoVivo.every((lab) => ['EM_AULA', 'LIVRE', 'EM_MANUTENCAO'].includes(lab.status.situacao)),
    ).toBe(true);
  });
});
