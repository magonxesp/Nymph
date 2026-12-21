import { tool } from "langchain"
import { z } from "zod"
import { UserId } from "../chat/user-id.js"
import { ChatId } from "../chat/id.js"
import { getConfiguredChat } from "../chat/configuration.js"
import { log } from "../logging.js"
import { taskRepository } from "./repository.js"
import { Task, TaskId } from "./task.js"
import { taskStatusSchema } from "./status.js"
import { runDelegatedTask } from "./delegate.js"

function taskResult(task: Task) {
	return {
		taskId: task.taskId.value,
		chatType: task.chatType,
		requesterId: task.requesterId,
		status: task.status,
		prompt: task.prompt,
		agent: task.agent,
		result: task.result,
		error: task.error,
		createdAt: task.createdAt.toISOString(),
		updatedAt: task.updatedAt.toISOString()
	}
}

export const getTask = tool(
	async ({ taskId }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const task = await taskRepository.find(new ChatId(chat.id, chat.platform), new TaskId(taskId))

			if (task === undefined) {
				return { error: "Task not found in this chat." }
			}

			return { task: taskResult(task) }
		} catch (error) {
			log.warn({ error, tool: "get_task" }, "Task tool failed")
			return { error: "Task lookup failed." }
		}
	},
	{
		name: "get_task",
		description: "Get current chat task status and result.",
		schema: z
			.object({
				taskId: z
					.string()
					.regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
					.describe("Known task UUID")
			})
			.strict()
	}
)

export const listTasks = tool(
	async ({ status }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const tasks = await taskRepository.listByStatus(new ChatId(chat.id, chat.platform), status)
			return { tasks: tasks.map(taskResult) }
		} catch (error) {
			log.warn({ error, tool: "list_tasks" }, "Task tool failed")
			return { error: "Task listing failed." }
		}
	},
	{
		name: "list_tasks",
		description: "List current chat tasks by status.",
		schema: z.object({ status: taskStatusSchema.describe("Exact status") }).strict()
	}
)

export const delegateTask = tool(
	async ({ prompt }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const userId = UserId.fromUnknown(runtime.configurable?.requesterId)

			const task = Task.create(new ChatId(chat.id, chat.platform), userId, prompt, chat.type)
			const saved = await taskRepository.insert(task)

			void runDelegatedTask(saved).catch((error: unknown) => {
				log.error({ error, taskId: saved.taskId.value }, "Delegated task execution failed")
			})

			return { taskId: saved.taskId.value, status: saved.status }
		} catch (error) {
			log.warn({ error, tool: "delegate_task" }, "Task delegation failed")
			return { error: "Task delegation failed." }
		}
	},
	{
		name: "delegate_task",
		description: "Start a background task and deliver its result to this chat.",
		schema: z.object({ prompt: z.string().trim().min(1).describe("Self-contained assignment") }).strict()
	}
)

export const taskTools = [getTask, listTasks, delegateTask]
