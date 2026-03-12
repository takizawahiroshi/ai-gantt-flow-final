
import { GoogleGenAI, Type } from "@google/genai";
import { Task, TaskStatus, Priority, TaskType } from '../types';

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Helper to get a random time today
const getTimeToday = (hour: number, minute: number = 0) => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

export const generateInitialTasks = async (dailyReport?: string, calendarEvents?: string): Promise<Task[]> => {
  try {
    const contextPrompt = `
    ${dailyReport ? `日報 / メモ:\n"${dailyReport}"` : ''}
    ${calendarEvents ? `カレンダーの予定:\n"${calendarEvents}"` : ''}
    `;

    const systemInstruction = `あなたはAIプロジェクトマネージャーです。開発者の1日のタスクリスト(5-7件)を作成してください。
    
    ルール:
    1. 提供された「日報」と「カレンダーの予定」を分析し、優先順位と空き時間を判断してください。
    2. カレンダーの予定がある時間帯にはタスクを入れないでください。
    3. 日報に未完了の作業がある場合は優先してください。
    4. 複雑なコーディングタスクは "Claude Code" (claude-1) に、計画や分析は "Gemini" (gemini-1) に割り当ててください。
    5. JSON配列形式で返してください。`;

    const userPrompt = `以下のコンテキストに基づいてタスクリストを作成してください:
    ${contextPrompt || 'シナリオ: フロントエンドエンジニアが新機能の実装、重大なバグ修正、チームミーティングへの参加を行う必要があります。'}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "タスクのタイトル (日本語)" },
              description: { type: Type.STRING, description: "詳細な説明 (日本語)" },
              yamlConfig: { type: Type.STRING, description: "このタスクの簡易YAML設定" },
              durationMinutes: { type: Type.NUMBER },
              priority: { type: Type.STRING, enum: ["Low", "Medium", "High", "Critical"] },
              agentName: { type: Type.STRING, description: "最適なAIエージェント名 (例: Claude, Gemini)" },
            },
            required: ["title", "description", "yamlConfig", "durationMinutes", "priority", "agentName"]
          }
        }
      }
    });

    const rawTasks = JSON.parse(response.text || '[]');
    let currentTime = new Date();
    currentTime.setHours(9, 0, 0, 0); // Start at 9 AM

    // Transform into our App's Task type
    return rawTasks.map((t: any, index: number) => {
      const start = new Date(currentTime);
      const end = new Date(currentTime.getTime() + t.durationMinutes * 60000);
      currentTime = end; // Next task starts after this one

      const isClaude = t.agentName.toLowerCase().includes('claude') || t.title.includes('実装') || t.title.includes('コード');

      return {
        id: `task-${index + 1}`,
        type: TaskType.DEVELOPMENT,
        title: t.title,
        description: t.description,
        yamlConfig: t.yamlConfig,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        priority: t.priority as Priority,
        status: TaskStatus.PENDING,
        agentId: isClaude ? 'claude-1' : 'gemini-1',
        dependencies: index > 0 ? [`task-${index}`] : [],
        output: ''
      };
    });

  } catch (error) {
    console.error("Failed to generate tasks:", error);
    // Fallback data
    return [
      {
        id: 'task-1',
        type: TaskType.DEVELOPMENT,
        title: '要件定義書の確認',
        description: 'PRDを読み込み、主要な制約事項と技術的な懸念点を洗い出します。',
        yamlConfig: 'task: analysis\ntype: manual\npriority: high',
        startTime: getTimeToday(9, 0),
        endTime: getTimeToday(10, 0),
        priority: Priority.HIGH,
        status: TaskStatus.PENDING,
        agentId: 'gemini-1',
        dependencies: []
      },
      {
        id: 'task-2',
        type: TaskType.DEVELOPMENT,
        title: 'アーキテクチャ設計',
        description: '新しい認証フローのシーケンス図を作成し、データモデルを定義します。',
        yamlConfig: 'task: design\noutput: diagram.png',
        startTime: getTimeToday(10, 30),
        endTime: getTimeToday(11, 30),
        priority: Priority.MEDIUM,
        status: TaskStatus.PENDING,
        agentId: 'claude-1',
        dependencies: ['task-1']
      }
    ];
  }
};

// Mock Communication Data Fetcher with proper Japanese encoding
export const fetchMockMessages = async (startTimeBase: Date): Promise<Task[]> => {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const baseTime = startTimeBase.getTime();

    return [
        {
            id: `msg-slack-${Date.now()}`,
            type: TaskType.COMMUNICATION_SLACK,
            title: 'Slack: 田中 (PM)',
            description: '仕様変更に関する緊急の確認事項があります。',
            yamlConfig: 'channel: #project-alpha\npriority: high',
            startTime: new Date(baseTime + 30 * 60000).toISOString(), // 30 mins later
            endTime: new Date(baseTime + 45 * 60000).toISOString(),
            priority: Priority.HIGH,
            status: TaskStatus.PENDING,
            agentId: 'gemini-1', // Gemini helps draft replies
            dependencies: [],
            messageContext: {
                sender: '田中 健太',
                avatar: '👨‍💼',
                platform: 'slack',
                timestamp: '10:45',
                content: '@frontend-team ログイン画面のデザインですが、クライアント要望で急遽「ゲストログイン」を追加する必要があります。工数と懸念点を教えてください。'
            }
        },
        {
            id: `msg-email-${Date.now()}`,
            type: TaskType.COMMUNICATION_EMAIL,
            title: 'Email: 鈴木 (Design)',
            description: 'デザインアセットの共有について',
            yamlConfig: 'subject: Design Assets v2',
            startTime: new Date(baseTime + 90 * 60000).toISOString(),
            endTime: new Date(baseTime + 105 * 60000).toISOString(),
            priority: Priority.MEDIUM,
            status: TaskStatus.PENDING,
            agentId: 'gemini-1',
            dependencies: [],
            messageContext: {
                sender: '鈴木 愛',
                avatar: '👩‍🎨',
                platform: 'email',
                timestamp: '11:30',
                content: 'お疲れ様です。鈴木です。\n\n先ほどのMTGで話したアイコンセットの修正版をFigmaにアップロードしました。\n実装前に確認をお願いします。\n\nリンク: figma.com/file/xyz...'
            }
        }
    ];
};

export const executeTaskAI = async (task: Task): Promise<string> => {
  try {
    // Communication Task Handling
    if (task.type === TaskType.COMMUNICATION_SLACK || task.type === TaskType.COMMUNICATION_EMAIL) {
        const prompt = `あなたは優秀なアシスタントです。以下の${task.type === TaskType.COMMUNICATION_SLACK ? 'Slackメッセージ' : 'メール'}に対する返信案を作成してください。
        
        送信者: ${task.messageContext?.sender}
        内容: "${task.messageContext?.content}"
        
        あなたの役割: フロントエンドエンジニア
        トーン: 丁寧かつ簡潔に。技術的な観点を含めてください。
        出力: 返信本文のみを出力してください。`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt
        });
        return response.text || "返信案の生成に失敗しました。";
    }

    // Standard Development Task Handling
    let systemPersona = "あなたは優秀なAIアシスタントです。";
    let modelId = 'gemini-2.5-flash';

    if (task.agentId === 'claude-1') {
        systemPersona = "あなたは 'Claude Code' です。世界最高峰のコーディング能力を持つAIエージェントとして振る舞ってください。簡潔かつ堅牢なコードを出力し、技術的な詳細を論理的に説明してください。";
    }

    const response = await ai.models.generateContent({
      model: modelId,
      contents: `以下のタスクを実行し、結果を出力してください。
      
      タスク名: ${task.title}
      詳細: ${task.description}
      設定 (YAML): ${task.yamlConfig}
      
      期待される出力: 実行ログ、または生成されたコード、または完了報告。日本語で出力してください。`,
      config: {
        systemInstruction: systemPersona
      }
    });
    return response.text || "タスクが正常に実行されました。";
  } catch (error) {
    console.error("AI Execution failed", error);
    return "シミュレーション: タスク完了 (AI API 接続不可)";
  }
};
