// src/app/models/auth.model.ts
import { LinkSocial, PosicaoImagem } from './identidade-loja';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface User {
  uid: string;
  email: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}

export interface MeResponseLoja {

  nomeLoja: string;
  email?: string | null;
  dominio: string;
  descricao?: string | null;
  dataCriacaoConta?: string | null;
  ativo?: boolean;
  dataCriacao?: string | null;
  urlLogo?: string | null;
  urlBanner?: string | null;
  posicaoLogo?: PosicaoImagem | null;
  posicaoBanner?: PosicaoImagem | null;
  links?: LinkSocial[];

}

export interface MeResponseCliente {

  nomeCompleto: string;
  apelido: string;
  email: string;
  fotoPerfilUrl: string;
  dataNascimento: string;
  dataCriacaoConta: string;

}
