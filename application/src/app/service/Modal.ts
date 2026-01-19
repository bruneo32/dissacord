import {
	message as tauri_message,
	confirm as tauri_confirm,
	open as tauri_open,
	save as tauri_save,
	ask as tauri_ask,
} from '@tauri-apps/plugin-dialog';

export namespace Modal {
	export const alert = tauri_message;
	export const confirm = tauri_confirm;
	export const ask = tauri_ask;
	export const open = tauri_open;
	export const save = tauri_save;
}
