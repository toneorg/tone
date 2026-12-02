import type { ConfigDoLoader } from "@tone/contracts/loader";

export declare const ORCAMENTO_GZIP: number;
export declare const CONFIG_DE_EXEMPLO: ConfigDoLoader;
export declare function construirLoader(): Promise<string>;
export declare function medir(bundle: string): Promise<{ bytes: number; gzip: number }>;
