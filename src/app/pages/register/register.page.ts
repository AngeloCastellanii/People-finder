import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonInput,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonTextarea,
} from '@ionic/angular';

import { AuthService } from '../../core/auth.service';
import type { Gender, LookingFor } from '../../core/models';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonContent,
    IonInput,
    IonTextarea,
    IonButton,
    IonSegment,
    IonSegmentButton,
    IonLabel,
  ],
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder);

  readonly error = signal('');
  readonly busy = signal(false);
  readonly preview = signal<string | null>(null);
  readonly avatar = signal<File | null>(null);
  readonly gender = signal<Gender>('female');
  readonly lookingFor = signal<LookingFor>('both');
  readonly form = this.forms.nonNullable.group({
    name: '',
    email: '',
    password: '',
    bio: '',
  });

  pickAvatar(): void {
    document.getElementById('avatar')?.click();
  }

  onAvatar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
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

  async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.busy.set(true);
    const result = await this.auth.register({
      ...this.form.getRawValue(),
      gender: this.gender(),
      lookingFor: this.lookingFor(),
      avatar: this.avatar(),
    });
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo registrar.');
      return;
    }
    await this.router.navigateByUrl('/tabs/discover');
  }
}
