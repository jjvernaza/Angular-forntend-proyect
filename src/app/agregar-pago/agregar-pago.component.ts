import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, EstadoCuenta, PeriodoCobro } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { MetodoPagoService } from '../services/metodo-pago.service';
import { FacturaService } from '../services/factura.service';

/** Un mes que se puede seleccionar para pagar */
interface OpcionPeriodo {
  ano: number;
  mes: number;          // 1-12
  nombre: string;       // ENERO...
  etiqueta: string;     // "Vencido hace 12 días", "Vence el 2026-02-04"...
  tipo: 'vencido' | 'en-curso' | 'adelanto' | 'manual';
  fechaLimite?: string;
  seleccionado: boolean;
}

const MESES = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
];

@Component({
  selector: 'app-agregar-pago',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './agregar-pago.component.html',
  styleUrls: ['./agregar-pago.component.css']
})
export class AgregarPagoComponent implements OnInit {
  readonly mesesDelAnio = MESES;
  readonly today = new Date();

  pagoForm!: FormGroup;
  editForm!: FormGroup;

  // Búsqueda
  terminoBusqueda = '';
  buscando = false;
  resultadosBusqueda: any[] = [];
  mensajeBusqueda = '';

  // Cliente seleccionado
  clienteSeleccionado: any = null;
  estadoCuenta: EstadoCuenta | null = null;
  cargandoCuenta = false;
  pagosCliente: any[] = [];
  pagosFiltrados: any[] = [];
  filtroAnio: string = 'todos';
  aniosDisponibles: number[] = [];
  metodosPago: any[] = [];

  // Meses a pagar
  opcionesPeriodo: OpcionPeriodo[] = [];
  mesManual = '';
  anoManual: number = new Date().getFullYear();
  aniosSelect: number[] = [];
  errorMesManual = '';

  // Estado del envío
  isSubmitting = false;
  mensajeExito = '';
  errorMessage = '';
  /** Pagos recién creados: la factura se descarga solo si el usuario la pide */
  pagosRecienCreados: any[] = [];

  // Edición / eliminación
  pagoEnEdicion: any = null;
  pagoAEliminar: any = null;

  // Factura por pagar
  mostrarSelectorMeses = false;
  mesesSeleccionados = 1;

  tienePermisoLeer = false;
  tienePermisoCrear = false;
  tienePermisoActualizar = false;
  tienePermisoEliminar = false;

  constructor(
    private fb: FormBuilder,
    private apiService: ApiService,
    private authService: AuthService,
    private metodoPagoService: MetodoPagoService,
    private facturaService: FacturaService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.tienePermisoLeer = this.authService.hasPermission('pagos.leer');
    this.tienePermisoCrear = this.authService.hasPermission('pagos.crear');
    this.tienePermisoActualizar = this.authService.hasPermission('pagos.actualizar');
    this.tienePermisoEliminar = this.authService.hasPermission('pagos.eliminar');
    if (!this.tienePermisoLeer && !this.tienePermisoCrear) return;

    const hoy = new Date();
    for (let a = 2024; a <= hoy.getFullYear() + 1; a++) this.aniosSelect.push(a);

    this.pagoForm = this.fb.group({
      FechaPago: [this.formatDate(hoy), Validators.required],
      Monto: ['', [Validators.required, Validators.min(1)]],
      Metodo_de_PagoID: ['', Validators.required]
    });

    this.editForm = this.fb.group({
      FechaPago: ['', Validators.required],
      Mes: ['', Validators.required],
      Ano: ['', Validators.required],
      Monto: ['', [Validators.required, Validators.min(1)]],
      Metodo_de_PagoID: ['', Validators.required]
    });

    this.metodoPagoService.getAllMetodosPago().subscribe({
      next: data => this.metodosPago = data,
      error: () => this.errorMessage = 'No se pudieron cargar los métodos de pago.'
    });

    // Viene desde Morosos con ?clienteId=
    this.route.queryParams.subscribe(params => {
      const id = Number(params['clienteId']);
      if (id) this.cargarClientePorId(id);
    });
  }

  // ============================================
  // BÚSQUEDA
  // ============================================

