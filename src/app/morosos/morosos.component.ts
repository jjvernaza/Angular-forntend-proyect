import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { ParametrosService } from '../services/parametros.service';

type Orden = 'mora' | 'deuda' | 'nombre' | 'sector';

@Component({
  selector: 'app-morosos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './morosos.component.html',
  styleUrls: ['./morosos.component.css']
})
export class MorososComponent implements OnInit {
  readonly opcionesMeses = [1, 2, 3, 4, 6, 12];

  morosos: any[] = [];
  mesesDeudaSeleccionado = 1;
  filtroTexto = '';
  filtroSector = '';
  orden: Orden = 'mora';
  isLoading = false;
  exportando = false;
  errorMessage = '';

  tienePermiso = false;
  puedeExportar = false;
  puedeRegistrarPago = false;

  constructor(
    private apiService: ApiService,
    private authService: AuthService,
    private router: Router,
    private parametros: ParametrosService
  ) {}

  ngOnInit(): void {
    this.parametros.cargar().subscribe();
    this.tienePermiso = this.authService.hasPermission('morosos.ver');
    this.puedeExportar = this.authService.hasPermission('morosos.exportar');
    this.puedeRegistrarPago = this.authService.hasPermission('pagos.crear');
    if (this.tienePermiso) this.cargarMorosos();
  }

  cargarMorosos(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.apiService.getMorososPorMeses(this.mesesDeudaSeleccionado).subscribe({
      next: data => {
        this.morosos = data || [];
        this.isLoading = false;
      },
      error: err => {
        this.isLoading = false;
        this.errorMessage = err?.message || 'Error al cargar clientes morosos.';
      }
    });
  }

  get sectores(): string[] {
    return [...new Set(this.morosos.map(m => m.Sector))].sort();
  }

  get morososFiltrados(): any[] {
    const q = this.filtroTexto.trim().toLowerCase();
    const lista = this.morosos.filter(m =>
      (!this.filtroSector || m.Sector === this.filtroSector) &&
      (!q || `${m.NombreCompleto} ${m.Cedula} ${m.Telefono} ${m.Ubicacion}`.toLowerCase().includes(q))
    );
    const cmp: Record<Orden, (a: any, b: any) => number> = {
      mora: (a, b) => b.DiasMora - a.DiasMora,
      deuda: (a, b) => b.MontoDeuda - a.MontoDeuda,
      nombre: (a, b) => a.NombreCompleto.localeCompare(b.NombreCompleto),
      sector: (a, b) => a.Sector.localeCompare(b.Sector) || b.DiasMora - a.DiasMora
    };
    return lista.sort(cmp[this.orden]);
  }

  get totalDeuda(): number {
    return this.morososFiltrados.reduce((s, c) => s + Number(c.MontoDeuda || 0), 0);
  }

  get promedioMesesDeuda(): number {
    const l = this.morososFiltrados;
    return l.length ? l.reduce((s, c) => s + c.MesesDeuda, 0) / l.length : 0;
  }

  /** Meses vencidos para corte y plazo de pago (Parametrización) */
  get mesesParaCorte(): number { return this.parametros.entero('cobro.meses_para_corte'); }
  get plazoPago(): number { return this.parametros.entero('cobro.dias_plazo_pago'); }

  get paraCorte(): number {
    // Candidatos a corte de servicio
    return this.morososFiltrados.filter(m => m.MesesDeuda >= this.mesesParaCorte).length;
  }

  nivel(m: any): 'bajo' | 'medio' | 'alto' {
    return m.MesesDeuda >= 3 ? 'alto' : m.MesesDeuda === 2 ? 'medio' : 'bajo';
  }

  fechaCorta(iso?: string): string {
    if (!iso) return '—';
    const [y, mo, d] = iso.split('-');
    return `${d}/${mo}/${y}`;
  }

  registrarPago(clienteId: number): void {
    this.router.navigate(['/agregar-pago'], { queryParams: { clienteId } });
  }

  downloadMorososExcel(): void {
    this.exportando = true;
    this.apiService.exportClientsMorososToExcel(this.mesesDeudaSeleccionado).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `morosos_${this.mesesDeudaSeleccionado}meses_${new Date().toISOString().slice(0, 10)}.xlsx`;
        link.click();
        URL.revokeObjectURL(url);
        this.exportando = false;
      },
      error: () => {
        this.exportando = false;
        this.errorMessage = 'Error al generar el archivo Excel de morosos.';
      }
    });
  }

  trackById(_: number, m: any): number {
    return m.ID;
  }
}
