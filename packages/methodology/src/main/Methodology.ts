import {
    appendFileSync,
    cpSync,
    existsSync,
    lstatSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    readlinkSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface MethodologyIssue {
    path: string;
    message: string;
}

interface InstallationChange extends MethodologyIssue {
    apply(): void;
}

const RULES = '.agents/flexent/RULES.md';
const BEGIN = '<!-- flexent-methodology:begin -->';
const END = '<!-- flexent-methodology:end -->';
const SKILLS = ['flexent', 'flexent-backend', 'flexent-frontend'];

/** Installs the package-owned rules and skills alongside project and extension instructions. */
export class Methodology {

    constructor(
        readonly rootDir: string,
        readonly packageDir = fileURLToPath(new URL('../..', import.meta.url)),
    ) {}

    get rules(): string {
        return readFileSync(join(this.packageDir, 'AGENTS.md'), 'utf8').trim();
    }

    sync(): string[] {
        const changes = this.listChanges();
        for (const change of changes) {
            change.apply();
        }
        return changes.map(change => join(this.rootDir, change.path));
    }

    check(): MethodologyIssue[] {
        return this.listChanges().map(({ path, message }) => ({
            path,
            message,
        }));
    }

    renderAgents(current: string): string {
        return this.renderBlock(current, this.linkSkills('.agents/skills'), true);
    }

    renderRules(): string {
        return this.linkSkills('../skills') + '\n';
    }

    renderCursorRule(skills = '../skills'): string {
        return '---\ndescription: Flexent methodology\nalwaysApply: true\n---\n\n' + this.linkSkills(skills) + '\n';
    }

    private linkSkills(directory: string) {
        return this.rules.replaceAll('](skills/', '](' + directory + '/');
    }

    private renderBlock(current: string, rules: string, migratePointer = false) {
        const newline = current.includes('\r\n') ? '\r\n' : '\n';
        const block = [BEGIN, rules, END].join('\n').replaceAll('\n', newline);
        const section = /^<!-- flexent-methodology:begin -->\r?\n[\s\S]*?^<!-- flexent-methodology:end -->(?=\r?$)/m;
        if (section.test(current)) {
            return current.replace(section, () => block);
        }
        if (migratePointer && /^\[Flexent\] Follow [^\r\n]+/m.test(current)) {
            return current.replace(/^\[Flexent\] Follow [^\r\n]+/m, () => block);
        }
        const separator = !current || current.endsWith(newline + newline) ? '' : newline;
        const lineEnd = current && !current.endsWith('\n') ? newline : '';
        return current + lineEnd + separator + block + newline;
    }

    private listChanges() {
        const changes: InstallationChange[] = [];
        for (const skill of SKILLS) {
            this.planSkill(changes, skill);
        }
        this.planText(changes, RULES, this.renderRules());
        // Claude and Cursor resolve reference paths from their own rules directories.
        this.planText(changes, '.claude/rules/flexent.md', this.linkSkills('../../.agents/skills') + '\n');
        this.planText(changes, '.cursor/rules/flexent.mdc', this.renderCursorRule('../../.agents/skills'));
        this.planInstructions(changes, 'AGENTS.md', current => this.renderAgents(current));
        this.planInstructions(changes, '.github/copilot-instructions.md', current =>
            this.renderBlock(current, this.linkSkills('../.agents/skills')));
        this.planInstructions(changes, 'GEMINI.md', current =>
            /^@(?:\.\/)?AGENTS\.md\s*$/m.test(current) ? current : this.renderBlock(current, '@./AGENTS.md'));
        if (!existsSync(join(this.rootDir, 'CLAUDE.md'))) {
            this.planInstructions(changes, 'CLAUDE.md', current => current || '@AGENTS.md\n');
        }
        return changes;
    }

    private planSkill(changes: InstallationChange[], skill: string) {
        const source = join(this.packageDir, 'skills', skill);
        const path = `.agents/skills/${skill}`;
        if (!this.sameTree(source, join(this.rootDir, path))) {
            changes.push({
                path,
                message: 'skill is missing or stale',
                apply: () => this.installSkill(source, path),
            });
        }
        const link = `.claude/skills/${skill}`;
        const target = join(this.rootDir, link);
        const info = lstatSync(target, { throwIfNoEntry: false });
        const destination = relative(dirname(target), join(this.rootDir, path));
        if (info?.isSymbolicLink() ? readlinkSync(target) === destination : this.sameTree(source, target)) {
            return;
        }
        changes.push({
            path: link,
            message: 'Claude skill is missing or stale',
            apply: () => this.installSkill(source, link, destination),
        });
    }

    private installSkill(source: string, path: string, link?: string) {
        const target = join(this.rootDir, path);
        rmSync(target, {
            recursive: true,
            force: true,
        });
        mkdirSync(dirname(target), { recursive: true });
        if (link) {
            try {
                symlinkSync(link, target, 'dir');
                return;
            } catch (error: any) {
                if (error?.code !== 'EPERM' && error?.code !== 'EACCES' && error?.code !== 'ENOSYS') {
                    throw error;
                }
            }
        }
        cpSync(source, target, { recursive: true });
    }

    private sameTree(source: string, target: string): boolean {
        if (!lstatSync(target, { throwIfNoEntry: false })?.isDirectory()) {
            return false;
        }
        const entries = readdirSync(source, { withFileTypes: true });
        if (entries.length !== readdirSync(target).length) {
            return false;
        }
        return entries.every(entry => {
            const original = join(source, entry.name);
            const installed = join(target, entry.name);
            if (entry.isDirectory()) {
                return this.sameTree(original, installed);
            }
            return lstatSync(installed, { throwIfNoEntry: false })?.isFile() &&
                readFileSync(original).equals(readFileSync(installed));
        });
    }

    private readText(path: string) {
        const file = join(this.rootDir, path);
        return existsSync(file) ? readFileSync(file, 'utf8') : '';
    }

    private planInstructions(changes: InstallationChange[], path: string, render: (current: string) => string) {
        const original = this.readText(path);
        if (render(original) === original) {
            return;
        }
        changes.push({
            path,
            message: 'instructions are missing or stale',
            apply: () => {
                // Other npm postinstall scripts may have added their own instructions while the skills were copied.
                const current = this.readText(path);
                const next = render(current);
                const file = join(this.rootDir, path);
                mkdirSync(dirname(file), { recursive: true });
                if (next.startsWith(current)) {
                    appendFileSync(file, next.slice(current.length));
                } else {
                    writeFileSync(file, next);
                }
            },
        });
    }

    private planText(changes: InstallationChange[], path: string, content: string) {
        const file = join(this.rootDir, path);
        // Earlier installers symlinked this package-owned file to RULES.md.
        const oldLink = path === '.claude/rules/flexent.md' &&
            lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink();
        if (!oldLink && this.readText(path) === content) {
            return;
        }
        changes.push({
            path,
            message: 'instructions are missing or stale',
            apply: () => {
                mkdirSync(dirname(file), { recursive: true });
                if (oldLink) {
                    rmSync(file);
                }
                writeFileSync(file, content);
            },
        });
    }

}
