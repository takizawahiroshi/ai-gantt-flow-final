
import React, { useState, useEffect } from 'react';
import { Task, TaskStatus, Priority, TaskType } from '../types';
import { AgentBadge } from './AgentBadge';
import { Play, CheckCircle, RefreshCw, AlertCircle, RotateCcw, FileText, Send, MessageSquare, Mail, Clock, TrendingUp, UserCheck, AlertTriangle, Download } from 'lucide-react';
import { format } from 'date-fns';
import { historyManager } from '../services/executionHistory';

interface TaskDetailPanelProps {
  task: Task | null;
  onUpdateTask: (updatedTask: Task) => void;
  onExecuteTask: (task: Task) => void;
  isExecuting: boolean;
  onViewOutput: () => void;
}

export const TaskDetailPanel: React.FC<TaskDetailPanelProps> = ({ 
  task, 
  onUpdateTask, 
  onExecuteTask, 
  isExecuting, 
  onViewOutput 
}) => {
  // Local state for Draft Editing
  const [draftReply, setDraftReply] = useState('');
  
  // 承認フロー状態
  const [needsApproval, setNeedsApproval] = useState(false);
  const [approvalReason, setApprovalReason] = useState('');

  useEffect(() => {
    if (task) {
        setDraftReply(task.output || '');
        
        // AI結果が出力された場合、重要度に応じて承認が必要か判定
        if (task.output && task.status === TaskStatus.COMPLETED) {
          const needsHumanReview = 
            task.priority === Priority.CRITICAL ||
            task.type === TaskType.COMMUNICATION_EMAIL ||
            task.type === TaskType.COMMUNICATION_SLACK ||
            task.title.includes('重要') ||
            task.title.includes('緊急');
          
          if (needsHumanReview && !task.humanApproved) {
            setNeedsApproval(true);
            setApprovalReason('重要度または影響範囲が大きいため、人による確認が必要です。');
          }
        }
    }
  }, [task]);

  if (!task) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-slate-500 p-8 text-center border-l border-slate-800 bg-slate-900">
        <div className="w-24 h-24 rounded-full bg-slate-800 mb-6 flex items-center justify-center animate-pulse">
          <span className="text-4xl">👈</span>
        </div>
        <h3 className="text-2xl font-semibold mb-3">タスクを選択</h3>
        <p className="text-lg leading-relaxed">ガントチャートのノードをクリックして詳細を表示し、AIエージェントを制御します。</p>
      </div>
    );
  }

  const handleSendReply = () => {
      // 実行履歴に追加
      historyManager.addExecution(
        task, 
        draftReply,
        5, // 実行時間（仮）
        70, // 効率化率
        15  // 短縮時間
      );

      // Mark task as completed with the final draft
      onUpdateTask({
          ...task,
          status: TaskStatus.COMPLETED,
          output: draftReply
      });
  };

  // 人による承認
  const handleApproval = (approved: boolean) => {
    setNeedsApproval(false);
    
    // 履歴更新
    const histories = historyManager.getHistories();
    const relatedHistory = histories.find(h => h.taskId === task.id);
    if (relatedHistory) {
      historyManager.updateHistory(relatedHistory.id, {
        humanApproved: approved,
        approvedBy: '人間 PM',
        approvedAt: new Date().toLocaleString('ja-JP')
      });
    }
    
    onUpdateTask({
      ...task,
      humanApproved: approved,
      status: approved ? TaskStatus.COMPLETED : TaskStatus.WAITING_REVIEW
    });
  };

  // CSVダウンロード（個別タスク）
  const handleDownloadTaskResult = () => {
    const csvContent = [
      ['項目', '内容'],
      ['タスクID', task.id],
      ['タスク名', task.title],
      ['実行日時', new Date().toLocaleString('ja-JP')],
      ['実行者', task.agentId === 'claude-1' ? 'Claude Code' : 'Gemini Pro'],
      ['実行結果', task.output || ''],
      ['ステータス', task.status],
      ['承認状態', task.humanApproved === true ? '承認済み' : task.humanApproved === false ? '差し戻し' : '未確認']
    ]
    .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
    .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `task-result-${task.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  // 効率化時間計算
  const calculateTimeSavings = (task: Task) => {
    const duration = new Date(task.endTime).getTime() - new Date(task.startTime).getTime();
    const durationMinutes = duration / (1000 * 60);
    
    let manualTime = durationMinutes;
    let efficiency = 0;

    // タスクタイプ別の効率化率
    switch (task.type) {
      case TaskType.COMMUNICATION_SLACK:
      case TaskType.COMMUNICATION_EMAIL:
        manualTime = durationMinutes * 3; // コミュニケーション: 3倍の時間がかかる
        efficiency = 70; // 70%効率化
        break;
      case TaskType.DEVELOPMENT:
        if (task.agentId === 'claude-1') {
          manualTime = durationMinutes * 2.5; // コーディング: 2.5倍の時間
          efficiency = 60; // 60%効率化
        } else {
          manualTime = durationMinutes * 2; // 分析・設計: 2倍の時間
          efficiency = 50; // 50%効率化
        }
        break;
    }

    return {
      manualTime: Math.round(manualTime),
      aiTime: Math.round(durationMinutes),
      savedTime: Math.round(manualTime - durationMinutes),
      efficiency
    };
  };

  const timeSavings = calculateTimeSavings(task);
  const isCommunication = task.type === TaskType.COMMUNICATION_SLACK || task.type === TaskType.COMMUNICATION_EMAIL;

  const statusColor = 
    task.status === TaskStatus.COMPLETED ? 'text-emerald-400' : 
    task.status === TaskStatus.IN_PROGRESS ? 'text-blue-400' : 
    task.status === TaskStatus.WAITING_REVIEW ? 'text-yellow-400' : 
    task.status === TaskStatus.FAILED ? 'text-red-400' : 'text-orange-400';

  const statusLabels: Record<TaskStatus, string> = {
    [TaskStatus.PENDING]: '未開始',
    [TaskStatus.IN_PROGRESS]: '進行中',
    [TaskStatus.WAITING_REVIEW]: '確認待ち',
    [TaskStatus.COMPLETED]: '完了',
    [TaskStatus.FAILED]: '失敗',
  };

  const priorityLabel = {
    [Priority.LOW]: '低',
    [Priority.MEDIUM]: '中',
    [Priority.HIGH]: '高',
    [Priority.CRITICAL]: '最高',
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 border-l border-slate-800 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="flex items-center justify-between mb-4">
           <span className="text-base font-mono text-slate-500 uppercase tracking-wider flex items-center gap-2">
               {task.type === TaskType.COMMUNICATION_SLACK && <MessageSquare className="w-5 h-5" />}
               {task.type === TaskType.COMMUNICATION_EMAIL && <Mail className="w-5 h-5" />}
               {isCommunication ? (task.type === TaskType.COMMUNICATION_SLACK ? 'Slack Message' : 'Email') : 'Development Task'}
           </span>
           <div className={`text-base font-bold px-4 py-2 rounded border ${statusColor} bg-opacity-10 border-opacity-20`}>
             {statusLabels[task.status]}
           </div>
        </div>
        
        <h2 className="text-2xl font-bold text-white leading-tight mb-5">{task.title}</h2>
        
        {/* 時間効率化表示 */}
        <div className="bg-slate-800/50 rounded-lg p-5 mb-5 border border-slate-700">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-green-400" />
            <span className="text-base font-semibold text-slate-300">時間効率化分析</span>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-sm text-slate-500 mb-2">手作業時間</div>
              <div className="text-xl font-bold text-red-400">{timeSavings.manualTime}分</div>
            </div>
            <div>
              <div className="text-sm text-slate-500 mb-2">AI実行時間</div>
              <div className="text-xl font-bold text-blue-400">{timeSavings.aiTime}分</div>
            </div>
            <div>
              <div className="text-sm text-slate-500 mb-2">短縮時間</div>
              <div className="text-xl font-bold text-green-400">-{timeSavings.savedTime}分</div>
            </div>
          </div>
          <div className="mt-4 bg-slate-700 rounded-full h-3">
            <div 
              className="bg-gradient-to-r from-green-500 to-emerald-400 h-3 rounded-full transition-all duration-1000"
              style={{ width: `${timeSavings.efficiency}%` }}
            ></div>
          </div>
          <div className="text-center mt-3 text-base text-slate-400">
            効率化率: <span className="text-green-400 font-bold text-lg">{timeSavings.efficiency}%</span>
          </div>
        </div>

        {/* 承認フロー */}
        {needsApproval && (
          <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-5 mb-5">
            <div className="flex items-center gap-2 mb-3">
              <UserCheck className="w-5 h-5 text-yellow-400" />
              <span className="text-base font-semibold text-yellow-400">人による確認が必要</span>
            </div>
            <p className="text-sm text-yellow-200 mb-4 leading-relaxed">{approvalReason}</p>
            <div className="flex gap-3">
              <button 
                onClick={() => handleApproval(true)}
                className="flex-1 py-3 bg-green-600 hover:bg-green-500 text-white text-base font-medium rounded transition-colors"
              >
                承認する
              </button>
              <button 
                onClick={() => handleApproval(false)}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-base font-medium rounded transition-colors"
              >
                差し戻し
              </button>
            </div>
          </div>
        )}
        
        {/* Action Buttons */}
        <div>
          {task.status === TaskStatus.COMPLETED ? (
             <div className="space-y-3">
               <button 
                  onClick={onViewOutput}
                  className="w-full py-4 rounded-lg font-semibold shadow-lg flex items-center justify-center gap-2 transition-all bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20 text-base"
               >
                 <FileText className="w-5 h-5" /> {isCommunication ? '送信済み内容を確認' : '成果物を確認'}
               </button>
               <button 
                  onClick={handleDownloadTaskResult}
                  className="w-full py-3 rounded-lg font-medium shadow-lg flex items-center justify-center gap-2 transition-all bg-blue-600 hover:bg-blue-500 text-white text-base"
               >
                 <Download className="w-4 h-4" /> 結果をCSVでダウンロード
               </button>
             </div>
          ) : isCommunication ? (
             <div className="flex flex-col gap-3">
                 {/* Draft Button / State */}
                 {task.output ? (
                    <button 
                        onClick={handleSendReply}
                        className="w-full py-4 rounded-lg font-bold shadow-lg flex items-center justify-center gap-2 transition-all bg-blue-600 hover:bg-blue-500 text-white text-base"
                    >
                        <Send className="w-5 h-5" /> 返信を送信 (完了)
                    </button>
                 ) : (
                    <button 
                        onClick={() => onExecuteTask(task)}
                        disabled={isExecuting}
                        className={`w-full py-4 rounded-lg font-semibold shadow-lg flex items-center justify-center gap-2 transition-all text-base
                        ${isExecuting
                            ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white'
                        }
                        `}
                    >
                        {isExecuting ? (
                            <><RefreshCw className="animate-spin w-5 h-5" /> 返信案を生成中...</>
                        ) : (
                            <><SparklesIcon /> 返信案をAIで作成</>
                        )}
                    </button>
                 )}
             </div>
          ) : (
             <button 
                onClick={() => onExecuteTask(task)}
                disabled={isExecuting}
                className={`w-full py-4 rounded-lg font-semibold shadow-lg flex items-center justify-center gap-2 transition-all text-base
                  ${isExecuting
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/20'
                  }
                `}
             >
                {isExecuting ? (
                   <><RefreshCw className="animate-spin w-5 h-5" /> AI実行中...</>
                ) : (
                   <><Play className="w-5 h-5 fill-current" /> タスクを実行 (AI)</>
                )}
             </button>
          )}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
        
        {/* Communication View: Incoming Message */}
        {isCommunication && task.messageContext && (
            <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6 space-y-4">
                <div className="flex items-center gap-4 border-b border-slate-700 pb-4">
                    <div className="w-14 h-14 rounded-full bg-slate-600 flex items-center justify-center text-2xl select-none">
                        {task.messageContext.avatar || '👤'}
                    </div>
                    <div className="flex-1">
                        <div className="font-bold text-lg text-white flex justify-between">
                            {task.messageContext.sender}
                            <span className="text-base font-normal text-slate-500">{task.messageContext.timestamp}</span>
                        </div>
                        <div className="text-base text-slate-400 capitalize">{task.messageContext.platform}</div>
                    </div>
                </div>
                <div className="text-lg text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {task.messageContext.content}
                </div>
            </div>
        )}

        {/* 基本情報（簡素化） */}
        <div className="grid grid-cols-[140px_1fr] gap-y-6 text-lg">
          <span className="font-mono text-slate-400 pt-2">期間</span>
          <div className="text-slate-200 font-mono pt-1 text-lg">
              {format(new Date(task.startTime), 'MM/dd HH:mm')} - {format(new Date(task.endTime), 'HH:mm')}
          </div>

          <span className="font-mono text-slate-400">優先度</span>
          <div className="text-slate-200 font-medium flex items-center gap-3 pt-1 text-lg">
              <span className={`w-4 h-4 rounded-full ${task.priority === Priority.HIGH || task.priority === Priority.CRITICAL ? 'bg-red-500' : 'bg-yellow-500'}`}></span>
              {priorityLabel[task.priority]} ({task.priority})
          </div>

          <span className="font-mono text-slate-400">担当</span>
          <div className="pt-1">
              <AgentBadge agentId={task.agentId} />
          </div>
        </div>

        {/* Drafting Area for Communication */}
        {isCommunication && (
             <div className="space-y-4 mt-6">
                 <h3 className="text-lg font-bold text-slate-300 uppercase tracking-wide flex items-center gap-2">
                     <MessageSquare className="w-6 h-6" /> 返信案 (Draft)
                 </h3>
                 <textarea 
                    className="w-full h-60 bg-slate-950 border border-slate-700 rounded-lg p-5 text-lg text-slate-200 focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono leading-relaxed shadow-inner"
                    value={draftReply}
                    onChange={(e) => {
                        setDraftReply(e.target.value);
                        // Update parent state temporarily to allow switching tasks without losing draft
                        onUpdateTask({...task, output: e.target.value}); 
                    }}
                    placeholder="AIで生成するか、ここに直接入力してください..."
                 />
             </div>
        )}

        {/* Output / Logs Preview for Dev Tasks */}
        {!isCommunication && task.output && (
          <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden group cursor-pointer" onClick={onViewOutput}>
            <div className="bg-slate-900 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="w-4 h-4 rounded-full bg-emerald-500 animate-pulse"></div>
                 <span className="text-base font-mono text-emerald-400">実行ログ</span>
              </div>
              <span className="text-sm text-slate-500 group-hover:text-white transition-colors">クリックで拡大</span>
            </div>
            <div className="p-5 font-mono text-base text-slate-400 whitespace-pre-wrap h-40 overflow-hidden relative">
              {task.output}
              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950 to-transparent"></div>
            </div>
          </div>
        )}

         <div className="pt-8 pb-4 flex items-center justify-center">
            <button 
                onClick={() => onUpdateTask({...task, status: TaskStatus.PENDING, output: undefined, humanApproved: undefined})}
                className="text-base text-slate-600 hover:text-red-400 flex items-center gap-2 transition-colors"
            >
                <RotateCcw className="w-5 h-5" /> ステータスをリセット (Rollback)
            </button>
         </div>

      </div>
    </div>
  );
};

const SparklesIcon = () => (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
    </svg>
);
