import pg from "pg";

let pool;

export class ShopError extends Error {}

export function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function database() {
  if (!databaseConfigured()) throw new ShopError("DATABASE_URL을 설정해 주세요.");
  if (pool) return pool;
  pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
  });
  pool.on("error", () => console.warn("장부의 유휴 연결이 종료되었습니다."));
  return pool;
}

export async function closeDatabase() {
  if (pool) await pool.end();
}

export async function transaction(work) {
  const client = await database().connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

export function shopErrorMessage(error, fallback) {
  if (error instanceof ShopError) return error.message;
  if (error?.code === "42P01") return "장부 초기화가 필요합니다. npm run db:setup을 실행해 주세요.";
  if (error?.code === "23505" && error.constraint === "products_slug_key") return "이미 사용한 상품 슬러그입니다.";
  return fallback;
}
