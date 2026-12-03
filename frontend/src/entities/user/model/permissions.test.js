import { PERFIS } from './perfis.js';
import {
  PERMISSAO_LABEL,
  PERMISSOES,
  getHomePath,
  getPermissions,
  hasPermission,
} from './permissions.js';

const { DOCENTE, TECNICO, COORDENACAO, ADMIN } = PERFIS;
const P = PERMISSOES;

describe('permissões por perfil', () => {
  it('todos os perfis têm configurações, notificações e calendário', () => {
    for (const perfil of [DOCENTE, TECNICO, COORDENACAO, ADMIN]) {
      expect(hasPermission(perfil, P.VER_CONFIGURACOES)).toBe(true);
      expect(hasPermission(perfil, P.VER_NOTIFICACOES)).toBe(true);
      expect(hasPermission(perfil, P.VER_CALENDARIO)).toBe(true);
    }
    expect(P.VER_MENSAGENS).toBeUndefined();
  });

  it('o docente só agenda e vê o próprio histórico', () => {
    expect(hasPermission(DOCENTE, P.SOLICITAR_AGENDAMENTO)).toBe(true);
    expect(hasPermission(DOCENTE, P.VER_PROPRIO_HISTORICO)).toBe(true);
    expect(hasPermission(DOCENTE, P.VER_PAINEL_AO_VIVO)).toBe(false);
    expect(hasPermission(DOCENTE, P.APROVAR_AGENDAMENTOS)).toBe(false);
    expect(hasPermission(DOCENTE, P.VER_RELATORIOS)).toBe(false);
    expect(hasPermission(DOCENTE, P.GERENCIAR_TURMAS)).toBe(false);
  });

  it('o técnico vê o painel ao vivo e aprova, mas não tem as áreas da coordenação', () => {
    expect(hasPermission(TECNICO, P.VER_PAINEL_AO_VIVO)).toBe(true);
    expect(hasPermission(TECNICO, P.APROVAR_AGENDAMENTOS)).toBe(true);
    expect(hasPermission(TECNICO, P.SOLICITAR_AGENDAMENTO)).toBe(true);
    expect(hasPermission(TECNICO, P.VER_RELATORIOS)).toBe(false);
    expect(hasPermission(TECNICO, P.GERENCIAR_TURMAS)).toBe(false);
    expect(hasPermission(TECNICO, P.GERENCIAR_USUARIOS)).toBe(false);
  });

  it('a coordenação herda tudo do técnico e tem relatórios, turmas e usuários', () => {
    for (const permissao of getPermissions(TECNICO)) {
      expect(hasPermission(COORDENACAO, permissao)).toBe(true);
    }
    expect(hasPermission(COORDENACAO, P.VER_RELATORIOS)).toBe(true);
    expect(hasPermission(COORDENACAO, P.GERENCIAR_TURMAS)).toBe(true);
    expect(hasPermission(COORDENACAO, P.GERENCIAR_USUARIOS)).toBe(true);
  });

  it('PERMISSAO_LABEL possui rótulo correto para GERENCIAR_TURMAS', () => {
    expect(PERMISSAO_LABEL[P.GERENCIAR_TURMAS]).toBe('Gerenciar turmas');
  });

  it('só a coordenação desativa e reativa laboratórios; técnico gerencia mas não exclui', () => {
    expect(hasPermission(COORDENACAO, P.EXCLUIR_LABORATORIO)).toBe(true);
    expect(hasPermission(TECNICO, P.GERENCIAR_LABORATORIOS)).toBe(true);
    expect(hasPermission(TECNICO, P.EXCLUIR_LABORATORIO)).toBe(false);
    expect(hasPermission(DOCENTE, P.GERENCIAR_LABORATORIOS)).toBe(false);
    expect(hasPermission(DOCENTE, P.EXCLUIR_LABORATORIO)).toBe(false);
  });

  it('perfil desconhecido ou ausente não tem nenhuma permissão', () => {
    expect(hasPermission('ALUNO', P.VER_CONFIGURACOES)).toBe(false);
    expect(hasPermission(undefined, P.VER_CONFIGURACOES)).toBe(false);
    expect(getPermissions('ALUNO')).toEqual([]);
  });

  it('cada perfil tem o seu painel inicial', () => {
    expect(getHomePath(DOCENTE)).toBe('/painel/docente');
    expect(getHomePath(TECNICO)).toBe('/painel/tecnico');
    expect(getHomePath(COORDENACAO)).toBe('/painel/tecnico');
    expect(getHomePath(ADMIN)).toBe('/painel/tecnico');
  });

  it('o ADMIN gerencia unidades e módulos sem solicitar nem aprovar reservas', () => {
    expect(hasPermission(ADMIN, P.GERENCIAR_UNIDADES)).toBe(true);
    expect(hasPermission(ADMIN, P.GERENCIAR_USUARIOS)).toBe(true);
    expect(hasPermission(ADMIN, P.VER_RELATORIOS)).toBe(true);
    expect(hasPermission(ADMIN, P.VER_AUDITORIA)).toBe(true);
    expect(hasPermission(ADMIN, P.SOLICITAR_AGENDAMENTO)).toBe(false);
    expect(hasPermission(ADMIN, P.APROVAR_AGENDAMENTOS)).toBe(false);
    expect(hasPermission(COORDENACAO, P.GERENCIAR_UNIDADES)).toBe(false);
  });

  it('somente Coordenação e Admin têm permissão VER_AUDITORIA', () => {
    expect(hasPermission(COORDENACAO, P.VER_AUDITORIA)).toBe(true);
    expect(hasPermission(ADMIN, P.VER_AUDITORIA)).toBe(true);
    expect(hasPermission(TECNICO, P.VER_AUDITORIA)).toBe(false);
    expect(hasPermission(DOCENTE, P.VER_AUDITORIA)).toBe(false);
    expect(PERMISSAO_LABEL[P.VER_AUDITORIA]).toBe('Trilha de auditoria');
  });
});
