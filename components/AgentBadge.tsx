import React from 'react';
import { Agent } from '../types';

interface AgentBadgeProps {
  agentId: string;
  size?: 'sm' | 'md';
}

// Mock agent database
const AGENTS: Record<string, Agent> = {
  'gemini-1': { id: 'gemini-1', name: 'Gemini Pro', role: 'プランナー', avatar: '✨', model: 'gemini-2.5-flash' },
  'claude-1': { id: 'claude-1', name: 'Claude Code', role: 'エンジニア', avatar: '🐿️', model: 'claude-3.5-sonnet' },
  'human-1': { id: 'human-1', name: '人間 PM', role: 'レビュアー', avatar: '👤', model: 'Human' },
};

export const AgentBadge: React.FC<AgentBadgeProps> = ({ agentId, size = 'md' }) => {
  const agent = AGENTS[agentId] || AGENTS['gemini-1'];

  return (
    <div className={`flex items-center gap-2 ${size === 'sm' ? 'text-xs' : 'text-sm'} bg-slate-800/50 rounded-full pr-3 pl-1 py-1 border border-slate-700`}>
      <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-sm shadow-inner">
        {agent.avatar}
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-medium text-slate-200">{agent.name}</span>
        {size === 'md' && <span className="text-xs text-slate-500">{agent.role}</span>}
      </div>
    </div>
  );
};