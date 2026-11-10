import { useEffect, useRef, useState } from 'react';
import { createUser, PERFIL_LABEL, updateUser } from '@/entities/user';
import { getToken, getUser, saveSession } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { SelectField, TextField } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { OPCOES_AREA } from './areas.js';

const OPCOES_PERFIL = [
  { value: 'DOCENTE', label: 'Docente' },
  { value: 'TECNICO', label: 'Técnico de Laboratório' },
  { value: 'COORDENACAO', label: 'Coordenação' },
];

const OPCOES_TURNO = [
  { value: 'MANHA', label: 'Manhã' },
  { value: 'TARDE', label: 'Tarde' },
  { value: 'NOITE', label: 'Noite' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function UsuarioFormContent({ usuario, onClose, onSuccess, setLoadingParent, loadingParent }) {
  const toast = useToast();
  const alertRef = useRef(null);
  const isEdit = Boolean(usuario);

  const [nome, setNome] = useState(usuario?.nome ?? '');
  const [email, setEmail] = useState(usuario?.email ?? '');
  const [perfil, setPerfil] = useState(usuario?.perfil ?? 'DOCENTE');
  const [matricula, setMatricula] = useState(usuario?.matricula ?? '');
  const [cursoVinculado, setCursoVinculado] = useState(usuario?.curso_vinculado ?? '');
  const [setor, setSetor] = useState(usuario?.setor ?? '');
  const [turno, setTurno] = useState(usuario?.turno ?? '');
  const [areaId, setAreaId] = useState(usuario?.area_id ? String(usuario.area_id) : '');

  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);

  useEffect(() => {
    if (erroGeral && alertRef.current) {
      alertRef.current.focus();
    }
  }, [erroGeral]);

  function handlePerfilChange(novoPerfil) {
    setPerfil(novoPerfil);
    setErros((prev) => ({ ...prev, perfil: undefined, areaId: undefined }));

    if (novoPerfil === 'DOCENTE') {
      setSetor('');
      setTurno('');
      setAreaId('');
    } else if (novoPerfil === 'TECNICO') {
      setCursoVinculado('');
      setSetor('');
    } else if (novoPerfil === 'COORDENACAO') {
      setCursoVinculado('');
      setTurno('');
      setAreaId('');
    }
  }

  function validar() {
    const novosErros = {};
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim();

    if (!nomeLimpo || nomeLimpo.length < 3) {
      novosErros.nome = 'Informe seu nome completo.';
    }

    if (!emailLimpo) {
      novosErros.email = 'Informe seu e-mail.';
    } else if (!EMAIL_PATTERN.test(emailLimpo)) {
      novosErros.email = 'Informe um e-mail válido.';
    }

    if (!isEdit) {
      if (!perfil) {
        novosErros.perfil = 'Selecione um perfil.';
      }

      if (perfil === 'TECNICO' && !areaId) {
        novosErros.areaId = 'Selecione a área de atuação do técnico.';
      }
    }

    setErros(novosErros);
    return Object.keys(novosErros).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErroGeral(null);

    if (!validar()) return;

    setLoadingParent(true);

    try {
      if (isEdit) {
        // No PUT o backend aceita apenas nome e email
        const res = await updateUser(usuario.id, {
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
        });

        // Se for o próprio usuário da sessão, atualiza os dados locais de sessão
        const sessionUser = getUser();
        if (sessionUser && sessionUser.id === usuario.id) {
          const token = getToken();
          if (token) {
            saveSession({
              token,
              user: {
                ...sessionUser,
                nome: res?.data?.nome ?? nome.trim(),
                email: res?.data?.email ?? email.trim().toLowerCase(),
              },
            });
          }
        }

        toast.success('Usuário atualizado com sucesso!');
        onSuccess?.(res);
        onClose?.();
      } else {
        const payload = {
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          perfil,
          matricula: matricula.trim() || null,
          curso_vinculado:
            perfil === 'DOCENTE' && cursoVinculado.trim() ? cursoVinculado.trim() : null,
          setor: perfil === 'COORDENACAO' && setor.trim() ? setor.trim() : null,
          turno: perfil === 'TECNICO' && turno ? turno : null,
          area_id:
            (perfil === 'TECNICO' || perfil === 'COORDENACAO') && areaId ? Number(areaId) : null,
        };

        const res = await createUser(payload);
        toast.success('Usuário criado com sucesso!');
        onSuccess?.(res);
        onClose?.();
      }
    } catch (error) {
      const msg = error?.message || 'Não foi possível salvar o usuário.';
      setErroGeral(msg);
      // Mantém apenas o alerta visual com foco nele no modal; toast apenas para sucesso
    } finally {
      setLoadingParent(false);
    }
  }

  return (
    <form id="form-usuario" onSubmit={handleSubmit} noValidate className="gestao-usuarios__form">
      {erroGeral && (
        <div ref={alertRef} tabIndex={-1} className="gestao-usuarios__form-alert" role="alert">
          {erroGeral}
        </div>
      )}

      {isEdit && (
        <div className="gestao-usuarios__form-readonly-info">
          <span className="gestao-usuarios__chip gestao-usuarios__chip--perfil">
            {PERFIL_LABEL[usuario.perfil] ?? usuario.perfil}
          </span>
          {usuario.matricula && (
            <span className="gestao-usuarios__chip">Matrícula: {usuario.matricula}</span>
          )}
          <span
            className={`gestao-usuarios__chip ${
              usuario.ativo ? 'gestao-usuarios__chip--ativo' : 'gestao-usuarios__chip--inativo'
            }`}
          >
            {usuario.ativo ? 'Ativo' : 'Inativo'}
          </span>
        </div>
      )}

      <div className="gestao-usuarios__form-fields">
        <TextField
          id="user-nome"
          label="Nome completo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          error={erros.nome}
          disabled={loadingParent}
          required
        />

        <TextField
          id="user-email"
          label="E-mail institucional"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={erros.email}
          disabled={loadingParent}
          required
        />

        {!isEdit && (
          <>
            <SelectField
              id="user-perfil"
              label="Perfil de acesso"
              options={OPCOES_PERFIL}
              value={perfil}
              onChange={(e) => handlePerfilChange(e.target.value)}
              error={erros.perfil}
              disabled={loadingParent}
              required
            />

            <TextField
              id="user-matricula"
              label="Matrícula (opcional)"
              value={matricula}
              onChange={(e) => setMatricula(e.target.value)}
              disabled={loadingParent}
            />

            {perfil === 'DOCENTE' && (
              <TextField
                id="user-curso"
                label="Curso vinculado (ex.: Engenharia)"
                value={cursoVinculado}
                onChange={(e) => setCursoVinculado(e.target.value)}
                disabled={loadingParent}
              />
            )}

            {perfil === 'TECNICO' && (
              <>
                <SelectField
                  id="user-turno"
                  label="Turno"
                  options={OPCOES_TURNO}
                  value={turno}
                  onChange={(e) => setTurno(e.target.value)}
                  disabled={loadingParent}
                />
                <SelectField
                  id="user-area"
                  label="Área de atuação"
                  options={OPCOES_AREA}
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  error={erros.areaId}
                  disabled={loadingParent}
                  required
                />
              </>
            )}

            {perfil === 'COORDENACAO' && (
              <>
                <TextField
                  id="user-setor"
                  label="Setor (ex.: Acadêmico)"
                  value={setor}
                  onChange={(e) => setSetor(e.target.value)}
                  disabled={loadingParent}
                />
                <SelectField
                  id="user-area-coord"
                  label="Área de atuação (opcional)"
                  options={OPCOES_AREA}
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  disabled={loadingParent}
                />
              </>
            )}
          </>
        )}
      </div>
    </form>
  );
}

export function UsuarioModal({ open, onClose, usuario, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const isEdit = Boolean(usuario);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={isEdit ? 'Editar usuário' : 'Novo usuário'}
      size="md"
      closeOnBackdrop={!loading}
      footer={
        <div className="gestao-usuarios__modal-actions">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button form="form-usuario" type="submit" variant="primary" loading={loading}>
            {isEdit ? 'Salvar alterações' : 'Criar usuário'}
          </Button>
        </div>
      }
    >
      <UsuarioFormContent
        key={usuario?.id ?? 'novo'}
        usuario={usuario}
        onClose={onClose}
        onSuccess={onSuccess}
        loadingParent={loading}
        setLoadingParent={setLoading}
      />
    </Modal>
  );
}
