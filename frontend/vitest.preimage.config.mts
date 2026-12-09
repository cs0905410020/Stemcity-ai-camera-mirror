// Reproduce new regressions against immutable pre-QA source without changing it.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {defineConfig} from 'vitest/config';
const root=fileURLToPath(new URL('..',import.meta.url));
const files=['src/hooks/use-session-recording.ts','src/hooks/use-tracking.ts','src/hooks/use-ai-try-on.ts','src/services/assistant/speech.ts','src/services/comparison.ts','src/services/outfit-storage.ts'];
const original=new Map(files.map(file=>[path.resolve(root,'frontend',file).replaceAll('\\','/'),execFileSync('git',['show',`f1a084d54f108069e10e5df8396d7e3312e6f2be:frontend/${file}`],{cwd:root,encoding:'utf8'})]));
export default defineConfig({resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},plugins:[{name:'immutable-qa-preimage',enforce:'pre',load(id){return original.get(id.split('?')[0].replaceAll('\\','/'));}}],test:{include:files.map(file=>file.replace(/\.ts$/,'.test.'+(file.includes('/hooks/')?'tsx':'ts'))),testTimeout:1500}});
