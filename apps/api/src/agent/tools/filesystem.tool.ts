import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Sandboxed filesystem tool for LLM agents.
 * All paths are resolved relative to the project root and validated
 * to prevent directory traversal attacks.
 */
@Injectable()
export class FileSystemTool {
    private readonly logger = new Logger(FileSystemTool.name);

    /**
     * Resolves and validates a path, ensuring it stays within the project sandbox.
     */
    private resolveSafePath(projectRoot: string, relativePath: string): string {
        const resolved = path.resolve(projectRoot, relativePath);
        const normalizedRoot = path.resolve(projectRoot);

        if (!resolved.startsWith(normalizedRoot)) {
            throw new Error(
                `Access denied: path "${relativePath}" resolves outside the project directory. ` +
                `Resolved: "${resolved}", Root: "${normalizedRoot}"`,
            );
        }

        return resolved;
    }

    /**
     * Read a file from the project directory.
     */
    async readFile(projectRoot: string, relativePath: string): Promise<string> {
        const safePath = this.resolveSafePath(projectRoot, relativePath);

        try {
            const content = await fs.readFile(safePath, 'utf-8');
            this.logger.debug(`Read file: ${relativePath} (${content.length} chars)`);
            return content;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
                return `File not found: ${relativePath}`;
            }
            throw error;
        }
    }

    /**
     * Write content to a file, creating directories as needed.
     */
    async writeFile(projectRoot: string, relativePath: string, content: string): Promise<string> {
        const safePath = this.resolveSafePath(projectRoot, relativePath);

        // Ensure parent directory exists
        await fs.mkdir(path.dirname(safePath), { recursive: true });

        await fs.writeFile(safePath, content, 'utf-8');
        this.logger.debug(`Wrote file: ${relativePath} (${content.length} chars)`);
        return `Successfully wrote ${content.length} characters to ${relativePath}`;
    }

    /**
     * List contents of a directory in the project.
     */
    async listDirectory(projectRoot: string, relativePath: string): Promise<string> {
        const safePath = this.resolveSafePath(projectRoot, relativePath || '.');

        try {
            const entries = await fs.readdir(safePath, { withFileTypes: true });
            const result = entries.map((entry) => {
                const type = entry.isDirectory() ? '📁' : '📄';
                return `${type} ${entry.name}`;
            });
            return result.join('\n') || 'Empty directory';
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
                return `Directory not found: ${relativePath}`;
            }
            throw error;
        }
    }

    /**
     * Execute a shell command within the project directory.
     * Commands are sandboxed to the project root as CWD.
     */
    async execCommand(projectRoot: string, command: string): Promise<string> {
        // Block dangerous commands
        const blockedPatterns = [
            /rm\s+-rf\s+\//,
            /sudo\s/,
            /chmod\s/,
            /chown\s/,
            /mkfs/,
            /dd\s/,
            />\s*\/dev\//,
            /curl.*\|\s*sh/,
            /wget.*\|\s*sh/,
        ];

        for (const pattern of blockedPatterns) {
            if (pattern.test(command)) {
                throw new Error(`Blocked dangerous command: ${command}`);
            }
        }

        const normalizedRoot = path.resolve(projectRoot);
        this.logger.debug(`Executing in ${normalizedRoot}: ${command}`);

        try {
            const { stdout, stderr } = await execAsync(command, {
                cwd: normalizedRoot,
                timeout: 120000, // 2 minute timeout
                maxBuffer: 1024 * 1024 * 10, // 10MB buffer
            });

            const output = stdout + (stderr ? `\n[stderr]: ${stderr}` : '');
            return output.substring(0, 5000); // Limit output to 5K chars
        } catch (error: any) {
            const errOutput = `Command failed: ${error.message}\nstdout: ${error.stdout?.substring(0, 2000) || ''}\nstderr: ${error.stderr?.substring(0, 2000) || ''}`;
            return errOutput;
        }
    }
}
