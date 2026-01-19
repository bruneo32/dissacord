import {
	isPermissionGranted,
	Options,
	requestPermission,
	sendNotification
} from '@tauri-apps/plugin-notification';

enum PermState {
	Default = 0,
	Granted,
	Denied,
}

let permission = PermState.Default;

/**
 * Send a system notification
 * @param options Notification options from `@tauri-apps/plugin-notification`
 * @example
 * ```
 * notify("Hello!");
 * ```
 * ```
 * notify({ title: "Hello", body: "World!", icon: "icon.png" })
 * ```
 */
export async function notify(options: Options | string): Promise<void> {
	if (permission == PermState.Denied) { return; }

	/* Try to get permission the first time */
	if (permission == PermState.Default) {
		/* Check if permission has been granted by system */
		if (await isPermissionGranted()) {
			permission = PermState.Granted;
		}

		/* Request permission, please */
		if (await requestPermission() == 'granted') {
			permission = PermState.Granted;
		} else {
			permission = PermState.Denied;
			return;
		}
	}

	sendNotification(options);
}
