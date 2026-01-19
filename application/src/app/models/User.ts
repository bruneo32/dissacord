export interface User {
	id: number;
	name: string;
	status: string;
};

export interface FullUser extends User {
	/* Private data */
	email: string;
};

export type PublicUser = Partial<User>;
export type PrivateUser = Partial<FullUser>;
