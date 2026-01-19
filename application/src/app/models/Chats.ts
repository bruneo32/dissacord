import { PublicUser } from "./User"

export interface DMChat {
	user: PublicUser
	last_message?: string
}
