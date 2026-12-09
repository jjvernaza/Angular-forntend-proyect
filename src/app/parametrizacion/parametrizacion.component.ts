import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ClienteCorte, EstadoCobro, Parametro, ParametrosService } from '../services/parametros.service';

type Pestana = 'cobro' | 'estados' | 'clientes' | 'empresa';

interface FilaCliente extends ClienteCorte {
  nombre: string;
  diaInstalacion: number | null;
  edDia: number | null;
  edPlazo: number | null;
  edInicio: string;
  guardando: boolean;
  error?: string;
}

@Component({
  selector: 'app-parametrizacion',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './parametrizacion.component.html',
  styleUrls: ['./parametrizacion.component.css']
})
export class ParametrizacionComponent implements OnInit {
  readonly porPagina = 25;

  pestana: Pestana = 'cobro';
  puedeVer = false;
  puedeEditar = false;

  mensaje = '';
  error = '';

  // Parámetros generales
  parametros: Parametro[] = [];
  form: Record<string, string> = {};
  cargandoParametros = false;
  guardandoParametros = false;

  // Estados
  estados: EstadoCobro[] = [];
  cargandoEstados = false;
  guardandoEstado: number | null = null;

  // Clientes
  clientes: FilaCliente[] = [];
  cargandoClientes = false;
  busqueda = '';
  soloPersonalizados = false;
  pagina = 1;
  procesoMasivo = false;
  confirmacion: null | 'plazo' | 'corte' = null;

  constructor(private auth: AuthService, private svc: ParametrosService) {}

  ngOnInit(): void {
    this.puedeEditar = this.auth.hasPermission('parametros.editar');
    this.puedeVer = this.puedeEditar || this.auth.hasPermission('parametros.leer');
    if (this.puedeVer) this.cargarParametros();
  }

  cambiarPestana(p: Pestana): void {
    this.pestana = p;
    this.limpiarAvisos();
    if (p === 'estados' && !this.estados.length) this.cargarEstados();
    if (p === 'clientes' && !this.clientes.length) this.cargarClientes();
  }

  private limpiarAvisos(): void { this.mensaje = ''; this.error = ''; }

  private mostrarError(err: any, porDefecto: string): void {
    this.mensaje = '';
    this.error = err?.error?.message || err?.message || porDefecto;
  }

  // ===================== Parámetros =====================
  cargarParametros(): void {
    this.cargandoParametros = true;
    this.svc.cargar(true).subscribe(lista => {
      this.parametros = lista;
      this.form = Object.fromEntries(lista.map(p => [p.clave, p.valor]));
      this.cargandoParametros = false;
      if (!lista.length) this.error = 'No se pudieron cargar los parámetros. Intenta de nuevo.';
    });
  }

  grupo(g: 'cobro' | 'empresa'): Parametro[] {
    return this.parametros.filter(p => p.grupo === g);
  }

  cambiosEn(g: 'cobro' | 'empresa'): Record<string, string> {
    const cambios: Record<string, string> = {};
    for (const p of this.grupo(g)) {
      const v = String(this.form[p.clave] ?? '').trim();
      if (v !== p.valor) cambios[p.clave] = v;
    }
    return cambios;
  }

  hayCambios(g: 'cobro' | 'empresa'): boolean {
    return Object.keys(this.cambiosEn(g)).length > 0;
  }

