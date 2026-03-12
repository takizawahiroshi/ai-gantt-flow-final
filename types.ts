
export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  WAITING_REVIEW = 'WAITING_REVIEW', // New status for Draft Review
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum Priority {
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
  CRITICAL = 'Critical',
}

export enum TaskType {
  DEVELOPMENT = 'DEVELOPMENT',
  COMMUNICATION_SLACK = 'COMMUNICATION_SLACK',
  COMMUNICATION_EMAIL = 'COMMUNICATION_EMAIL'
}

export interface MessageContext {
  sender: string;
  avatar?: string;
  content: string;
  timestamp: string;
  platform: 'slack' | 'email';
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  avatar: string; // Emoji or URL
  model: string;
}

export interface Task {
  id: string;
  type: TaskType; // New field to distinguish task types
  title: string;
  description: string; // Detailed text
  yamlConfig: string; // Representing the 'YAML' field in screenshot
  startTime: string; // ISO string
  endTime: string; // ISO string
  priority: Priority;
  status: TaskStatus;
  agentId: string;
  dependencies: string[]; // IDs of tasks that must complete before this one
  output?: string; // Result of AI execution or Draft Reply
  messageContext?: MessageContext; // For communication tasks
  humanApproved?: boolean; // 人による承認状態
  manualTimeEstimate?: number; // 手作業予想時間（分）
  actualExecutionTime?: number; // 実際の実行時間（分）
  titleLines?: string[]; // 改行対応のタイトル分割
}

export interface GanttMetrics {
  total: number;
  completed: number;
  efficiency: number;
}
