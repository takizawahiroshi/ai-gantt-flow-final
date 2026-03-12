
import React, { useState, useEffect, useRef } from 'react';
import { GanttChart } from './components/GanttChart';
import { TaskDetailPanel } from './components/TaskDetailPanel';
import { OutputViewer } from './components/OutputViewer';
import { ExecutionHistoryViewer } from './components/ExecutionHistoryViewer';
import { Task, TaskStatus, TaskType } from './types';
import { generateInitialTasks, executeTaskAI, fetchMockMessages } from './services/geminiService';
import { connectGoogleCalendar, externalIntegrations, ExternalIntegration } from './services/integrationService';
import { historyManager } from './services/executionHistory';
import { 
  Activity, Sparkles, Command, Calendar, Maximize2, BarChart3, FileText, X, Upload, 
  MessageSquare, CloudDownload, History, Settings, Link, Download 
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const App: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [isOutputViewerOpen, setIsOutputViewerOpen] = useState(false);
  const [isHistoryViewerOpen, setIsHistoryViewerOpen] = useState(false);
  
  // Modal State
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);
  const [isIntegrationsModalOpen, setIsIntegrationsModalOpen] = useState(false);
  const [dailyReport, setDailyReport] = useState('');
  const [calendarEvents, setCalendarEvents] = useState('');
  const [integrations, setIntegrations] = useState<ExternalIntegration[]>(externalIntegrations);

  // ドラッグアンドドロップ状態
  const [isDragOver, setIsDragOver] = useState(false);

  // Ref to access the latest tasks state inside async callbacks
  const tasksRef = useRef<Task[]>(tasks);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const activeTask = tasks.find(t => t.id === activeTaskId) || null;

  // 本番Googleカレンダー連携
  const handleConnectGoogleCalendar = async () => {
    try {
      setIsLoading(true);
      const events = await connectGoogleCalendar();
      
      const calendarText = events.map(event => 
        `${event.start.slice(11, 16)} - ${event.end.slice(11, 16)}: ${event.summary}${event.location ? ` (${event.location})` : ''}`
      ).join('\n');
      
      setCalendarEvents(calendarText);
      
      // 連携状態更新
      setIntegrations(prev => prev.map(integration => 
        integration.name === 'Google Calendar' 
          ? { ...integration, connected: true }
          : integration
      ));
    } catch (error) {
      console.error('Googleカレンダー連携エラー:', error);
      // フォールバック
      const mockEvents = [
        "09:30 - 10:00: 朝会 (Google Meet)",
        "11:00 - 12:00: UXチームとデザインレビュー",
        "14:30 - 15:00: PMと同期ミーティング",
        "16:00 - 17:00: 開発チーム振り返り"
      ].join('\n');
      setCalendarEvents(mockEvents);
    } finally {
      setIsLoading(false);
    }
  };

  // 外部ツール連携
  const handleExternalIntegration = async (integration: ExternalIntegration) => {
    try {
      await integration.connect();
      setIntegrations(prev => prev.map(item => 
        item.name === integration.name 
          ? { ...item, connected: true }
          : item
      ));
      console.log(`${integration.name} に正常に連携されました`);
    } catch (error) {
      console.error(`${integration.name} 連携エラー:`, error);
    }
  };
  
  // ドラッグアンドドロップハンドラー
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    files.forEach((file) => {
      if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.csv') || file.name.endsWith('.md')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target?.result as string;
          setDailyReport((prev) => {
            const header = `\n--- 取り込みファイル: ${file.name} ---\n`;
            return prev ? `${prev}${header}${content}` : `${content}`;
          });
        };
        reader.readAsText(file, 'UTF-8');
      }
    });
  };
  
  const handleFetchMessages = async () => {
      setIsLoading(true);
      const lastTaskEnd = tasks.length > 0 ? new Date(tasks[tasks.length - 1].endTime) : new Date();
      const newMessages = await fetchMockMessages(lastTaskEnd);
      
      setTasks(prev => [...prev, ...newMessages]);
      if (newMessages.length > 0) {
          setActiveTaskId(newMessages[0].id);
      }
      setIsLoading(false);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setDailyReport((prev) => {
        const header = `\n--- 取り込みファイル: ${file.name} ---\n`;
        return prev ? `${prev}${header}${content}` : `${content}`;
      });
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  };

  const handleGenerateTasks = async () => {
    setIsGenModalOpen(false);
    setIsLoading(true);
    const newTasks = await generateInitialTasks(dailyReport, calendarEvents);
    setTasks(newTasks);
    if (newTasks.length > 0) {
        setActiveTaskId(newTasks[0].id);
    }
    setIsLoading(false);
    setDailyReport('');
    setCalendarEvents('');
  };

  const handleTaskClick = (task: Task) => {
    setActiveTaskId(task.id);
  };

  const handleUpdateTask = (updatedTask: Task) => {
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
  };

  const handleExecuteTask = async (taskToRun: Task) => {
    if (taskToRun.status === TaskStatus.IN_PROGRESS || taskToRun.status === TaskStatus.COMPLETED) return;

    setIsExecuting(true);
    setActiveTaskId(taskToRun.id);
    
    const startTime = Date.now();
    
    handleUpdateTask({ ...taskToRun, status: TaskStatus.IN_PROGRESS });
    
    // Simulate execution with thinking delay
    setTimeout(async () => {
        const output = await executeTaskAI(taskToRun);
        const executionTime = Math.round((Date.now() - startTime) / 1000 / 60);
        
        const isCommunication = taskToRun.type === TaskType.COMMUNICATION_SLACK || taskToRun.type === TaskType.COMMUNICATION_EMAIL;
        
        // 効率化計算
        const duration = new Date(taskToRun.endTime).getTime() - new Date(taskToRun.startTime).getTime();
        const durationMinutes = duration / (1000 * 60);
        let efficiency = 50;
        let timeSaved = 10;
        
        if (isCommunication) {
          efficiency = 70;
          timeSaved = Math.round(durationMinutes * 2);
        } else if (taskToRun.agentId === 'claude-1') {
          efficiency = 60;
          timeSaved = Math.round(durationMinutes * 1.5);
        }
        
        const updatedTask = { 
            ...taskToRun, 
            status: isCommunication ? TaskStatus.WAITING_REVIEW : TaskStatus.COMPLETED,
            output: output,
            actualExecutionTime: executionTime
        };

        // 履歴に追加
        historyManager.addExecution(taskToRun, output, executionTime, efficiency, timeSaved);

        setTasks(prev => prev.map(t => t.id === taskToRun.id ? updatedTask : t));
        setIsExecuting(false);

        // Auto-execution logic for development tasks
        if (!isCommunication) {
            setTimeout(() => {
                const currentTasks = tasksRef.current;
                const nextCandidates = currentTasks.filter(t => t.dependencies.includes(taskToRun.id));

                nextCandidates.forEach(candidate => {
                    const canRun = candidate.dependencies.every(depId => {
                        if (depId === taskToRun.id) return true; 
                        const depTask = currentTasks.find(t => t.id === depId);
                        return depTask?.status === TaskStatus.COMPLETED;
                    });

                    if (canRun && candidate.status === TaskStatus.PENDING) {
                        console.log(`Auto-starting task: ${candidate.title}`);
                        handleExecuteTask(candidate);
                    }
                });
            }, 1000); 
        }
    }, 2000);
  };

  // 全体効率化統計
  const calculateOverallStats = () => {
    const stats = historyManager.getStatistics();
    return {
      totalSaved: stats.totalTimeSaved,
      efficiency: stats.averageEfficiency,
      completedTasks: stats.totalExecutions
    };
  };

  const overallStats = calculateOverallStats();

  // CSV一括ダウンロード
  const handleDownloadAllResults = () => {
    historyManager.downloadAsCSV();
  };

  // Mock metrics data with real efficiency
  const metricsData = [
    { name: '09:00', efficiency: 40, load: 20 },
    { name: '10:00', efficiency: 60, load: 40 },
    { name: '11:00', efficiency: 75, load: 55 },
    { name: '12:00', efficiency: overallStats.efficiency || 80, load: 80 },
    { name: '13:00', efficiency: 60, load: 30 },
    { name: '14:00', efficiency: 90, load: 70 },
  ];

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Left Sidebar / Navigation */}
      <div className="w-18 border-r border-slate-800 flex flex-col items-center py-6 gap-6 bg-slate-900 z-30">
        <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
          <Sparkles className="text-white w-7 h-7" />
        </div>
        <div className="flex-1 flex flex-col gap-4 w-full items-center">
            <button className="p-3 rounded-lg bg-slate-800 text-blue-400 hover:bg-slate-700 transition-colors" title="ワークフロー">
                <Activity className="w-6 h-6" />
            </button>
            <button onClick={() => setShowMetrics(!showMetrics)} className={`p-3 rounded-lg hover:bg-slate-700 transition-colors ${showMetrics ? 'text-blue-400' : 'text-slate-500'}`} title="メトリクス">
                <BarChart3 className="w-6 h-6" />
            </button>
            <button onClick={handleFetchMessages} className="p-3 rounded-lg text-pink-400 hover:bg-slate-700 transition-colors relative" title="新着メッセージ">
                <MessageSquare className="w-6 h-6" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-pink-500 rounded-full animate-pulse"></span>
            </button>
            <button onClick={() => setIsHistoryViewerOpen(true)} className="p-3 rounded-lg text-purple-400 hover:bg-slate-700 transition-colors" title="実行履歴">
                <History className="w-6 h-6" />
            </button>
            <button onClick={() => setIsIntegrationsModalOpen(true)} className="p-3 rounded-lg text-orange-400 hover:bg-slate-700 transition-colors" title="外部ツール連携">
                <Link className="w-6 h-6" />
            </button>
        </div>
        <div className="mb-4">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 ring-2 ring-slate-800"></div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full relative">
        
        {/* Top Bar */}
        <header className="h-18 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between px-6 backdrop-blur-md z-20">
            <div className="flex items-center gap-4">
                <h1 className="font-bold text-xl tracking-tight text-white">Project Alpha / デプロイフロー</h1>
                <span className="px-3 py-1 rounded text-sm font-bold bg-slate-800 border border-slate-700 text-slate-400">v3.0.0</span>
                {overallStats.completedTasks > 0 && (
                  <div className="text-base text-green-400 flex items-center gap-3">
                    <span>効率化: {overallStats.efficiency}%</span>
                    <span className="text-slate-500">|</span>
                    <span>{overallStats.totalSaved}分短縮</span>
                    <button onClick={handleDownloadAllResults} className="ml-2 p-1 hover:bg-slate-800 rounded" title="全結果をダウンロード">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                )}
            </div>

            <div className="flex items-center gap-3">
                {isLoading ? (
                    <span className="text-base text-blue-400 animate-pulse flex items-center gap-2">
                        <Command className="w-5 h-5 animate-spin" /> 生成AIが処理中...
                    </span>
                ) : (
                    <button 
                        onClick={() => setIsGenModalOpen(true)}
                        className="flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-base font-semibold transition-all shadow-lg shadow-blue-600/20"
                    >
                        <Sparkles className="w-5 h-5" /> AIで計画を作成
                    </button>
                )}
            </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 flex overflow-hidden relative">
            {/* Gantt View */}
            <div className={`flex-1 p-6 overflow-hidden flex flex-col transition-all duration-300 ${activeTaskId ? 'mr-0' : ''}`}>
                
                {showMetrics && (
                    <div className="h-40 mb-6 w-full bg-slate-900/50 rounded-lg border border-slate-800 p-5 relative">
                        <div className="absolute top-3 left-5 text-base font-bold text-slate-500 uppercase">チーム ベロシティ - リアルタイム効率化</div>
                        <div className="absolute top-3 right-5 text-base text-green-400">現在: {overallStats.efficiency}% 効率化達成</div>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={metricsData}>
                                <defs>
                                    <linearGradient id="colorEff" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="name" hide />
                                <YAxis hide />
                                <Tooltip 
                                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', fontSize: '16px' }} 
                                  itemStyle={{ fontSize: '16px' }}
                                  formatter={(value: number, name: string) => [`${value}%`, name === 'efficiency' ? '効率化率' : 'ワークロード']}
                                />
                                <Area type="monotone" dataKey="efficiency" stroke="#3b82f6" fillOpacity={1} fill="url(#colorEff)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}

                <div className="flex-1 relative">
                    {tasks.length === 0 ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center opacity-40">
                             <div className="w-28 h-28 border-2 border-dashed border-slate-600 rounded-xl mb-6 flex items-center justify-center">
                                <Command className="w-10 h-10 text-slate-600" />
                             </div>
                             <p className="text-slate-400 text-xl mb-4">タスクがまだ生成されていません。</p>
                             <button onClick={() => setIsGenModalOpen(true)} className="text-blue-400 hover:underline text-lg">計画を開始する</button>
                        </div>
                    ) : (
                        <GanttChart 
                            tasks={tasks} 
                            activeTaskId={activeTaskId} 
                            onTaskClick={handleTaskClick}
                        />
                    )}
                </div>
            </div>

            {/* Right Sidebar Panel */}
            <aside className={`w-[450px] transform transition-transform duration-300 ease-in-out absolute right-0 top-0 bottom-0 z-40 ${activeTaskId ? 'translate-x-0' : 'translate-x-full'}`}>
                <TaskDetailPanel 
                    task={activeTask} 
                    onUpdateTask={handleUpdateTask}
                    onExecuteTask={handleExecuteTask}
                    isExecuting={isExecuting}
                    onViewOutput={() => setIsOutputViewerOpen(true)}
                />
                <button 
                    onClick={() => setActiveTaskId(null)}
                    className="absolute top-1/2 -left-3 w-6 h-14 bg-slate-800 rounded-l-full flex items-center justify-center border-y border-l border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700"
                >
                    <Maximize2 className="w-4 h-4 rotate-90" />
                </button>
            </aside>
        </main>

        {/* Generation Modal */}
        {isGenModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-slate-900 border border-slate-700 rounded-xl w-[620px] shadow-2xl flex flex-col">
                    <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <Sparkles className="w-6 h-6 text-blue-400" />
                            <h2 className="text-xl font-bold text-white">日次プランの生成</h2>
                        </div>
                        <button onClick={() => setIsGenModalOpen(false)} className="text-slate-400 hover:text-white">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    
                    <div className="p-6 space-y-6">
                        {/* Daily Report Section */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 text-lg font-medium text-slate-300">
                                    <FileText className="w-5 h-5 text-emerald-400" />
                                    昨日の日報・メモ
                                </label>
                                <div className="relative">
                                    <input
                                        type="file"
                                        accept=".txt,.csv,.md"
                                        onChange={handleFileUpload}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                    />
                                    <button className="text-base bg-slate-800 hover:bg-slate-700 text-emerald-400 px-4 py-2 rounded border border-slate-700 transition-colors flex items-center gap-2">
                                        <Upload className="w-4 h-4" /> ファイルを取り込む
                                    </button>
                                </div>
                            </div>
                            <div 
                                className={`relative w-full h-32 bg-slate-950 border border-slate-800 rounded-lg transition-all ${isDragOver ? 'border-blue-500 bg-blue-500/10' : ''}`}
                                onDragOver={handleDragOver}
                                onDragEnter={handleDragEnter}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                            >
                                <textarea 
                                    className="w-full h-full bg-transparent p-4 text-lg text-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-all placeholder-slate-600 resize-none"
                                    placeholder="例: 昨日はログインバグを修正しました。今日はステージング環境へのデプロイが必要です..."
                                    value={dailyReport}
                                    onChange={(e) => setDailyReport(e.target.value)}
                                />
                                {isDragOver && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-blue-500/20 rounded-lg border-2 border-dashed border-blue-400">
                                        <div className="text-blue-300 text-lg font-medium flex items-center gap-2">
                                            <CloudDownload className="w-6 h-6" />
                                            ファイルをドロップしてください
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Google Calendar Section */}
                        <div className="space-y-3">
                             <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 text-lg font-medium text-slate-300">
                                    <Calendar className="w-5 h-5 text-orange-400" />
                                    Google カレンダー
                                </label>
                                <button 
                                    onClick={handleConnectGoogleCalendar}
                                    className="text-base bg-slate-800 hover:bg-slate-700 text-blue-400 px-4 py-2 rounded border border-slate-700 transition-colors"
                                    disabled={isLoading}
                                >
                                    {isLoading ? '同期中...' : 'カレンダーを同期'}
                                </button>
                             </div>
                            <div className={`w-full min-h-[100px] bg-slate-950 border border-slate-800 rounded-lg p-4 text-lg transition-all ${calendarEvents ? 'text-slate-200' : 'text-slate-600 italic'}`}>
                                {calendarEvents || "カレンダーの予定は同期されていません..."}
                            </div>
                        </div>
                    </div>

                    <div className="p-6 border-t border-slate-800 bg-slate-900/50 rounded-b-xl flex justify-end gap-3">
                        <button 
                            onClick={() => setIsGenModalOpen(false)} 
                            className="px-6 py-3 text-lg font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                        >
                            キャンセル
                        </button>
                        <button 
                            onClick={handleGenerateTasks}
                            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-lg font-bold rounded-lg shadow-lg shadow-blue-600/20 flex items-center gap-2 transition-all transform active:scale-95"
                        >
                            <Sparkles className="w-5 h-5" />
                            タスクを生成・優先度設定
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* External Integrations Modal */}
        {isIntegrationsModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                <div className="bg-slate-900 border border-slate-700 rounded-xl w-[700px] shadow-2xl">
                    <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <Link className="w-6 h-6 text-orange-400" />
                            <h2 className="text-xl font-bold text-white">外部ツール連携</h2>
                        </div>
                        <button onClick={() => setIsIntegrationsModalOpen(false)} className="text-slate-400 hover:text-white">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    
                    <div className="p-6">
                        <div className="grid grid-cols-2 gap-4">
                            {integrations.map((integration) => (
                                <div key={integration.name} className="bg-slate-800 border border-slate-700 rounded-lg p-4 hover:bg-slate-750 transition-colors">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg ${integration.color} flex items-center justify-center text-xl`}>
                                                {integration.icon}
                                            </div>
                                            <h3 className="font-bold text-white text-lg">{integration.name}</h3>
                                        </div>
                                        {integration.connected && (
                                            <CheckCircle className="w-5 h-5 text-green-400" />
                                        )}
                                    </div>
                                    <button
                                        onClick={() => handleExternalIntegration(integration)}
                                        disabled={integration.connected}
                                        className={`w-full py-2 rounded text-base font-medium transition-colors ${
                                            integration.connected
                                                ? 'bg-green-600 text-white cursor-default'
                                                : 'bg-blue-600 hover:bg-blue-500 text-white'
                                        }`}
                                    >
                                        {integration.connected ? '連携済み' : '連携する'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        )}
        
        {/* Output Viewer Modal */}
        {isOutputViewerOpen && activeTask && (
            <OutputViewer 
                task={activeTask} 
                onClose={() => setIsOutputViewerOpen(false)} 
            />
        )}

        {/* History Viewer Modal */}
        {isHistoryViewerOpen && (
            <ExecutionHistoryViewer 
                isOpen={isHistoryViewerOpen} 
                onClose={() => setIsHistoryViewerOpen(false)} 
            />
        )}

      </div>
    </div>
  );
};

export default App;
