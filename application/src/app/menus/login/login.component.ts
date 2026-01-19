import { animate, style, transition, trigger } from '@angular/animations';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';

import { LoaderComponent } from '../../loader/loader.component';
import { toastError, toastSuccess } from '../../service/Toast';
import { setUserTokenAndSave } from '../../service/User';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    LoaderComponent,
    ReactiveFormsModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  animations: [
    trigger('fadeInOut', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('200ms 200ms ease-in', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease-out', style({ opacity: 0 }))
      ])
    ])
  ],
})
export class LoginComponent implements OnInit {
  @Output() registerUser = new EventEmitter<void>();

  loading = true;
  stage = 'login';
  passwordLong8 = true; /* Start without error */

  /* Model for login and signup forms */
  loginForm = new FormGroup({
    username: new FormControl('', Validators.required),
    password: new FormControl('', [
      Validators.required,
      Validators.minLength(8),
    ]),
  });
  signupForm = new FormGroup({
    username: new FormControl('', Validators.required),
    password: new FormControl('', {
      validators: [
        Validators.required,
        Validators.minLength(8),
      ],
      updateOn: 'change' /* Send event on every keystroke */
    }),
    confirmPassword: new FormControl('', Validators.required),
  });

  ngOnInit() {
    this.loading = false;

    /* Update passwordLong8 when signupForm.password changes */
    this.signupForm.get('password')?.valueChanges.subscribe(value => {
      this.passwordLong8 = ((value?.toString().length) || 0) >= 8;
    });
  }

  async login() {
    if (this.loginForm.invalid || this.stage != 'login') { return; }

    this.loading = true;

    invoke<string>('user_login', {
      username: this.loginForm.controls.username.value,
      password: this.loginForm.controls.password.value,
    })
      .then((jwt) => {
        if (!setUserTokenAndSave(jwt)) {
          toastError("Invalid token (somehow)");
          return;
        }

        toastSuccess("Logged in");
        this.registerUser.emit();
      })
      .catch((error) => {
        toastError(error);
      })
      .finally(() => {
        this.loading = false;
      });
  }

  async signup() {
    if (this.signupForm.invalid || this.stage != 'signup') { return; }

    if (this.signupForm.controls.password.value != this.signupForm.controls.confirmPassword.value) {
      toastError("Passwords don't match!");
      return;
    }

    this.loading = true;

    invoke<string>('user_signup', {
      username: this.signupForm.controls.username.value,
      password: this.signupForm.controls.password.value,
    })
      .then((result) => {
        toastSuccess(result);
        this.stage = 'login';
      })
      .catch((error) => {
        toastError(error);
      })
      .finally(() => {
        this.loading = false;
      });
  }
}
