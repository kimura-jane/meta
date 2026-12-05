// Only instantiated for the isolated iOS invitation stage.
export const DAY = 86_400_000;
const REPORT_PREFIX = "moderation:reports:";
const BLOCK_PREFIX = "moderation:blocks:";
const LAST_REPORT = "moderation:report-window:";
const categories = ["harassment", "privacy", "inappropriate", "other"] as const;
type Category = typeof categories[number];
type Status = "new" | "reviewed" | "resolved";
export type Member = { id: string; hash: string; label: string; role: "host" | "member"; agoraUid:number };
export type Report = {
  id: string; reporterId: string; subjectId: string; category: Category; note: string;
  createdAt: number; expiresAt: number; status: Status; updatedAt: number;
};
export interface ModerationStorage {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, data: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(opts: {prefix: string;limit?: number}): Promise<Map<string,T>>;
  setAlarm(timeMs: number): Promise<void>;
}

export function parseMembers(raw: unknown): Map<string,Member> | null {
  if (typeof raw !== "string" || raw.length > 100_000) return null;
  try {
    const p = JSON.parse(raw);
    if (!Array.isArray(p) || p.length < 1 || p.length > 300) return null;
    const members = new Map<string, Member>();
    const hashes = new Set<string>(), uids = new Set<number>();
    for (const m of p) {
      if (!m || typeof m !== "object" || !/^[a-z0-9_-]{12,40}$/.test(m.id)
          || typeof m.hash !== "string" || !/^[a-f0-9]{64}$/.test(m.hash)
          || typeof m.label !== "string" || m.label.trim().length < 1 || m.label.length > 40
          || !["member","host"].includes(m.role) || members.has(m.id) || hashes.has(m.hash)
          || !Number.isSafeInteger(m.agoraUid) || m.agoraUid<1 || m.agoraUid>0xffffffff || uids.has(m.agoraUid)) return null;
      members.set(m.id, {id:m.id, hash:m.hash, label:m.label.trim(), role:m.role, agoraUid:m.agoraUid});
      hashes.add(m.hash); uids.add(m.agoraUid);
    }
    if (![...members.values()].some(m => m.role === "host")) return null;
    return members;
  } catch { return null; }
}

export async function hashSecret(secret: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}

export async function authenticateInvite(members: Map<string,Member>, value: unknown): Promise<Member | null> {
  if (typeof value !== "string") return null;
  const m = /^([a-z0-9_-]{12,40})\.([a-zA-Z0-9_-]{40,80})$/.exec(value.trim());
  if (!m) return null;
  const found = members.get(m[1]);
  const result = await hashSecret(m[2]);
  const expected = found?.hash || "0".repeat(64);
  let diff = 0;
  for(let i=0;i<64;i++) diff |= result.charCodeAt(i)^expected.charCodeAt(i);
  return diff === 0 && found ? found : null;
}

export function policyText(input: unknown, max: number): string | null {
  if (typeof input !== "string" || input.length > max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(input)) return null;
  return input.normalize("NFKC").trim();
}

export function allowsChat(input: unknown, configuredTerms: readonly string[]): string | null {
  const result = policyText(input, 400);
  if (!result || /(?:https?:\/\/|www\.)/i.test(result)) return null;
  const folded = result.toLocaleLowerCase();
  return configuredTerms.some(term => folded.includes(term)) ? null : result;
}

export class Moderation {
  private queue: Promise<unknown> = Promise.resolve();
  private storage: ModerationStorage;
  readonly members: Map<string,Member>;
  readonly retentionMs:number;
  private now:()=>number;
  constructor(storage:ModerationStorage,members:Map<string,Member>,retentionMs:number,now=()=>Date.now()) {
    this.storage=storage; this.members=members; this.retentionMs=retentionMs; this.now=now;
  }
  private serial<T>(work:()=>Promise<T>): Promise<T> {
    const run=this.queue.then(work);
    this.queue=run.catch(() => undefined);
    return run;
  }
  async blockedBy(id: string): Promise<string[]> {
    return (await this.storage.get<string[]>(BLOCK_PREFIX+id) ?? []).filter(x=>this.members.has(x));
  }
  async setBlocked(owner: string, subject: unknown, blocked: boolean): Promise<string[]> {
    if(typeof subject !== "string" || subject===owner || !this.members.has(owner) || !this.members.has(subject)) throw Error("INVALID_MEMBER");
    return this.serial(async()=>{
      const entries=new Set(await this.blockedBy(owner));
      if(blocked) entries.add(subject); else entries.delete(subject);
      const result=[...entries];
      await this.storage.put(BLOCK_PREFIX+owner,result);
      return result;
    });
  }
  async report(reporter: string, subject: unknown, category: unknown, note: unknown): Promise<Report> {
    const safe=policyText(note ?? "",500);
    if(typeof subject!=="string" || subject===reporter || !this.members.has(reporter) ||
      !this.members.has(subject) || typeof category!=="string" || !categories.includes(category as Category) || safe===null) {
      throw Error("INVALID_REPORT");
    }
    return this.serial(async()=>{
      const now=this.now(), bucket=await this.storage.get<{day:number,count:number}>(LAST_REPORT+reporter);
      const day=Math.floor(now/DAY), count=bucket?.day===day?bucket.count:0;
      if(count>=5) throw Error("REPORT_LIMIT");
      const existing=await this.storage.list<Report>({prefix:REPORT_PREFIX,limit:501});
      if(existing.size>=500) throw Error("REPORT_QUEUE_FULL");
      const report:Report={id:crypto.randomUUID(),reporterId:reporter,subjectId:subject,category:category as Category,note:safe,createdAt:now,expiresAt:now+this.retentionMs,status:"new",updatedAt:now};
      // Ensure an expiry alarm is scheduled before acknowledging any durable report.
      await this.storage.setAlarm(Math.min(report.expiresAt,...[...existing.values()].map(x=>x.expiresAt)));
      await this.storage.put(LAST_REPORT+reporter,{day,count: count+1});
      await this.storage.put(REPORT_PREFIX+report.id,report);
      return report;
    });
  }
  async listReports():Promise<Report[]> {
    const values=await this.storage.list<Report>({prefix:REPORT_PREFIX,limit:501});
    return [...values.values()].filter(r=>r.expiresAt>this.now()).sort((a,b)=>b.createdAt-a.createdAt);
  }
  async mark(id: unknown, status: unknown):Promise<Report> {
    if(typeof id!=="string" || !/^[a-f0-9-]{36}$/.test(id) || !["reviewed","resolved"].includes(String(status))) throw Error("INVALID_REPORT");
    return this.serial(async()=>{
      const key=REPORT_PREFIX+id, report=await this.storage.get<Report>(key);
      if(!report || report.expiresAt<=this.now()) throw Error("REPORT_EXPIRED");
      const next={...report,status:status as Status,updatedAt:this.now()};
      await this.storage.put(key,next);
      return next;
    });
  }
  async alarm():Promise<void>{
    return this.serial(async()=>{
      const reports=await this.storage.list<Report>({prefix:REPORT_PREFIX,limit:501});
      const now=this.now(), future:number[]=[];
      for(const [key,item] of reports){
        if(item.expiresAt<=now) await this.storage.delete(key); else future.push(item.expiresAt);
      }
      const buckets=await this.storage.list<{day:number}>({prefix:LAST_REPORT,limit:301});
      for(const [key,value] of buckets) if(value.day<Math.floor(now/DAY)) await this.storage.delete(key);
      if(future.length) await this.storage.setAlarm(Math.min(...future));
    });
  }
}
