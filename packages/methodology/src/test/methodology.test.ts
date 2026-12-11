import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { Methodology } from '../main/Methodology.js';

describe('Methodology', () => {

    let root: string;
    let methodology: Methodology;

    const read = (name: string) => readFileSync(join(root, name), 'utf8');

    function write(name: string, value: string) {
        mkdirSync(dirname(join(root, name)), { recursive: true });
        writeFileSync(join(root, name), value);
    }

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'flexent-methodology-'));
        methodology = new Methodology(root);
    });

    afterEach(() => {
        rmSync(root, {
            recursive: true,
            force: true,
        });
    });

    it('installs full rules, resolvable references and all three skills before any skill is invoked', () => {
        methodology.sync();
        for (const agent of ['AGENTS.md', '.agents/flexent/RULES.md', '.github/copilot-instructions.md',
            '.claude/rules/flexent.md', '.cursor/rules/flexent.mdc']) {
            const rules = read(agent);
            assert.ok(rules.includes('## Workspaces'));
            for (const [, path] of rules.matchAll(/\]\(([^)]+)\)/g)) {
                assert.ok(existsSync(resolve(root, dirname(agent), path)), agent + ' -> ' + path);
            }
        }
        for (const name of ['flexent', 'flexent-backend', 'flexent-frontend']) {
            assert.equal(read(`.agents/skills/${name}/SKILL.md`), read(`.claude/skills/${name}/SKILL.md`));
        }
        assert.equal(read('CLAUDE.md'), '@AGENTS.md\n');
        assert.ok(read('GEMINI.md').includes('@./AGENTS.md'));
        assert.deepEqual(methodology.check(), []);
        assert.deepEqual(methodology.sync(), []);
    });

    it('upgrades old blocks and pointer lines without disturbing local instructions or Nightshade', () => {
        const nightshade = '[Nightshade] Follow .agents/nightshade/RULES.md';
        for (const legacy of ['[Flexent] Follow old/path.md',
            '<!-- flexent-methodology:begin -->\r\nOld rules\r\n<!-- flexent-methodology:end -->']) {
            write('AGENTS.md', 'Local\r\n' + legacy + '\r\n' + nightshade + '\r\n');
            write('GEMINI.md', 'Workspace context\n');
            write('CLAUDE.md', 'Custom Claude instructions\n');
            write('.github/copilot-instructions.md', 'Copilot notes\n');
            write('.agents/skills/nightshade/SKILL.md', 'Nightshade skill\n');
            methodology.sync();
            assert.ok(read('AGENTS.md').startsWith('Local\r\n<!-- flexent-methodology:begin -->\r\n'));
            assert.ok(read('AGENTS.md').endsWith('<!-- flexent-methodology:end -->\r\n' + nightshade + '\r\n'));
            assert.ok(read('.github/copilot-instructions.md').startsWith('Copilot notes\n'));
            assert.ok(read('GEMINI.md').startsWith('Workspace context\n'));
            assert.equal(read('CLAUDE.md'), 'Custom Claude instructions\n');
            assert.equal(read('.agents/skills/nightshade/SKILL.md'), 'Nightshade skill\n');
            assert.deepEqual(methodology.sync(), []);
        }
    });

    it('repairs stale skill copies and links while keeping other skills intact', () => {
        methodology.sync();
        write('.agents/skills/flexent/extra.md', 'stale');
        const link = join(root, '.claude/skills/flexent-backend');
        rmSync(link, { recursive: true });
        symlinkSync('../../.agents/skills/flexent', link, 'dir');
        const rules = join(root, '.claude/rules/flexent.md');
        rmSync(rules);
        symlinkSync('../../.agents/flexent/RULES.md', rules);
        assert.equal(methodology.check().length, 3);
        methodology.sync();
        assert.equal(existsSync(join(root, '.agents/skills/flexent/extra.md')), false);
        assert.equal(read('.claude/skills/flexent-backend/SKILL.md'), read('.agents/skills/flexent-backend/SKILL.md'));
        assert.equal(read('.agents/flexent/RULES.md'), methodology.renderRules());
        assert.deepEqual(methodology.check(), []);
    });

    it('ships the generated always-on Cursor plugin rule', () => {
        const shipped = readFileSync(join(methodology.packageDir, 'rules/flexent.mdc'), 'utf8');
        assert.equal(shipped, methodology.renderCursorRule());
    });

});
