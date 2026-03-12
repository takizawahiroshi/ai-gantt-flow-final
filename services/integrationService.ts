
// Google Calendar API連携サービス
export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  description?: string;
}

export interface ExternalIntegration {
  name: string;
  icon: string;
  color: string;
  connected: boolean;
  connect: () => Promise<void>;
}

// Google Calendar API連携
export const connectGoogleCalendar = async (): Promise<CalendarEvent[]> => {
  try {
    // 本番環境では実際のGoogle Calendar APIを使用
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
      // 実際のGoogle Calendar API呼び出し
      const response = await fetch('/api/calendar/events', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('google_access_token')}`,
          'Content-Type': 'application/json',
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.items.map((item: any) => ({
          id: item.id,
          summary: item.summary,
          start: item.start.dateTime || item.start.date,
          end: item.end.dateTime || item.end.date,
          location: item.location,
          description: item.description
        }));
      }
    }
    
    // 開発環境またはフォールバック用モックデータ
    return [
      {
        id: 'event-1',
        summary: '朝会 (Google Meet)',
        start: '2024-11-20T09:30:00+09:00',
        end: '2024-11-20T10:00:00+09:00',
        location: 'Google Meet'
      },
      {
        id: 'event-2', 
        summary: 'UXチームとデザインレビュー',
        start: '2024-11-20T11:00:00+09:00',
        end: '2024-11-20T12:00:00+09:00',
        location: '会議室A'
      },
      {
        id: 'event-3',
        summary: 'PMと同期ミーティング', 
        start: '2024-11-20T14:30:00+09:00',
        end: '2024-11-20T15:00:00+09:00'
      },
      {
        id: 'event-4',
        summary: '開発チーム振り返り',
        start: '2024-11-20T16:00:00+09:00', 
        end: '2024-11-20T17:00:00+09:00'
      }
    ];
  } catch (error) {
    console.error('Google Calendar連携エラー:', error);
    throw new Error('カレンダーデータの取得に失敗しました');
  }
};

// Gmail API連携
export const connectGmail = async () => {
  try {
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
      // 実際のGmail API
      const response = await fetch('/api/gmail/messages', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('google_access_token')}`,
          'Content-Type': 'application/json',
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.messages;
      }
    }
    
    console.log('Gmail連携準備完了（開発環境）');
    return [];
  } catch (error) {
    console.error('Gmail連携エラー:', error);
    throw new Error('Gmailデータの取得に失敗しました');
  }
};

// 外部ツール連携設定
export const externalIntegrations: ExternalIntegration[] = [
  {
    name: 'Google Calendar',
    icon: '📅',
    color: 'bg-blue-500',
    connected: false,
    connect: async () => {
      await connectGoogleCalendar();
    }
  },
  {
    name: 'Gmail',
    icon: '📧', 
    color: 'bg-red-500',
    connected: false,
    connect: async () => {
      await connectGmail();
    }
  },
  {
    name: 'Slack',
    icon: '💬',
    color: 'bg-purple-500', 
    connected: false,
    connect: async () => {
      console.log('Slack連携準備中...');
    }
  },
  {
    name: 'Notion',
    icon: '📝',
    color: 'bg-gray-500',
    connected: false, 
    connect: async () => {
      console.log('Notion連携準備中...');
    }
  },
  {
    name: 'Asana',
    icon: '✅',
    color: 'bg-orange-500',
    connected: false,
    connect: async () => {
      console.log('Asana連携準備中...');
    }
  },
  {
    name: 'Trello',
    icon: '📋',
    color: 'bg-blue-600',
    connected: false,
    connect: async () => {
      console.log('Trello連携準備中...');
    }
  }
];

// OAuth認証フロー（本番用）
export const initiateGoogleAuth = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID || 'your-client-id';
  const redirectUri = encodeURIComponent(window.location.origin + '/auth/callback');
  const scope = encodeURIComponent('https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/gmail.modify');
  
  const authUrl = `https://accounts.google.com/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}&response_type=code&access_type=offline&prompt=consent`;
  
  window.location.href = authUrl;
};
