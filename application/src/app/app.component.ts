import { animate, style, transition, trigger } from '@angular/animations';
import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { Modal } from './service/Modal';
import { SwipeService } from './service/Swipe';
import { toastError, toastWarn } from './service/Toast';
import { getUserData, removeUserToken, setUserToken, USER_DEFAULT_PICTURE_URI, USER_TOKEN_IDX } from './service/User';

import { FriendsComponent } from './menus/friends/friends.component';
import { LoginComponent } from './menus/login/login.component';
import { SettingsComponent } from './menus/settings/settings.component';
import { DMChat } from './models/Chats';
import { src_profile_picture, UserImgDirective } from './user-img/user-img.component';

const MOBILE_MAX_WIDTH = 768;
const connectivityInterval = 6000;
let _connectivityInterval: any = null;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LoginComponent,
    SettingsComponent,
    FriendsComponent,
    UserImgDirective,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  animations: [
    trigger('conectivityAnim', [
      transition(':enter', [
        style({ top: "-100px" }),
        animate('200ms 200ms ease-in', style({ top: "0" }))
      ]),
      transition(':leave', [
        animate('200ms ease-out', style({ top: "-100px" }))
      ])
    ]),
    trigger('fadeInOut', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('169ms ease-in', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('169ms ease-out', style({ opacity: 0 }))
      ])
    ]),
    trigger('menusFadeInOut', [
      /* When the 'login' state is true, do not fadeIn */
      transition('void => login', []),
      transition(':enter', [
        style({ opacity: 0 }),
        animate('169ms ease-out')
      ]),
      transition(':leave', [
        animate('169ms ease-in', style({ opacity: 0 }))
      ])
    ])
  ],
  encapsulation: ViewEncapsulation.None,
})
export class AppComponent implements OnInit, OnDestroy {
  connectivityError: string = "";
  menu = '';
  userLogged = true;
  mobileShowMain = false;
  showImageSrc = '';

  /** Two-way data binding for message input */
  msgText: string = '';

  dmChats: DMChat[] = [{
    /* Test real user */
    user: {
      id: 12,
      name: "bruno",
      status: "Los estados funcionan!",
    },
    last_message: 'Saludos cordiales'
  }];

  selectedChat?: DMChat = undefined;

  constructor(private swipeService: SwipeService) { }

  get isMobile(): boolean {
    return window.innerWidth < MOBILE_MAX_WIDTH;
  }

  @HostListener('touchstart', ['$event'])
  @HostListener('pointerdown', ['$event'])
  onTouchStart(event: TouchEvent | PointerEvent) {
    this.swipeService.handleTouchStart(event);
  }

  @HostListener('touchend', ['$event'])
  @HostListener('pointerup', ['$event'])
  onTouchEnd(event: TouchEvent | PointerEvent) {
    this.swipeService.handleTouchEnd(event);
  }

  @ViewChild('messageScroll') messageScroll!: ElementRef;
  private wheelListener: any;

  messageScrollTo(yto: number, smooth = false) {
    if (yto < 0) { yto = this.messageScroll.nativeElement.scrollHeight + yto + 1; }
    this.messageScroll.nativeElement.style.scrollBehavior = smooth ? "smooth" : "auto";
    this.messageScroll.nativeElement.scrollTop = yto;
  }

  @HostListener('document:keyup.esc', ['$event'])
  onGlobalEsc(event: KeyboardEvent) {
    if (this.showImageSrc) {
      this.showImageSrc = '';
    } else if (this.isMobile && this.mobileShowMain) {
      this.mobileShowMain = false;
    } else if (this.menu) {
      this.menu = '';
    }
  }

