import { kv } from "@vercel/kv";

const KEYS_KEY = "or:keys";   // 存 OpenRouter API Keys（数组）
const ROLES_KEY = "or:roles"; // 存 角色配置（数组）

export async function getKeys() {
  return (await kv.get(KEYS_KEY)) || [];
}

export async function setKeys(arr) {
  await kv.set(KEYS_KEY, arr);
}

export async function getRoles() {
  return (await kv.get(ROLES_KEY)) || [];
}

export async function setRoles(arr) {
  await kv.set(ROLES_KEY, arr);
}
