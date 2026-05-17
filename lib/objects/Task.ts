export type TimerState = 'idle' | 'running';

export class Task {
  id: string;
  text: string;
  isCompleted: boolean;
  completedAt: Date | null;
  parentId: string | null;
  projectId: string | null;
  deadline: Date | null;
  timeSpent: number; // in seconds
  timerState: TimerState;
  lastStartedAt: number | null; // timestamp
  order: number;

  constructor(data: {
    id: string;
    text: string;
    isCompleted: boolean;
    completedAt: Date | null;
    parentId: string | null;
    projectId: string | null;
    deadline: Date | null;
    timeSpent: number;
    timerState: TimerState;
    lastStartedAt: number | null;
    order: number;
  }) {
    this.id = data.id;
    this.text = data.text;
    this.isCompleted = data.isCompleted;
    this.completedAt = data.completedAt;
    this.parentId = data.parentId;
    this.projectId = data.projectId;
    this.deadline = data.deadline;
    this.timeSpent = data.timeSpent;
    this.timerState = data.timerState;
    this.lastStartedAt = data.lastStartedAt;
    this.order = data.order;
  }

  static fromJSON(json: Record<string, any>): Task {
    return new Task({
      id: json.id,
      text: json.text,
      isCompleted: json.isCompleted,
      completedAt: json.completedAt ? new Date(json.completedAt) : null,
      parentId: json.parentId || null,
      projectId: json.projectId || null,
      deadline: json.deadline ? new Date(json.deadline) : null,
      timeSpent: json.timeSpent || 0,
      timerState: json.timerState || 'idle',
      lastStartedAt: json.lastStartedAt || null,
      order: json.order || 0,
    });
  }

  toJSON() {
    return {
      id: this.id,
      text: this.text,
      isCompleted: this.isCompleted,
      completedAt: this.completedAt?.getTime() || null,
      parentId: this.parentId,
      projectId: this.projectId,
      deadline: this.deadline?.toISOString() || null,
      timeSpent: this.timeSpent,
      timerState: this.timerState,
      lastStartedAt: this.lastStartedAt,
      order: this.order,
    };
  }

  getCurrentTimeSpent(): number {
    if (this.timerState === 'running' && this.lastStartedAt) {
      const now = Date.now();
      return this.timeSpent + Math.floor((now - this.lastStartedAt) / 1000);
    }
    return this.timeSpent;
  }
}
