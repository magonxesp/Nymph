import type { UserId } from "../chat/user-id.js"
import type { GroupMessage } from "../chat/group.js"
import type { ChatMedia } from "../chat/response.js"

export type MessageMention = {
	userId: UserId
	text: string
}

export type OutgoingMessage = {
	text: string
	media: ChatMedia[]
	mentions?: MessageMention[]
	replyToMessageId?: string
}

export type SentMessage = {
	message: GroupMessage
	isText: boolean
	isSticker?: boolean
}
