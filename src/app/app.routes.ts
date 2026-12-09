// src/app/app.routes.ts
import { Routes } from '@angular/router';

// ✅ Importaciones de componentes existentes
import { LoginComponent } from './login/login.component';

// ✅ Importaciones de componentes de administración

// ✅ Importaciones de los componentes adicionales

// ✅ Importaciones de Guards
import { AuthGuard } from './auth.guard';
import { PermissionGuard } from './guards/permission.guard';

export const routes: Routes = [
  // ============================================
  // RUTA PÚBLICA - LOGIN (SIN GUARDS)
  // ============================================
  { 
    path: 'login', 
    component: LoginComponent 
  },
  
  // ============================================
  // RUTA RAÍZ - REDIRECCIÓN
  // ============================================
  { 
    path: '', 
    redirectTo: '/login', 
    pathMatch: 'full' 
  },
  
  // ============================================
  // RUTAS PROTEGIDAS CON AUTENTICACIÓN Y PERMISOS
  // ============================================
  
  // Dashboard - Requiere autenticación y permiso
  { 
    path: 'dashboard', 
    loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['dashboard.ver'] }
  },
  
  // ============================================
  // GESTIÓN DE USUARIOS
  // ============================================
  { 
    path: 'administrar-usuarios', 
    loadComponent: () => import('./administrar-usuarios/administrar-usuarios.component').then(m => m.AdministrarUsuariosComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['usuarios.leer'] }
  },
  { 
    path: 'crear-usuario', 
    loadComponent: () => import('./crear-usuario/crear-usuario.component').then(m => m.CrearUsuarioComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['usuarios.crear'] }
  },
  
  // ============================================
  // GESTIÓN DE CLIENTES
  // ============================================
  { 
    path: 'buscar-cliente', 
    loadComponent: () => import('./buscar-cliente/buscar-cliente.component').then(m => m.BuscarClienteComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['clientes.leer', 'clientes.buscar_avanzado'] }
  },
  { 
    path: 'agregar-cliente', 
    loadComponent: () => import('./agregar-cliente/agregar-cliente.component').then(m => m.AgregarClienteComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['clientes.crear'] }
  },
  
  // ============================================
  // GESTIÓN DE MOROSOS
  // ============================================
  { 
    path: 'morosos', 
    loadComponent: () => import('./morosos/morosos.component').then(m => m.MorososComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['morosos.ver', 'morosos.filtrar', 'morosos.exportar', 'morosos.gestionar'] }
  },
  
  // ============================================
  // GESTIÓN DE PAGOS
  // ============================================
  { 
    path: 'agregar-pago', 
    loadComponent: () => import('./agregar-pago/agregar-pago.component').then(m => m.AgregarPagoComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['pagos.crear', 'pagos.leer'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - PLANES
  // ============================================
  { 
    path: 'planes', 
    loadComponent: () => import('./planes/planes.component').then(m => m.PlanesComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['planes.leer'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - SECTORES
  // ============================================
  { 
    path: 'sectores', 
    loadComponent: () => import('./sectores/sectores.component').then(m => m.SectoresComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['sectores.leer'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - TARIFAS
  // ============================================
  { 
    path: 'tarifas', 
    loadComponent: () => import('./tarifas/tarifas.component').then(m => m.TarifasComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['tarifas.leer'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - PERMISOS
  // ============================================
  { 
    path: 'permisos', 
    loadComponent: () => import('./permisos/permisos.component').then(m => m.PermisosComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['usuarios.asignar_permisos'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - TIPOS DE SERVICIO
  // ============================================
  { 
    path: 'tipos-servicio', 
    loadComponent: () => import('./tipos-servicio/tipos-servicio.component').then(m => m.TiposServicioComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['servicios.leer'] }
  },
  
  // ============================================
  // ADMINISTRACIÓN - ESTADOS
  // ============================================
  { 
    path: 'estados', 
    loadComponent: () => import('./estados/estados.component').then(m => m.EstadosComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['estados.leer'] }
  },

  // ============================================
  // ADMINISTRACIÓN - PARAMETRIZACIÓN (cobro, estados, día de corte, empresa)
  // ============================================
  {
    path: 'parametrizacion',
    loadComponent: () => import('./parametrizacion/parametrizacion.component').then(m => m.ParametrizacionComponent),
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['parametros.leer', 'parametros.editar'] }
  },

  // ============================================
  // ADMINISTRACIÓN - BITÁCORA
  // ============================================
  { 
    path: 'bitacora', 
    loadComponent: () => import('./bitacora/bitacora.component').then(m => m.BitacoraComponent), 
    canActivate: [AuthGuard, PermissionGuard],
    data: { permissions: ['bitacora.leer'] }
  },
  
  // ============================================
  // RUTA WILDCARD - MANEJO DE 404
  // ============================================
  { 
    path: '**', 
    redirectTo: '/login' 
  }
];