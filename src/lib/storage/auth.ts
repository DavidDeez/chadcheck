export interface StoredAccount {
  id: string;
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthSession {
  accountId: string;
  email: string;
  displayName: string;
  isGuest: boolean;
  signedInAt: string;
}

const ACCOUNTS_KEY = "chadcheck_accounts_v1";
const SESSION_KEY = "chadcheck_session_v1";

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSalt(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toHex(bytes.buffer);
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Computes a salted SHA-256 password digest using browser Web Crypto API.
 * Falls back cleanly if crypto.subtle is unavailable (e.g., non-HTTPS LAN IP).
 */
async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return toHex(digest);
  }
  // Lightweight fallback hash for insecure HTTP LAN testing only
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

function loadAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getActiveSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(SESSION_KEY) ??
      window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSession, remember = true): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(session);
  if (remember) {
    window.localStorage.setItem(SESSION_KEY, serialized);
    window.sessionStorage.removeItem(SESSION_KEY);
  } else {
    window.sessionStorage.setItem(SESSION_KEY, serialized);
    window.localStorage.removeItem(SESSION_KEY);
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
}

export function clearAllAccounts(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCOUNTS_KEY);
  clearSession();
}

export async function signUpLocalAccount(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthSession> {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();

  if (!displayName) {
    throw new Error("Please enter your display name.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (params.password.length < 6) {
    throw new Error("Password must be at least 6 characters long.");
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.email === email)) {
    throw new Error("An account with this email already exists on this device. Please log in instead.");
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(params.password, salt);
  const now = new Date().toISOString();

  const account: StoredAccount = {
    id: `acct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    email,
    displayName,
    salt,
    passwordHash,
    createdAt: now,
  };

  saveAccounts([...accounts, account]);

  const session: AuthSession = {
    accountId: account.id,
    email: account.email,
    displayName: account.displayName,
    isGuest: false,
    signedInAt: now,
  };
  persistSession(session, true);
  return session;
}

export async function logInLocalAccount(params: {
  email: string;
  password: string;
  remember?: boolean;
}): Promise<AuthSession> {
  const email = params.email.trim().toLowerCase();
  const accounts = loadAccounts();
  const match = accounts.find((a) => a.email === email);

  if (!match) {
    throw new Error("No local account found for that email on this device.");
  }

  const candidateHash = await hashPassword(params.password, match.salt);
  if (candidateHash !== match.passwordHash) {
    throw new Error("Incorrect password. Please try again.");
  }

  const session: AuthSession = {
    accountId: match.id,
    email: match.email,
    displayName: match.displayName,
    isGuest: false,
    signedInAt: new Date().toISOString(),
  };
  persistSession(session, params.remember ?? true);
  return session;
}

export function createGuestSession(): AuthSession {
  const session: AuthSession = {
    accountId: "primary_local_user",
    email: "local@device",
    displayName: "Local Guest",
    isGuest: true,
    signedInAt: new Date().toISOString(),
  };
  persistSession(session, true);
  return session;
}
