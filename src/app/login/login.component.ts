// src/app/login/login.component.ts
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  errorMessage: string = '';
  isLoading: boolean = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService
  ) {
    this.loginForm = this.fb.group({
      username: ['', Validators.required],
      password: ['', Validators.required]
    });
  }

  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get('sesion') === 'expirada') {
      this.errorMessage = 'Tu sesión expiró. Inicia sesión de nuevo.';
    }
    // ✅ Si ya está autenticado, redirigir a la primera ruta disponible
    if (this.authService.isAuthenticated()) {
      const firstRoute = this.authService.getFirstAvailableRoute();
      this.router.navigate([firstRoute]);
    }
  }

  onSubmit() {
    // ✅ CORRECCIÓN: Marcar todos los controles como touched antes de validar
    if (this.loginForm.invalid) {
      Object.keys(this.loginForm.controls).forEach(key => {
        this.loginForm.get(key)?.markAsTouched();
      });
      return;
    }
    
    this.isLoading = true;
    this.errorMessage = '';
    const { username, password } = this.loginForm.value;

    this.authService.login(String(username).trim(), password).subscribe({
      next: () => {
        this.router.navigate([this.authService.getFirstAvailableRoute()]);
      },
      error: (err) => {
        if (err.status === 401 || err.status === 404) {
          this.errorMessage = 'Usuario o contraseña incorrectos.';
        } else if (err.status === 403) {
          this.errorMessage = 'Usuario inactivo o suspendido.';
        } else if (err.status === 429) {
          this.errorMessage = err?.error?.message || 'Demasiados intentos. Espera unos minutos.';
        } else if (err.status === 0) {
          this.errorMessage = 'No hay conexión con el servidor.';
        } else {
          this.errorMessage = err?.error?.message || 'Error al iniciar sesión.';
        }
        this.isLoading = false;
      },
      complete: () => {
        this.isLoading = false;
      }
    });
  }
}