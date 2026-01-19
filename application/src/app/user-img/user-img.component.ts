import { Directive, ElementRef, HostListener, Input } from "@angular/core";
import { USER_DEFAULT_PICTURE_URI } from "../service/User";
import { Server } from "../service/Server";

@Directive({
  selector: 'img[src-username]',
})
export class UserImgDirective {
  @Input('src-username') username?: string;

  constructor(private el: ElementRef<HTMLImageElement>) { }

  ngOnChanges() {
    this.el.nativeElement.src = src_profile_picture(this.username);
  }

  @HostListener('error', ['$event'])
  onError(event: Event) {
    this.el.nativeElement.src = USER_DEFAULT_PICTURE_URI;
  }
}

export function src_profile_picture(username?: string): string {
  /* Sanitize input */
  const uname = (username ?? '').trim().toLowerCase();

  return (!uname)
    ? USER_DEFAULT_PICTURE_URI
    : (Server.PICTURE_URL + uname);
}