  buscarCliente(): void {
    const termino = this.terminoBusqueda.trim();
    this.mensajeBusqueda = '';
    if (termino.length < 2) {
      this.mensajeBusqueda = 'Escribe al menos 2 caracteres.';
      return;
    }
    this.buscando = true;
    this.apiService.buscarClientes(termino).subscribe({
      next: clientes => {
        this.buscando = false;
        if (clientes.length === 1) {
          this.seleccionarCliente(clientes[0]);
          this.resultadosBusqueda = [];
        } else {
          this.resultadosBusqueda = clientes;
        }
      },
      error: err => {
        this.buscando = false;
        this.resultadosBusqueda = [];
        this.mensajeBusqueda = err?.status === 404 ? 'No se encontraron clientes.' : (err?.message || 'Error al buscar.');
      }
    });
  }

  private cargarClientePorId(id: number): void {
    this.apiService.getClientes().subscribe({
      next: clientes => {
        const cliente = clientes.find((c: any) => Number(c.ID) === id);
        if (cliente) {
          this.terminoBusqueda = `${cliente.NombreCliente || ''} ${cliente.ApellidoCliente || ''}`.trim();
          this.seleccionarCliente(cliente);
        } else {
          this.mensajeBusqueda = `No se encontró el cliente #${id}.`;
        }
      },
      error: () => this.mensajeBusqueda = 'No se pudo cargar el cliente.'
    });
  }

  seleccionarCliente(cliente: any): void {
    this.clienteSeleccionado = cliente;
    this.resultadosBusqueda = [];
    this.pagosRecienCreados = [];
    this.mensajeExito = '';
    this.errorMessage = '';
    this.pagoEnEdicion = null;
    this.filtroAnio = 'todos';
    this.pagoForm.patchValue({ Monto: this.tarifaCliente || '' });
    this.recargarCliente();
  }

  limpiarCliente(): void {
    this.clienteSeleccionado = null;
    this.estadoCuenta = null;
    this.pagosCliente = [];
    this.pagosFiltrados = [];
    this.opcionesPeriodo = [];
    this.pagosRecienCreados = [];
    this.pagoEnEdicion = null;
  }

  /** Recarga historial de pagos y estado de cuenta del cliente seleccionado */
  private recargarCliente(): void {
    if (!this.clienteSeleccionado) return;
    const id = this.clienteSeleccionado.ID;

    this.apiService.getPagosCliente(id).subscribe({
      next: pagos => {
        this.pagosCliente = pagos || [];
        this.aniosDisponibles = [...new Set(this.pagosCliente.map((p: any) => Number(p.Ano)))].sort((a, b) => b - a);
        this.filtrarPagos();
      },
      error: () => this.pagosCliente = []
    });

    this.cargandoCuenta = true;
    this.apiService.getEstadoCuenta(id).subscribe({
      next: cuenta => {
        this.estadoCuenta = cuenta;
        this.cargandoCuenta = false;
        this.construirOpciones();
      },
      error: () => {
        this.estadoCuenta = null;
        this.cargandoCuenta = false;
        this.opcionesPeriodo = [];
      }
    });
  }

  filtrarPagos(): void {
    this.pagosFiltrados = this.filtroAnio === 'todos'
      ? [...this.pagosCliente]
      : this.pagosCliente.filter(p => String(p.Ano) === String(this.filtroAnio));
  }

  // ============================================
  // MESES A PAGAR
  // ============================================

  private construirOpciones(): void {
    const c = this.estadoCuenta;
    this.opcionesPeriodo = [];
    if (!c || c.exentoPago) return;

    for (const p of c.periodosVencidos) {
      this.opcionesPeriodo.push(this.opcion(p, 'vencido',
        `Vencido hace ${p.diasVencido} día${p.diasVencido === 1 ? '' : 's'} (límite ${this.fechaCorta(p.fechaLimite)})`));
    }
    if (c.periodoEnCurso) {
      const p = c.periodoEnCurso;
      this.opcionesPeriodo.push(this.opcion(p, 'en-curso',
        p.diasRestantes === 0 ? 'Vence HOY' : `Vence el ${this.fechaCorta(p.fechaLimite)} (${p.diasRestantes} días)`));
    }
    if (c.proximoPeriodo) {
      this.opcionesPeriodo.push(this.opcion(c.proximoPeriodo, 'adelanto',
        `Pago adelantado · inicia ${this.fechaCorta(c.proximoPeriodo.fechaInicio)}`));
    }
    // Por defecto se marca el mes más antiguo pendiente
    if (this.opcionesPeriodo.length) this.opcionesPeriodo[0].seleccionado = true;
  }

  private opcion(p: PeriodoCobro, tipo: OpcionPeriodo['tipo'], etiqueta: string): OpcionPeriodo {
    return { ano: p.ano, mes: p.mes, nombre: p.nombre, etiqueta, tipo, fechaLimite: p.fechaLimite, seleccionado: false };
  }

