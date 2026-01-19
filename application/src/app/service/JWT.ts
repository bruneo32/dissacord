export function decodeJwt(token: string): any {
	try {
		const payloadBase64 = token.split('.')[1];
		const payloadJson = atob(payloadBase64);
		return JSON.parse(payloadJson);
	} catch (e) {
		return null;
	}
}
