/**
 * 폰트 소스를 정해 npm 스크립트를 실행한다 (Windows · macOS · Linux 공통, cross-env 대신)
 *   node scripts/with-fonts.mjs <local|cdn> <npm 스크립트 이름>
 *   예) node scripts/with-fonts.mjs local build   → FONT_SOURCE=local npm run build (postbuild 포함)
 */
import { spawnSync } from 'node:child_process';

const [source, script] = process.argv.slice(2);
if (!['local', 'cdn'].includes(source) || !script) {
  console.error('사용법: node scripts/with-fonts.mjs <local|cdn> <npm 스크립트>');
  process.exit(1);
}

console.log(`[fonts] FONT_SOURCE=${source} → npm run ${script}`);
const result = spawnSync('npm', ['run', script], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, FONT_SOURCE: source },
});
process.exit(result.status ?? 1);
