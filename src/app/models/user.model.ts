/** Roles del sistema. Deben coincidir con tbl_roles en la base de datos. */
export enum Role {
  Admin = 1,
  Coordinator = 2,
  Assistant = 3,
}

export interface RoleModel {
  id: number;
  name: string;
  description: string | null;
}

/** Usuario tal como lo devuelve la API. */
export interface UserDto {
  id: number;
  email: string;
  name: string;
  first_name: string | null;
  last_name: string | null;
  id_role: number;
  role: string;
  id_status: number;
  pending_setup: number;
  setup_token_expires: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface UserModel {
  id: number;
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  idRole: number;
  role: string;
  idStatus: number;
  /** Aún no define su contraseña desde el enlace de invitación. */
  pendingSetup: boolean;
  /** Vencimiento del último enlace enviado (invitación o restablecimiento). */
  setupTokenExpires: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export const STATUS_ACTIVE = 1;
export const STATUS_INACTIVE = 2;

export const userAdapter = (dto: UserDto): UserModel => ({
  id: dto.id,
  email: dto.email,
  name: dto.name,
  firstName: dto.first_name,
  lastName: dto.last_name,
  idRole: dto.id_role,
  role: dto.role,
  idStatus: dto.id_status,
  pendingSetup: Number(dto.pending_setup) === 1,
  setupTokenExpires: dto.setup_token_expires ? new Date(dto.setup_token_expires) : null,
  lastLoginAt: dto.last_login_at ? new Date(dto.last_login_at) : null,
  createdAt: new Date(dto.created_at),
});

/** Datos del formulario de alta o edición de usuario. */
export interface UserFormValue {
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  idRole: number;
}

/** Resultado de enviar un enlace de acceso por correo. */
export interface AccessLinkResult {
  /** true si el correo salió. */
  sent: boolean;
  /** Solo en desarrollo sin SMTP: el enlace para compartirlo a mano. */
  link?: string;
}

/** Datos del enlace del correo, para mostrar la pantalla correcta. */
export interface AccessLinkInfo {
  name: string;
  email: string;
  /** true: invitación (cuenta nueva). false: restablecimiento. */
  pendingSetup: boolean;
}