  ngOnInit() {
    this.override_window_properties();
    this.setupBackButtonHandlerMobile();

    /* Check for connectivity periodically */
    _connectivityInterval = setInterval(() => {
      invoke<string>('connectivity_status')
        .then((zilch) => {
          this.connectivityError = "";
        })
        .catch((error) => {
          this.connectivityError = error;
        })
    }, connectivityInterval);

    /* Read token from local storage */
    const userToken = localStorage.getItem(USER_TOKEN_IDX);
    if (!!userToken && setUserToken(userToken)) {
      /* Allow the user to use the application before validating the token */
      this.userLogged = (getUserData().id != 0);
      this.registerUser();
    } else {
      this.userLogged = false;
      this.menu = 'login';
    }

    /* Handle swipe for small devices */
    this.swipeService.swipe$.subscribe(direction => {
      if (direction == "left") {
        this.mobileShowMain = true;
      } else if (direction == "right") {
        this.mobileShowMain = false;
      }
    });
  }

  ngAfterViewInit() {
    /* Invert wheel input (again), because the CSS hotfix for .scrollfix is inverting it */
    const scrollEl = this.messageScroll.nativeElement;
    this.wheelListener = (event: WheelEvent) => {
      event.preventDefault();
      scrollEl.scrollTop -= event.deltaY;
    };
    scrollEl.addEventListener('wheel', this.wheelListener, { passive: false });
  }

  ngOnDestroy() {
    clearInterval(_connectivityInterval);
    if (this.messageScroll && this.wheelListener) {
      this.messageScroll.nativeElement.removeEventListener('wheel', this.wheelListener);
    }
  }

  registerUser() {
    invoke<boolean>('verify_token', {
      token: localStorage.getItem(USER_TOKEN_IDX) || ""
    })
      .then((forget) => {
        if (forget) {
          removeUserToken();
          toastWarn("Log in required");
        }
      })
      .catch(() => {
        /* Do not logout on error, it could just be the server down */
        toastError("Could not verify user token");
      })
      .finally(() => {
        this.userLogged = (getUserData().id != 0);
        if (!this.userLogged) { this.menu = 'login'; }
        else { this.menu = ''; }
      });
  }

  override_window_properties() {
    window.alert = (msg?: string) => {
      Modal.alert(msg || "", { title: '', kind: 'info', okLabel: 'OK' });
    };
    window.confirm = <any>null;
    window.prompt = <any>null;
  }

  setupBackButtonHandlerMobile() {
    window.addEventListener('tauri://back', (event) => {
      this.onGlobalEsc(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
  }

  /* Message functions */
  sendMessage() {
    if (!this.selectedChat) { return; }

    /* Prevent sending empty messages */
    const message_plain = this.msgText.toString().trim();
    if (message_plain.length == 0) { return; }

    this.spawnMessage(getUserData().name ?? '', this.msgText);
    this.msgText = '';
  }

  spawnMessage(username: string, message: string, date?: Date) {
    /* Prevent sending empty messages */
    const message_plain = message.toString().trim();
    if (message_plain.length == 0) { return; }

    /* Sanitize input */
    if (!username || username.length == 0) { return; }
    username = username.trim().toLowerCase();

    /* Prepare timestamp */
    const now = date ?? new Date();
    const str_time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`

    /* Build message */
    const html_message = document.createElement('div');
    html_message.classList.add('message');

    const html_message_icon = document.createElement('img');
    html_message_icon.className = 'icon';
    html_message_icon.alt = '';
    html_message_icon.src = src_profile_picture(username);
    html_message_icon.onerror = function (event) {
      html_message_icon.onerror = null;
      html_message_icon.src = USER_DEFAULT_PICTURE_URI;
    };
    html_message.appendChild(html_message_icon);

    const html_message_content = document.createElement('div');
    html_message_content.classList.add('message-content');

    const html_message_content_header = document.createElement('h2');
    html_message_content_header.innerHTML = `${username} <span>${str_time}</span>`;
    html_message_content.appendChild(html_message_content_header);

    const html_message_content_text = document.createElement('p');
    html_message_content_text.innerHTML = message;
    html_message_content.appendChild(html_message_content_text);

    html_message.appendChild(html_message_content);

    /* Get message container */
    const messageContainer = document.getElementById('messages-container');
    if (!messageContainer) { return; }

    /* Spawn message */
    messageContainer.appendChild(html_message);

    /* Scroll to bottom */
    this.messageScrollTo(0, true);

    /* Reset text field */
    this.msgText = '';
  }
}
