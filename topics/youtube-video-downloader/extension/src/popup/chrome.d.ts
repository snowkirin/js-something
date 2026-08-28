// popup이 사용하는 chrome.* API의 최소 타입 선언 (@types/chrome 설치 없이 typecheck 통과용)
declare const chrome: {
  tabs: {
    query(queryInfo: { active?: boolean; currentWindow?: boolean }): Promise<Array<{ url?: string }>>;
  };
  storage: {
    session: {
      get(keys: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
      remove(keys: string): Promise<void>;
    };
  };
};
