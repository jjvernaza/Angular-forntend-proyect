import { environment } from '../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface PeriodoCobro {
  ano: number;
  mes: number;
  nombre: string;
  fechaInicio: string;
  fechaLimite: string;
  vencido: boolean;
  diasVencido: number;
  diasRestantes: number;
  valor: number;
}

export interface EstadoCuenta {
  clienteId: number;
  estado: string | null;
  generaCobro: boolean;
  exentoPago: boolean;
  diaCorte: number;
  plazo: number;
  tarifa: number;
  ultimoPeriodoPagado: { ano: number; mes: number; nombre: string } | null;
  periodosVencidos: PeriodoCobro[];
  periodoEnCurso: PeriodoCobro | null;
  proximoPeriodo: PeriodoCobro | null;
  mesesDeuda: number;
  montoDeuda: number;
  diasMora: number;
  estadoCobro: 'AL_DIA' | 'PENDIENTE' | 'VENCIDO' | 'SIN_DATOS';
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = `${environment.apiUrl}/clientes`;
  
  constructor(private http: HttpClient) {}
  
  // Set headers for JSON content
private getHeaders(): HttpHeaders {
  const token = localStorage.getItem('token');
  return new HttpHeaders({
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`
  });
}
  // Handle errors?
  private handleError(error: any): Observable<never> {
    console.error('API Error:', error);
    return throwError(() => ({
      status: error.status,
      message: error.error?.message || 'Error desconocido en el servidor',
      error
    }));
  }
  
  // ===== CLIENTES =====
  
  getClientes(): Observable<any> {
    return this.http.get(`${this.baseUrl}/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  addCliente(cliente: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/create`, cliente, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  updateCliente(id: number, cliente: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/update/${id}`, cliente, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  deleteCliente(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/delete/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  /** Búsqueda en el servidor por nombre, apellido, cédula o teléfono (máx. 50) */
  buscarClientes(termino: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/search`, {
      headers: this.getHeaders(),
      params: { nombre: termino }
    }).pipe(catchError(this.handleError));
  }

  /** Meses vencidos, mes en curso y fecha límite de pago del cliente */
  getEstadoCuenta(clienteId: number): Observable<EstadoCuenta> {
    return this.http.get<EstadoCuenta>(`${this.baseUrl}/${clienteId}/estado-cuenta`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  getMorosos(): Observable<any> {
    return this.http.get(`${this.baseUrl}/morosos`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  getMorososPorMeses(meses: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/morosos?meses=${meses}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  // ===== TIPOS DE SERVICIO =====
  

getTiposServicio(): Observable<any[]> {
  return this.http.get<any[]>(`${environment.apiUrl}/servicios/tipos`, { headers: this.getHeaders() })
    .pipe(catchError(this.handleError));
}

createTipoServicio(tipoServicio: any): Observable<any> {
  return this.http.post(`${environment.apiUrl}/servicios/tipos/create`, tipoServicio, { headers: this.getHeaders() })
    .pipe(catchError(this.handleError));
}

updateTipoServicio(id: number, tipoServicio: any): Observable<any> {
  return this.http.put(`${environment.apiUrl}/servicios/tipos/update/${id}`, tipoServicio, { headers: this.getHeaders() })
    .pipe(catchError(this.handleError));
}

deleteTipoServicio(id: number): Observable<any> {
  return this.http.delete(`${environment.apiUrl}/servicios/tipos/delete/${id}`, { headers: this.getHeaders() })
    .pipe(catchError(this.handleError));
}
  
  // ===== ESTADOS =====
  
  getEstados(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/estados/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  createEstado(estado: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/estados/create`, estado, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  updateEstado(id: number, estado: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/estados/update/${id}`, estado, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  deleteEstado(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/estados/delete/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ===== PLANES =====

  getPlanes(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/planes/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ===== SECTORES =====

  getSectores(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/sectores/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ===== TARIFAS =====

  getTarifas(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/tarifas/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  // ===== PAGOS =====
  
  getPagosCliente(clienteID: number, ano?: number): Observable<any> {
    let url = `${environment.apiUrl}/pagos/cliente/${clienteID}`;
    if (ano) {
      url += `?ano=${ano}`;
    }
    return this.http.get(url, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  addPago(pago: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/pagos/add`, pago, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ✅ NUEVO: Actualizar pago
  updatePago(id: number, pago: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/pagos/update/${id}`, pago, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ✅ NUEVO: Eliminar pago
  deletePago(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/pagos/delete/${id}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  getMetodosPago(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/metodos-pago/all`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  // ===== ESTADÍSTICAS Y DASHBOARD =====
  
  getDashboardStats(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/servicios/dashboard`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  getMonthlyIncome(year: number): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/pagos/ingresos-mensuales?anio=${year}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  // ✅ NUEVO: Obtener ingresos esperados por mes
  getIngresosEsperados(year: number): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/pagos/ingresos-esperados?anio=${year}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }
  
  getTarifaByClienteId(clienteId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/tarifas/cliente/${clienteId}`, { headers: this.getHeaders() })
      .pipe(catchError(this.handleError));
  }

  exportClientsToExcel(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/export/excel`, {
      headers: this.getHeaders(),
      responseType: 'blob'
    }).pipe(catchError(this.handleError));
  }

  exportClientsMorososToExcel(meses: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/morosos/excel?meses=${meses}`, {
      headers: this.getHeaders(),
      responseType: 'blob'
    }).pipe(catchError(this.handleError));
  }

  // ===== REPORTES =====

  exportClientesPagosExcel(ano: number): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/pagos/reporte-clientes-pagos?ano=${ano}`, {
      headers: this.getHeaders(),
      responseType: 'blob'
    }).pipe(catchError(this.handleError));
  }
}