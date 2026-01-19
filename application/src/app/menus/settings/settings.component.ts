import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';

import { LoaderComponent } from '../../loader/loader.component';
import { PublicUser } from '../../models/User';
import { Modal } from '../../service/Modal';
import { Server } from '../../service/Server';
import { toastError, toastInfo, toastSuccess } from '../../service/Toast';
import { getUserData, removeUserToken, USER_TOKEN_IDX } from '../../service/User';
import { UserImgDirective } from '../../user-img/user-img.component';

@Component({
  selector: 'app-settings',
  imports: [
    CommonModule,
    LoaderComponent,
    UserImgDirective,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
  @Input() mobileShowMain: boolean = false;
  @Output() mobileShowMainChange = new EventEmitter<boolean>();

  @Output() registerUser = new EventEmitter<void>();
  @Output() dismissMenu = new EventEmitter<void>();
  @Output() showImage = new EventEmitter<string>();

  loading = false;
  get nocache(): string {
    const dt = new Date().getTime().toString();
    return `?nocache=${dt}`;
  }

  private _mainView: string = 'profile';
  get mainView(): string {
    return this._mainView;
  }
  set mainView(value: string) {
    this._mainView = value;
    this.mobileShowMainChange.emit(!!value);
  }

  service = Server;
  username: string = getUserData()?.name ?? '';
  user: PublicUser = {};

  ngOnInit(): void {
    invoke<string>('get_public_user', {
      username: this.username,
      authToken: localStorage.getItem(USER_TOKEN_IDX) || "",
    }).then((res) => {
      try {
        const data = JSON.parse(res);
        this.user = data;
      } catch (err) {
        toastError("Error parsing JSON: " + err);
      }
    })
  }

  session_logout() {
    Modal.confirm("Are you sure you want to log out?", {
      title: 'Log out',
    }).then((ok) => {
      if (ok) {
        removeUserToken();
        this.registerUser.emit();
      }
    });
  }

  async changeProfilePicture(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];

    try {
      /* 1. Convert to bytes */
      const arrayBuffer = await file.arrayBuffer();
      const bytes = Array.from(new Uint8Array(arrayBuffer));

      /* 2. Fetch stored token */
      const token = localStorage.getItem(USER_TOKEN_IDX) || "";

      /* 3. Invoke the Tauri command */
      this.loading = true;
      toastInfo('Uploading image. Please wait...')
      await invoke('update_profile_picture', {
        imageBytes: bytes,
        authToken: token
      });

      this.loading = false;
      toastSuccess('Upload succeeded');
    } catch (err) {
      this.loading = false;
      toastError('Failed to upload profile picture: ' + err);
      console.log(err);
    }
  }

  updateStatus(status: string) {
    const newStatus = status.trim();
    if (newStatus == this.user.status) { return; }

    const token = localStorage.getItem(USER_TOKEN_IDX) || "";
    invoke<string>('update_status', {
      newStatus: newStatus,
      authToken: token,
    })
      .then((res) => {
        this.user.status = newStatus;
        toastSuccess(res);
      })
      .catch((err) => { toastError(err); });
  }

}
