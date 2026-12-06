/** `GET /users` row (backend `UserResponseDto`). */
export interface User {
  userId: number;
  username: string;
  email: string;
  fullName: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  roles: string[];
  createdAt: string;
}

/** `GET /users` query: server-side paging, search and status filter. */
export interface UserListParams {
  page: number;
  limit?: number;
  search?: string;
  status?: User['status'];
}

/** `GET /users` payload (shared `PaginatedData` shape on the backend). */
export interface UserListPage {
  items: User[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface CreateUserInput {
  name: string;
  email: string;
  role: string;
}
