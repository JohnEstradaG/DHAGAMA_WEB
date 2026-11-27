export type LoginEvent = 'success' | 'wrong_password' | 'unknown_user' | 'not_activated' | 'locked' | 'logout';

export const LOGIN_EVENT_LABEL: Record<LoginEvent, string> = {
  success: 'Inicio correcto',
  wrong_password: 'Contraseña incorrecta',
  unknown_user: 'Usuario inexistente o inactivo',
  not_activated: 'Cuenta sin activar',
  locked: 'Cuenta bloqueada',
  logout: 'Cierre de sesión',
};

export interface LoginLogDto {
  id: number;
  id_user: number | null;
  email: string;
  user_name: string | null;
  event: LoginEvent;
  client: 'web' | 'mobile';
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface LoginLogModel {
  id: number;
  email: string;
  userName: string | null;
  event: LoginEvent;
  client: 'web' | 'mobile';
  ip: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export const loginLogAdapter = (dto: LoginLogDto): LoginLogModel => ({
  id: dto.id,
  email: dto.email,
  userName: dto.user_name,
  event: dto.event,
  client: dto.client,
  ip: dto.ip,
  userAgent: dto.user_agent,
  createdAt: new Date(dto.created_at),
});
