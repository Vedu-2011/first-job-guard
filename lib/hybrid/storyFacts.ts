import { mergeTasks, tasksFromWords } from "@/lib/rules/taskWords";
import type { Task } from "@/lib/schema";
import type { StoryRead } from "./schema";

export interface StoryTasks {
  /** Tasks code can check: the ones the reader picked, plus the ones code found in its "other work" words. */
  tasks: Task[];
  /** Work that matches no rule. */
  other: string[];
}

export function storyTasks(read: Pick<StoryRead, "tasks" | "other_tasks">): StoryTasks {
  return {
    tasks: mergeTasks(read.tasks, read.other_tasks.join("; ")),
    other: read.other_tasks.filter((x) => tasksFromWords(x).length === 0),
  };
}

/** True when the story gave nothing the rules can check. */
export function nothingToCheck(read: StoryRead): boolean {
  return read.shifts.length === 0 && read.week_hours === null && storyTasks(read).tasks.length === 0;
}
