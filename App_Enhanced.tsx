
import React, { useState, useEffect, useRef } from 'react';
import { GanttChart } from './components/GanttChart';
import { TaskDetailPanel } from './components/TaskDetailPanel';
import { OutputViewer } from './components/OutputViewer';
import { Task, TaskStatus, TaskType } from './types';
import { generateInitialTasks, executeTaskAI, fetchMockMessages } from './services/geminiService';

// 新機能インポート
import { ExternalIntegrationsPanel } from './components/ExternalIntegrationsPanel';
import { AICoachingPanel } from './components/AICoachingPanel';
import { VoiceControlPanel } from './components/VoiceControlPanel';
import { TeamCollaborationPanel } from './components/TeamCollaborationPanel';
import { ThemeProvider, ThemeSettingsPanel } from './components/ThemeSettingsPanel';
import { BackupSyncPanel } from './components/BackupSyncPanel';
import { TaskTemplatePanel } from './components/TaskTemplatePanel';
import { PomodoroTimer } from './components/PomodoroTimer';
import { CustomReportPanel } from './components/CustomReportPanel';
import { LanguageProvider, LanguageSelector, useT } from './components/LanguageProvider';
import { KeyboardShortcutProvider, KeyboardShortcutPanel } from './components/KeyboardShortcutProvider';

