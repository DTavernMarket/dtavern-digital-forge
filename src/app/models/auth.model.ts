// src/app/models/auth.model.ts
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

}

export interface MeResponseCliente {

  nomeCompleto: string;
  apelido: string;
  email: string;
  fotoPerfilUrl: string;
  dataNascimento: string;
  dataCriacaoConta: string;

}

export interface EditarLojaRequest {

  nome: string;
  dominio: string;
  resumo: string;
  descricao: string;
  especialidades: string[];
}