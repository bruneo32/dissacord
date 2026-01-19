import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { debounceTime, distinctUntilChanged, from, map, Observable, of, switchMap, tap } from 'rxjs';

import { LoaderComponent } from '../../loader/loader.component';
import { PublicUser } from '../../models/User';
import { toastError, toastInfo } from '../../service/Toast';
import { USER_TOKEN_IDX } from '../../service/User';
import { UserImgDirective } from '../../user-img/user-img.component';

@Component({
  selector: 'app-friends',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    UserImgDirective,
    LoaderComponent,
  ],
  templateUrl: './friends.component.html',
  styleUrl: './friends.component.css'
})
export class FriendsComponent {
  @Output() dismissMenu = new EventEmitter<void>();

  loading = false;
  searchUsernameInput = new FormControl('');

  /** List of users, max five. */
  users$: Observable<PublicUser[] | null> =
    this.searchUsernameInput.valueChanges.pipe(
      map(value => value?.trim() ?? ''), /* normalize input */
      distinctUntilChanged((prev, curr) => prev === curr),

      tap(username => this.loading = !!username),
      debounceTime(333),
      switchMap(this.searchUsernameFilter),
      tap(() => this.loading = false),
    );

  searchUsernameFilter(username: string | null): Observable<PublicUser[] | null> {
    username = username?.trim() ?? '';
    if (!username) { return of(null); }

    /* Perform request */
    const token = localStorage.getItem(USER_TOKEN_IDX) || "";
    return from(
      invoke<string>('query_users', {
        query: username,
        authToken: token,
      })
        .then(res => {
          const users: PublicUser[] = JSON.parse(res);
          if (users.length == 0) { return null; }
          return users;
        }).catch(err => {
          toastError(err);
          return null;
        })
    );
  }


  newChatWith(username: string | null) {
    username = username?.trim() ?? '';
    if (!username) { return; }

    toastInfo(`New chat with: ${username}`);
    /* TODO: Open chat with user */
  }
}
