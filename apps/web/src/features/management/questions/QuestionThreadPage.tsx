/**
 * `/management/:contestId/questions/:threadId` is the jury inbox with that thread open. The
 * route keeps its own module, but it resolves to the very same component as the list route, so
 * moving between threads re-renders the inbox instead of remounting it.
 */
export { QuestionsPage as QuestionThreadPage } from "@/features/management/questions/QuestionsPage";
