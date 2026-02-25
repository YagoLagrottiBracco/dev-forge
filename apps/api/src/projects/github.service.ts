import { Injectable, Logger } from '@nestjs/common';
import simpleGit from 'simple-git';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface GitHubRepo {
    name: string;
    full_name: string;
    html_url: string;
    clone_url: string;
    private: boolean;
}

interface GitHubUser {
    login: string;
    avatar_url: string;
    name: string | null;
    scopes: string[];
}

@Injectable()
export class GitHubService {
    private readonly logger = new Logger(GitHubService.name);
    private readonly API_BASE = 'https://api.github.com';

    /**
     * Validate a GitHub PAT and return the authenticated user info.
     */
    async validateToken(token: string): Promise<GitHubUser> {
        const res = await fetch(`${this.API_BASE}/user`, {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
            },
        });

        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            throw new Error(error.message || `GitHub API error: ${res.status}`);
        }

        const data = await res.json();
        const scopesHeader = res.headers.get('x-oauth-scopes') || '';
        const scopes = scopesHeader.split(',').map(s => s.trim()).filter(Boolean);

        return { ...data, scopes };
    }

    /**
     * List GitHub repositories for the authenticated user.
     */
    async listRepos(token: string): Promise<GitHubRepo[]> {
        // We fetch sorted by updated, max 100 per page to get mostly recent active repos.
        const res = await fetch(`${this.API_BASE}/user/repos?sort=updated&per_page=100`, {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
            },
        });

        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            throw new Error(error.message || `GitHub API error: ${res.status}`);
        }

        return res.json();
    }

    /**
     * Create a new GitHub repository under the authenticated user.
     */
    async createRepo(
        token: string,
        name: string,
        isPrivate: boolean,
        description?: string,
    ): Promise<GitHubRepo> {
        const res = await fetch(`${this.API_BASE}/user/repos`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'X-GitHub-Api-Version': '2022-11-28',
            },
            body: JSON.stringify({
                name,
                private: isPrivate,
                description: description || `Created by DEV-FORGE`,
                auto_init: false, // We'll push the local repo instead
            }),
        });

        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            throw new Error(error.message || `Failed to create GitHub repo: ${res.status}`);
        }

        return res.json();
    }

    /**
     * Add the GitHub repo as origin remote and push.
     */
    async addRemoteAndPush(projectPath: string, repoUrl: string, branch: string = 'main'): Promise<void> {
        const git = simpleGit(projectPath);

        // Check if origin already exists
        const remotes = await git.getRemotes(true);
        const hasOrigin = remotes.some(r => r.name === 'origin');

        if (hasOrigin) {
            await git.removeRemote('origin');
        }

        await git.addRemote('origin', repoUrl);

        try {
            await git.push('origin', branch, ['--set-upstream']);
            this.logger.log(`Pushed to ${repoUrl} on branch ${branch}`);
        } catch (e: any) {
            this.logger.warn(`Push failed (may be empty repo): ${e.message}`);
        }
    }

    /**
     * Generate a professional README.md for the project.
     */
    async generateReadme(projectName: string, techStack: string[] = []): Promise<string> {
        // ... (existing code)
        const stackBadges = techStack.map(tech => {
            const lower = tech.toLowerCase().replace(/[^a-z0-9]/g, '');
            return `![${tech}](https://img.shields.io/badge/${encodeURIComponent(tech)}-333?style=flat-square)`;
        }).join(' ');

        return `# ${projectName}

${stackBadges ? `${stackBadges}\n` : ''}
> Project managed by [DEV-FORGE](https://github.com) — AI Software Factory

## 📋 Overview

A brief description of what this project does and its key features.

## 🚀 Getting Started

### Prerequisites

${techStack.includes('Node.js') ? '- Node.js >= 18\n- npm or pnpm' : '- See dependencies'}

### Installation

\`\`\`bash
# Clone the repository
git clone <repo-url>
cd ${projectName.toLowerCase().replace(/\s+/g, '-')}

# Install dependencies
npm install

# Start development server
npm run dev
\`\`\`

## 🧪 Testing

\`\`\`bash
npm test
\`\`\`

## 📁 Project Structure

\`\`\`
${projectName.toLowerCase().replace(/\s+/g, '-')}/
├── src/           # Source code
├── tests/         # Test files
├── package.json   # Dependencies
└── README.md      # This file
\`\`\`

## 📄 License

This project is private and proprietary.

---

*Built with ❤️ using DEV-FORGE AI Factory*
`;
    }

    /**
     * Delete a GitHub repository.
     */
    async deleteRepo(token: string, repoUrl: string): Promise<void> {
        // Extract owner and repo from URL (e.g., https://github.com/owner/repo)
        const match = repoUrl.match(/github\.com\/([^\/]+)\/([^\/]+?)(?:\.git)?$/);
        if (!match) {
            this.logger.warn(`Invalid GitHub URL for deletion: ${repoUrl}`);
            return;
        }

        const owner = match[1];
        const repo = match[2];

        try {
            const res = await fetch(`${this.API_BASE}/repos/${owner}/${repo}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/vnd.github+json',
                    'X-GitHub-Api-Version': '2022-11-28',
                },
            });

            if (!res.ok && res.status !== 404) {
                const error = await res.json().catch(() => ({}));
                throw new Error(error.message || `Failed to delete details: ${res.status}`);
            }

            this.logger.log(`Deleted GitHub repo: ${owner}/${repo}`);
        } catch (e: any) {
            this.logger.error(`Failed to delete GitHub repo ${owner}/${repo}: ${e.message}`);
            throw e;
        }
    }
}