import { 
  Activity, Sparkles, Command, Calendar, Maximize2, BarChart3, FileText, X, Upload, MessageSquare,
  Settings, Users, Mic, Cloud, Template, Clock, Globe, Keyboard, Target, Palette, Lightbulb, Link2
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const AppContent: React.FC = () => {
  const t = useT(); // 多言語対応
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [isOutputViewerOpen, setIsOutputViewerOpen] = useState(false);
  
  // Modal States - すべての新機能
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);
  const [isIntegrationsOpen, setIsIntegrationsOpen] = useState(false);
  const [isCoachingOpen, setIsCoachingOpen] = useState(false);
  const [isVoiceControlOpen, setIsVoiceControlOpen] = useState(false);
  const [isTeamCollabOpen, setIsTeamCollabOpen] = useState(false);
  const [isThemeSettingsOpen, setIsThemeSettingsOpen] = useState(false);
  const [isBackupSyncOpen, setIsBackupSyncOpen] = useState(false);
  const [isTemplateOpen, setIsTemplateOpen] = useState(false);
  const [isPomodoroOpen, setIsPomodoroOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isLanguageSelectorOpen, setIsLanguageSelectorOpen] = useState(false);
  const [isShortcutPanelOpen, setIsShortcutPanelOpen] = useState(false);

  const [dailyReport, setDailyReport] = useState('');
  const [calendarEvents, setCalendarEvents] = useState('');

  // Ref to access the latest tasks state inside async callbacks
  const tasksRef = useRef<Task[]>(tasks);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const activeTask = tasks.find(t => t.id === activeTaskId) || null;

  // 音声コマンドハンドラー
  const handleVoiceCommand = (command: string, text: string) => {
    switch (command) {
      case 'create_task':
        setIsGenModalOpen(true);
        break;
      case 'execute_task':
        if (activeTask && activeTask.status === TaskStatus.PENDING) {
          handleExecuteTask(activeTask);
        }
        break;
      case 'generate_plan':
        setIsGenModalOpen(true);
        break;
      case 'show_history':
        setShowMetrics(!showMetrics);
        break;
      case 'consultation':
        setIsCoachingOpen(true);
        break;
      default:
        console.log('未対応の音声コマンド:', command);
    }
  };

  // キーボードショートカット用のハンドラー
  const shortcutHandlers = {
    onCreateTask: () => setIsGenModalOpen(true),
    onOpenAIPlanning: () => setIsGenModalOpen(true),
    onOpenSettings: () => setIsThemeSettingsOpen(true),
    onToggleSearch: () => setShowMetrics(!showMetrics),
    onOpenVoiceControl: () => setIsVoiceControlOpen(true),
    onOpenCoaching: () => setIsCoachingOpen(true),
    onSaveProject: () => {
      localStorage.setItem('ai-gantt-tasks', JSON.stringify(tasks));
      alert(t('common.success'));
    },
    onOpenHelp: () => setIsShortcutPanelOpen(true)
  };

  const handleFetchCalendar = () => {
    const mockEvents = "09:30 - 10:00: 朝会 (Google Meet)\n11:00 - 12:00: UXチームとデザインレビュー\n14:30 - 15:00: PMと同期ミーティング";
    setCalendarEvents(mockEvents);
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
    reader.readAsText(file);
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
    
    handleUpdateTask({ ...taskToRun, status: TaskStatus.IN_PROGRESS });
    
    setTimeout(async () => {
      const output = await executeTaskAI(taskToRun);
      
      const isCommunication = taskToRun.type === TaskType.COMMUNICATION_SLACK || taskToRun.type === TaskType.COMMUNICATION_EMAIL;
      
      const updatedTask = { 
        ...taskToRun, 
        status: isCommunication ? TaskStatus.WAITING_REVIEW : TaskStatus.COMPLETED,
        output: output
      };

      setTasks(prev => prev.map(t => t.id === taskToRun.id ? updatedTask : t));
      setIsExecuting(false);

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
    }, 1500);
  };

  // テンプレートからタスク作成
  const handleCreateTasksFromTemplate = (templateTasks: Partial<Task>[]) => {
    const newTasks = templateTasks.map(task => ({
      ...task,
      status: TaskStatus.PENDING,
      output: ''
    })) as Task[];
    
    setTasks(prev => [...prev, ...newTasks]);
    if (newTasks.length > 0) {
      setActiveTaskId(newTasks[0].id);
    }
  };

  // Mock data for charts
  const metricsData = [
    { name: '09:00', efficiency: 40, load: 20 },
    { name: '10:00', efficiency: 60, load: 40 },
    { name: '11:00', efficiency: 75, load: 55 },
    { name: '12:00', efficiency: 85, load: 80 },
    { name: '13:00', efficiency: 60, load: 30 },
    { name: '14:00', efficiency: 90, load: 70 },
  ];

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Left Sidebar / Navigation */}
      <div className="w-16 border-r border-slate-800 flex flex-col items-center py-6 gap-4 bg-slate-900 z-30">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
          <Sparkles className="text-white w-6 h-6" />
        </div>
        
        <div className="flex-1 flex flex-col gap-3 w-full items-center">
          {/* 基本機能 */}
          <button className="p-3 rounded-lg bg-slate-800 text-blue-400 hover:bg-slate-700 transition-colors" title={t('common.workflow')}>
            <Activity className="w-5 h-5" />
          </button>
          
          {/* メトリクス */}
          <button onClick={() => setShowMetrics(!showMetrics)} className={`p-3 rounded-lg hover:bg-slate-700 transition-colors ${showMetrics ? 'text-blue-400' : 'text-slate-500'}`} title={t('common.metrics')}>
            <BarChart3 className="w-5 h-5" />
          </button>

          {/* 新着メッセージ */}
          <button onClick={handleFetchMessages} className="p-3 rounded-lg text-pink-400 hover:bg-slate-700 transition-colors relative" title={t('messages.new')}>
            <MessageSquare className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-pink-500 rounded-full animate-pulse"></span>
          </button>

          {/* カレンダー */}
          <button className="p-3 rounded-lg text-slate-500 hover:bg-slate-700 transition-colors" title={t('common.calendar')}>
            <Calendar className="w-5 h-5" />
          </button>

          <div className="w-full h-px bg-slate-700 my-2"></div>

          {/* AI機能群 */}
          <button onClick={() => setIsCoachingOpen(true)} className="p-3 rounded-lg text-purple-400 hover:bg-slate-700 transition-colors" title="AIコーチング">
            <Lightbulb className="w-5 h-5" />
          </button>

          <button onClick={() => setIsVoiceControlOpen(true)} className="p-3 rounded-lg text-green-400 hover:bg-slate-700 transition-colors" title="音声コントロール">
            <Mic className="w-5 h-5" />
          </button>

          <button onClick={() => setIsTemplateOpen(true)} className="p-3 rounded-lg text-orange-400 hover:bg-slate-700 transition-colors" title="テンプレート">
            <Template className="w-5 h-5" />
          </button>

          <button onClick={() => setIsReportOpen(true)} className="p-3 rounded-lg text-cyan-400 hover:bg-slate-700 transition-colors" title="レポート">
            <FileText className="w-5 h-5" />
          </button>

          <div className="w-full h-px bg-slate-700 my-2"></div>

          {/* ツール・設定 */}
          <button onClick={() => setIsTeamCollabOpen(true)} className="p-3 rounded-lg text-indigo-400 hover:bg-slate-700 transition-colors" title="チーム">
            <Users className="w-5 h-5" />
          </button>

          <button onClick={() => setIsIntegrationsOpen(true)} className="p-3 rounded-lg text-yellow-400 hover:bg-slate-700 transition-colors" title="外部連携">
            <Link2 className="w-5 h-5" />
          </button>

          <button onClick={() => setIsPomodoroOpen(true)} className="p-3 rounded-lg text-red-400 hover:bg-slate-700 transition-colors" title="ポモドーロ">
            <Clock className="w-5 h-5" />
          </button>

          <button onClick={() => setIsBackupSyncOpen(true)} className="p-3 rounded-lg text-teal-400 hover:bg-slate-700 transition-colors" title="バックアップ">
            <Cloud className="w-5 h-5" />
          </button>

          <div className="w-full h-px bg-slate-700 my-2"></div>

          {/* システム設定 */}
          <button onClick={() => setIsThemeSettingsOpen(true)} className="p-3 rounded-lg text-slate-500 hover:bg-slate-700 transition-colors" title="テーマ">
            <Palette className="w-5 h-5" />
          </button>

          <button onClick={() => setIsLanguageSelectorOpen(true)} className="p-3 rounded-lg text-slate-500 hover:bg-slate-700 transition-colors" title="言語">
            <Globe className="w-5 h-5" />
          </button>

          <button onClick={() => setIsShortcutPanelOpen(true)} className="p-3 rounded-lg text-slate-500 hover:bg-slate-700 transition-colors" title="ショートカット">
            <Keyboard className="w-5 h-5" />
          </button>

          <button className="p-3 rounded-lg text-slate-500 hover:bg-slate-700 transition-colors" title="設定">
            <Settings className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 ring-2 ring-slate-800"></div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full relative">
        
        {/* Top Bar */}
        <header className="h-16 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between px-6 backdrop-blur-md z-20">
          <div className="flex items-center gap-4">
            <h1 className="font-bold text-lg tracking-tight text-white">{t('app.title')} / デプロイフロー</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 border border-slate-700 text-slate-400">v3.0.0</span>
          </div>

          <div className="flex items-center gap-3">
            {isLoading ? (
              <span className="text-xs text-blue-400 animate-pulse flex items-center gap-2">
                <Command className="w-3 h-3 animate-spin" /> {t('ai.executing')}
              </span>
            ) : (
              <button 
                onClick={() => setIsGenModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-all shadow-lg shadow-blue-600/20"
              >
                <Sparkles className="w-3 h-3" /> {t('ai.generate')}
              </button>
            )}
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 flex overflow-hidden relative">
          {/* Gantt View */}
          <div className={`flex-1 p-6 overflow-hidden flex flex-col transition-all duration-300 ${activeTaskId ? 'mr-0' : ''}`}>
            
            {showMetrics && (
              <div className="h-32 mb-6 w-full bg-slate-900/50 rounded-lg border border-slate-800 p-4 relative">
                <div className="absolute top-2 left-4 text-xs font-bold text-slate-500 uppercase">チーム ベロシティ</div>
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
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155' }} itemStyle={{ fontSize: '12px' }} />
                    <Area type="monotone" dataKey="efficiency" stroke="#3b82f6" fillOpacity={1} fill="url(#colorEff)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="flex-1 relative">
              {tasks.length === 0 ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center opacity-40">
                  <div className="w-24 h-24 border-2 border-dashed border-slate-600 rounded-xl mb-4 flex items-center justify-center">
                    <Command className="w-8 h-8 text-slate-600" />
                  </div>
                  <p className="text-slate-400">タスクがまだ生成されていません。</p>
                  <button onClick={() => setIsGenModalOpen(true)} className="mt-4 text-blue-400 hover:underline text-sm">計画を開始する</button>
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
          <aside className={`w-[400px] transform transition-transform duration-300 ease-in-out absolute right-0 top-0 bottom-0 z-40 ${activeTaskId ? 'translate-x-0' : 'translate-x-full'}`}>
            <TaskDetailPanel 
              task={activeTask} 
              onUpdateTask={handleUpdateTask}
              onExecuteTask={handleExecuteTask}
              isExecuting={isExecuting}
              onViewOutput={() => setIsOutputViewerOpen(true)}
            />
            <button 
              onClick={() => setActiveTaskId(null)}
              className="absolute top-1/2 -left-3 w-6 h-12 bg-slate-800 rounded-l-full flex items-center justify-center border-y border-l border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700"
            >
              <Maximize2 className="w-3 h-3 rotate-90" />
            </button>
          </aside>
        </main>

        {/* Generation Modal */}
        {isGenModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-xl w-[550px] shadow-2xl flex flex-col">
              <div className="p-5 border-b border-slate-800 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  <h2 className="text-lg font-bold text-white">{t('ai.planning')}</h2>
                </div>
                <button onClick={() => setIsGenModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-300">
                      <FileText className="w-4 h-4 text-emerald-400" />
                      昨日の日報・メモ
                    </label>
                    <div className="relative">
                      <input
                        type="file"
                        accept=".txt,.csv,.md"
                        onChange={handleFileUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <button className="text-xs bg-slate-800 hover:bg-slate-700 text-emerald-400 px-2 py-1 rounded border border-slate-700 transition-colors flex items-center gap-1">
                        <Upload className="w-3 h-3" /> ファイルを取り込む
                      </button>
                    </div>
                  </div>
                  <textarea 
                    className="w-full h-24 bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-all placeholder-slate-600 resize-none"
                    placeholder="例: 昨日はログインバグを修正しました。今日はステージング環境へのデプロイが必要です..."
                    value={dailyReport}
                    onChange={(e) => setDailyReport(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-300">
                      <Calendar className="w-4 h-4 text-orange-400" />
                      Google カレンダー
                    </label>
                    <button 
                      onClick={handleFetchCalendar}
                      className="text-xs bg-slate-800 hover:bg-slate-700 text-blue-400 px-2 py-1 rounded border border-slate-700 transition-colors"
                    >
                      カレンダーを確認 (同期)
                    </button>
                  </div>
                  <div className={`w-full min-h-[80px] bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm transition-all ${calendarEvents ? 'text-slate-200' : 'text-slate-600 italic'}`}>
                    {calendarEvents || "カレンダーの予定は同期されていません..."}
                  </div>
                </div>
              </div>

              <div className="p-5 border-t border-slate-800 bg-slate-900/50 rounded-b-xl flex justify-end gap-3">
                <button 
                  onClick={() => setIsGenModalOpen(false)} 
                  className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                >
                  キャンセル
                </button>
                <button 
                  onClick={handleGenerateTasks}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold rounded-lg shadow-lg shadow-blue-600/20 flex items-center gap-2 transition-all transform active:scale-95"
                >
                  <Sparkles className="w-4 h-4" />
                  タスクを生成・優先度設定
                </button>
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
      </div>

      {/* 全機能のモーダル群 */}
      <ExternalIntegrationsPanel 
        isOpen={isIntegrationsOpen} 
        onClose={() => setIsIntegrationsOpen(false)} 
      />
      
      <AICoachingPanel 
        tasks={tasks}
        isOpen={isCoachingOpen} 
        onClose={() => setIsCoachingOpen(false)} 
      />
      
      <VoiceControlPanel 
        isOpen={isVoiceControlOpen} 
        onClose={() => setIsVoiceControlOpen(false)}
        onVoiceCommand={handleVoiceCommand}
      />
      
      <TeamCollaborationPanel 
        isOpen={isTeamCollabOpen} 
        onClose={() => setIsTeamCollabOpen(false)}
        currentUser={{
          id: 'current-user',
          name: 'あなた',
          email: 'you@company.com',
          avatar: '👤',
          role: 'owner',
          isOnline: true,
          lastActive: new Date().toISOString(),
          permissions: ['read', 'write', 'admin']
        }}
        tasks={tasks}
        onTaskUpdate={handleUpdateTask}
      />
      
      <ThemeSettingsPanel 
        isOpen={isThemeSettingsOpen} 
        onClose={() => setIsThemeSettingsOpen(false)} 
      />
      
      <BackupSyncPanel 
        isOpen={isBackupSyncOpen} 
        onClose={() => setIsBackupSyncOpen(false)} 
      />
      
      <TaskTemplatePanel 
        isOpen={isTemplateOpen} 
        onClose={() => setIsTemplateOpen(false)}
        onCreateTasks={handleCreateTasksFromTemplate}
      />
      
      <PomodoroTimer 
        isOpen={isPomodoroOpen} 
        onClose={() => setIsPomodoroOpen(false)}
        currentTask={activeTask}
      />
      
      <CustomReportPanel 
        isOpen={isReportOpen} 
        onClose={() => setIsReportOpen(false)}
        tasks={tasks}
      />
      
      <LanguageSelector 
        isOpen={isLanguageSelectorOpen} 
        onClose={() => setIsLanguageSelectorOpen(false)} 
      />
      
      <KeyboardShortcutPanel 
        isOpen={isShortcutPanelOpen} 
        onClose={() => setIsShortcutPanelOpen(false)} 
      />
    </div>
  );
};

// メインアプリコンポーネント - プロバイダーでラップ
const App: React.FC = () => {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <KeyboardShortcutProvider
          onCreateTask={() => {}} // 実際のハンドラーはAppContent内で定義
          onOpenAIPlanning={() => {}}
          onOpenSettings={() => {}}
          onToggleSearch={() => {}}
          onOpenVoiceControl={() => {}}
          onOpenCoaching={() => {}}
          onSaveProject={() => {}}
          onOpenHelp={() => {}}
        >
          <AppContent />
        </KeyboardShortcutProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
};

export default App;
