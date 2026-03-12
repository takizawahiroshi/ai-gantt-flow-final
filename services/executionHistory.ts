
import { Task, TaskType } from '../types';

// 実行履歴データ型
export interface ExecutionHistory {
  id: string;
  taskId: string;
  taskTitle: string;
  taskType: TaskType;
  executedAt: string;
  executionTime: number; // 実行時間（分）
  who: string; // 誰が（実行したエージェント）
  what: string; // 何を（タスク内容）
  when: string; // いつ（実行時刻）
  where: string; // どこで（プラットフォーム）
  why: string; // なぜ（目的・背景）
  how: string; // どのように（実行方法）
  result: string; // 結果
  status: 'success' | 'failed' | 'pending_approval';
  efficiency: number; // 効率化率
  timeSaved: number; // 短縮時間
  humanApproved?: boolean;
  approvedBy?: string;
  approvedAt?: string;
  tags: string[];
}

// 履歴ストレージクラス
class ExecutionHistoryManager {
  private static instance: ExecutionHistoryManager;
  private histories: ExecutionHistory[] = [];

  private constructor() {
    // ローカルストレージから履歴を読み込み
    this.loadFromStorage();
  }

  static getInstance(): ExecutionHistoryManager {
    if (!ExecutionHistoryManager.instance) {
      ExecutionHistoryManager.instance = new ExecutionHistoryManager();
    }
    return ExecutionHistoryManager.instance;
  }

