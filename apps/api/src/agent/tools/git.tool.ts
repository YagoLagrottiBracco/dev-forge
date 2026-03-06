import { Injectable, Logger } from '@nestjs/common';
import simpleGit, { SimpleGit } from 'simple-git';

/**
 * Git operations tool for branch isolation.
 * Each agent task works on its own branch to prevent conflicts.
 */
@Injectable()
export class GitTool {
    private readonly logger = new Logger(GitTool.name);

    private getGit(projectPath: string): SimpleGit {
        return simpleGit(projectPath);
    }

    /**
     * Initialize a git repo if not already initialized.
     */
    async initRepo(projectPath: string): Promise<void> {
        const git = this.getGit(projectPath);
        try {
            await git.status();
        } catch {
            await git.init();
            this.logger.log(`Initialized git repo at ${projectPath}`);
        }
    }

    /**
     * Create and checkout a new branch.
     */
    async createBranch(projectPath: string, branchName: string): Promise<void> {
        const git = this.getGit(projectPath);
        await this.initRepo(projectPath);

        // Check if there are any commits
        try {
            await git.log();
        } catch {
            // No commits yet, create an initial commit
            await git.raw(['commit', '--allow-empty', '-m', 'Initial commit']);
        }

        try { await git.stash(); } catch { }
        await git.checkoutLocalBranch(branchName);
        this.logger.log(`Created branch: ${branchName}`);
    }

    /**
     * Checkout an existing branch.
     */
    async checkoutBranch(projectPath: string, branchName: string): Promise<void> {
        const git = this.getGit(projectPath);
        try { await git.stash(); } catch { }
        await git.checkout(branchName);
        this.logger.log(`Checked out branch: ${branchName}`);
    }

    /**
     * Get uncommitted changes diff.
     */
    async getDiff(projectPath: string): Promise<string> {
        const git = this.getGit(projectPath);
        // Add all untracked files so diff captures them
        await git.add('.');
        // Get the diff for staged files
        const diff = await git.diff(['--cached']);
        return diff;
    }

    /**
     * Stage all changes and commit.
     */
    async commitAll(projectPath: string, message: string): Promise<void> {
        const git = this.getGit(projectPath);
        await git.add('.');
        await git.commit(message);
        this.logger.log(`Committed: ${message}`);
    }

    /**
     * Merge a branch into the default branch.
     */
    async mergeBranch(
        projectPath: string,
        sourceBranch: string,
        targetBranch: string = 'main',
    ): Promise<void> {
        const git = this.getGit(projectPath);
        await git.checkout(targetBranch);
        await git.merge([sourceBranch]);
        this.logger.log(`Merged ${sourceBranch} into ${targetBranch}`);
    }

    /**
     * Get current branch name.
     */
    async getCurrentBranch(projectPath: string): Promise<string> {
        const git = this.getGit(projectPath);
        const status = await git.status();
        return status.current || 'main';
    }
}
