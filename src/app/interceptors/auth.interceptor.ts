import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const token = localStorage.getItem('authToken') || localStorage.getItem('token');

  // Solo se envía el token a nuestro propio API (nunca a CDNs u otros dominios)
  const esNuestroApi = req.url.startsWith(environment.apiUrl);
  if (token && esNuestroApi) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Sesión vencida o token inválido: limpiar y volver al login
      const esLogin = req.url.endsWith('/users/login') || req.url.endsWith('/users/logout');
      if (esNuestroApi && error.status === 401 && !esLogin) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
        router.navigate(['/login'], { queryParams: { sesion: 'expirada' } });
      }
      return throwError(() => error);
    })
  );
};
