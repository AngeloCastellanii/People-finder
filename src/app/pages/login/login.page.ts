import { Component, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput } from '@ionic/angular';

import { AuthService } from '../../core/auth.service';
import { DEMO_ACCOUNT } from '../../core/demo';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  imports: [ReactiveFormsModule, RouterLink, IonContent, IonInput, IonButton],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder);
  private readonly emailField = viewChild<IonInput>('emailField');

  readonly demo = DEMO_ACCOUNT;
  readonly mode = signal<'welcome' | 'login'>('welcome');
  readonly showPassword = signal(false);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly form = this.forms.nonNullable.group({
    email: DEMO_ACCOUNT.email,
    password: DEMO_ACCOUNT.password,
  });

  showLogin(): void {
    this.form.setValue({
      email: DEMO_ACCOUNT.email,
      password: DEMO_ACCOUNT.password,
    });
    this.mode.set('login');
    setTimeout(() => void this.emailField()?.setFocus());
  }

  showWelcome(): void {
    this.error.set('');
    this.mode.set('welcome');
  }

  /** Un toque: entra con la cuenta demo ya poblada. */
  async enterDemo(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.busy.set(true);
    const result = await this.auth.login({
      email: DEMO_ACCOUNT.email,
      password: DEMO_ACCOUNT.password,
    });
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo entrar con la demo.');
      this.showLogin();
      return;
    }
    await this.router.navigateByUrl('/tabs/chats');
  }

  async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.busy.set(true);
    const result = await this.auth.login(this.form.getRawValue());
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo iniciar sesión.');
      return;
    }
    await this.router.navigateByUrl('/tabs/chats');
  }
}
