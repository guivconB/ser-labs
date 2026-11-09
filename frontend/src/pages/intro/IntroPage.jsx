import bolhasDireita from '@/shared/assets/brand/bolhas-direita.svg';
import bolhasEsquerda from '@/shared/assets/brand/bolhas-esquerda.svg';
import simbolo from '@/shared/assets/brand/logo-simbolo.svg';
import { ROUTES } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import './IntroPage.css';

export function IntroPage() {
  return (
    <main className="intro">
      {/* Decoração: alt vazio faz o leitor de tela ignorar */}
      <img className="intro__bolhas intro__bolhas--esquerda" src={bolhasEsquerda} alt="" />
      <img className="intro__bolhas intro__bolhas--direita" src={bolhasDireita} alt="" />

      <div className="intro__conteudo">
        <div className="intro__simbolo">
          <img src={simbolo} alt="" />
        </div>

        <h1 className="intro__titulo">SERLABS</h1>
        <p className="intro__subtitulo">Sistema de Agendamento de Laboratórios</p>

        {/* O login é único: o sistema descobre o perfil (Docente, Técnico ou Coordenação) depois de entrar */}
        <nav className="intro__acoes" aria-label="Acessar o sistema">
          <Button to={ROUTES.LOGIN} variant="light" className="intro__botao">
            Entrar
          </Button>
          <Button to={ROUTES.LOGIN} variant="outline" className="intro__botao">
            Técnico
          </Button>
        </nav>
      </div>
    </main>
  );
}
