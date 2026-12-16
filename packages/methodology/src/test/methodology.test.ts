import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { Methodology } from '../main/Methodology.js';

describe('Methodology', () => {

    let root: string;
    let methodology: Methodology;

    const read = (name: string) => readFileSync(join(root, name), 'utf8');

    function write(name: string, value: string) {
        mkdirSync(dirname(join(root, name)), { recursive: true });
        writeFileSync(join(root, name), value);
    }

    function checkLinks(file: string) {
        for (const [, path] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
            assert.ok(existsSync(resolve(root, dirname(file), path)), file + ' -> ' + path);
        }
    }

    function listTreePaths(file: string) {
        const paths = new Set<string>();
        for (const [, tree] of read(file).matchAll(/```text\n([\s\S]+?)\n```/g)) {
            const parents: string[] = [];
            for (const line of tree.split('\n')) {
                const name = line.trimStart();
                const depth = (line.length - name.length) / 4;
                assert.ok(Number.isInteger(depth) && depth <= parents.length, file + ' -> ' + line);
                assert.match(name, /^[^/]+\/?$/, file + ' -> ' + line);
                parents.length = depth;
                paths.add(parents.join('') + name);
                if (name.endsWith('/')) {
                    parents.push(name);
                }
            }
        }
        return paths;
    }

    function checkExamples(skill: string, paths: string[]) {
        const directory = '.agents/skills/' + skill + '/';
        const instructions = read(directory + 'SKILL.md');
        const examples = new Set<string>();
        for (const name of readdirSync(join(root, directory, 'references'))) {
            const file = 'references/' + name;
            assert.ok(instructions.includes('](' + file + ')'), file);
            checkLinks(directory + file);
            const content = read(directory + file);
            assert.equal(content, read('.claude/skills/' + skill + '/' + file));
            for (const section of content.split(/^### /m).slice(1)) {
                const path = section.split('`')[1];
                assert.match(section, /```\w+\n[\s\S]+\n```/, path);
                examples.add(path);
            }
        }
        for (const path of paths) {
            assert.ok(examples.has(path), skill + ' missing example for ' + path);
        }
    }

    function checkStructure() {
        const cli = join(methodology.packageDir, 'src/bin/flexent-methodology.mjs');
        return spawnSync(process.execPath, [cli, 'structure', root], { encoding: 'utf8' });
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
        const skill = '.agents/skills/flexent/';
        const reference = read(skill + 'references/directory-structure.md');
        const tree = reference.match(/```text\n<workspace>\/[\s\S]+?\n```/);
        assert.ok(tree);
        assert.ok(read(skill + 'SKILL.md').includes(tree[0]));
        for (const agent of ['AGENTS.md', '.agents/flexent/RULES.md', '.github/copilot-instructions.md',
            '.claude/rules/flexent.md', '.cursor/rules/flexent.mdc']) {
            const rules = read(agent);
            assert.ok(rules.includes('## Workspaces'));
            assert.ok(rules.includes('## Directory structure'));
            assert.ok(rules.includes(tree[0]), agent);
            assert.ok(rules.includes('src/main/db/'));
            assert.ok(rules.includes('references/directory-structure.md'));
            checkLinks(agent);
        }
        for (const name of ['flexent', 'flexent-backend', 'flexent-frontend']) {
            assert.equal(read(`.agents/skills/${name}/SKILL.md`), read(`.claude/skills/${name}/SKILL.md`));
        }
        assert.equal(read('CLAUDE.md'), '@AGENTS.md\n');
        assert.ok(read('GEMINI.md').includes('@./AGENTS.md'));
        assert.deepEqual(methodology.check(), []);
        assert.deepEqual(methodology.sync(), []);
    });

    it('ships directory trees and working links for each installed skill and its examples', () => {
        methodology.sync();
        for (const skill of ['flexent', 'flexent-backend', 'flexent-frontend']) {
            const file = `.agents/skills/${skill}/SKILL.md`;
            assert.match(read(file), /## Directory structure\n[\s\S]*?```text\n/);
            assert.ok(listTreePaths(file).size > 0, file);
            checkLinks(file);
        }
        const references = '.agents/skills/flexent/references/';
        for (const name of ['directory-structure', 'backend', 'frontend', 'protocol', 'style']) {
            checkLinks(references + name + '.md');
        }
        const workspaces = listTreePaths(references + 'directory-structure.md');
        assert.ok(workspaces.has('packages/cli/src/bin/cli.ts'));
        assert.ok(workspaces.has('packages/proto/src/main/domains/OrderDomain.ts'));
        const backend = listTreePaths(references + 'backend.md');
        assert.ok(backend.has('packages/server/src/main/App.ts'));
        assert.ok(backend.has('packages/server/src/bin/run.ts'));
        assert.ok(backend.has('packages/server/src/main/domains/OrderDomainImpl.ts'));
        assert.ok(backend.has('packages/server/src/main/remotes/billing/types/BillingInvoice.ts'));
        const examples = '.agents/skills/flexent-backend/references/';
        const app = read(examples + 'app.md');
        assert.ok(app.includes('from \'@flexent/event-dispatcher\''));
        for (const role of ['Producer', 'Consumer']) {
            assert.ok(app.includes('mesh.alias(Event' + role + ', InMemoryEventTransport)'));
            for (const driver of ['Postgres', 'Redis']) {
                assert.ok(app.includes('mesh.service(Event' + role + ', ' + driver + 'Event' + role + ')'));
            }
        }
        const db = read(examples + 'db.md');
        for (const driver of ['mongo', 'postgres', 'redis']) {
            assert.ok(db.includes('@flexent/db-' + driver));
        }
        assert.ok(read(examples + 'ws.md').includes('override acceptsEvent('));
        assert.ok(app.includes('mesh.service(AppEvents)'));
        assert.doesNotMatch(app, /new (?:AppEvents|\w+EventTransport)\(/);
        const events = read(examples + 'events.md');
        assert.ok(events.includes('extends EventDispatcher<typeof eventCatalog>'));
        assert.ok(events.includes('readonly catalog = eventCatalog;'));
        assert.ok(events.includes('this.events.removeAll(this)'));
        assert.ok(events.includes('@flexent/event-dispatcher/postgres'));
        assert.ok(events.includes('@flexent/event-dispatcher/redis'));
        assert.doesNotMatch(app + events, /RedisConnections|PostgresConnections|AppEventTransport/);
        assert.doesNotMatch(events, /constructor\(|new AppEvents\(/);
        const frontend = listTreePaths(references + 'frontend.md');
        assert.ok(frontend.has('frontend/admin/src/main/App.ts'));
        assert.ok(frontend.has('frontend/admin/src/main/views/orders/OrdersView.vue'));
        assert.ok(frontend.has('frontend/dashboard/src/main/pages/orders/[id].vue'));
        assert.ok(frontend.has('frontend/dashboard/src/main/pages/orders/index.vue'));
        assert.ok(frontend.has('frontend/dashboard/src/main/pages/orders/partials/OrderSummary.vue'));
    });

    it('ships linked, file-specific examples with both application skills', () => {
        methodology.sync();
        checkExamples('flexent-backend', [
            'src/bin/run.ts',
            'src/main/App.ts',
            'src/main/PeerScope.ts',
            'src/main/auth/Authorization.ts',
            'src/main/http/HttpScope.ts',
            'src/main/ws/WsEventSubscriptions.ts',
            'src/main/domains/OrderDomainImpl.ts',
            'src/main/db/BlockingRedisPool.ts',
            'src/main/events/AppEvents.ts',
            'src/main/events/ApiProtocolEvents.ts',
            'src/main/storage/OrderStorage.ts',
            'src/main/remotes/billing/BillingRemote.ts',
            'src/main/services/orders/OrderService.ts',
            'src/main/domains/ArticleDomain.ts',
            'src/test/TestRuntime.ts',
            'src/test/TestWorld.ts',
            'src/test/domains/OrderDomain.test.ts',
            'src/test/Events.test.ts',
            'src/test/OrderService.test.ts',
        ]);
        checkExamples('flexent-frontend', [
            'index.html',
            'vite.config.ts',
            'src/main/main.ts',
            'src/main/App.ts',
            'src/main/managers/RouterManager.ts',
            'src/main/managers/UserManager.ts',
            'src/main/controllers/UserController.ts',
            'src/main/sessions/UserEditSession.ts',
            'src/main/views/RootLayout.vue',
            'src/main/views/admin/AdminLayout.vue',
            'src/main/components/shared/UserPicker.vue',
            'src/main/views/admin/users/UsersView.vue',
            'src/main/views/admin/users/UserEditor.vue',
            'src/main/pages/orders/[id].vue',
            'src/main/pages/orders/partials/OrderSummary.vue',
            'src/main/pages/partials/WelcomePanel.vue',
            'src/main/helpers/formatting.ts',
            'src/main/stylesheets/index.css',
            'src/main/stylesheets/palette.json',
            'src/test/UserManager.test.ts',
        ]);
        for (const [variant, target] of [['spa', 'root'], ['ssg', 'app']]) {
            const example = read('.agents/skills/flexent-frontend/references/' + variant + '.md');
            assert.ok(example.includes('<div id="' + target + '"></div>'));
            assert.ok(example.includes('src="/src/main/main.ts"'));
        }
    });

    it('checks source roots for Vue, stylesheet and JavaScript packages through the CLI', () => {
        for (const dir of ['frontend/site', 'frontend/stylesheets', 'packages/tooling']) {
            write(dir + '/package.json', '{}');
        }
        write('frontend/site/vite.config.ts', '');
        write('frontend/site/src/main/pages/orders.vue', '');
        write('frontend/site/src/test/Order.test.ts', '');
        write('frontend/stylesheets/src/main/index.css', '');
        write('packages/tooling/src/main/index.mjs', '');
        write('packages/tooling/src/bin/run.mjs', '');
        const valid = checkStructure();
        assert.equal(valid.status, 0, valid.stderr + valid.stdout);

        write('frontend/site/src/App.ts', '');
        write('frontend/site/src/pages/orders.vue', '');
        write('frontend/stylesheets/src/index.css', '');
        write('packages/tooling/index.mjs', '');
        write('packages/tooling/bin/run.mjs', '');
        write('packages/tooling/src/main/bin/run.mjs', '');
        write('packages/tooling/test/tool.test.mjs', '');
        const invalid = checkStructure();
        assert.equal(invalid.status, 1, invalid.stderr);
        const output = invalid.stdout.replaceAll('\\', '/');
        const paths = output.split('\n').filter(line => line.includes(': ')).map(line => line.split(': ')[0]);
        assert.deepEqual(paths.sort(), [
            'frontend/site/src/App.ts',
            'frontend/site/src/pages',
            'frontend/stylesheets/src/index.css',
            'packages/tooling/bin',
            'packages/tooling/index.mjs',
            'packages/tooling/src/main/bin',
            'packages/tooling/test',
        ]);
    });

    it('keeps server roots and file-based route trees free of unrelated files', () => {
        for (const dir of ['backend/api', 'backend/shared', 'packages/frontend']) {
            write(dir + '/package.json', '{}');
        }
        write('backend/api/src/main/App.ts', '');
        write('backend/api/src/bin/run.ts', '');
        write('backend/api/src/main/PeerScope.ts', '');
        write('backend/shared/src/main/index.ts', '');
        write('packages/frontend/vite.config.ts', 'vueRouter({ exclude: [\'**/partials/**\'] })');
        write('packages/frontend/src/main/pages/orders/[id].vue', '');
        write('packages/frontend/src/main/pages/orders/[id]/partials/OrderSummary.vue', '');
        const valid = checkStructure();
        assert.equal(valid.status, 0, valid.stderr + valid.stdout);

        write('backend/api/src/main/install.mjs', '');
        write('packages/frontend/vite.config.ts', 'vueRouter({ routesFolder: \'src/main/pages\' })');
        write('packages/frontend/src/main/components/orders/partials/OrderSummary.vue', '');
        write('packages/frontend/src/main/views/orders/partials/OrderEditor.vue', '');
        write('packages/frontend/src/main/pages/orders/data.json', '{}');
        const invalid = checkStructure();
        assert.equal(invalid.status, 1, invalid.stderr);
        const output = invalid.stdout.replaceAll('\\', '/');
        assert.ok(output.includes('backend/api/src/main/install.mjs:'));
        assert.ok(output.includes('packages/frontend/src/main/pages:'));
        assert.ok(output.includes('packages/frontend/src/main/components/orders/partials:'));
        assert.ok(output.includes('packages/frontend/src/main/views/orders/partials:'));
        assert.ok(output.includes('packages/frontend/src/main/views:'));
        assert.ok(output.includes('packages/frontend/src/main/pages/orders/data.json:'));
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
