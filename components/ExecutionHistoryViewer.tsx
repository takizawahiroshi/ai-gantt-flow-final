
import React, { useState, useEffect } from 'react';
import { ExecutionHistory, historyManager } from '../services/executionHistory';
import { X, Download, Filter, Search, Clock, User, MapPin, Target, Settings, CheckCircle, AlertTriangle, Calendar } from 'lucide-react';

interface ExecutionHistoryViewerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExecutionHistoryViewer: React.FC<ExecutionHistoryViewerProps> = ({ isOpen, onClose }) => {
  const [histories, setHistories] = useState<ExecutionHistory[]>([]);
  const [filteredHistories, setFilteredHistories] = useState<ExecutionHistory[]>([]);
  const [selectedHistory, setSelectedHistory] = useState<ExecutionHistory | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [statistics, setStatistics] = useState<any>(null);

  useEffect(() => {
    if (isOpen) {
      loadHistories();
    }
  }, [isOpen]);

  useEffect(() => {
    applyFilters();
  }, [histories, searchTerm, filterStatus]);

  const loadHistories = () => {
    const allHistories = historyManager.getHistories();
    const stats = historyManager.getStatistics();
    setHistories(allHistories);
    setStatistics(stats);
  };

  const applyFilters = () => {
    let filtered = [...histories];

    // 検索フィルタ
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(h => 
        h.taskTitle.toLowerCase().includes(term) ||
        h.what.toLowerCase().includes(term) ||
        h.result.toLowerCase().includes(term) ||
        h.who.toLowerCase().includes(term)
      );
    }

    // ステータスフィルタ
    if (filterStatus !== 'all') {
      filtered = filtered.filter(h => h.status === filterStatus);
    }

