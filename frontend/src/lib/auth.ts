const TOKEN_KEY = "auth_token";

let memoryToken: string | null = null;

export const setAuthToken = (token: string) => {
  if (typeof window === "undefined") return;
  memoryToken = token;
  document.cookie = `${TOKEN_KEY}=1; path=/; max-age=604800; samesite=lax${process.env.NODE_ENV === "production" ? "; secure" : ""}`;
};

export const getAuthToken = () => {
  if (typeof window === "undefined") return null;
  return memoryToken;
};

export const clearAuthToken = () => {
  if (typeof window === "undefined") return;
  memoryToken = null;
  document.cookie = `${TOKEN_KEY}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
};
