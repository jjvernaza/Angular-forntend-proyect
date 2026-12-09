import { environment } from '../../environments/environment';
// src/app/services/auth.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Router } from '@angular/router';

interface User {
  id: number;
  nombre: string;
  apellidos?: string;
  funcion?: string;
  permisos?: string[];
}

interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiUrl}/users`;
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser = this.currentUserSubject.asObservable();

  // ✅ Mapa de rutas y permisos requeridos
  private routePermissions: { [key: string]: string[] } = {
    '/dashboard': ['dashboard.ver'],
    '/buscar-cliente': ['clientes.leer', 'clientes.buscar_avanzado'],
    '/agregar-cliente': ['clientes.crear'],
    '/morosos': ['morosos.ver', 'morosos.filtrar', 'morosos.exportar', 'morosos.gestionar'],
    '/agregar-pago': ['pagos.crear', 'pagos.leer'],
    '/crear-usuario': ['usuarios.crear'],
    '/planes': ['planes.leer'],
    '/sectores': ['sectores.leer'],
    '/tarifas': ['tarifas.leer'],
    // Deben coincidir con data.permissions de app.routes.ts
    '/tipos-servicio': ['servicios.leer'],
    '/estados': ['estados.leer'],
    '/parametrizacion': ['parametros.leer', 'parametros.editar'],
    '/permisos': ['usuarios.asignar_permisos'],
    '/administrar-usuarios': ['usuarios.leer'],
    '/bitacora': ['bitacora.leer']
  };

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.loadUserFromStorage();
  }

  login(user: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { user, password })
      .pipe(
        tap(response => {
          if (response && response.token) {
            
            this.saveToken(response.token);
            localStorage.setItem('currentUser', JSON.stringify(response.user));
            this.currentUserSubject.next(response.user);
          }
        })
      );
  }

  private loadUserFromStorage(): void {
    const token = this.getToken();
    const userStr = localStorage.getItem('currentUser');
    
    if (!token || !userStr) {
      return;
    }

    try {
      const user = JSON.parse(userStr);
      this.currentUserSubject.next(user);
    } catch (error) {
      console.error('❌ Error al parsear usuario desde localStorage:', error);
      this.logout();
    }
  }

  saveToken(token: string): void {
    localStorage.setItem('authToken', token);
    localStorage.setItem('token', token);
  }

  getToken(): string | null {
    return localStorage.getItem('authToken') || localStorage.getItem('token');
  }

  /** Hay token y no ha vencido (se lee el campo exp del JWT, sin verificar firma) */
  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload?.exp && payload.exp * 1000 <= Date.now()) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
        this.currentUserSubject.next(null);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  getCurrentUser(): User | null {
    let user = this.currentUserSubject.value;
    
    if (!user) {
      const userStr = localStorage.getItem('currentUser');
      if (userStr) {
        try {
          user = JSON.parse(userStr);
          this.currentUserSubject.next(user);
        } catch (error) {
          console.error('❌ Error al parsear usuario:', error);
        }
      }
    }
    
    return user;
  }

  hasPermission(permission: string): boolean {
    const user = this.getCurrentUser();
    
    if (!user) {
      return false;
    }
    
    if (!user.permisos || !Array.isArray(user.permisos)) {
      return false;
    }
    
    const hasIt = user.permisos.includes(permission);
    
    return hasIt;
  }

  hasAnyPermission(permissions: string[]): boolean {
    const user = this.getCurrentUser();
    
    if (!user) {
      return false;
    }
    
    if (!user.permisos || !Array.isArray(user.permisos)) {
      return false;
    }
    
    const hasAny = permissions.some(p => user.permisos!.includes(p));
    
    return hasAny;
  }

  hasAllPermissions(permissions: string[]): boolean {
    const user = this.getCurrentUser();
    if (!user || !user.permisos) {
      return false;
    }
    return permissions.every(p => user.permisos!.includes(p));
  }

  getUserPermissions(): string[] {
    const user = this.getCurrentUser();
    const permisos = user?.permisos || [];
    return permisos;
  }

  getFirstAvailableRoute(): string {
    const userPerms = this.getUserPermissions();
    
    
    const routePriority = [
      '/dashboard',
      '/buscar-cliente',
      '/agregar-cliente',
      '/agregar-pago',
      '/crear-usuario',
      '/administrar-usuarios',
      '/morosos',
      '/planes',
      '/sectores',
      '/tarifas',
      '/tipos-servicio',
      '/estados',
      '/parametrizacion',
      '/permisos',
      '/bitacora'
    ];
    
    for (const route of routePriority) {
      const requiredPerms = this.routePermissions[route];
      if (requiredPerms && requiredPerms.some(p => userPerms.includes(p))) {
        return route;
      }
    }
    
    return '/login';
  }

  logout(): void {
    
    // ✅ Llamar al backend para registrar el logout en la bitácora
    const token = this.getToken();
    if (token) {
      this.http.post(`${this.apiUrl}/logout`, {}).subscribe({
        next: (response) => {
        },
        error: (error) => {
          console.error('⚠️ Error al registrar logout en el servidor:', error);
          // Continuar con el logout local incluso si falla el registro
        }
      });
    }
    
    // Limpiar datos locales
    localStorage.removeItem('authToken');
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }
}
