export type JobStatus = 'draft' | 'planned' | 'progress' | 'done' | 'cancel';
export type JobFilter = 'today' | 'upcoming' | 'all';

export type Capability = 'jobs.view' | 'jobs.execute' | 'gps.track';

export interface Tenant {
  code: string;
  name: string;
  serverUrl?: string;
  database?: string;
  branding?: {
    primaryColor?: string;
    logoUrl?: string;
  };
}

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Customer {
  id: number;
  name: string;
  phone?: string;
}

export interface Address {
  id: number;
  name: string;
  street?: string;
  district?: string;
  city?: string;
  lat?: number;
  lng?: number;
}

export interface Team {
  id: number;
  name: string;
}

export interface Job {
  id: number;
  name: string;
  subject: string;
  status: JobStatus;
  priority: '0' | '1' | '2' | '3';
  start_date: string;
  end_date?: string;
  customer: Customer;
  address: Address;
  team: Team;
  description?: string;
  /** Location captured on the device when the crew starts the job. */
  location?: GeoPoint;
  write_date: string;
}

export interface LoginInput {
  serverUrl: string;
  database: string;
  email: string;
  password: string;
  deviceName?: string;
}

export interface Session {
  token: string;
  user: User;
  tenant: Tenant;
  capabilities: Capability[];
  expires_at: string;
}

export interface IdName {
  id: number;
  name: string;
}

export interface Bootstrap {
  tenant: Tenant;
  user: User;
  capabilities: Capability[];
  dictionaries: {
    pest_types: IdName[];
    products: IdName[];
  };
  api_version: string;
  min_app_version: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  /** Accuracy radius in metres, when the device reports it. */
  accuracy?: number;
  captured_at: string;
  /** `last_known` is only used when the fresh fix times out. */
  source?: 'device' | 'last_known';
}