  get periodosSeleccionados(): OpcionPeriodo[] {
    return this.opcionesPeriodo.filter(o => o.seleccionado);
  }

  get totalAPagar(): number {
    return this.periodosSeleccionados.length * (Number(this.pagoForm?.value.Monto) || 0);
  }

  /** ¿Ese mes ya está pagado? (validación local antes de enviar) */
  estaPagado(mes: string, ano: number, excluirId?: number): any {
    return this.pagosCliente.find(p =>
      String(p.Mes).toUpperCase().trim() === mes && Number(p.Ano) === Number(ano) && p.ID !== excluirId);
  }

  agregarMesManual(): void {
    this.errorMesManual = '';
    const mes = this.mesManual;
    const ano = Number(this.anoManual);
    if (!mes || !ano) {
      this.errorMesManual = 'Selecciona mes y año.';
      return;
    }
    const pagado = this.estaPagado(mes, ano);
    if (pagado) {
      this.errorMesManual = `${mes} ${ano} ya está pagado (pago #${pagado.ID}).`;
      return;
    }
    const existente = this.opcionesPeriodo.find(o => o.nombre === mes && o.ano === ano);
    if (existente) {
      existente.seleccionado = true;
      return;
    }
    this.opcionesPeriodo.push({
      ano, mes: MESES.indexOf(mes) + 1, nombre: mes, tipo: 'manual',
      etiqueta: 'Agregado manualmente', seleccionado: true
    });
    this.opcionesPeriodo.sort((a, b) => (a.ano * 100 + a.mes) - (b.ano * 100 + b.mes));
    this.mesManual = '';
  }

  quitarOpcion(o: OpcionPeriodo): void {
    this.opcionesPeriodo = this.opcionesPeriodo.filter(x => x !== o);
  }

  // ============================================
  // REGISTRAR
  // ============================================

  agregarPago(): void {
    this.errorMessage = '';
    this.mensajeExito = '';
    if (!this.tienePermisoCrear || !this.clienteSeleccionado || this.isSubmitting) return;
    if (this.estadoCuenta?.exentoPago) {
      this.errorMessage = 'Este cliente no paga mensualidad (convenio).';
      return;
    }
    if (this.pagoForm.invalid) {
      this.pagoForm.markAllAsTouched();
      return;
    }
    const periodos = this.periodosSeleccionados;
    if (!periodos.length) {
      this.errorMessage = 'Selecciona al menos un mes a pagar.';
      return;
    }
    const yaPagado = periodos.find(p => this.estaPagado(p.nombre, p.ano));
    if (yaPagado) {
      this.errorMessage = `${yaPagado.nombre} ${yaPagado.ano} ya está pagado.`;
      return;
    }

    this.isSubmitting = true;
    const body = {
      ClienteID: this.clienteSeleccionado.ID,
      FechaPago: this.pagoForm.value.FechaPago,
      Monto: Number(this.pagoForm.value.Monto),
      Metodo_de_PagoID: Number(this.pagoForm.value.Metodo_de_PagoID),
      Mes: periodos[0].nombre,
      Ano: periodos[0].ano,
      periodos: periodos.map(p => ({ Mes: p.nombre, Ano: p.ano }))
    };

    this.apiService.addPago(body).subscribe({
      next: res => {
        this.isSubmitting = false;
        this.mensajeExito = res?.message || 'Pago registrado correctamente';
        this.pagosRecienCreados = res?.payments || (res?.payment ? [res.payment] : []);
        // La factura YA NO se descarga sola: el usuario decide con el botón
        this.pagoForm.patchValue({ FechaPago: this.formatDate(new Date()) });
        this.recargarCliente();
      },
      error: err => {
        this.isSubmitting = false;
        this.errorMessage = err?.message || 'Error al registrar el pago';
        this.recargarCliente();
      }
    });
  }

  descargarFactura(pago: any): void {
    const cliente = this.clienteSeleccionado;
    if (!cliente) return;
    if (cliente.tarifa) {
      this.facturaService.generarFacturaPagada(cliente, pago, cliente.tarifa);
    } else {
      this.apiService.getTarifaByClienteId(cliente.ID).subscribe({
        next: tarifa => this.facturaService.generarFacturaPagada(cliente, pago, tarifa),
        error: () => this.errorMessage = 'No se pudo obtener la tarifa para la factura.'
      });
    }
  }

