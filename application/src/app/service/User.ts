import { PublicUser } from "../models/User";
import { decodeJwt } from "./JWT";

let user_token: string = '';

/**
 * Only contains the user ID and username
 */
const user_data: PublicUser = {
	id: 0,
	name: '',
};

export const USER_DEFAULT_PICTURE_URI = "assets/images/default-icon-user.webp";

export const USER_TOKEN_IDX = 'dissacord/user_token';

export function setUserTokenAndSave(token: string): boolean {
	/* Save token */
	if (!setUserToken(token)) { return false; }
	localStorage.setItem(USER_TOKEN_IDX, token);
	return true;
}

export function setUserToken(token: string): boolean {
	user_token = token;

	/* Extract user data */
	const user = decodeJwt(token);
	if (!user) { return false; }

	user_data.id = user.id;
	user_data.name = user.username;

	return true;
}

export function getUserData(): PublicUser {
	return user_data;
}

export function removeUserToken() {
	user_token = '';

	user_data.id = 0;
	user_data.name = '';

	localStorage.removeItem(USER_TOKEN_IDX);
}
