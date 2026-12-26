import type {
  Bootstrap,
  Capability,
  Job,
  JobFilter,
  LoginInput,
  Session,
  Tenant,
  User,
} from './types';
import { formatTime, isToday } from '@/src/utils/date';

const CAPABILITIES: Capability[] = ['jobs.view', 'jobs.execute', 'gps.track'];

const TENANT: Tenant = {
  code: 'musteri-a',
  name: 'Müşteri A',
  serverUrl: 'https://musteri-a.example.com',
  database: 'musteri_a',
  branding: { primaryColor: '#0F766E' },
};

const USER: User = {
  id: 7,
  name: 'Ali Veli',
  email: 'saha@example.com',
};

const PEST_TYPES = [
  { value: 'cockroach', label: 'Hamamböceği' },
  { value: 'rodent', label: 'Fare' },
  { value: 'mosquito', label: 'Sivrisinek' },
  { value: 'ant', label: 'Karınca' },
];

const DICTIONARY_PEST_TYPES = PEST_TYPES.map((item, index) => ({
  id: index + 1,
  name: item.label,
}));

const DICTIONARY_PRODUCTS = [
  { id: 1, name: 'Biyosidal Ürün A' },
  { id: 2, name: 'Dezenfektan B' },
  { id: 3, name: 'Kanal Temizleyici C' },
];

