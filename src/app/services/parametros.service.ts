import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface Parametro {
  clave: string;
  valor: string;
  porDefecto: string;
  tipo: 'entero' | 'fecha' | 'texto' | 'email';
  grupo: 'cobro' | 'empresa';
  etiqueta: string;
  ayuda: string | null;
  min: number | null;
  max: number | null;
}

export interface EstadoCobro {
  ID: number;
  Estado: string;
  Color: string;
  genera_cobro: boolean;
  exento_pago: boolean;
  clientes: number;
}

export interface ClienteCorte {
  ID: number;
  NombreCliente: string;
  ApellidoCliente: string | null;
  Cedula: string;
  FechaInstalacion: string;
  dia_corte: number | null;
  dias_plazo_pago: number;
  fecha_inicio_cobro: string | null;
  EstadoID: number;
  estado?: { ID: number; Estado: string; Color: string; genera_cobro: boolean };
}

/** Valores por defecto mientras no se han cargado los del servidor */
const DEFECTO: Record<string, string> = {
  'cobro.dias_plazo_pago': '35',
  'cobro.fecha_inicio_minima': '2024-01-01',
  'cobro.meses_para_corte': '2',
  'empresa.nombre': 'Voz IP Company',
  'empresa.razon_social': 'Voz IP Company SAS',
  'empresa.nit': '900505805-5',
  'empresa.email': 'proyectos@voipbx.co',
  'empresa.celular': '3180638757',
  'empresa.slogan': 'Conéctate a la máxima velocidad'
};

@Injectable({ providedIn: 'root' })
export class ParametrosService {
  private url = `${environment.apiUrl}/parametros`;
  private valores: Record<string, string> = { ...DEFECTO };
  private carga$?: Observable<Parametro[]>;

  constructor(private http: HttpClient) {}

  /** Carga (una vez) los parámetros; si falla se quedan los valores por defecto. */
  cargar(forzar = false): Observable<Parametro[]> {
    if (!this.carga$ || forzar) {
      this.carga$ = this.http.get<Parametro[]>(this.url).pipe(
        tap(lista => lista.forEach(p => this.valores[p.clave] = p.valor)),
        catchError(() => { this.carga$ = undefined; return of([] as Parametro[]); }),
        shareReplay(1)
      );
    }
    return this.carga$;
  }

  valor(clave: string): string {
    return this.valores[clave] ?? DEFECTO[clave] ?? '';
  }

  entero(clave: string): number {
    const n = parseInt(this.valor(clave), 10);
    return Number.isFinite(n) ? n : parseInt(DEFECTO[clave] || '0', 10);
  }

  guardar(valores: Record<string, string>): Observable<{ message: string; parametros: Parametro[] }> {
    return this.http.put<{ message: string; parametros: Parametro[] }>(this.url, { valores }).pipe(
      tap(r => {
        r.parametros.forEach(p => this.valores[p.clave] = p.valor);
        this.carga$ = of(r.parametros).pipe(shareReplay(1));
      })
    );
  }

  // ===== Estados =====
  estados(): Observable<EstadoCobro[]> {
    return this.http.get<any[]>(`${this.url}/estados`).pipe(
      map(lista => lista.map(e => ({ ...e, genera_cobro: !!e.genera_cobro, exento_pago: !!e.exento_pago })))
    );
  }

  actualizarEstado(id: number, cambios: { genera_cobro?: boolean; exento_pago?: boolean }): Observable<any> {
    return this.http.put(`${this.url}/estados/${id}`, cambios);
  }

  // ===== Día de corte por cliente =====
  clientes(): Observable<ClienteCorte[]> {
    return this.http.get<ClienteCorte[]>(`${this.url}/clientes`);
  }

  actualizarCliente(id: number, datos: Partial<Pick<ClienteCorte, 'dia_corte' | 'dias_plazo_pago' | 'fecha_inicio_cobro'>>): Observable<any> {
    return this.http.put(`${this.url}/clientes/${id}`, datos);
  }

  aplicarPlazoATodos(dias: number): Observable<{ message: string; afectados: number }> {
    return this.http.post<{ message: string; afectados: number }>(`${this.url}/clientes/aplicar-plazo`, { dias });
  }

  restablecerDiaCorte(): Observable<{ message: string; afectados: number }> {
    return this.http.post<{ message: string; afectados: number }>(`${this.url}/clientes/restablecer-corte`, {});
  }
}
