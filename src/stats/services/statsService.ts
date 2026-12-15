import apiClient from '@common/services/apiClient';
import type { Kind } from '../../types/pattern';
import type {
  ApiView,
  CategoryStats,
  DeployStats,
  FamilyNewStats,
  FamilyRisingStats,
  FamilyStats,
  RegisterStats,
  SampleStats,
} from '../types/stats';

const BASE = '/api/pattern/stats';

async function get<T>(path: string, params: Record<string, string | number | null | undefined>): Promise<T> {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v != null));
  return (await apiClient.get<T>(`${BASE}${path}`, { params: clean })).data;
}

export const getRegister = (view: ApiView, kind: Kind | null) => get<RegisterStats>('/register', { view, kind });
export const getFamily = (view: ApiView, kind: Kind | null, limit: number) => get<FamilyStats>('/family', { view, kind, limit });
export const getFamilyRising = (kind: Kind | null, limit: number) => get<FamilyRisingStats>('/family/rising', { kind, limit });
export const getFamilyNew = (view: ApiView, kind: Kind | null, limit: number) => get<FamilyNewStats>('/family/new', { view, kind, limit });
export const getCategory = (view: ApiView, kind: Kind | null, limit: number) => get<CategoryStats>('/category', { view, kind, limit });
export const getSample = (view: ApiView, kind: Kind | null) => get<SampleStats>('/sample', { view, kind });
export const getDeploy = (view: ApiView, kind: Kind | null) => get<DeployStats>('/deploy', { view, kind });
