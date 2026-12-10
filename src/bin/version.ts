import { formatVersion } from "../core/version.ts";

declare const TARS_VERSION: string;

process.stdout.write(formatVersion({ name: "tars", version: TARS_VERSION }));
