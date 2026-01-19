import { Directive, HostListener, Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'any' })
export class SwipeService {
	private swipeSubject = new Subject<'left' | 'right' | 'up' | 'down'>();
	private touchStartX = 0;
	private touchStartY = 0;
	private readonly minDistance = 30;
	private readonly axisRatio = 0.3; /* Allows 30% of perpendicular movement relative to main axis */

	swipe$ = this.swipeSubject.asObservable();

	handleTouchStart(event: TouchEvent | PointerEvent) {
		if (this.isTouchEvent(event)) {
			this.touchStartX = event.touches[0].clientX;
			this.touchStartY = event.touches[0].clientY;
		} else {
			this.touchStartX = event.clientX;
			this.touchStartY = event.clientY;
		}
	}

	handleTouchEnd(event: TouchEvent | PointerEvent) {
		let clientX: number, clientY: number;

		if (this.isTouchEvent(event)) {
			if (!event.changedTouches.length) return;
			clientX = event.changedTouches[0].clientX;
			clientY = event.changedTouches[0].clientY;
		} else {
			clientX = event.clientX;
			clientY = event.clientY;
		}

		const deltaX = clientX - this.touchStartX;
		const deltaY = clientY - this.touchStartY;

		const absDeltaX = Math.abs(deltaX);
		const absDeltaY = Math.abs(deltaY);

		// Check horizontal swipe with ratio-based perpendicular constraint
		if (absDeltaX >= this.minDistance && absDeltaY <= absDeltaX * this.axisRatio) {
			this.swipeSubject.next(deltaX > 0 ? 'right' : 'left');
		}
		// Check vertical swipe with ratio-based perpendicular constraint
		else if (absDeltaY >= this.minDistance && absDeltaX <= absDeltaY * this.axisRatio) {
			this.swipeSubject.next(deltaY > 0 ? 'down' : 'up');
		}
	}

	private isTouchEvent(event: any): event is TouchEvent {
		return event.type.startsWith('touch');
	}
}
