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

jest.unstable_mockModule('../../../src/services/storageService.js', () => ({
  uploadFile: jest.fn(),
  getFile: jest.fn(),
  deleteFile: jest.fn(),
}));

const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const storageService = await import('../../../src/services/storageService.js');
const service = await import('../../../src/services/laboratorioServices.js');

describe('laboratorioServices: foto', () => {
  describe('uploadFotoLaboratorio', () => {
    it('monta a URL com um número de versão e grava os bytes e o tipo', async () => {
      const atualizado = { id: 5, foto_url: '/api/laboratorios/5/foto?v=1' };
      const arquivo = { buffer: Buffer.from([1, 2]), mimetype: 'image/webp' };
      storageService.uploadFile.mockResolvedValue({
        provider: 'db',
        key: null,
        buffer: arquivo.buffer,
      });
      laboratorioModel.saveFoto.mockResolvedValue(atualizado);

      const result = await service.uploadFotoLaboratorio(5, arquivo);

      expect(result).toBe(atualizado);
      const [id, dados] = laboratorioModel.saveFoto.mock.calls[0];
      expect(id).toBe(5);
      expect(dados.foto_blob).toBe(arquivo.buffer);
      expect(dados.foto_mime).toBe('image/webp');
      expect(dados.foto_url).toMatch(/^\/api\/laboratorios\/5\/foto\?v=\d+$/);
    });

    it('salva referência S3 quando storageService retorna provider s3 e remove chave antiga', async () => {
      const atualizado = { id: 5, foto_url: '/api/laboratorios/5/foto?v=2' };
      const arquivo = { buffer: Buffer.from([1, 2]), mimetype: 'image/png' };
      laboratorioModel.findFoto.mockResolvedValue({
        foto_storage_key: 'laboratorios/5/antiga.png',
      });
      storageService.uploadFile.mockResolvedValue({
        provider: 's3',
        key: 'laboratorios/5/nova.png',
        buffer: null,
      });
      storageService.deleteFile.mockResolvedValue(true);
      laboratorioModel.saveFoto.mockResolvedValue(atualizado);

      const result = await service.uploadFotoLaboratorio(5, arquivo);

      expect(result).toBe(atualizado);
      expect(laboratorioModel.saveFoto).toHaveBeenCalledWith(
        5,
        expect.objectContaining({
          foto_blob: null,
          foto_storage_key: 'laboratorios/5/nova.png',
          foto_storage_provider: 's3',
        }),
      );
      expect(storageService.deleteFile).toHaveBeenCalledWith('laboratorios/5/antiga.png');
    });

    it('troca a versão da URL a cada envio, para o navegador não mostrar a foto antiga', async () => {
      jest.useFakeTimers();
      storageService.uploadFile.mockImplementation(async ({ buffer }) => ({
        provider: 'db',
        key: null,
        buffer,
      }));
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

    it('remove objeto recém-enviado ao S3 se saveFoto falhar', async () => {
      laboratorioModel.findFoto.mockResolvedValue(null);
      storageService.uploadFile.mockResolvedValue({
        provider: 's3',
        key: 'laboratorios/5/foto-erro.png',
        buffer: null,
      });
      storageService.deleteFile.mockResolvedValue(true);
      laboratorioModel.saveFoto.mockRejectedValueOnce(new Error('DB fail'));

      await expect(
        service.uploadFotoLaboratorio(5, { buffer: Buffer.from([1]), mimetype: 'image/png' }),
      ).rejects.toThrow('DB fail');

      expect(storageService.deleteFile).toHaveBeenCalledWith('laboratorios/5/foto-erro.png');
    });
  });

  describe('getFotoLaboratorio', () => {
    it('repassa o resultado do model no modo legado (foto_blob)', async () => {
      const foto = { foto_blob: Buffer.from([7]), foto_mime: 'image/jpeg' };
      laboratorioModel.findFoto.mockResolvedValue(foto);

      await expect(service.getFotoLaboratorio(5)).resolves.toBe(foto);
      expect(laboratorioModel.findFoto).toHaveBeenCalledWith(5);
      expect(storageService.getFile).not.toHaveBeenCalled();
    });

    it('busca do storageService quando foto_blob é null e há foto_storage_key', async () => {
      const s3Buffer = Buffer.from([8, 9]);
      laboratorioModel.findFoto.mockResolvedValue({
        foto_blob: null,
        foto_mime: 'image/png',
        foto_storage_key: 'laboratorios/5/foto.png',
      });
      storageService.getFile.mockResolvedValue(s3Buffer);

      await expect(service.getFotoLaboratorio(5)).resolves.toEqual({
        foto_blob: s3Buffer,
        foto_mime: 'image/png',
        foto_storage_key: 'laboratorios/5/foto.png',
      });
    });
  });

  describe('removerFotoLaboratorio', () => {
    it('remove do storageService se houver chave e depois limpa no model', async () => {
      const semFoto = { id: 5, foto_url: null };
      laboratorioModel.findFoto.mockResolvedValue({ foto_storage_key: 'laboratorios/5/foto.png' });
      storageService.deleteFile.mockResolvedValue(true);
      laboratorioModel.removeFoto.mockResolvedValue(semFoto);

      await expect(service.removerFotoLaboratorio(5)).resolves.toBe(semFoto);
      expect(storageService.deleteFile).toHaveBeenCalledWith('laboratorios/5/foto.png');
      expect(laboratorioModel.removeFoto).toHaveBeenCalledWith(5);
    });
  });
});
