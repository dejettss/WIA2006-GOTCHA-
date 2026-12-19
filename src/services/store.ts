/** The only data functions that are not tied to one feature. Screens use this file, never src/data/db. */
export { getVersion, initDb, resetDb, subscribe } from '../data/db'