function isoAt(dayOffset: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function todayAgo(hours: number): string {
  const now = new Date();
  const target = new Date(now.getTime() - hours * 60 * 60 * 1000);
  if (target.getDate() !== now.getDate()) {
    target.setHours(0, 0, 1, 0);
  }
  return target.toISOString();
}

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

const seedJobs: Job[] = [
  {
    id: 101,
    name: 'FO-2026-00101',
    subject: 'Haşere kontrolü',
    status: 'planned',
    priority: '1',
    start_date: todayAgo(1),
    end_date: hoursFromNow(1),
    customer: { id: 5, name: 'Örnek Gıda A.Ş.', phone: '+90 532 000 00 01' },
    address: {
      id: 6,
      name: 'Merkez Depo',
      street: 'Atatürk Cad. No:12',
      district: 'Kadıköy',
      city: 'İstanbul',
      lat: 40.9903,
      lng: 29.027,
    },
    team: { id: 2, name: 'Ekip A' },
    description: 'Depo ve üretim alanında periyodik ilaçlama. Gıda temas yüzeyleri korunacak.',
    write_date: isoAt(0, 7, 30),
  },
  {
    id: 102,
    name: 'FO-2026-00102',
    subject: 'Su deposu dezenfeksiyonu',
    status: 'progress',
    priority: '2',
    start_date: todayAgo(2),
    end_date: hoursFromNow(1),
    customer: { id: 7, name: 'Örnek Otel', phone: '+90 212 000 00 02' },
    address: {
      id: 8,
      name: 'Ana Bina',
      street: 'Barbaros Bulvarı No:45',
      district: 'Beşiktaş',
      city: 'İstanbul',
      lat: 41.0422,
      lng: 29.0094,
    },
    team: { id: 3, name: 'Ekip B' },
    description: 'Ana su deposu, hidrofor ve filtre hattı dezenfeksiyonu.',
    write_date: isoAt(0, 12, 10),
  },
  {
    id: 103,
    name: 'FO-2026-00103',
    subject: 'Yağlı kanal temizliği',
    status: 'done',
    priority: '0',
    start_date: isoAt(-1, 10),
    end_date: isoAt(-1, 11, 30),
    customer: { id: 9, name: 'Örnek Restoran', phone: '+90 212 000 00 03' },
    address: {
      id: 10,
      name: 'Mutfak',
      street: 'Halaskargazi Cad. No:8',
      district: 'Şişli',
      city: 'İstanbul',
      lat: 41.0602,
      lng: 28.9877,
    },
    team: { id: 2, name: 'Ekip A' },
    description: 'Davlumbaz ve dikey kanal temizliği; sertifika düzenlendi.',
    write_date: isoAt(-1, 12),
  },
  {
    id: 104,
    name: 'FO-2026-00104',
    subject: 'Periyodik ilaçlama',
    status: 'planned',
    priority: '1',
    start_date: isoAt(1, 11),
    end_date: isoAt(1, 12),
    customer: { id: 11, name: 'Örnek Plaza', phone: '+90 212 000 00 04' },
    address: {
      id: 12,
      name: 'B Blok',
      street: 'Levent Cad. No:20',
      district: 'Levent',
      city: 'İstanbul',
      lat: 41.0814,
      lng: 29.009,
    },
    team: { id: 4, name: 'Ekip C' },
    description: 'Ortak alan ve otopark periyodik ilaçlama.',
    write_date: isoAt(0, 9, 5),
  },
  {
    id: 105,
    name: 'FO-2026-00105',
    subject: 'Acil haşere müdahalesi',
    status: 'done',
    priority: '3',
    start_date: todayAgo(3),
    end_date: todayAgo(2),
    customer: { id: 13, name: 'Örnek Market', phone: '+90 216 000 00 05' },
    address: {
      id: 14,
      name: 'Şube 3',
      street: 'Bağdat Cad. No:110',
      district: 'Üsküdar',
      city: 'İstanbul',
      lat: 41.0255,
      lng: 29.015,
    },
    team: { id: 3, name: 'Ekip B' },
    description: 'Depo raf arkasında hamamböceği şikâyeti üzerine acil müdahale.',
    write_date: isoAt(0, 9, 10),
  },
];

let jobs: Job[] = clone(seedJobs);

export function resetMockState(): void {
  jobs = clone(seedJobs);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function delay(ms = 320): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeServerUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function serverIsValid(serverUrl: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(serverUrl);
}

export async function listDatabases(serverUrl: string): Promise<string[]> {
  await delay(500);
  const normalized = normalizeServerUrl(serverUrl);
  if (!serverIsValid(normalized)) {
    throw new Error('Geçerli bir sunucu adresi gir (https://...).');
  }
  return ['musteri_a', 'musteri_b', 'demo'];
}

export async function login(input: LoginInput): Promise<Session> {
  await delay(450);

  const serverUrl = normalizeServerUrl(input.serverUrl);
  const database = input.database.trim();

  if (!serverIsValid(serverUrl)) {
    throw new Error('Geçerli bir sunucu adresi gir (https://...).');
  }
  if (!database) {
    throw new Error('Veritabanı adı zorunlu.');
  }
  if (!input.email.trim() || !input.password.trim()) {
    throw new Error('E-posta ve şifre zorunlu.');
  }

  const tenant: Tenant = {
    ...TENANT,
    code: database,
    name: database === 'musteri_a' ? 'Müşteri A' : database === 'demo' ? 'Demo' : database,
    serverUrl,
    database,
  };

  return {
    token: `mock-token-${Date.now()}`,
    user: USER,
    tenant,
    capabilities: CAPABILITIES,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function logout(): Promise<void> {
  await delay(120);
}

export async function bootstrap(): Promise<Bootstrap> {
  await delay();
  return {
    tenant: TENANT,
    user: USER,
    capabilities: CAPABILITIES,
    dictionaries: {
      pest_types: DICTIONARY_PEST_TYPES,
      products: DICTIONARY_PRODUCTS,
    },
    api_version: 'v1',
    min_app_version: '1.0.0',
  };
}

export async function listJobs(filter: JobFilter): Promise<Job[]> {
  await delay();
  const now = new Date();

  const filtered = jobs
    .filter((job) => {
      if (filter === 'all') return true;
      if (filter === 'today') return isToday(job.start_date);
      return (
        new Date(job.start_date).getTime() > now.getTime() &&
        job.status !== 'done' &&
        job.status !== 'cancel'
      );
    })
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())
;

  return clone(filtered);
}

export async function getJob(id: number): Promise<Job> {
  await delay(220);
  const job = jobs.find((item) => item.id === id);
  if (!job) throw new Error('İş bulunamadı.');
  return clone(job);
}

export async function updateJobStatus(
  id: number,
  action: 'start' | 'done' | 'cancel',
): Promise<Job> {
  await delay(380);
  const job = jobs.find((item) => item.id === id);
  if (!job) throw new Error('İş bulunamadı.');

  if (action === 'start' && job.status !== 'planned') {
    throw new Error('Bu iş yalnızca planlandı durumundayken başlatılabilir.');
  }
  if (action === 'done' && job.status !== 'progress') {
    throw new Error('Bu iş yalnızca devam ediyorken bitirilebilir.');
  }
  if (
    (action === 'start' || action === 'done') &&
    new Date(job.start_date).getTime() > Date.now()
  ) {
    throw new Error(
      `Bu işin saatine daha var. Planlanan başlangıç: ${formatTime(job.start_date)}`,
    );
  }
  if (action === 'cancel' && ['done', 'cancel'].includes(job.status)) {
    throw new Error('Bu iş artık iptal edilemez.');
  }

  job.status = action === 'start' ? 'progress' : action === 'done' ? 'done' : 'cancel';
  if (action === 'done') {
    job.end_date = new Date().toISOString();
  }
  job.write_date = new Date().toISOString();

  return clone(job);
}

export async function saveJobLocation(
  id: number,
  location: NonNullable<Job['location']>,
): Promise<Job> {
  await delay(300);
  const job = jobs.find((item) => item.id === id);
  if (!job) throw new Error('İş bulunamadı.');
  if (['done', 'cancel'].includes(job.status)) {
    throw new Error('Kapanmış iş için konum güncellenemez.');
  }

  job.location = location;
  job.write_date = new Date().toISOString();
  return clone(job);
}

export const mockApi = {
  listDatabases,
  login,
  logout,
  bootstrap,
  listJobs,
  getJob,
  updateJobStatus,
  saveJobLocation,
};