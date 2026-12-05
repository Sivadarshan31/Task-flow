import { apiClient } from "./client";
import type { AuthResponse, User } from "../types";

export interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export async function registerApi(payload: RegisterInput): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>("/api/auth/register", payload);
  return data;
}

export async function loginApi(payload: LoginInput): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>("/api/auth/login", payload);
  return data;
}

export async function getMeApi(): Promise<User> {
  const { data } = await apiClient.get<User>("/api/auth/me");
  return data;
}
