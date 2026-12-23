type Query = (sql: string, params?: unknown[]) => Promise<any[]>;
export function processJob(query: Query, storageRoot: string, job: { id: string; video_id: string }): Promise<void>;
export function runPending(query: Query, storageRoot: string): Promise<number>;
