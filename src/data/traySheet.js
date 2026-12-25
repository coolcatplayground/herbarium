// How the determination key's sheet of small pictures is laid out: drawn by
// scripts/fetch-sprites.mjs, read by components/SpecimenTray.jsx.
export const TRAY_COLUMNS = 13;
export const trayRows = (count) => Math.ceil(count / TRAY_COLUMNS);
