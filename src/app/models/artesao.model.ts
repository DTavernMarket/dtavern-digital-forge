import { LinkSocial } from './identidade-loja';

// Resposta publica da loja (LojaResponse do backend: vitrine e GET /lojas/{dominio})
export interface LojaResponse {
  dominio: string;
  nome: string;
  descricao: string | null;
  urlLogo: string | null;
  urlBanner: string | null;
  links: LinkSocial[];
}

// Interface mantida para compatibilidade com código existente
export interface Artesao {
  dominio: string;
  nome: string;
  descricao: string | null;
  urlLogo?: string | null;
  urlBanner?: string | null;
}
