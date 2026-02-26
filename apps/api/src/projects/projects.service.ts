import { Injectable, NotFoundException, Logger, StreamableFile } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { GitHubService } from './github.service';
import { CreateProjectDTO } from '@dev-forge/shared';
import * as fs from 'fs/promises';
import * as path from 'path';
import simpleGit from 'simple-git';
import { existsSync } from 'fs';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage } from '@langchain/core/messages';
import { Response } from 'express';

import { EventsGateway } from '../gateway/events.gateway';

@Injectable()
export class ProjectsService {
    private readonly logger = new Logger(ProjectsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly configService: ConfigService,
        private readonly github: GitHubService,
        private readonly gateway: EventsGateway,
    ) { }

    /**
     * Get global AI token usage metrics across all projects.
     */
    async getGlobalUsageMetrics() {
        const tasks = await (this.prisma.task as any).findMany({
            select: {
                id: true,
                title: true,
                promptTokens: true,
                completionTokens: true,
                estimatedCost: true,
                project: { select: { id: true, name: true } },
                createdAt: true,
            }
        });

        const byProject = (tasks as any[]).reduce((acc, t) => {
            const pid = t.project.id;
            if (!acc[pid]) {
                acc[pid] = { id: pid, name: t.project.name, cost: 0, tokens: 0 };
            }
            acc[pid].cost += t.estimatedCost || 0;
            acc[pid].tokens += (t.promptTokens || 0) + (t.completionTokens || 0);
            return acc;
        }, {} as Record<string, { id: string, name: string, cost: number, tokens: number }>);

        const totalCost = tasks.reduce((sum, t) => sum + (t.estimatedCost || 0), 0);
        const totalTokens = tasks.reduce((sum, t) => sum + (t.promptTokens || 0) + (t.completionTokens || 0), 0);

        return {
            totalCost,
            totalTokens,
            projects: Object.values(byProject).sort((a: any, b: any) => b.cost - a.cost),
            recentTasks: tasks
                .filter(t => (t.estimatedCost || 0) > 0)
                .sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())
                .slice(0, 15)
        };
    }

    /**
     * Get GitHub connection status (is token configured + username).
     */
    async getGithubStatus() {
        // Find first user's settings that has a GitHub token
        const settings = await this.prisma.systemSettings.findFirst({
            where: { githubToken: { not: null } },
            select: { githubToken: true },
        });

        if (!settings?.githubToken) {
            return { connected: false, username: null, scopes: [] };
        }

        try {
            const user = await this.github.validateToken(settings.githubToken);
            return { connected: true, username: user.login, avatar: user.avatar_url, scopes: user.scopes };
        } catch (e) {
            return { connected: false, username: null, scopes: [], error: 'Invalid token' };
        }
    }

    /**
     * Get a list of the user's GitHub repositories.
     */
    async getGithubRepos() {
        const settings = await this.prisma.systemSettings.findFirst({
            where: { githubToken: { not: null } },
            select: { githubToken: true },
        });

        if (!settings?.githubToken) {
            return [];
        }

        try {
            return await this.github.listRepos(settings.githubToken);
        } catch (e) {
            this.logger.error('Failed to get GitHub repos:', e);
            return [];
        }
    }

    /**
     * Helper: run GitHub repo creation + remote setup for a project.
     */
    private async handleGithubIntegration(
        projectPath: string,
        projectName: string,
        opts: { createGithubRepo?: boolean; isPrivate?: boolean; generateReadme?: boolean },
    ): Promise<string | null> {
        if (!opts.createGithubRepo) return null;

        const settings = await this.prisma.systemSettings.findFirst({
            where: { githubToken: { not: null } },
            select: { githubToken: true },
        });

        if (!settings?.githubToken) {
            this.logger.warn('GitHub repo creation requested but no token configured');
            return null;
        }

        const token = settings.githubToken;
        const repoName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');

        try {
            // Generate README if requested
            if (opts.generateReadme) {
                const techStack = await this.detectTechStackFromPath(projectPath);
                const readme = await this.github.generateReadme(projectName, techStack);
                await fs.writeFile(path.join(projectPath, 'README.md'), readme, 'utf-8');

                // Stage and commit the README
                const git = simpleGit(projectPath);
                await git.add('README.md');
                try {
                    await git.commit('docs: add README.md (DevForge)');
                } catch { /* ignore if nothing to commit */ }
            }

            // Create the GitHub repo
            const repo = await this.github.createRepo(token, repoName, opts.isPrivate ?? true);
            this.logger.log(`Created GitHub repo: ${repo.html_url}`);

            // Add remote and push
            await this.github.addRemoteAndPush(projectPath, repo.clone_url);

            return repo.html_url;
        } catch (e: any) {
            this.logger.error(`GitHub integration failed: ${e.message}`);
            return null;
        }
    }

    private async detectTechStackFromPath(projectPath: string): Promise<string[]> {
        const stack: string[] = [];
        if (!existsSync(projectPath)) return stack;
        try {
            const files = await fs.readdir(projectPath);
            if (files.includes('package.json')) {
                stack.push('Node.js');
                const pkgContent = await fs.readFile(path.join(projectPath, 'package.json'), 'utf-8');
                const pkg = JSON.parse(pkgContent);
                if (pkg.dependencies?.react || pkg.devDependencies?.react) stack.push('React');
                if (pkg.dependencies?.next || pkg.devDependencies?.next) stack.push('Next.js');
                if (pkg.dependencies?.['@nestjs/core'] || pkg.devDependencies?.['@nestjs/core']) stack.push('NestJS');
                if (pkg.dependencies?.typescript || pkg.devDependencies?.typescript) stack.push('TypeScript');
            }
            if (files.includes('requirements.txt') || files.includes('pyproject.toml')) stack.push('Python');
            if (files.includes('Dockerfile')) stack.push('Docker');
        } catch { /* ignore */ }
        return stack;
    }

    private getProjectsRoot(): string {
        const configuredPath = this.configService.get<string>('PROJECTS_BASE_PATH', '../projects');
        return path.resolve(process.cwd(), configuredPath);
    }

    async findAll() {
        try {
            return await this.prisma.project.findMany({
                include: {
                    _count: { select: { tasks: true } },
                    agentConfig: true,
                },
                orderBy: { createdAt: 'desc' },
            });
        } catch (e) {
            this.logger.error('Error in findAll:', e);
            throw e;
        }
    }

    async findOne(id: string) {
        const project = await this.prisma.project.findUnique({
            where: { id },
            include: {
                tasks: { orderBy: { createdAt: 'desc' } },
                agentConfig: true,
            },
        });
        if (!project) throw new NotFoundException(`Project ${id} not found`);
        return project;
    }

    /**
     * List directories in the projects root that are not yet imported.
     */
    async listAvailable() {
        const projectsRoot = this.getProjectsRoot();

        try {
            // Ensure root exists
            if (!existsSync(projectsRoot)) {
                await fs.mkdir(projectsRoot, { recursive: true });
            }

            const entries = await fs.readdir(projectsRoot, { withFileTypes: true });
            const directories = entries
                .filter(dirent => dirent.isDirectory())
                .map(dirent => ({
                    name: dirent.name,
                    path: path.join(projectsRoot, dirent.name),
                }));

            // Filter out already imported projects
            const existing = await this.prisma.project.findMany({ select: { pathToLocalRepo: true } });
            const existingPaths = new Set(existing.map(p => path.resolve(p.pathToLocalRepo)));

            return directories.filter(d => !existingPaths.has(path.resolve(d.path)));
        } catch (error) {
            this.logger.error('Failed to list projects:', error);
            return [];
        }
    }

    /**
     * Import an existing project folder.
     */
    async import(dto: { name: string; pathToLocalRepo: string; createGithubRepo?: boolean; isPrivate?: boolean; generateReadme?: boolean }) {
        let projectPath = path.resolve(dto.pathToLocalRepo);

        // If path is relative, try to resolve it relative to projects root
        if (!path.isAbsolute(dto.pathToLocalRepo) && !existsSync(projectPath)) {
            projectPath = path.join(this.getProjectsRoot(), dto.pathToLocalRepo);
        }

        // Verify path exists
        try {
            await fs.access(projectPath);
        } catch {
            throw new NotFoundException(`Directory not found: ${projectPath}`);
        }

        // Check internal git status
        const git = simpleGit(projectPath);
        let defaultBranch = 'main';
        try {
            const status = await git.status();
            defaultBranch = status.current || 'main';
        } catch {
            await git.init();
        }

        // GitHub integration
        const githubRepoUrl = await this.handleGithubIntegration(projectPath, dto.name, dto);

        return this.prisma.project.create({
            data: {
                name: dto.name,
                pathToLocalRepo: projectPath,
                gitDefaultBranch: defaultBranch,
                githubRepoUrl,
            },
        });
    }

    async importFromGithub(dto: { repoFullName: string; repoUrl: string; name: string }) {
        const notify = (step: string, message: string) => {
            // Can add support for WebSockets later, for now we log
            this.logger.log(`[GitHub Import] ${step}: ${message}`);
        };

        const projectsRoot = this.getProjectsRoot();
        const folderName = dto.name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
        const projectPath = path.join(projectsRoot, folderName);

        if (existsSync(projectPath)) {
            throw new Error(`Directory already exists: ${projectPath}`);
        }

        notify('cloning', `Cloning repository ${dto.repoFullName}...`);

        await fs.mkdir(projectsRoot, { recursive: true });
        const git = simpleGit(projectsRoot);

        try {
            // Need the token if it's a private repo
            const settings = await this.prisma.systemSettings.findFirst({
                where: { githubToken: { not: null } },
                select: { githubToken: true },
            });

            // Format URL with token for auth avoiding prompt
            let cloneUrl = dto.repoUrl;
            if (settings?.githubToken) {
                cloneUrl = cloneUrl.replace('https://', `https://${settings.githubToken}@`);
            }

            await git.clone(cloneUrl, projectPath);
        } catch (error) {
            this.logger.error('Failed to clone repository:', error);
            throw new Error('Failed to clone repository from GitHub.');
        }

        const projectGit = simpleGit(projectPath);
        let defaultBranch = 'main';
        try {
            const status = await projectGit.status();
            defaultBranch = status.current || 'main';
        } catch { /* ignore */ }

        notify('analyzing', 'Generating AI description for the project...');
        const description = await this.generateProjectDescription(projectPath);

        return this.prisma.project.create({
            data: {
                name: dto.name,
                description,
                pathToLocalRepo: projectPath,
                gitDefaultBranch: defaultBranch,
                githubRepoUrl: dto.repoUrl,
            },
        });
    }

    private async generateProjectDescription(projectPath: string): Promise<string> {
        let contextText = '';
        try {
            const readmePath = path.join(projectPath, 'README.md');
            if (existsSync(readmePath)) {
                contextText += `README.md:\n${(await fs.readFile(readmePath, 'utf-8')).substring(0, 3000)}\n\n`;
            }

            const pkgPath = path.join(projectPath, 'package.json');
            if (existsSync(pkgPath)) {
                contextText += `package.json:\n${await fs.readFile(pkgPath, 'utf-8')}\n\n`;
            }

            if (!contextText) {
                const files = await fs.readdir(projectPath);
                contextText += `Directory listing:\n${files.join(', ')}\n\n`;
            }
        } catch (e) {
            this.logger.warn('Failed to read context files for description', e);
        }

        const prompt = `Based on the following project files, write a comprehensive, professional summary of what this project is, its main stack, and its purpose. Keep it between 2 to 4 paragraphs, formatted in clean Markdown. Here are the files:\n\n${contextText}`;

        try {
            const settings = await this.prisma.systemSettings.findFirst();
            const anthropicKey = settings?.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
            const openaiKey = settings?.openaiApiKey || process.env.OPENAI_API_KEY;

            if (anthropicKey) {
                const model = new ChatAnthropic({ anthropicApiKey: anthropicKey, modelName: "claude-3-haiku-20240307", temperature: 0.2 });
                const res = await (model as any).invoke([new HumanMessage(prompt)]);
                return res.content as string;
            } else if (openaiKey) {
                const model = new ChatOpenAI({ openAIApiKey: openaiKey, modelName: "gpt-3.5-turbo", temperature: 0.2 });
                const res = await (model as any).invoke([new HumanMessage(prompt)]);
                return res.content as string;
            } else {
                this.logger.warn('No API keys found for project description generation.');
            }
        } catch (e: any) {
            this.logger.error(`Failed to generate description with AI: ${e.message}`);
        }

        return "This project was imported from GitHub. No detailed description was generated.";
    }

    async create(dto: CreateProjectDTO) {
        // Resolve path relative to PROJECTS_BASE_PATH if relative
        let projectPath = dto.pathToLocalRepo;
        if (!path.isAbsolute(projectPath)) {
            projectPath = path.join(this.getProjectsRoot(), projectPath);
        }
        projectPath = path.resolve(projectPath);

        const notify = (step: string, message: string) => {
            if (dto.socketId) {
                this.gateway.emitToClient(dto.socketId, 'project:create_progress', { step, message });
            }
        };

        notify('filesystem', 'Creating project directory...');
        // Ensure the project directory exists
        await fs.mkdir(projectPath, { recursive: true });

        // Initialize git if needed
        notify('git_init', 'Initializing Git repository...');
        const git = simpleGit(projectPath);

        let shouldInit = false;
        try {
            // Check if THIS directory contains a .git folder (to avoid accidentally picking up parent repo context)
            await fs.access(path.join(projectPath, '.git'));
            // Just double check it is a valid git
            await git.status();
        } catch {
            shouldInit = true;
        }

        if (shouldInit) {
            await git.init();
            await git.addConfig('user.name', 'DevForge Agent');
            await git.addConfig('user.email', 'agent@devforge.local');
        }

        // Init Node.js project if package.json missing
        const packageJsonPath = path.join(projectPath, 'package.json');
        try {
            await fs.access(packageJsonPath);
            notify('npm_check', 'Found existing package.json');
        } catch {
            notify('npm_init', 'Initializing Node.js project (this may take a few seconds)...');
            // Run npm init -y
            const { exec } = require('child_process');
            const util = require('util');
            const execAsync = util.promisify(exec);

            try {
                await execAsync('npm init -y', { cwd: projectPath });
                notify('npm_install', 'Installing dependencies (vitest)...');
                // Install vitest for QA
                await execAsync('npm install -D vitest', { cwd: projectPath });

                // Update package.json scripts
                const pkgContent = await fs.readFile(packageJsonPath, 'utf-8');
                const pkg = JSON.parse(pkgContent);
                pkg.scripts = { ...pkg.scripts, test: 'vitest run' };
                await fs.writeFile(packageJsonPath, JSON.stringify(pkg, null, 2));
            } catch (e) {
                console.error('Failed to init node project:', e);
            }
        }

        // Initial commit
        try {
            notify('git_commit', 'Creating initial commit...');
            await git.add('.');
            await git.commit('Initial commit (DevForge)');
        } catch {
            // ignore if nothing to commit
        }

        // GitHub integration
        const githubRepoUrl = await this.handleGithubIntegration(projectPath, dto.name, dto);
        if (dto.createGithubRepo && !githubRepoUrl) {
            notify('github_warn', 'GitHub repo creation skipped or failed (check logs)');
        } else if (dto.createGithubRepo) {
            notify('github_done', 'GitHub repository created successfully');
        }

        notify('db', 'Finalizing project setup...');
        return this.prisma.project.create({
            data: {
                name: dto.name,
                pathToLocalRepo: projectPath,
                gitDefaultBranch: dto.gitDefaultBranch || 'main',
                maxConcurrentAgents: dto.maxConcurrentAgents || 3,
                githubRepoUrl,
            },
        });
    }

    async update(id: string, dto: Partial<CreateProjectDTO>) {
        return this.prisma.project.update({
            where: { id },
            data: dto,
        });
    }

    async commit(id: string, message: string) {
        const project = await this.findOne(id);
        const git = simpleGit(project.pathToLocalRepo);
        try {
            await git.add('.');
            await git.commit(message);
            return { success: true, message: 'Changes committed' };
        } catch (e: any) {
            throw new Error(`Commit failed: ${e.message}`);
        }
    }

    async push(id: string) {
        const project = await this.findOne(id);
        const git = simpleGit(project.pathToLocalRepo);
        try {
            const status = await git.status();
            const currentBranch = status.current || 'main';
            await git.push('origin', currentBranch);
            return { success: true, message: 'Changes pushed' };
        } catch (e: any) {
            throw new Error(`Push failed: ${e.message}`);
        }
    }

    async remove(id: string, deleteGithubRepo: boolean = false) {
        const project = await this.prisma.project.findUnique({ where: { id } });
        if (!project) throw new NotFoundException(`Project ${id} not found`);

        // 1. Delete GitHub Repo if requested
        if (deleteGithubRepo && project.githubRepoUrl) {
            try {
                const settings = await this.prisma.systemSettings.findFirst({
                    where: { githubToken: { not: null } },
                    select: { githubToken: true },
                });

                if (settings?.githubToken) {
                    await this.github.deleteRepo(settings.githubToken, project.githubRepoUrl);
                } else {
                    this.logger.warn(`Skipping GitHub deletion for ${project.name}: No token found.`);
                }
            } catch (e: any) {
                this.logger.error(`Failed to delete GitHub repo for ${project.name}: ${e.message}`);
                // We continue to delete local project even if remote fails
            }
        }

        // 2. Delete Local Directory
        try {
            if (existsSync(project.pathToLocalRepo)) {
                await fs.rm(project.pathToLocalRepo, { recursive: true, force: true });
            }
        } catch (error) {
            console.error(`Failed to delete project folder: ${project.pathToLocalRepo}`, error);
        }

        // 3. Delete DB Record
        return this.prisma.project.delete({
            where: { id },
        });
    }

    async getGitStatus(id: string) {
        const project = await this.findOne(id);
        if (!existsSync(project.pathToLocalRepo)) {
            this.logger.warn(`Project directory not found: ${project.pathToLocalRepo}`);
            return { current: 'unknown', files: [], error: 'Directory not found' };
        }

        const git = simpleGit(project.pathToLocalRepo);
        try {
            const status = await git.status();
            return status;
        } catch (e: any) {
            this.logger.warn(`Git status failed for ${project.name}:`, e.message);
            return { current: 'unknown', files: [] };
        }
    }

    async analyzeTechStack(id: string) {
        const project = await this.findOne(id);
        const root = project.pathToLocalRepo;
        const stack: string[] = [];

        if (!existsSync(root)) {
            return ['Unknown (Directory missing)'];
        }

        try {
            const files = await fs.readdir(root);
            if (files.includes('package.json')) {
                stack.push('Node.js');
                const pkgContent = await fs.readFile(path.join(root, 'package.json'), 'utf-8');
                const pkg = JSON.parse(pkgContent);
                if (pkg.dependencies?.react || pkg.devDependencies?.react) stack.push('React');
                if (pkg.dependencies?.next || pkg.devDependencies?.next) stack.push('Next.js');
                if (pkg.dependencies?.['@nestjs/core'] || pkg.devDependencies?.['@nestjs/core']) stack.push('NestJS');
                if (pkg.dependencies?.typescript || pkg.devDependencies?.typescript) stack.push('TypeScript');
                if (pkg.dependencies?.tailwindcss || pkg.devDependencies?.tailwindcss) stack.push('Tailwind');
            }
            if (files.includes('requirements.txt') || files.includes('pyproject.toml')) stack.push('Python');
            if (files.includes('Dockerfile')) stack.push('Docker');
            if (files.includes('Cargo.toml')) stack.push('Rust');
        } catch (e) {
            this.logger.warn(`Tech stack analysis failed for ${project.name}`);
        }
        return stack;
    }

    async getHealth(id: string) {
        const project = await this.findOne(id);
        if (!existsSync(project.pathToLocalRepo)) {
            return { score: 0, testsPassing: false, lintErrors: 0, buildStatus: 'missing_directory' };
        }
        // Mock health for now - real impl would parse test-results.json or coverage
        return {
            score: 85, // Mock
            testsPassing: true,
            lintErrors: 0,
            buildStatus: 'passing'
        };
    }

    private devServers = new Map<string, any>();

    async controlDevServer(id: string, action: 'start' | 'stop') {
        const project = await this.findOne(id);

        if (!existsSync(project.pathToLocalRepo)) {
            throw new NotFoundException(`Project directory not found: ${project.pathToLocalRepo}`);
        }

        if (action === 'stop') {
            const child = this.devServers.get(id);
            if (child) {
                child.kill();
                this.devServers.delete(id);
                return { status: 'stopped' };
            }
            return { status: 'already_stopped' };
        }

        if (action === 'start') {
            if (this.devServers.has(id)) return { status: 'already_running', pid: this.devServers.get(id).pid };

            const { spawn } = require('child_process');
            // Use npm with shell=true to pick up .cmd on windows
            const child = spawn('npm', ['run', 'dev'], {
                cwd: project.pathToLocalRepo,
                shell: true,
                stdio: 'ignore'
            });

            child.on('error', (err) => {
                this.logger.error(`Failed to start dev server for ${project.name}:`, err);
            });

            this.devServers.set(id, child);

            // Auto-cleanup on exit
            child.on('exit', () => {
                this.devServers.delete(id);
            });

            return { status: 'started', pid: child.pid };
        }
    }

    async exportProject(id: string, res: any): Promise<StreamableFile> {
        const project = await this.findOne(id);
        const projectPath = project.pathToLocalRepo;

        if (!existsSync(projectPath)) {
            throw new NotFoundException(`Project directory not found: ${projectPath}`);
        }

        const safeName = project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();

        // Headers are now set by the Controller decorator @Header
        const archiver = require('archiver');
        const archive = archiver('zip', {
            zlib: { level: 9 }
        });

        archive.on('error', (err) => {
            this.logger.error(`Export failed for ${project.name}: ${err.message}`);
        });

        // Trigger the archiving process asynchronously without blocking the stream
        setTimeout(() => {
            archive.glob('**/*', {
                cwd: projectPath,
                ignore: ['node_modules/**', '.git/**', '.next/**'],
                dot: true
            });
            archive.finalize();
        }, 0);

        return new StreamableFile(archive);
    }
}
