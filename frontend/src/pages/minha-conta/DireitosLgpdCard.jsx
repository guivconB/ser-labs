import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { excluirMinhaContaLgpd, getMeusDadosLgpd, useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import { PasswordField } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

export function DireitosLgpdCard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { signOut } = useSession();

  const [exportando, setExportando] = useState(false);
  const [dadosResumo, setDadosResumo] = useState(null);
  const [modalExclusaoAberto, setModalExclusaoAberto] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [confirmacao, setConfirmacao] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');
  const [excluindo, setExcluindo] = useState(false);

  async function handleExportarDados() {
    setExportando(true);
    try {
      const dados = await getMeusDadosLgpd();
      setDadosResumo(dados);

      if (typeof URL.createObjectURL === 'function') {
        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'meus-dados-serlabs-lgpd.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }

      toast.success('Seus dados pessoais foram carregados e exportados.');
    } catch (error) {
      toast.error(error?.message || 'Não foi possível exportar seus dados.');
    } finally {
      setExportando(false);
    }
  }

  function abrirModalExclusao() {
    setSenhaAtual('');
    setConfirmacao(false);
    setErroExclusao('');
    setModalExclusaoAberto(true);
  }

  async function handleConfirmarExclusao(event) {
    event.preventDefault();
    setErroExclusao('');

    if (!senhaAtual) {
      setErroExclusao('Informe sua senha atual para confirmar a solicitação.');
      return;
    }

    if (!confirmacao) {
      setErroExclusao('Marque a caixa de confirmação para prosseguir com a anonimização.');
      return;
    }

    setExcluindo(true);
    try {
      await excluirMinhaContaLgpd({ senha_atual: senhaAtual });
      setModalExclusaoAberto(false);
      signOut();
      toast.success('Sua conta foi anonimizada e desconectada conforme a LGPD.');
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (error) {
      setErroExclusao(error?.message || 'Não foi possível anonimizar sua conta.');
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <>
      <section
        className="minha-conta__cartao minha-conta__cartao--lgpd"
        aria-labelledby="titulo-lgpd"
      >
        <h3 id="titulo-lgpd" className="minha-conta__cartao-titulo">
          Privacidade e LGPD
        </h3>
        <p className="minha-conta__cartao-texto">
          Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode
          acessar e exportar uma cópia dos seus dados ou solicitar a exclusão e anonimização da sua
          conta.
        </p>

        {dadosResumo && (
          <div className="minha-conta__lgpd-resumo" role="status">
            <p>
              <strong>Consentimentos registrados:</strong> {dadosResumo.consentimentos?.length ?? 0}
            </p>
            <p>
              <strong>Registros vinculados:</strong> {dadosResumo.resumo_tratamento?.reservas ?? 0}{' '}
              reserva(s), {dadosResumo.resumo_tratamento?.turmas ?? 0} turma(s),{' '}
              {dadosResumo.resumo_tratamento?.feedbacks ?? 0} feedback(s),{' '}
              {dadosResumo.resumo_tratamento?.ocorrencias ?? 0} ocorrência(s).
            </p>
          </div>
        )}

        <div className="minha-conta__lgpd-acoes">
          <Button
            variant="outline"
            onClick={handleExportarDados}
            loading={exportando}
            disabled={exportando}
          >
            Exportar meus dados (JSON)
          </Button>
          <Button variant="danger" onClick={abrirModalExclusao}>
            Excluir e anonimizar minha conta
          </Button>
        </div>
      </section>

      <Modal
        open={modalExclusaoAberto}
        onClose={excluindo ? undefined : () => setModalExclusaoAberto(false)}
        title="Solicitar exclusão e anonimização"
        size="sm"
        closeOnBackdrop={!excluindo}
        footer={
          <div className="minha-conta__lgpd-modal-acoes">
            <Button
              variant="outline"
              onClick={() => setModalExclusaoAberto(false)}
              disabled={excluindo}
            >
              Cancelar
            </Button>
            <Button
              form="form-exclusao-lgpd"
              type="submit"
              variant="danger"
              loading={excluindo}
              disabled={excluindo}
            >
              Confirmar anonimização
            </Button>
          </div>
        }
      >
        <form
          id="form-exclusao-lgpd"
          className="minha-conta__lgpd-form"
          onSubmit={handleConfirmarExclusao}
          noValidate
        >
          <p className="minha-conta__cartao-texto">
            Esta ação é <strong>irreversível</strong>: seu nome, e-mail, matrícula e vínculo serão
            anonimizados e seu acesso será encerrado imediatamente. Registros históricos de reservas
            e ocorrências são mantidos sem identificação pessoal.
          </p>

          <PasswordField
            label="Senha atual"
            autoComplete="current-password"
            value={senhaAtual}
            onChange={(e) => {
              setSenhaAtual(e.target.value);
              setErroExclusao('');
            }}
            disabled={excluindo}
          />

          <label className="minha-conta__lgpd-check" htmlFor="confirmar-exclusao-lgpd">
            <input
              id="confirmar-exclusao-lgpd"
              type="checkbox"
              checked={confirmacao}
              onChange={(e) => {
                setConfirmacao(e.target.checked);
                setErroExclusao('');
              }}
              disabled={excluindo}
            />
            <span>Entendo que meus dados serão anonimizados e minha conta será desativada.</span>
          </label>

          {erroExclusao && (
            <p className="minha-conta__lgpd-erro" role="alert">
              {erroExclusao}
            </p>
          )}
        </form>
      </Modal>
    </>
  );
}
