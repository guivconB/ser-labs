import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findEquipamentos: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  availability: jest.fn(),
  availabilityRules: jest.fn(),
  findLiveStatus: jest.fn(),
  countAgendamentosPeriodo: jest.fn(),
  findProfessoresFrequentes: jest.fn(),
  findHorariosMaisSolicitados: jest.fn(),
  findAgendamentosSemana: jest.fn(),
  saveFoto: jest.fn(),
  findFoto: jest.fn(),
  removeFoto: jest.fn(),
}));

const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const service = await import('../../../src/services/laboratorioServices.js');

describe('laboratorioServices: foto', () => {
  describe('uploadFotoLaboratorio', () => {
    it('monta a URL com um número de versão e grava os bytes e o tipo', async () => {
      const atualizado = { id: 5, foto_url: '/api/laboratorios/5/foto?v=1' };
      laboratorioModel.saveFoto.mockResolvedValue(atualizado);
      const arquivo = { buffer: Buffer.from([1, 2]), mimetype: 'image/webp' };

      const result = await service.uploadFotoLaboratorio(5, arquivo);

      expect(result).toBe(atualizado);
      const [id, dados] = laboratorioModel.saveFoto.mock.calls[0];
      expect(id).toBe(5);
      expect(dados.foto_blob).toBe(arquivo.buffer);
      expect(dados.foto_mime).toBe('image/webp');
      expect(dados.foto_url).toMatch(/^\/api\/laboratorios\/5\/foto\?v=\d+$/);
    });

    it('troca a versão da URL a cada envio, para o navegador não mostrar a foto antiga', async () => {
      jest.useFakeTimers();
      laboratorioModel.saveFoto.mockResolvedValue({});
      const arquivo = { buffer: Buffer.from([1]), mimetype: 'image/png' };

      jest.setSystemTime(new Date('2026-11-12T10:00:00Z'));
      await service.uploadFotoLaboratorio(5, arquivo);
      jest.setSystemTime(new Date('2026-11-12T10:00:05Z'));
      await service.uploadFotoLaboratorio(5, arquivo);
      jest.useRealTimers();

      const [primeira, segunda] = laboratorioModel.saveFoto.mock.calls.map(([, d]) => d.foto_url);
      expect(primeira).not.toBe(segunda);
    });
  });

  describe('getFotoLaboratorio', () => {
    it('repassa o resultado do model', async () => {
      const foto = { foto_blob: Buffer.from([7]), foto_mime: 'image/jpeg' };
      laboratorioModel.findFoto.mockResolvedValue(foto);

      await expect(service.getFotoLaboratorio(5)).resolves.toBe(foto);
      expect(laboratorioModel.findFoto).toHaveBeenCalledWith(5);
    });
  });

  describe('removerFotoLaboratorio', () => {
    it('repassa o resultado do model', async () => {
      const semFoto = { id: 5, foto_url: null };
      laboratorioModel.removeFoto.mockResolvedValue(semFoto);

      await expect(service.removerFotoLaboratorio(5)).resolves.toBe(semFoto);
      expect(laboratorioModel.removeFoto).toHaveBeenCalledWith(5);
    });
  });
});