  generarFacturaPorPagar(meses?: number): void {
    const cliente = this.clienteSeleccionado;
    if (!cliente) return;
    const cuenta = this.estadoCuenta;
    // Por defecto: meses vencidos + el mes en curso
    const total = meses ?? Math.max(1, (cuenta?.mesesDeuda || 0) + (cuenta?.periodoEnCurso ? 1 : 0));
    const ultimo = cuenta?.ultimoPeriodoPagado
      ? { mes: cuenta.ultimoPeriodoPagado.mes, ano: cuenta.ultimoPeriodoPagado.ano }
      : undefined;
    const tarifa = cliente.tarifa || { valor: cuenta?.tarifa || 0 };
    this.facturaService.generarFacturaPorPagar(cliente, total, tarifa, ultimo);
    this.mostrarSelectorMeses = false;
  }

  // ============================================
  // EDITAR / ELIMINAR
  // ============================================

  editarPago(pago: any): void {
    if (!this.tienePermisoActualizar) return;
    this.pagoEnEdicion = pago;
    this.errorMessage = '';
    this.editForm.reset({
      FechaPago: String(pago.FechaPago).slice(0, 10),
      Mes: String(pago.Mes).toUpperCase().trim(),
      Ano: Number(pago.Ano),
      Monto: Number(pago.Monto),
      Metodo_de_PagoID: pago.Metodo_de_PagoID
    });
  }

  get errorEdicionDuplicado(): string {
    if (!this.pagoEnEdicion) return '';
    const { Mes, Ano } = this.editForm.value;
    const otro = Mes && Ano ? this.estaPagado(Mes, Ano, this.pagoEnEdicion.ID) : null;
    return otro ? `${Mes} ${Ano} ya está pagado (pago #${otro.ID}).` : '';
  }

  guardarEdicion(): void {
    if (!this.pagoEnEdicion || this.editForm.invalid || this.errorEdicionDuplicado || this.isSubmitting) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.isSubmitting = true;
    const v = this.editForm.value;
    this.apiService.updatePago(this.pagoEnEdicion.ID, {
      FechaPago: v.FechaPago,
      Mes: v.Mes,
      Ano: Number(v.Ano),
      Monto: Number(v.Monto),
      Metodo_de_PagoID: Number(v.Metodo_de_PagoID)
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.pagoEnEdicion = null;
        this.mensajeExito = 'Pago actualizado correctamente';
        this.recargarCliente();
      },
      error: err => {
        this.isSubmitting = false;
        this.errorMessage = err?.message || 'Error al actualizar el pago';
      }
    });
  }

  confirmarEliminarPago(pago: any): void {
    if (this.tienePermisoEliminar) this.pagoAEliminar = pago;
  }

  eliminarPago(): void {
    if (!this.pagoAEliminar || this.isSubmitting) return;
    this.isSubmitting = true;
    this.apiService.deletePago(this.pagoAEliminar.ID).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.pagoAEliminar = null;
        this.mensajeExito = 'Pago eliminado correctamente';
        this.pagosRecienCreados = [];
        this.recargarCliente();
      },
      error: err => {
        this.isSubmitting = false;
        this.pagoAEliminar = null;
        this.errorMessage = err?.message || 'Error al eliminar el pago';
      }
    });
  }

  // ============================================
  // UTILIDADES
  // ============================================

  get tarifaCliente(): number {
    return Number(this.clienteSeleccionado?.tarifa?.valor) || 0;
  }

  get badgeCuenta(): { texto: string; clase: string } {
    const c = this.estadoCuenta;
    if (!c) return { texto: '', clase: '' };
    if (c.exentoPago) return { texto: 'No paga (convenio)', clase: 'badge badge-info' };
    if (!c.generaCobro) return { texto: `Sin cobro (${c.estado})`, clase: 'badge badge-neutral' };
    switch (c.estadoCobro) {
      case 'VENCIDO': return { texto: `Vencido · ${c.mesesDeuda} mes${c.mesesDeuda === 1 ? '' : 'es'}`, clase: 'badge badge-danger' };
      case 'PENDIENTE': return { texto: 'Pendiente (dentro del plazo)', clase: 'badge badge-warning' };
      case 'AL_DIA': return { texto: 'Al día', clase: 'badge badge-success' };
      default: return { texto: 'Sin datos de cobro', clase: 'badge badge-neutral' };
    }
  }

  fechaCorta(iso?: string): string {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  formatDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  trackById(_: number, item: any): any {
    return item.ID;
  }
}
