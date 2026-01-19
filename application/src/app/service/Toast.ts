function maketoast(msg: string, color: string) {
	const toast = document.createElement('div');
	toast.classList.add('toast');
	toast.style.backgroundColor = color;
	toast.innerHTML = msg;
	document.body.appendChild(toast);

	/* Remove the toast after 3.4 seconds */
	setTimeout(
		() => { toast.remove() },
		3400 /* (.toast->animation-duration = 3s) + (transition=0.2s) + (transition=0.2s) */
	);
}

export function toastInfo(msg: string) {
	maketoast(msg, 'var(--info)');
}
export function toastWarn(msg: string) {
	maketoast(msg, 'var(--warning)');
}
export function toastError(msg: string) {
	maketoast(msg, 'var(--error)');
}
export function toastSuccess(msg: string) {
	maketoast(msg, 'var(--success)');
}
