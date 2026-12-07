import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import { AuthService } from '../../core/auth.service';
import type { Gender, LookingFor } from '../../core/models';
import { ThemeService } from '../../core/theme.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonTextarea,
    IonButton,
    IonToggle,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
  ],
})
export class ProfilePage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder);
  private readonly alerts = inject(AlertController);
  readonly theme = inject(ThemeService);

  readonly user = this.auth.user;
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly preview = signal<string | null>(null);
  readonly avatar = signal<File | null>(null);
  readonly gender = signal<Gender>(this.auth.user()?.gender ?? 'other');
  readonly lookingFor = signal<LookingFor>(this.auth.user()?.lookingFor ?? 'both');
  readonly form = this.forms.nonNullable.group({
    name: this.auth.user()?.name ?? '',
    email: this.auth.user()?.email ?? '',
    bio: this.auth.user()?.bio ?? '',
    password: '',
  });

  pickAvatar(): void {
    document.getElementById('profile-avatar')?.click();
  }

  onAvatar(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.avatar.set(file);
    if (this.preview()) {
      URL.revokeObjectURL(this.preview()!);
    }
    this.preview.set(file ? URL.createObjectURL(file) : null);
  }

  onGender(event: Event): void {
    const value = (event as CustomEvent<{ value?: string }>).detail.value;
    if (value === 'female' || value === 'male' || value === 'other') {
      this.gender.set(value);
    }
  }

  onLookingFor(event: Event): void {
    const value = (event as CustomEvent<{ value?: string }>).detail.value;
    if (value === 'female' || value === 'male' || value === 'both') {
      this.lookingFor.set(value);
    }
  }

  async save(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    const result = await this.auth.updateProfile({
      ...this.form.getRawValue(),
      gender: this.gender(),
      lookingFor: this.lookingFor(),
      avatar: this.avatar(),
    });
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo guardar.');
      return;
    }
    this.notice.set('Perfil actualizado.');
    this.form.patchValue({ password: '' });
    this.avatar.set(null);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  async deleteAccount(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Borrar cuenta',
      message: 'Se borrarán tu perfil, amistades, chats e imágenes. ¿Continuar?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar',
          role: 'destructive',
          handler: () => {
            void this.confirmDelete();
          },
        },
      ],
    });
    await alert.present();
  }

  private async confirmDelete(): Promise<void> {
    this.busy.set(true);
    const result = await this.auth.deleteAccount();
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo borrar la cuenta.');
      return;
    }
    await this.router.navigateByUrl('/login');
  }
}
