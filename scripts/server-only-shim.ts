// No-op shim para correr módulos server-only desde scripts tsx.
// Los scripts en ./ tocan DB/Blob/AI reales — usar con cuidado.
// Ver scripts/tsconfig.json (paths.server-only apunta acá).
export {};