    setFilteredHistories(filtered);
  };

  const handleDownloadCSV = () => {
    historyManager.downloadAsCSV();
  };

  const handleDownloadJSON = () => {
    historyManager.downloadAsJSON();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      case 'pending_approval':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-green-100 text-green-800 border-green-300';
      case 'failed': return 'bg-red-100 text-red-800 border-red-300';
      case 'pending_approval': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm">
      {/* 左側：履歴リスト */}
      <div className="w-1/3 bg-slate-900 border-r border-slate-700 flex flex-col">
        {/* ヘッダー */}
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Calendar className="w-6 h-6 text-blue-400" />
              実行履歴
            </h2>
            <button onClick={onClose} className="text-slate-400 hover:text-white">
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* 統計情報 */}
          {statistics && (
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-slate-800 rounded-lg p-3">
                <div className="text-2xl font-bold text-green-400">{statistics.totalExecutions}</div>
                <div className="text-xs text-slate-500">総実行回数</div>
              </div>
              <div className="bg-slate-800 rounded-lg p-3">
                <div className="text-2xl font-bold text-blue-400">{statistics.averageEfficiency}%</div>
                <div className="text-xs text-slate-500">平均効率化率</div>
              </div>
              <div className="bg-slate-800 rounded-lg p-3">
                <div className="text-2xl font-bold text-purple-400">{statistics.totalTimeSaved}</div>
                <div className="text-xs text-slate-500">総短縮時間(分)</div>
              </div>
              <div className="bg-slate-800 rounded-lg p-3">
                <div className="text-2xl font-bold text-orange-400">{statistics.successfulExecutions}</div>
                <div className="text-xs text-slate-500">成功回数</div>
              </div>
            </div>
          )}

          {/* 検索・フィルタ */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500 w-4 h-4" />
              <input
                type="text"
                placeholder="履歴を検索..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            
            <div className="flex gap-2">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
              >
                <option value="all">全ステータス</option>
                <option value="success">成功</option>
                <option value="failed">失敗</option>
                <option value="pending_approval">承認待ち</option>
              </select>
              
              <button
                onClick={handleDownloadCSV}
                className="px-3 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg flex items-center gap-1"
                title="CSV出力"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 履歴リスト */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredHistories.map((history) => (
            <div
              key={history.id}
              onClick={() => setSelectedHistory(history)}
              className={`p-4 rounded-lg border cursor-pointer transition-all hover:bg-slate-800 ${
                selectedHistory?.id === history.id
                  ? 'bg-slate-800 border-blue-500'
                  : 'bg-slate-900 border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-medium text-white text-sm line-clamp-2">{history.taskTitle}</h3>
                {getStatusIcon(history.status)}
              </div>
              
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-2 py-1 text-xs rounded-full border ${getStatusColor(history.status)}`}>
                  {history.status === 'success' ? '成功' : 
                   history.status === 'failed' ? '失敗' : '承認待ち'}
                </span>
                <span className="text-xs text-slate-500">{history.who}</span>
              </div>
              
              <div className="flex justify-between text-xs text-slate-500">
                <span>{history.when}</span>
                <span className="text-green-400">-{history.timeSaved}分</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 右側：詳細表示 */}
      <div className="flex-1 bg-slate-900 flex flex-col">
        {selectedHistory ? (
          <>
            {/* 詳細ヘッダー */}
            <div className="p-6 border-b border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">{selectedHistory.taskTitle}</h3>
                <div className="flex gap-2">
                  <button
                    onClick={handleDownloadJSON}
                    className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-sm flex items-center gap-1"
                  >
                    <Download className="w-4 h-4" />
                    詳細出力
                  </button>
                </div>
              </div>
              
              <div className="flex items-center gap-4 text-sm">
                <div className={`px-3 py-1 rounded-full border flex items-center gap-2 ${getStatusColor(selectedHistory.status)}`}>
                  {getStatusIcon(selectedHistory.status)}
                  {selectedHistory.status === 'success' ? '成功' : 
                   selectedHistory.status === 'failed' ? '失敗' : '承認待ち'}
                </div>
                <span className="text-slate-400">実行ID: {selectedHistory.id}</span>
              </div>
            </div>

            {/* 5W1H詳細表示 */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Who（誰が） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <User className="w-5 h-5 text-blue-400" />
                    <h4 className="font-bold text-lg text-white">Who（誰が）</h4>
                  </div>
                  <div className="space-y-2">
                    <div><span className="text-slate-400">実行者:</span> <span className="text-white font-medium">{selectedHistory.who}</span></div>
                    <div><span className="text-slate-400">タスクID:</span> <span className="text-slate-300 font-mono text-sm">{selectedHistory.taskId}</span></div>
                    {selectedHistory.approvedBy && (
                      <div><span className="text-slate-400">承認者:</span> <span className="text-white">{selectedHistory.approvedBy}</span></div>
                    )}
                  </div>
                </div>

                {/* What（何を） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <Target className="w-5 h-5 text-green-400" />
                    <h4 className="font-bold text-lg text-white">What（何を）</h4>
                  </div>
                  <div className="space-y-2">
                    <div><span className="text-slate-400">タスク:</span> <span className="text-white">{selectedHistory.what}</span></div>
                    <div><span className="text-slate-400">タイプ:</span> <span className="text-slate-300">{
                      selectedHistory.taskType === 'COMMUNICATION_SLACK' ? 'Slack通信' :
                      selectedHistory.taskType === 'COMMUNICATION_EMAIL' ? 'Email通信' :
                      '開発タスク'
                    }</span></div>
                  </div>
                </div>

                {/* When（いつ） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <Clock className="w-5 h-5 text-purple-400" />
                    <h4 className="font-bold text-lg text-white">When（いつ）</h4>
                  </div>
                  <div className="space-y-2">
                    <div><span className="text-slate-400">実行日時:</span> <span className="text-white">{selectedHistory.when}</span></div>
                    <div><span className="text-slate-400">実行時間:</span> <span className="text-white">{selectedHistory.executionTime}分</span></div>
                    {selectedHistory.approvedAt && (
                      <div><span className="text-slate-400">承認日時:</span> <span className="text-white">{selectedHistory.approvedAt}</span></div>
                    )}
                  </div>
                </div>

                {/* Where（どこで） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="w-5 h-5 text-orange-400" />
                    <h4 className="font-bold text-lg text-white">Where（どこで）</h4>
                  </div>
                  <div className="space-y-2">
                    <div><span className="text-slate-400">プラットフォーム:</span> <span className="text-white">{selectedHistory.where}</span></div>
                    <div><span className="text-slate-400">環境:</span> <span className="text-slate-300">本番環境</span></div>
                  </div>
                </div>

                {/* Why（なぜ） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <Target className="w-5 h-5 text-red-400" />
                    <h4 className="font-bold text-lg text-white">Why（なぜ）</h4>
                  </div>
                  <div className="text-white leading-relaxed">{selectedHistory.why}</div>
                </div>

                {/* How（どのように） */}
                <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <Settings className="w-5 h-5 text-cyan-400" />
                    <h4 className="font-bold text-lg text-white">How（どのように）</h4>
                  </div>
                  <div className="text-white leading-relaxed">{selectedHistory.how}</div>
                </div>
              </div>

              {/* 効率化情報 */}
              <div className="mt-6 bg-gradient-to-r from-blue-900/50 to-green-900/50 rounded-lg p-5 border border-blue-700/50">
                <h4 className="font-bold text-lg text-white mb-4 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-green-400" />
                  効率化成果
                </h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-400">{selectedHistory.efficiency}%</div>
                    <div className="text-sm text-slate-400">効率化率</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-400">{selectedHistory.timeSaved}</div>
                    <div className="text-sm text-slate-400">短縮時間(分)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-400">{selectedHistory.executionTime}</div>
                    <div className="text-sm text-slate-400">実行時間(分)</div>
                  </div>
                </div>
              </div>

              {/* 実行結果 */}
              <div className="mt-6 bg-slate-800/50 rounded-lg p-5 border border-slate-700">
                <h4 className="font-bold text-lg text-white mb-4">実行結果</h4>
                <div className="bg-slate-950 rounded-lg p-4 border border-slate-700">
                  <pre className="text-sm text-slate-300 whitespace-pre-wrap font-mono leading-relaxed">
                    {selectedHistory.result}
                  </pre>
                </div>
              </div>

              {/* タグ */}
              {selectedHistory.tags.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-bold text-lg text-white mb-3">タグ</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedHistory.tags.map((tag, index) => (
                      <span key={index} className="px-3 py-1 bg-blue-600/20 text-blue-300 rounded-full text-sm border border-blue-600/30">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-slate-500">
              <Calendar className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">履歴を選択してください</p>
              <p className="text-sm">左側のリストから実行履歴を選択すると詳細が表示されます</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
