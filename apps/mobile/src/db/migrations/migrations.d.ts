// Types for the migrations.js bundle that `drizzle-kit generate` writes (kept by hand; drizzle-kit does not touch it).
declare const migrations: {
  journal: { entries: { idx: number; when: number; tag: string; breakpoints: boolean }[] };
  migrations: Record<string, string>;
};
export default migrations;
