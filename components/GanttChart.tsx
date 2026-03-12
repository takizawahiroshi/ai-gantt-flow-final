
import React, { useMemo, useState, useEffect } from 'react';
import { Task, TaskStatus, TaskType } from '../types';
import { format, addHours, startOfDay } from 'date-fns';
import { motion } from 'framer-motion';
import { MessageSquare, Mail, Code2, TrendingUp, AlertTriangle } from 'lucide-react';

interface GanttChartProps {
  tasks: Task[];
  activeTaskId: string | null;
  onTaskClick: (task: Task) => void;
}

export const GanttChart: React.FC<GanttChartProps> = ({ tasks, activeTaskId, onTaskClick }) => {
  const [containerHeight, setContainerHeight] = useState(600);

  // 効率化時間計算
  const calculateTimeSavings = (task: Task) => {
    const duration = new Date(task.endTime).getTime() - new Date(task.startTime).getTime();
    const durationMinutes = duration / (1000 * 60);
    
    let manualTime = durationMinutes;
    let efficiency = 0;

    switch (task.type) {
      case TaskType.COMMUNICATION_SLACK:
      case TaskType.COMMUNICATION_EMAIL:
        manualTime = durationMinutes * 3;
        efficiency = 70;
        break;
      case TaskType.DEVELOPMENT:
        if (task.agentId === 'claude-1') {
          manualTime = durationMinutes * 2.5;
          efficiency = 60;
        } else {
          manualTime = durationMinutes * 2;
          efficiency = 50;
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

  // タイトルを改行対応で分割
  const splitTitle = (title: string, maxLength: number = 20): string[] => {
    if (title.length <= maxLength) return [title];
    
    const words = title.split(/(\s+)/);
    const lines = [];
    let currentLine = '';
    
    for (const word of words) {
      if ((currentLine + word).length <= maxLength) {
        currentLine += word;
      } else {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = word.trim();
      }
    }
    
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
    
    return lines.length > 0 ? lines : [title];
  };

  // 時間軸の生成
  const generateTimeAxis = () => {
    if (tasks.length === 0) return [];
    
    const startTime = new Date(Math.min(...tasks.map(t => new Date(t.startTime).getTime())));
    const endTime = new Date(Math.max(...tasks.map(t => new Date(t.endTime).getTime())));
    
    const timeMarks = [];
    let current = startOfDay(startTime);
    current.setHours(9, 0, 0, 0); // 9時から開始
    
    while (current <= endTime) {
      timeMarks.push({
        time: new Date(current),
        label: format(current, 'HH:mm')
      });
      current = addHours(current, 2); // 2時間間隔
    }
    
    return timeMarks;
  };

  // Calculate positions
  const processedTasks = useMemo(() => {
    if (tasks.length === 0) return [];

    const sorted = [...tasks].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    const minTime = new Date(sorted[0].startTime).getTime();
    const timeScale = 4; // より広いスケール

    return sorted.map((task, index) => {
      const start = new Date(task.startTime).getTime();
      const end = new Date(task.endTime).getTime();
      const duration = (end - start) / 60000; // minutes
      
      return {
        ...task,
        x: (start - minTime) / 60000 * timeScale + 80, // 80px padding for Y-axis
        width: Math.max(duration * timeScale, 120), // 最小幅を120pxに拡大
        y: index * 160 + 80, // 縦間隔を160pxに拡大
        originalIndex: index,
        timeSavings: calculateTimeSavings(task),
        titleLines: splitTitle(task.title, 16) // タイトル分割
      };
    });
  }, [tasks]);

  // 時間軸のマーク
  const timeAxisMarks = useMemo(() => {
    if (tasks.length === 0) return [];
    
    const minTime = new Date(Math.min(...tasks.map(t => new Date(t.startTime).getTime())));
    const maxTime = new Date(Math.max(...tasks.map(t => new Date(t.endTime).getTime())));
    
    const marks = [];
    let current = new Date(minTime);
    current.setMinutes(0, 0, 0); // 時刻を正時に調整
    
    const timeScale = 4;
    
    while (current <= maxTime) {
      const x = (current.getTime() - minTime.getTime()) / 60000 * timeScale + 80;
      marks.push({
        x,
        label: format(current, 'HH:mm'),
        time: new Date(current)
      });
      current = addHours(current, 1); // 1時間間隔
    }
    
    return marks;
  }, [tasks]);

  useEffect(() => {
    setContainerHeight(Math.max(700, processedTasks.length * 160 + 160));
  }, [processedTasks]);

  // Status Color Mapping
  const getStatusStyle = (task: Task) => {
    const baseStatus = task.status;
    
    if (baseStatus === TaskStatus.COMPLETED) {
      if (task.humanApproved === false) {
        return 'bg-yellow-900/80 border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.3)]';
      }
      return 'bg-emerald-900/80 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)]';
    }
    if (baseStatus === TaskStatus.FAILED) return 'bg-red-900/80 border-red-500';

    switch (task.type) {
      case TaskType.COMMUNICATION_SLACK:
        return 'bg-[#4A154B]/90 border-[#E01E5A] shadow-[0_0_10px_rgba(224,30,90,0.3)]';
      case TaskType.COMMUNICATION_EMAIL:
        return 'bg-blue-900/90 border-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.3)]';
      default:
        if (baseStatus === TaskStatus.IN_PROGRESS) return 'bg-indigo-600 border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.4)]';
        if (baseStatus === TaskStatus.WAITING_REVIEW) return 'bg-yellow-700/80 border-yellow-400 border-dashed';
        return 'bg-slate-800 border-slate-600';
    }
  };

  const getIcon = (type: TaskType) => {
      switch (type) {
          case TaskType.COMMUNICATION_SLACK: return <MessageSquare className="w-5 h-5 text-[#E01E5A]" />;
          case TaskType.COMMUNICATION_EMAIL: return <Mail className="w-5 h-5 text-blue-400" />;
          default: return <Code2 className="w-5 h-5 text-slate-400" />;
      }
  };

  // Render curved lines (Bezier) with Arrows
  const renderConnections = () => {
    return processedTasks.map(task => {
      if (!task.dependencies || task.dependencies.length === 0) return null;
      
      return task.dependencies.map(depId => {
        const parent = processedTasks.find(t => t.id === depId);
        if (!parent) return null;

        const startX = parent.x + parent.width / 2;
        const startY = parent.y + 100;
        const endX = task.x + task.width / 2;
        const endY = task.y - 5;

        const cp1X = startX;
        const cp1Y = startY + 50;
        const cp2X = endX;
        const cp2Y = endY - 50;

        const pathData = `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`;

        return (
          <motion.path
            key={`${parent.id}-${task.id}`}
            d={pathData}
            fill="none"
            stroke="#475569"
            strokeWidth="2"
            strokeDasharray="4 4"
            markerEnd="url(#arrowhead)"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeInOut", delay: 0.2 }}
          />
        );
      });
    });
  };

  return (
    <div className="relative w-full overflow-auto bg-slate-900/50 rounded-xl border border-slate-800 h-full min-h-[700px] shadow-inner custom-scrollbar">
      
      {/* X軸（時間軸）- 上部に表示 */}
      <div className="sticky top-0 z-20 bg-slate-900/90 backdrop-blur-md border-b border-slate-800">
        <div className="h-16 relative">
          {/* 時間軸のマーク */}
          {timeAxisMarks.map((mark, index) => (
            <div
              key={index}
              className="absolute top-0 bottom-0 flex flex-col items-center justify-center"
              style={{ left: `${mark.x}px` }}
            >
              <div className="text-base font-semibold text-slate-300 mb-1">
                {mark.label}
              </div>
              <div className="w-px h-4 bg-slate-600"></div>
            </div>
          ))}
        </div>
      </div>

      {/* Time Grid Background */}
      <div className="absolute inset-0 pointer-events-none opacity-10 top-16" 
           style={{ 
             backgroundImage: `linear-gradient(90deg, ${timeAxisMarks.map(mark => `transparent ${mark.x - 1}px, #334155 ${mark.x}px, #334155 ${mark.x + 1}px, transparent ${mark.x + 2}px`).join(', ')})`,
             backgroundSize: '100% 100%'
           }}>
      </div>

      {/* SVG for connections */}
      <svg className="absolute top-16 left-0 w-full h-full pointer-events-none overflow-visible z-0">
        <defs>
          <marker
            id="arrowhead"
            markerWidth="12"
            markerHeight="8"
            refX="10"
            refY="4"
            orient="auto"
          >
            <polygon points="0 0, 12 4, 0 8" fill="#475569" />
          </marker>
        </defs>
        {renderConnections()}
      </svg>

      {/* Tasks Container */}
      <div className="relative z-10 w-full" style={{ height: containerHeight - 64, paddingTop: '20px' }}>
        {processedTasks.map((task) => (
          <motion.div
            key={task.id}
            initial={{ opacity: 0, scale: 0.8, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, delay: task.originalIndex * 0.15 }}
            className={`absolute rounded-xl p-5 cursor-pointer transition-all duration-300 group border-2
              ${activeTaskId === task.id ? 'ring-3 ring-white/50 scale-105 z-20' : 'hover:scale-102 hover:brightness-110 z-10'}
              ${getStatusStyle(task)}
            `}
            style={{
              left: `${task.x}px`,
              top: `${task.y}px`,
              width: `${task.width}px`,
              minHeight: '120px'
            }}
            onClick={() => onTaskClick(task)}
          >
            <div className="flex flex-col h-full justify-between text-white">
              
              {/* タスクヘッダー */}
              <div className="flex justify-between items-start gap-3 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  {getIcon(task.type)}
                  <div className="min-w-0">
                    {task.titleLines.map((line, index) => (
                      <div 
                        key={index} 
                        className="font-bold text-base shadow-sm drop-shadow-md leading-tight"
                        style={{ 
                          wordBreak: 'break-all',
                          hyphens: 'auto'
                        }}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* 警告アイコン */}
                {task.humanApproved === false && (
                  <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                )}
              </div>
              
              {/* 効率化インジケーター */}
              <div className="mb-3">
                <div className="flex items-center gap-2 text-sm text-slate-200 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                  <span className="font-medium">{task.timeSavings.efficiency}% 効率化</span>
                  <span className="text-green-400 font-mono font-bold">-{task.timeSavings.savedTime}分</span>
                </div>
                <div className="w-full bg-slate-700/50 rounded-full h-2">
                  <div 
                    className="bg-gradient-to-r from-green-500 to-emerald-400 h-2 rounded-full transition-all duration-1000"
                    style={{ width: `${task.timeSavings.efficiency}%` }}
                  ></div>
                </div>
              </div>
              
              {/* タスク詳細情報 */}
              <div className="flex justify-between items-end text-sm font-mono">
                <div className="flex flex-col gap-1">
                  <span className="text-slate-300">
                    {format(new Date(task.startTime), 'HH:mm')} - {format(new Date(task.endTime), 'HH:mm')}
                  </span>
                </div>
                <div className="flex flex-col gap-1 items-end">
                    {task.status === TaskStatus.WAITING_REVIEW && (
                      <span className="text-yellow-300 font-bold">✎ Draft</span>
                    )}
                    {task.status === TaskStatus.COMPLETED && task.humanApproved !== false && (
                      <span className="text-emerald-400 font-bold">✓ Done</span>
                    )}
                    {task.humanApproved === false && (
                      <span className="text-yellow-400 font-bold">⚠ 要確認</span>
                    )}
                </div>
              </div>
            </div>
            
            {/* Connector Dots */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg" />
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg" />
          </motion.div>
        ))}
      </div>
    </div>
  );
};