  // 履歴追加
  addExecution(task: Task, result: string, executionTime: number, efficiency: number, timeSaved: number): ExecutionHistory {
    const history: ExecutionHistory = {
      id: `exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      taskId: task.id,
      taskTitle: task.title,
      taskType: task.type,
      executedAt: new Date().toISOString(),
      executionTime,
      who: this.getAgentName(task.agentId),
      what: task.title,
      when: new Date().toLocaleString('ja-JP', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit',
        hour: '2-digit', 
        minute: '2-digit',
        timeZone: 'Asia/Tokyo'
      }),
      where: this.getPlatform(task.type),
      why: task.description || '効率化のため',
      how: this.getExecutionMethod(task),
      result: result,
      status: this.getInitialStatus(task),
      efficiency,
      timeSaved,
      humanApproved: task.humanApproved,
      tags: this.generateTags(task)
    };

    this.histories.unshift(history); // 新しいものを先頭に
    this.saveToStorage();
    return history;
  }

  // 履歴取得
  getHistories(): ExecutionHistory[] {
    return [...this.histories];
  }

  // 履歴更新（承認状態など）
  updateHistory(id: string, updates: Partial<ExecutionHistory>): void {
    const index = this.histories.findIndex(h => h.id === id);
    if (index !== -1) {
      this.histories[index] = { ...this.histories[index], ...updates };
      this.saveToStorage();
    }
  }

  // CSVダウンロード
  downloadAsCSV(): void {
    const headers = [
      'ID', '実行日時', 'タスク名', 'タイプ', '実行者', '実行時間(分)', 
      '効率化率(%)', '短縮時間(分)', 'ステータス', '承認者', '承認日時',
      '誰が', '何を', 'いつ', 'どこで', 'なぜ', 'どのように', '結果'
    ];

    const csvData = this.histories.map(h => [
      h.id,
      h.when,
      h.taskTitle,
      this.getTypeLabel(h.taskType),
      h.who,
      h.executionTime,
      h.efficiency,
      h.timeSaved,
      this.getStatusLabel(h.status),
      h.approvedBy || '',
      h.approvedAt || '',
      h.who,
      h.what,
      h.when,
      h.where,
      h.why,
      h.how,
      h.result
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ai-gantt-execution-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  // JSONダウンロード（詳細データ）
  downloadAsJSON(): void {
    const jsonData = {
      exportedAt: new Date().toISOString(),
      totalExecutions: this.histories.length,
      avgEfficiency: this.getAverageEfficiency(),
      totalTimeSaved: this.getTotalTimeSaved(),
      histories: this.histories
    };

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { 
      type: 'application/json;charset=utf-8;' 
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ai-gantt-detailed-history-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  // 統計情報取得
  getStatistics() {
    return {
      totalExecutions: this.histories.length,
      successfulExecutions: this.histories.filter(h => h.status === 'success').length,
      averageEfficiency: this.getAverageEfficiency(),
      totalTimeSaved: this.getTotalTimeSaved(),
      mostUsedAgent: this.getMostUsedAgent(),
      executionsByType: this.getExecutionsByType()
    };
  }

  private getAgentName(agentId: string): string {
    const agents: Record<string, string> = {
      'gemini-1': 'Gemini Pro',
      'claude-1': 'Claude Code',
      'human-1': '人間 PM'
    };
    return agents[agentId] || 'Unknown Agent';
  }

  private getPlatform(taskType: TaskType): string {
    switch (taskType) {
      case TaskType.COMMUNICATION_SLACK: return 'Slack';
      case TaskType.COMMUNICATION_EMAIL: return 'Gmail';
      case TaskType.DEVELOPMENT: return 'Development Environment';
      default: return 'システム';
    }
  }

  private getExecutionMethod(task: Task): string {
    switch (task.type) {
      case TaskType.COMMUNICATION_SLACK:
      case TaskType.COMMUNICATION_EMAIL:
        return 'AI自動返信生成';
      case TaskType.DEVELOPMENT:
        return task.agentId === 'claude-1' ? 'AIコード生成' : 'AI分析・設計';
      default:
        return 'AI自動実行';
    }
  }

  private getInitialStatus(task: Task): 'success' | 'failed' | 'pending_approval' {
    if (task.humanApproved === false) return 'pending_approval';
    if (task.output && task.output.includes('失敗') || task.output.includes('エラー')) return 'failed';
    return 'success';
  }

  private generateTags(task: Task): string[] {
    const tags = [];
    
    if (task.priority === 'Critical') tags.push('緊急');
    if (task.priority === 'High') tags.push('高優先度');
    if (task.type === TaskType.COMMUNICATION_SLACK) tags.push('Slack', 'コミュニケーション');
    if (task.type === TaskType.COMMUNICATION_EMAIL) tags.push('Email', 'コミュニケーション');
    if (task.type === TaskType.DEVELOPMENT) tags.push('開発', 'コーディング');
    if (task.agentId === 'claude-1') tags.push('Claude');
    if (task.agentId === 'gemini-1') tags.push('Gemini');
    
    return tags;
  }

  private getTypeLabel(type: TaskType): string {
    switch (type) {
      case TaskType.COMMUNICATION_SLACK: return 'Slack';
      case TaskType.COMMUNICATION_EMAIL: return 'Email';
      case TaskType.DEVELOPMENT: return '開発';
      default: return 'その他';
    }
  }

  private getStatusLabel(status: string): string {
    switch (status) {
      case 'success': return '成功';
      case 'failed': return '失敗';
      case 'pending_approval': return '承認待ち';
      default: return status;
    }
  }

  private getAverageEfficiency(): number {
    if (this.histories.length === 0) return 0;
    const total = this.histories.reduce((sum, h) => sum + h.efficiency, 0);
    return Math.round(total / this.histories.length);
  }

  private getTotalTimeSaved(): number {
    return this.histories.reduce((sum, h) => sum + h.timeSaved, 0);
  }

  private getMostUsedAgent(): string {
    const agentCounts = this.histories.reduce((acc, h) => {
      acc[h.who] = (acc[h.who] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return Object.entries(agentCounts)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || 'なし';
  }

  private getExecutionsByType(): Record<string, number> {
    return this.histories.reduce((acc, h) => {
      const type = this.getTypeLabel(h.taskType);
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  private saveToStorage(): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ai-gantt-execution-history', JSON.stringify(this.histories));
    }
  }

  private loadFromStorage(): void {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('ai-gantt-execution-history');
      if (stored) {
        try {
          this.histories = JSON.parse(stored);
        } catch (error) {
          console.error('履歴データの読み込みに失敗:', error);
          this.histories = [];
        }
      }
    }
  }
}

// シングルトンインスタンス
export const historyManager = ExecutionHistoryManager.getInstance();
