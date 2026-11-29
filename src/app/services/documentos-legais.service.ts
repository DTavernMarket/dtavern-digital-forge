import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environment/environment';
import { DocumentoLegal } from '../models/documento-legal.model';

/**
 * Documentos legais versionados (Termos de Uso, Política de PI e Política de Privacidade)
 * e os aceites da conta.
 */
@Injectable({ providedIn: 'root' })
export class DocumentosLegaisService {
  private http = inject(HttpClient);
  private readonly API = environment.apiBaseUrl;

  /**
   * Versão vigente de cada documento, sem o texto (público). Sem cache no front: uma versão
   * nova pode entrar em vigor com a página aberta, e o cadastro precisa dos ids atuais.
   */
  vigentes(): Observable<DocumentoLegal[]> {
    return this.http.get<DocumentoLegal[]>(`${this.API}/client/documentos-legais`);
  }

  /** Versão vigente de um documento, com o texto (público). Ex.: "termos-uso". */
  documento(slug: string): Observable<DocumentoLegal> {
    return this.http.get<DocumentoLegal>(`${this.API}/client/documentos-legais/${slug}`);
  }

  /** Documentos cuja versão vigente a conta logada ainda não aceitou. */
  pendentes(): Observable<DocumentoLegal[]> {
    return this.http.get<DocumentoLegal[]>(`${this.API}/usuarios/me/aceites-pendentes`);
  }

  /** Registra o aceite das versões informadas (as pendentes exibidas na tela). */
  aceitar(idsDocumentos: number[]): Observable<void> {
    return this.http.post<void>(`${this.API}/usuarios/me/aceites`, { documentosAceitos: idsDocumentos });
  }
}