  errorCampo(p: Parametro): string {
    const v = String(this.form[p.clave] ?? '').trim();
    if (!v) return 'Obligatorio';
    if (p.tipo === 'entero') {
      const n = Number(v);
      if (!Number.isInteger(n) || (p.min !== null && n < p.min) || (p.max !== null && n > p.max)) {
        return `Entre ${p.min} y ${p.max}`;
      }
    }
    if (p.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Correo inválido';
    if (p.tipo === 'fecha' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Fecha inválida';
    if (p.max && p.tipo !== 'entero' && v.length > p.max) return `Máximo ${p.max} caracteres`;
    return '';
  }

  grupoValido(g: 'cobro' | 'empresa'): boolean {
    return this.grupo(g).every(p => !this.errorCampo(p));
  }

  restaurar(p: Parametro): void {
    this.form[p.clave] = p.porDefecto;
  }

  guardar(g: 'cobro' | 'empresa'): void {
    const cambios = this.cambiosEn(g);
    if (!Object.keys(cambios).length || !this.grupoValido(g)) return;
    this.guardandoParametros = true;
    this.limpiarAvisos();
    this.svc.guardar(cambios).subscribe({
      next: r => {
        this.parametros = r.parametros;
        this.form = Object.fromEntries(r.parametros.map(p => [p.clave, p.valor]));
        this.mensaje = 'Cambios guardados.';
        this.guardandoParametros = false;
      },
      error: err => { this.mostrarError(err, 'No se pudieron guardar los cambios'); this.guardandoParametros = false; }
    });
  }

  /** Fecha límite de enero para un cliente con corte el día 1 y el plazo del formulario. */
  ejemploPlazo(): string {
    const p = parseInt(this.form['cobro.dias_plazo_pago'], 10);
    if (!Number.isInteger(p) || p < 1) return '—';
    const f = new Date(new Date().getFullYear(), 0, 1);
    f.setDate(f.getDate() + p - 1);
    return f.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
  }

  get plazoGeneral(): number {
    return parseInt(this.parametros.find(p => p.clave === 'cobro.dias_plazo_pago')?.valor || '35', 10);
  }

  // ===================== Estados =====================
  cargarEstados(): void {
    this.cargandoEstados = true;
    this.svc.estados().subscribe({
      next: e => { this.estados = e; this.cargandoEstados = false; },
      error: err => { this.mostrarError(err, 'No se pudieron cargar los estados'); this.cargandoEstados = false; }
    });
  }

  cambiarEstado(e: EstadoCobro, campo: 'genera_cobro' | 'exento_pago', valor: boolean): void {
    const cambios: { genera_cobro?: boolean; exento_pago?: boolean } = { [campo]: valor };
    // Son excluyentes: si cobra no puede estar exento y viceversa
    if (valor && campo === 'genera_cobro' && e.exento_pago) cambios.exento_pago = false;
    if (valor && campo === 'exento_pago' && e.genera_cobro) cambios.genera_cobro = false;

    this.guardandoEstado = e.ID;
    this.limpiarAvisos();
    this.svc.actualizarEstado(e.ID, cambios).subscribe({
      next: () => {
        Object.assign(e, cambios);
        this.mensaje = `Estado "${e.Estado}" actualizado.`;
        this.guardandoEstado = null;
      },
      error: err => {
        this.mostrarError(err, 'No se pudo actualizar el estado');
        this.guardandoEstado = null;
        this.cargarEstados();
      }
    });
  }

  // ===================== Clientes =====================
  cargarClientes(): void {
    this.cargandoClientes = true;
    this.svc.clientes().subscribe({
      next: lista => {
        this.clientes = lista.map(c => this.aFila(c));
        this.cargandoClientes = false;
      },
      error: err => { this.mostrarError(err, 'No se pudieron cargar los clientes'); this.cargandoClientes = false; }
    });
  }

  private aFila(c: ClienteCorte): FilaCliente {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c.FechaInstalacion || '');
    return {
      ...c,
      nombre: `${c.NombreCliente || ''} ${c.ApellidoCliente || ''}`.trim(),
      diaInstalacion: m ? Number(m[3]) : null,
      edDia: c.dia_corte,
      edPlazo: c.dias_plazo_pago,
      edInicio: c.fecha_inicio_cobro ? String(c.fecha_inicio_cobro).slice(0, 10) : '',
      guardando: false
    };
  }

  get clientesFiltrados(): FilaCliente[] {
    const t = this.busqueda.trim().toLowerCase();
    return this.clientes.filter(c =>
      (!t || c.nombre.toLowerCase().includes(t) || String(c.Cedula || '').includes(t)) &&
      (!this.soloPersonalizados || this.esPersonalizado(c))
    );
  }

  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.clientesFiltrados.length / this.porPagina));
  }

  get clientesPagina(): FilaCliente[] {
    const ini = (Math.min(this.pagina, this.totalPaginas) - 1) * this.porPagina;
    return this.clientesFiltrados.slice(ini, ini + this.porPagina);
  }

  /** El día de corte o el plazo difieren de lo normal (día de instalación / plazo general). */
  esPersonalizado(c: FilaCliente): boolean {
    return (c.dia_corte !== null && c.dia_corte !== c.diaInstalacion) || c.dias_plazo_pago !== this.plazoGeneral;
  }

  filaModificada(c: FilaCliente): boolean {
    return Number(c.edDia) !== Number(c.dia_corte)
      || Number(c.edPlazo) !== Number(c.dias_plazo_pago)
      || (c.edInicio || '') !== (c.fecha_inicio_cobro ? String(c.fecha_inicio_cobro).slice(0, 10) : '');
  }

  errorFila(c: FilaCliente): string {
    const d = Number(c.edDia), p = Number(c.edPlazo);
    if (!Number.isInteger(d) || d < 1 || d > 31) return 'Día de corte entre 1 y 31';
    if (!Number.isInteger(p) || p < 1 || p > 120) return 'Plazo entre 1 y 120 días';
    return '';
  }

  /** Fecha límite de ejemplo para el mes actual con los valores editados. */
  ejemploLimite(c: FilaCliente): string {
    const d = Number(c.edDia), p = Number(c.edPlazo);
    if (this.errorFila(c)) return '';
    const hoy = new Date();
    const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), Math.min(d, ultimo));
    const limite = new Date(inicio);
    limite.setDate(limite.getDate() + p - 1);
    return limite.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  }

  deshacerFila(c: FilaCliente): void {
    Object.assign(c, this.aFila(c));
    c.error = '';
  }

  guardarFila(c: FilaCliente): void {
    c.error = this.errorFila(c);
    if (c.error || !this.filaModificada(c)) return;
    c.guardando = true;
    this.limpiarAvisos();
    const datos = {
      dia_corte: Number(c.edDia),
      dias_plazo_pago: Number(c.edPlazo),
      fecha_inicio_cobro: c.edInicio || null
    };
    this.svc.actualizarCliente(c.ID, datos).subscribe({
      next: () => {
        c.dia_corte = datos.dia_corte;
        c.dias_plazo_pago = datos.dias_plazo_pago;
        c.fecha_inicio_cobro = datos.fecha_inicio_cobro;
        c.guardando = false;
        this.mensaje = `Guardado: ${c.nombre}.`;
      },
      error: err => { c.guardando = false; c.error = err?.error?.message || 'No se pudo guardar'; }
    });
  }

  ejecutarMasivo(): void {
    const accion = this.confirmacion;
    if (!accion) return;
    this.procesoMasivo = true;
    this.limpiarAvisos();
    const peticion = accion === 'plazo'
      ? this.svc.aplicarPlazoATodos(this.plazoGeneral)
      : this.svc.restablecerDiaCorte();
    peticion.subscribe({
      next: r => {
        this.mensaje = r.message;
        this.procesoMasivo = false;
        this.confirmacion = null;
        this.cargarClientes();
      },
      error: err => {
        this.mostrarError(err, 'No se pudo aplicar el cambio');
        this.procesoMasivo = false;
        this.confirmacion = null;
      }
    });
  }

  trackId(_: number, c: { ID: number }): number { return c.ID; }
}
